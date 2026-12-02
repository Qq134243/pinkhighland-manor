// Send test MEC from the deployer to an address (ME testnet only).
//   TO=0x... AMOUNT=0.5 npx hardhat run scripts/send-mec.js --network metestnet
const { ethers } = require('hardhat');
const { toMeAddress, formatMec } = require('./me');
async function main() {
  const to = ethers.getAddress(process.env.TO || '');
  const value = ethers.parseEther(process.env.AMOUNT || '0.5');
  const [from] = await ethers.getSigners();
  const r = await (await from.sendTransaction({ to, value })).wait();
  console.log(`sent ${formatMec(value)} to ${to} (${toMeAddress(to)}) tx ${r.hash} block ${r.blockNumber}`);
  console.log(`recipient balance ${formatMec(await ethers.provider.getBalance(to))}; deployer left ${formatMec(await ethers.provider.getBalance(from.address))}`);
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
