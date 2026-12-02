// A testnet-only "demo identity" for the HARBOR video: one private key, two addresses.
//   main account  me1…  (Cosmos-style address)  → gets a testnet ME ID at the faucet ("Testnet ME ID" tab)
//   sub-account   0x…   (ETH-style address)     → imported into MetaMask, bound to the ME ID
// The chain only binds a sub-account derived from the SAME private key as the ME ID main account
// (me-hub x/kyc/keeper/msg_server_sub_account.go), and each ME ID can bind one sub-account.
//
//   node scripts/demo-identity.js new      create the key → chain/.env.demo (git-ignored), print both addresses
//   node scripts/demo-identity.js status   balance, ME ID of the main account, sub-account binding
//   node scripts/demo-identity.js bind     sign MsgCreateSubAccount with the main account and broadcast it
// Funding the main account: TO=<main as 0x> AMOUNT=0.05 npx hardhat run scripts/send-mec.js --network metestnet
const fs = require('fs');
const path = require('path');
const { Wallet, SigningKey } = require('ethers');
const { DirectSecp256k1Wallet, Registry } = require('@cosmjs/proto-signing');
const { SigningStargateClient, defaultRegistryTypes } = require('@cosmjs/stargate');
const { toBase64, fromHex } = require('@cosmjs/encoding');
const { ME_TESTNET, toMeAddress, toHexAddress } = require('./me');

const FILE = path.join(__dirname, '..', '.env.demo');
const REST = process.env.ME_HUB_REST || 'http://118.175.0.249:1317';
const CHAIN_ID = ME_TESTNET.cosmosChainId;
const TYPE_URL = '/metaearth.kyc.MsgCreateSubAccount';

// MsgCreateSubAccount { string creator = 1; string sub_account = 2; string sub_account_pubkey = 3; }
function encodeString(field, s, out) {
  const b = Buffer.from(s, 'utf8');
  out.push((field << 3) | 2);
  let n = b.length; while (n > 127) { out.push((n & 127) | 128); n >>>= 7; } out.push(n);
  out.push(...b);
}
const MsgCreateSubAccount = {
  encode(m) { const out = []; encodeString(1, m.creator, out); encodeString(2, m.subAccount, out); encodeString(3, m.subAccountPubkey, out); return { finish: () => Uint8Array.from(out) }; },
  decode() { throw new Error('not needed'); },
  fromPartial(m) { return m; },
};

function loadKey() {
  if (!fs.existsSync(FILE)) throw new Error('chain/.env.demo not found: run `node scripts/demo-identity.js new` first');
  const k = (fs.readFileSync(FILE, 'utf8').match(/DEMO_KEY=(0x[0-9a-fA-F]{64})/) || [])[1];
  if (!k) throw new Error('DEMO_KEY missing in chain/.env.demo');
  return k;
}
async function addresses(key) {
  const cosmos = await DirectSecp256k1Wallet.fromKey(fromHex(key.slice(2)), 'me');
  const [acc] = await cosmos.getAccounts();
  const eth = new Wallet(key);
  return { cosmos, main: acc.address, mainHex: toHexAddress(acc.address), pubkey: acc.pubkey, sub: toMeAddress(eth.address), subHex: eth.address };
}
async function get(p) {
  const r = await fetch(REST + p, { signal: AbortSignal.timeout(15000) });
  return { ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) };
}

async function cmdNew() {
  if (fs.existsSync(FILE)) throw new Error('chain/.env.demo already exists; not overwriting it');
  const w = Wallet.createRandom();
  fs.writeFileSync(FILE, `# Testnet-only demo identity (ME ID main account + MetaMask sub-account). Never use on mainnet.\nDEMO_KEY=${w.privateKey}\n`, { mode: 0o600 });
  const a = await addresses(w.privateKey);
  console.log('saved private key to chain/.env.demo (not printed)');
  console.log(`main account (ME ID) : ${a.main}   [0x form ${a.mainHex}]`);
  console.log(`sub-account (MetaMask): ${a.subHex}   [${a.sub}]`);
}

async function cmdStatus() {
  const a = await addresses(loadKey());
  console.log(`main ${a.main} (${a.mainHex})`);
  console.log(`sub  ${a.subHex} (${a.sub})`);
  const bal = await get(`/cosmos/bank/v1beta1/balances/${a.main}`);
  console.log('main balance', JSON.stringify(bal.body.balances || bal.body));
  const acct = await get(`/cosmos/auth/v1beta1/accounts/${a.main}`);
  console.log('main account', acct.ok ? 'exists' : `missing (${acct.body.message || acct.status})`);
  const did = await get(`/metaearth/did/did?address=${a.main}`);
  console.log('main ME ID  ', did.ok ? JSON.stringify(did.body.info || did.body) : (did.body.message || did.status));
  const sub = await get(`/metaearth/kyc/QuerySubAccountDidResponse?sub_account=${a.sub}`);
  console.log('sub binding ', sub.ok ? JSON.stringify(sub.body.info || sub.body) : (sub.body.message || sub.status));
}

async function cmdBind() {
  const a = await addresses(loadKey());
  const acct = await get(`/cosmos/auth/v1beta1/accounts/${a.main}`);
  if (!acct.ok) throw new Error('main account does not exist on chain yet: fund it first');
  const base = acct.body.account.base_account || acct.body.account;
  const did = await get(`/metaearth/did/did?address=${a.main}`);
  if (!did.ok) throw new Error(`main account has no testnet ME ID yet (${did.body.message || did.status}); claim one at the faucet's "Testnet ME ID" tab`);

  const registry = new Registry([...defaultRegistryTypes, [TYPE_URL, MsgCreateSubAccount]]);
  const client = await SigningStargateClient.offline(a.cosmos, { registry });
  const msg = { typeUrl: TYPE_URL, value: {
    creator: a.main, subAccount: a.sub,
    subAccountPubkey: JSON.stringify({ '@type': '/ethermint.crypto.v1.ethsecp256k1.PubKey', key: toBase64(a.pubkey) }),
  } };
  const fee = { amount: [{ denom: 'umec', amount: '20000' }], gas: '400000' };
  const raw = await client.sign(a.main, [msg], fee, 'Bind MetaMask sub-account (PinkHighland Manor demo)',
    { accountNumber: Number(base.account_number), sequence: Number(base.sequence || 0), chainId: CHAIN_ID });
  const { TxRaw } = require('cosmjs-types/cosmos/tx/v1beta1/tx');
  const txBytes = toBase64(TxRaw.encode(raw).finish());
  const r = await fetch(REST + '/cosmos/tx/v1beta1/txs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tx_bytes: txBytes, mode: 'BROADCAST_MODE_SYNC' }) });
  const j = await r.json();
  const tr = j.tx_response || j;
  console.log('broadcast', tr.code === 0 ? 'accepted' : 'REJECTED', tr.txhash || '', tr.raw_log || j.message || '');
  if (tr.code !== 0) process.exitCode = 1;
  else {
    for (let i = 0; i < 20; i++) {
      await new Promise((s) => setTimeout(s, 2000));
      const t = await get(`/cosmos/tx/v1beta1/txs/${tr.txhash}`);
      if (t.ok) { console.log('included at height', t.body.tx_response.height, 'code', t.body.tx_response.code, t.body.tx_response.raw_log || ''); break; }
    }
  }
}

const cmd = process.argv[2];
({ new: cmdNew, status: cmdStatus, bind: cmdBind }[cmd] || (async () => { console.log('usage: node scripts/demo-identity.js new|status|bind'); }))()
  .catch((e) => { console.error('error:', e.message); process.exitCode = 1; });
