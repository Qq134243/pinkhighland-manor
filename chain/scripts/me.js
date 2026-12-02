// Small helpers shared by the scripts: ME Network testnet endpoints, 0x <-> me1 address conversion,
// ME ID lookup and MEC formatting. Endpoints come from the official ME JS SDK (src/config/define.ts).
// No secrets here.

const ME_TESTNET = {
  evmRpc: process.env.ME_EVM_RPC || 'http://118.175.0.249:8545',
  evmChainId: 400,
  hubRest: process.env.ME_HUB_REST || 'http://118.175.0.249:1317',
  cosmosChainId: 'mechain_400-1',
  denom: 'umec',
  // Hub (Cosmos) balances: umec, 8 decimals (1 MEC = 1e8 umec).
  // EVM layer (balances, msg.value, gas): 18 decimals like ETH (1 MEC = 1e18), measured 2026-12-03:
  // the same 2 MEC showed as 200000000 umec on the Hub and 2e18 via eth_getBalance.
  hubDecimals: 8,
  evmDecimals: 18,
  faucet: 'https://www.mec.me/en-US/faucet',
  explorer: 'https://www.explorer-testnet.me',
};

// ── bech32 (BIP-173), enough to turn a 20-byte EVM address into me1… and back ──
const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
function polymod(values) {
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GEN[i];
  }
  return chk >>> 0;
}
const hrpExpand = (hrp) => [...hrp].map((c) => c.charCodeAt(0) >> 5).concat([0], [...hrp].map((c) => c.charCodeAt(0) & 31));
function convertBits(data, from, to, pad) {
  let acc = 0, bits = 0; const out = []; const maxv = (1 << to) - 1;
  for (const v of data) {
    acc = (acc << from) | v; bits += from;
    while (bits >= to) { bits -= to; out.push((acc >> bits) & maxv); }
  }
  if (pad && bits > 0) out.push((acc << (to - bits)) & maxv);
  else if (!pad && (bits >= from || ((acc << (to - bits)) & maxv))) throw new Error('bad padding');
  return out;
}
function toMeAddress(hex) {
  const bytes = Buffer.from(hex.replace(/^0x/, ''), 'hex');
  if (bytes.length !== 20) throw new Error('expected a 20-byte 0x address');
  const data = convertBits(bytes, 8, 5, true);
  const pm = polymod(hrpExpand('me').concat(data, [0, 0, 0, 0, 0, 0])) ^ 1;
  const checksum = [0, 1, 2, 3, 4, 5].map((i) => (pm >> (5 * (5 - i))) & 31);
  return 'me1' + data.concat(checksum).map((d) => CHARSET[d]).join('');
}
function toHexAddress(me) {
  const s = me.toLowerCase();
  if (!s.startsWith('me1')) throw new Error('expected an me1… address');
  const data = [...s.slice(3)].map((c) => CHARSET.indexOf(c));
  if (data.includes(-1) || polymod(hrpExpand('me').concat(data)) !== 1) throw new Error('bad bech32 checksum');
  return '0x' + Buffer.from(convertBits(data.slice(0, -6), 5, 8, false)).toString('hex');
}

/** ME ID bound to an ETH-derived sub-account (same REST call as sdk.identity.getMeIdBySubAccount). */
async function meIdOfSubAccount(addr) {
  const me = addr.startsWith('0x') ? toMeAddress(addr) : addr;
  const url = `${ME_TESTNET.hubRest}/metaearth/kyc/QuerySubAccountDidResponse?sub_account=${encodeURIComponent(me)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (/DID not found|failed to get DID by sub-account/.test(body.message || '')) return { hasMeId: false, address: me };
    throw new Error(`ME Hub ${res.status}: ${body.message || 'unknown error'}`);
  }
  return { hasMeId: true, address: me, raw: body };
}

/** Format an EVM-layer amount (18 decimals) as MEC. */
const formatMec = (wei) => {
  const v = BigInt(wei); const base = 10n ** 18n;
  const frac = (v % base).toString().padStart(18, '0').replace(/0+$/, '');
  return `${v / base}${frac ? '.' + frac : ''} MEC`;
};

module.exports = { ME_TESTNET, toMeAddress, toHexAddress, meIdOfSubAccount, formatMec };
