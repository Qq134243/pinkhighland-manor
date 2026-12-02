// Dev only: create a throwaway "visitor" wallet for the browser test (tools/chain-test.mjs) and send it
// a little test MEC from the deployer. Key goes to chain/.env.test (git-ignored).
//   npx hardhat run scripts/fund-tester.js --network metestnet
const fs = require('fs');
const path = require('path');
const { ethers } = require('hardhat');
const { formatMec } = require('./me');

async function main() {
  const file = path.join(__dirname, '..', '.env.test');
  let key = fs.existsSync(file) ? (fs.readFileSync(file, 'utf8').match(/TEST_VISITOR_KEY=(\S+)/) || [])[1] : null;
  if (!key) { key = ethers.Wallet.createRandom().privateKey; fs.writeFileSync(file, `# throwaway test visitor (ME testnet only)\nTEST_VISITOR_KEY=${key}\n`, { mode: 0o600 }); }
  const visitor = new ethers.Wallet(key, ethers.provider);
  const [deployer] = await ethers.getSigners();
  const bal = await ethers.provider.getBalance(visitor.address);
  if (bal < ethers.parseEther('0.1')) {
    const r = await (await deployer.sendTransaction({ to: visitor.address, value: ethers.parseEther('0.2') })).wait();
    console.log('funded', r.hash);
  }
  console.log('visitor', visitor.address, formatMec(await ethers.provider.getBalance(visitor.address)));
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
