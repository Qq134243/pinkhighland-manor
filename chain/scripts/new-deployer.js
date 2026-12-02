// Create a fresh deployer wallet for ME testnet and store its private key in chain/.env (git-ignored, mode 600).
//   node scripts/new-deployer.js
// Prints only the public addresses. Fund the me1 address at the faucet, then run the deploy.
const fs = require('fs');
const path = require('path');
const { Wallet } = require('ethers');
const { toMeAddress, ME_TESTNET } = require('./me');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath) && /ME_DEPLOYER_KEY=\S+/.test(fs.readFileSync(envPath, 'utf8'))) {
  console.error('chain/.env already holds a deployer key; not overwriting it.');
  process.exit(1);
}
const w = Wallet.createRandom();
fs.writeFileSync(envPath, `# ME testnet deployer. Never commit or share this file.\nME_DEPLOYER_KEY=${w.privateKey}\n`, { mode: 0o600 });
console.log('Saved private key to chain/.env (not printed).');
console.log(`EVM address : ${w.address}`);
console.log(`ME address  : ${toMeAddress(w.address)}`);
console.log(`Faucet      : ${ME_TESTNET.faucet}`);
