const { expect } = require('chai');
const { ethers } = require('hardhat');

const H = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));

describe('ManorKeepsake', () => {
  let k, owner, visitor, other;
  beforeEach(async () => {
    [owner, visitor, other] = await ethers.getSigners();
    k = await ethers.deployContract('ManorKeepsake', ['https://manor.example/keepsake/']);
  });

  it('lets a visitor self-mint a locked card', async () => {
    await expect(k.connect(visitor).mint('works/necklace', H('png'), H('note')))
      .to.emit(k, 'KeepsakeMinted').withArgs(1n, visitor.address, 'works/necklace', '')
      .and.to.emit(k, 'Locked').withArgs(1n);
    expect(await k.ownerOf(1)).to.equal(visitor.address);
    expect(await k.balanceOf(visitor.address)).to.equal(1n);
    expect(await k.locked(1)).to.equal(true);
    expect(await k.tokenURI(1)).to.equal('https://manor.example/keepsake/1');
    const c = await k.card(1);
    expect(c.artworkKey).to.equal('works/necklace');
    expect(c.meId).to.equal('');
  });

  it('only minters can mintFor, and the ME ID is stored', async () => {
    await expect(k.connect(other).mintFor(visitor.address, 'hall/clock', H('a'), H('b'), '5010874248025'))
      .to.be.revertedWithCustomError(k, 'NotMinter');
    await k.mintFor(visitor.address, 'hall/clock', H('a'), H('b'), '5010874248025');
    expect((await k.card(1)).meId).to.equal('5010874248025');
    await k.setMinter(other.address, true);
    await k.connect(other).mintFor(visitor.address, 'hall/globe', H('c'), H('d'), '');
    expect(await k.totalSupply()).to.equal(2n);
  });

  it('cannot be transferred or approved', async () => {
    await k.connect(visitor).mint('works/a', H('1'), H('2'));
    await expect(k.connect(visitor).transferFrom(visitor.address, other.address, 1)).to.be.revertedWithCustomError(k, 'Soulbound');
    await expect(k.connect(visitor)['safeTransferFrom(address,address,uint256)'](visitor.address, other.address, 1)).to.be.revertedWithCustomError(k, 'Soulbound');
    await expect(k.connect(visitor).approve(other.address, 1)).to.be.revertedWithCustomError(k, 'Soulbound');
    await expect(k.connect(visitor).setApprovalForAll(other.address, true)).to.be.revertedWithCustomError(k, 'Soulbound');
  });

  it('rejects empty artwork and unknown tokens; reports ERC-721/5192 interfaces', async () => {
    await expect(k.connect(visitor).mint('', H('1'), H('2'))).to.be.revertedWithCustomError(k, 'EmptyArtwork');
    await expect(k.ownerOf(9)).to.be.revertedWithCustomError(k, 'NoSuchToken');
    expect(await k.supportsInterface('0x80ac58cd')).to.equal(true);
    expect(await k.supportsInterface('0xb45a3c0e')).to.equal(true);
    expect(await k.supportsInterface('0xffffffff')).to.equal(false);
  });
});

describe('PatronageSplitter', () => {
  let s, owner, artist, manor, curator, fan;
  beforeEach(async () => {
    [owner, artist, manor, curator, fan] = await ethers.getSigners();
    s = await ethers.deployContract('PatronageSplitter');
    await s.setSplit('works/necklace', [artist.address, manor.address, curator.address], [8000, 1500, 500]);
  });

  it('splits a payment instantly 80 / 15 / 5', async () => {
    const amount = 1_000_000_007n; // odd amount: the last payee gets the rounding remainder
    const before = await Promise.all([artist, manor, curator].map((a) => ethers.provider.getBalance(a.address)));
    await expect(s.connect(fan).support('works/necklace', 'Beautiful work!', { value: amount }))
      .to.emit(s, 'Supported').withArgs(H('works/necklace'), 'works/necklace', fan.address, amount, 'Beautiful work!');
    const after = await Promise.all([artist, manor, curator].map((a) => ethers.provider.getBalance(a.address)));
    const got = after.map((b, i) => b - before[i]);
    expect(got[0]).to.equal((amount * 8000n) / 10000n);
    expect(got[1]).to.equal((amount * 1500n) / 10000n);
    expect(got[0] + got[1] + got[2]).to.equal(amount);
    expect(await ethers.provider.getBalance(await s.getAddress())).to.equal(0n);
    const info = await s.splitOf('works/necklace');
    expect(info.totalReceived).to.equal(amount);
    expect(info.supportCount).to.equal(1n);
  });

  it('keeps the share of a payee that rejects MEC, which it can withdraw later', async () => {
    const rejecter = await ethers.deployContract('RejectingPayee');
    const r = await rejecter.getAddress();
    await s.setSplit('works/b', [artist.address, r], [5000, 5000]);
    await expect(s.connect(fan).support('works/b', '', { value: 1000n })).to.emit(s, 'Owed').withArgs(H('works/b'), r, 500n);
    expect(await s.owed(r)).to.equal(500n);
    await rejecter.setAccept(true);
    await rejecter.pull(await s.getAddress());
    expect(await s.owed(r)).to.equal(0n);
    expect(await ethers.provider.getBalance(r)).to.equal(500n);
  });

  it('validates splits and refuses unknown or paused artworks', async () => {
    await expect(s.setSplit('x', [artist.address], [9999])).to.be.revertedWithCustomError(s, 'BadSplit');
    await expect(s.setSplit('x', [artist.address, manor.address], [10000])).to.be.revertedWithCustomError(s, 'BadSplit');
    await expect(s.connect(fan).setSplit('x', [artist.address], [10000])).to.be.revertedWithCustomError(s, 'NotOwner');
    await expect(s.connect(fan).support('nope', '', { value: 1n })).to.be.revertedWithCustomError(s, 'UnknownArtwork');
    await expect(s.connect(fan).support('works/necklace', '', { value: 0n })).to.be.revertedWithCustomError(s, 'ZeroValue');
    await s.setActive('works/necklace', false);
    await expect(s.connect(fan).support('works/necklace', '', { value: 1n })).to.be.revertedWithCustomError(s, 'UnknownArtwork');
  });
});

describe('ProvenanceRegistry', () => {
  let p, server, visitor;
  beforeEach(async () => {
    [server, visitor] = await ethers.getSigners();
    p = await ethers.deployContract('ProvenanceRegistry');
  });

  it('anchors once and verifies', async () => {
    const h = H('I wish to see the sea again.');
    await expect(p.connect(visitor).anchor(h, 1, '')).to.emit(p, 'Anchored').withArgs(h, 1, visitor.address, '');
    const [found, rec] = await p.verify(h);
    expect(found).to.equal(true);
    expect(rec.author).to.equal(visitor.address);
    expect(rec.kind).to.equal(1n);
    await expect(p.connect(server).anchor(h, 1, '')).to.be.revertedWithCustomError(p, 'AlreadyAnchored');
    const [missing] = await p.verify(H('never'));
    expect(missing).to.equal(false);
  });

  it('records the AI model for butler answers and rejects bad input', async () => {
    const h = H('The longcase clock was made in London, circa 1770.');
    await p.anchor(h, 2, 'Qwen/Qwen3-32B');
    expect((await p.verify(h))[1].ref).to.equal('Qwen/Qwen3-32B');
    await expect(p.anchor(ethers.ZeroHash, 1, '')).to.be.revertedWithCustomError(p, 'ZeroHash');
    await expect(p.anchor(H('x'), 9, '')).to.be.revertedWithCustomError(p, 'BadKind');
    await expect(p.anchor(H('y'), 4, 'x'.repeat(97))).to.be.revertedWithCustomError(p, 'RefTooLong');
  });
});
