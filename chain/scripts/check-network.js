// Read-only check against ME Network testnet. Spends nothing.
//   npx hardhat run scripts/check-network.js --network metestnet
// 1. chain id / block / base fee, 2. deployer address (me1 + 0x) and balance,
// 3. ME ID lookup for the deployer, 4. simulated deployment (eth_call) of all three contracts,
//    which proves ME's EVM accepts our bytecode before we spend any MEC.
const { ethers, network, artifacts } = require('hardhat');
const { ME_TESTNET, toMeAddress, meIdOfSubAccount, formatMec } = require('./me');

async function main() {
  const p = ethers.provider;
  const chainId = (await p.getNetwork()).chainId;
  const block = await p.getBlock('latest');
  console.log(`network      ${network.name}  chainId=${chainId}  block=${block.number}  baseFee=${block.baseFeePerGas} umec/gas`);
  if (chainId !== 400n) throw new Error('not ME testnet (expected chain id 400)');

  const [signer] = await ethers.getSigners();
  const from = signer ? signer.address : ethers.Wallet.createRandom().address;
  if (signer) {
    console.log(`deployer     ${from}`);
    console.log(`             ${toMeAddress(from)}  (use this me1 address at the faucet)`);
    console.log(`balance      ${formatMec(await p.getBalance(from))}`);
    const id = await meIdOfSubAccount(from);
    console.log(`ME ID        ${id.hasMeId ? JSON.stringify(id.raw) : 'none bound to this address'}`);
  } else {
    console.log('deployer     (ME_DEPLOYER_KEY not set; simulating from a random address)');
  }

  for (const [name, args] of [['ManorKeepsake', ['https://example.invalid/keepsake/']], ['PatronageSplitter', []], ['ProvenanceRegistry', []]]) {
    const f = await ethers.getContractFactory(name);
    const tx = await f.getDeployTransaction(...args);
    const code = await p.call({ from, data: tx.data });
    const gas = await p.estimateGas({ from, data: tx.data }).catch((e) => `n/a (${e.shortMessage || e.message})`);
    const bytes = (code.length - 2) / 2;
    console.log(`simulate     ${name.padEnd(19)} ok, runtime ${bytes} bytes, gas ${gas}`);
  }
  console.log(`faucet       ${ME_TESTNET.faucet}`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
