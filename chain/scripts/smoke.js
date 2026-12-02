// One real transaction per contract on ME testnet, read back, saved as evidence for the submission.
//   npx hardhat run scripts/smoke.js --network metestnet
// Writes chain/deployments/<network>-samples.json.
const fs = require('fs');
const path = require('path');
const { ethers, network } = require('hardhat');
const { formatMec } = require('./me');

async function main() {
  const dep = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'deployments', `${network.name}.json`), 'utf8'));
  const [me] = await ethers.getSigners();
  const C = (n) => ethers.getContractAt(n, dep.contracts[n].address);
  const keepsake = await C('ManorKeepsake'), splitter = await C('PatronageSplitter'), registry = await C('ProvenanceRegistry');
  const H = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const at = new Date().toISOString();
  const samples = { network: network.name, at };

  // 1. keepsake card (self-mint)
  let r = await (await keepsake.mint('work-gem-necklace', H(`card-image:${at}`), H(`note:${at}`))).wait();
  const id = await keepsake.totalSupply();
  const card = await keepsake.card(id);
  samples.keepsakeMint = { tx: r.hash, tokenId: id.toString(), owner: await keepsake.ownerOf(id), artworkKey: card.artworkKey, locked: await keepsake.locked(id) };
  console.log('keepsake mint', r.hash, `token #${id}`);

  // 2. patronage: 0.01 MEC to the gem necklace, split 80/15/5
  const value = ethers.parseEther('0.01');
  r = await (await splitter.support('work-gem-necklace', 'First support from the HARBOR demo', { value })).wait();
  const paid = r.logs.map((l) => { try { return splitter.interface.parseLog(l); } catch { return null; } }).filter((e) => e && e.name === 'Paid')
    .map((e) => ({ payee: e.args.payee, amount: formatMec(e.args.amount) }));
  const info = await splitter.splitOf('work-gem-necklace');
  samples.patronage = { tx: r.hash, amount: formatMec(value), paid, totalReceived: formatMec(info.totalReceived), supportCount: info.supportCount.toString() };
  console.log('patronage    ', r.hash, paid.map((p) => p.amount).join(' + '));

  // 3. provenance: a wish (kind 1) and an AI butler answer (kind 2)
  const wish = `I wish to walk through the manor with my grandmother one day. (${at})`;
  r = await (await registry.anchor(H(wish), 1, '')).wait();
  samples.wishAnchor = { tx: r.hash, contentHash: H(wish), text: wish };
  const answer = `The longcase clock in the Great Hall follows a London design of about 1770. (${at})`;
  r = await (await registry.anchor(H(answer), 2, 'Qwen/Qwen3-32B')).wait();
  const [found, rec] = await registry.verify(H(answer));
  samples.aiAnchor = { tx: r.hash, contentHash: H(answer), text: answer, verified: found, model: rec.ref };
  console.log('anchors      ', samples.wishAnchor.tx, samples.aiAnchor.tx);

  samples.balanceAfter = formatMec(await ethers.provider.getBalance(me.address));
  fs.writeFileSync(path.join(__dirname, '..', 'deployments', `${network.name}-samples.json`), JSON.stringify(samples, null, 2) + '\n');
  console.log('balance after', samples.balanceAfter);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
