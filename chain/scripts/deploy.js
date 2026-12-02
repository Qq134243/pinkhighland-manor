// Deploy the three manor contracts to ME testnet and write their addresses for the website.
//   npx hardhat run scripts/deploy.js --network metestnet
// Writes chain/deployments/<network>.json, then js/chain-config.js via site-config.js (public values only).
const fs = require('fs');
const path = require('path');
const { ethers, network } = require('hardhat');
const { toMeAddress, formatMec } = require('./me');
const { writeSiteConfig } = require('./site-config');

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error('ME_DEPLOYER_KEY is not set (run: node scripts/new-deployer.js)');
  const bal = await ethers.provider.getBalance(deployer.address);
  console.log(`deployer ${deployer.address} (${toMeAddress(deployer.address)}), balance ${formatMec(bal)}`);
  if (bal < ethers.parseEther('0.3')) throw new Error('need at least 0.3 MEC for gas; get test MEC from the faucet first');

  const baseURI = process.env.KEEPSAKE_BASE_URI || 'https://pinkhighland.online/keepsake/';
  const out = { network: network.name, chainId: 400, deployer: deployer.address, deployedAt: new Date().toISOString(), contracts: {} };
  for (const [name, args] of [['ManorKeepsake', [baseURI]], ['PatronageSplitter', []], ['ProvenanceRegistry', []]]) {
    const c = await ethers.deployContract(name, args);
    const receipt = await c.deploymentTransaction().wait();
    const address = await c.getAddress();
    out.contracts[name] = { address, meAddress: toMeAddress(address), tx: receipt.hash, block: receipt.blockNumber };
    console.log(`${name.padEnd(19)} ${address}  tx ${receipt.hash}`);
  }

  // Revenue splits for the artist's works (chain/splits.json)
  const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'splits.json'), 'utf8'));
  const splitter = await ethers.getContractAt('PatronageSplitter', out.contracts.PatronageSplitter.address);
  const payees = cfg.default.payees.map((a) => (a === 'DEPLOYER' ? deployer.address : a));
  out.splits = { payees, roles: cfg.default.roles, bps: cfg.default.bps, artworks: {} };
  for (const key of cfg.artworks) {
    const r = await (await splitter.setSplit(key, payees, cfg.default.bps)).wait();
    out.splits.artworks[key] = r.hash;
    console.log(`setSplit ${key.padEnd(26)} tx ${r.hash}`);
  }

  const dir = path.join(__dirname, '..', 'deployments');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${network.name}.json`), JSON.stringify(out, null, 2) + '\n');

  writeSiteConfig(network.name);
  console.log('wrote chain/deployments and js/chain-config.js');
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
