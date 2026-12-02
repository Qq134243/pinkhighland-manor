// ME Network 链上功能（MetaEarth HARBOR 黑客松新增）：钱包 + ME ID、纪念卡上链、支持艺术家（自动分账）、
// 愿望与 AI 回答存证。由 index.html 单独加载，自己挂到参观随身册（js/companion.js）上，随身册的代码不用改。
// 魔搭包和通用静态包打包时（tools/package.mjs）会删掉本文件、js/chain-config.js、vendor/ethers 和对应的 script 标签。
// - 读链：直接连官方测试网的 HTTPS 网关（CORS 开放），不经本站服务器。
// - 写链：一律由访客自己的浏览器钱包（EIP-1193，如 MetaMask）签名，页面不碰私钥。
// - ME ID：访客的 0x 地址转成 me1… 后，到 ME Hub 的 kyc 模块查绑定的 ME ID。
import { Companion } from './companion.js';

const CFG = (typeof window !== "undefined" && window.PH_CHAIN) || null;
export const chainEnabled = !!(CFG && CFG.enabled && CFG.contracts);

const ABI = {
  ManorKeepsake: [
    'function mint(string artworkKey, bytes32 imageHash, bytes32 noteHash) returns (uint256)',
    'function balanceOf(address) view returns (uint256)',
    'function totalSupply() view returns (uint256)',
    'event KeepsakeMinted(uint256 indexed tokenId, address indexed visitor, string artworkKey, string meId)',
  ],
  PatronageSplitter: [
    'function support(string artworkKey, string message) payable',
    'function splitOf(string artworkKey) view returns (address[] payees, uint16[] bps, bool active, uint256 totalReceived, uint256 supportCount)',
    'event Paid(bytes32 indexed keyHash, address indexed payee, uint256 amount)',
    'event Owed(bytes32 indexed keyHash, address indexed payee, uint256 amount)',
  ],
  ProvenanceRegistry: [
    'function anchor(bytes32 contentHash, uint8 kind, string ref)',
    'function verify(bytes32 contentHash) view returns (bool found, tuple(address author, uint64 anchoredAt, uint8 kind, string ref) record)',
  ],
};
const ROLE = { artist: '艺术家', manor: '庄园', curator: '策展人' };
const AMOUNTS = ['0.01', '0.05', '0.1'];

function el(tag, cls, text, parent) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  if (parent) parent.append(n);
  return n;
}
function btn(text, parent, fn, cls = 'cp-btn') { const b = el('button', cls, text, parent); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
const short = (a) => a ? a.slice(0, 6) + '…' + a.slice(-4) : '';

// ── bech32：0x 地址 → me1…（与官方 SDK convert0xToMeAddress 一致，已用 SDK 测试数据核对）
const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function polymod(v) {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]; let c = 1;
  for (const x of v) { const t = c >>> 25; c = ((c & 0x1ffffff) << 5) ^ x; for (let i = 0; i < 5; i++) if ((t >>> i) & 1) c ^= G[i]; }
  return c >>> 0;
}
export function toMeAddress(hex) {
  const bytes = (hex.replace(/^0x/, '').match(/../g) || []).map((h) => parseInt(h, 16));
  let acc = 0, bits = 0; const data = [];
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 5) { bits -= 5; data.push((acc >> bits) & 31); } }
  if (bits) data.push((acc << (5 - bits)) & 31);
  const hrp = [...'me'].map((c) => c.charCodeAt(0));
  const pm = polymod([...hrp.map((c) => c >> 5), 0, ...hrp.map((c) => c & 31), ...data, 0, 0, 0, 0, 0, 0]) ^ 1;
  return 'me1' + [...data, ...[0, 1, 2, 3, 4, 5].map((i) => (pm >> (5 * (5 - i))) & 31)].map((d) => CHARSET[d]).join('');
}

// 测试网网关后面有多个节点，刚确认的交易可能还没同步到读的那个节点（实测会落后十几秒）。
// 所以交易之后按「交易所在区块」去读：还没到那个区块的节点会报错，就隔 1.5 秒再试（最多约 18 秒）。
async function fresh(read, accept, tries = 12) {
  let v;
  for (let i = 0; i < tries; i++) {
    try { v = await read(); if (accept(v)) return v; } catch { /* 再试 */ }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return v;
}

function friendly(err) {
  const code = err?.code, msg = String(err?.shortMessage || err?.info?.error?.message || err?.message || err || '');
  if (code === 4001 || code === 'ACTION_REJECTED' || /user rejected|denied/i.test(msg)) return '你在钱包里取消了这次操作。';
  if (/insufficient funds/i.test(msg)) return '钱包里的测试网 MEC 不够付这笔。可以到 ME 水龙头免费领（每天 2 MEC）。';
  if (/AlreadyAnchored/.test(msg)) return '这段内容已经存证过了。';
  if (/network|fetch|timeout|ECONN/i.test(msg)) return '连不上 ME 测试网，请检查网络后再试。';
  return '没有成功：' + msg.slice(0, 120);
}

export class ManorChain {
  constructor() {
    this.cfg = CFG;
    this.account = null; this.meId = undefined; this.listeners = new Set();
    this.splitCache = new Map();
  }
  async lib() {
    if (!this._lib) this._lib = import('../vendor/ethers/ethers.min.js');
    return this._lib;
  }
  async reader() {
    if (!this._reader) {
      const E = await this.lib();
      this._reader = new E.JsonRpcProvider(this.cfg.rpcUrl, this.cfg.chainId, { staticNetwork: true });
    }
    return this._reader;
  }
  async contract(name, runner) {
    const E = await this.lib();
    return new E.Contract(this.cfg.contracts[name], ABI[name], runner || await this.reader());
  }
  txUrl(hash) { return `${this.cfg.explorer}/tx/${hash}`; }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit() { for (const fn of this.listeners) { try { fn(); } catch (e) { console.warn(e); } } }

  // ── 钱包 ───────────────────────────────────────────────
  get wallet() { return window.ethereum || null; }
  async connect() {
    const w = this.wallet; if (!w) throw new Error('no_wallet');
    const [acc] = await w.request({ method: 'eth_requestAccounts' });
    await this.ensureChain();
    this.setAccount(acc);
    if (!this._watching && w.on) {
      this._watching = true;
      w.on('accountsChanged', (a) => this.setAccount(a && a[0]));
      w.on('chainChanged', () => this.emit());
    }
    return acc;
  }
  // 让钱包重新弹出「选择账户」：MetaMask 只把用户授权过的账户告诉网页，换账户要重新授权
  async switchAccount() {
    const w = this.wallet; if (!w) throw new Error('no_wallet');
    await w.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
    const [acc] = await w.request({ method: 'eth_accounts' });
    await this.ensureChain();
    this.setAccount(acc);
  }
  async ensureChain() {
    const w = this.wallet, want = this.cfg.chainIdHex;
    if ((await w.request({ method: 'eth_chainId' })).toLowerCase() === want) return;
    try { await w.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: want }] }); }
    catch (e) {
      if (e?.code !== 4902 && !/unrecognized|not been added|unknown chain/i.test(String(e?.message))) throw e;
      await w.request({ method: 'wallet_addEthereumChain', params: [{
        chainId: want, chainName: this.cfg.chainName, nativeCurrency: this.cfg.nativeCurrency,
        rpcUrls: [this.cfg.rpcUrl], blockExplorerUrls: [this.cfg.explorer],
      }] });
    }
  }
  setAccount(acc) {
    this.account = acc ? acc.toLowerCase() : null; this.meId = undefined; this.emit();
    if (this.account) this.lookupMeId().then(() => this.emit());
  }
  async signer() {
    if (!this.account) await this.connect(); else await this.ensureChain();
    const E = await this.lib();
    return new E.BrowserProvider(this.wallet).getSigner(this.account);
  }
  // 和官方 SDK 一样查两处：钱包地址作为「ETH 子账户」绑定的 ME ID（getMeIdBySubAccount），
  // 或钱包地址本身就是 ME ID 主账户（getMeIdByAddress）。返回体是 { info: { did, kycLevel, … } }。
  async lookupMeId() {
    const me = toMeAddress(this.account);
    const ask = async (path) => {
      const r = await fetch(`${this.cfg.hubRest}${path}${me}`, { signal: AbortSignal.timeout(15000) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.info?.did) return { bound: true, did: String(j.info.did), level: j.info.kycLevel || '' };
      if (r.ok || /DID not found|failed to get DID/.test(j.message || '')) return { bound: false };
      throw new Error('hub ' + r.status);
    };
    try {
      const sub = await ask('/metaearth/kyc/QuerySubAccountDidResponse?sub_account=');
      this.meId = sub.bound ? sub : await ask('/metaearth/did/did?address=');
    } catch { this.meId = null; }
    return this.meId;
  }

  // 钱包状态条：在随身册顶部，所有板块共用
  mountBar(parent) {
    const bar = el('div', 'cp-chain-bar', null, parent);
    const left = el('div', 'cp-chain-id', null, bar);
    const right = el('div', 'cp-chain-acts', null, bar);
    const render = () => {
      left.replaceChildren(); right.replaceChildren();
      el('span', 'cp-chain-net', 'ME Network · 测试网', left);
      if (!this.account) {
        el('span', 'cp-fine', this.wallet ? '连接钱包后，可以把纪念卡、愿望和支持记录在链上。' : '要用链上功能，请先安装浏览器钱包（如 MetaMask）。', left);
        if (this.wallet) btn('连接钱包 · Connect', right, () => this.connect().catch((e) => { status.textContent = friendly(e); }), 'cp-btn cp-primary');
        else { const a = el('a', 'cp-pill', '测试网参数与水龙头', right); a.href = this.cfg.faucet; a.target = '_blank'; a.rel = 'noopener'; }
      } else {
        el('b', 'cp-chain-addr', short(this.account), left).title = this.account;
        el('span', 'cp-fine', toMeAddress(this.account), left);
        const id = el('span', 'cp-chip', '', left);
        if (this.meId === undefined) id.textContent = 'ME ID 查询中…';
        else if (this.meId === null) { id.textContent = 'ME ID 暂时查不到'; id.classList.add('off'); }
        else if (this.meId.bound) id.textContent = 'ME ID ✓ ' + this.meId.did;
        else { id.textContent = '未绑定 ME ID'; id.classList.add('off'); }
        btn('切换账户', right, () => this.switchAccount().catch((e) => { status.textContent = friendly(e); }), 'cp-pill');
        const a = el('a', 'cp-pill', '领测试 MEC', right); a.href = this.cfg.faucet; a.target = '_blank'; a.rel = 'noopener';
      }
    };
    const status = el('p', 'cp-status cp-chain-status', '', parent);
    this.onChange(render); render();
    return bar;
  }

  txLine(parent, label, hash) {
    const p = el('p', 'cp-fine cp-chain-tx', label + ' ', parent);
    const a = el('a', '', short(hash), p); a.href = this.txUrl(hash); a.target = '_blank'; a.rel = 'noopener'; a.title = hash;
    return p;
  }

  // ── 纪念卡上链 ─────────────────────────────────────────
  // getCard() → { key, canvas, note }；铸造的是卡面 PNG 与手记的哈希，原文不上链
  mountKeepsake(parent, getCard) {
    const box = el('div', 'cp-chain-box', null, parent);
    el('p', 'cp-chain-h', '链上纪念卡 · On-chain keepsake', box);
    el('p', 'cp-fine', '在 ME Network 上铸造一张不可转让的「到访证明」。链上只记卡面图片和手记的指纹（哈希），手记原文不会公开。', box);
    const go = btn('铸造到 ME Network', box, null, 'cp-btn cp-primary');
    const out = el('div', '', null, box);
    const st = el('p', 'cp-status', '', box);
    go.addEventListener('click', async () => {
      const c = getCard(); if (!c || !c.canvas) return;
      go.disabled = true; st.textContent = '正在准备卡面指纹…'; out.replaceChildren();
      try {
        const E = await this.lib();
        const png = await new Promise((res) => c.canvas.toBlob(res, 'image/png'));
        const imageHash = E.keccak256(new Uint8Array(await png.arrayBuffer()));
        const noteHash = E.keccak256(E.toUtf8Bytes(String(c.note || '')));
        const k = await this.contract('ManorKeepsake', await this.signer());
        st.textContent = '请在钱包里确认。';
        const tx = await k.mint(c.key, imageHash, noteHash);
        st.textContent = '已发送，等待 ME Network 确认…';
        const r = await tx.wait();
        const ev = r.logs.map((l) => { try { return k.interface.parseLog(l); } catch { return null; } }).find((x) => x && x.name === 'KeepsakeMinted');
        const id = ev ? ev.args.tokenId.toString() : '?';
        const kr = await this.contract('ManorKeepsake');
        const count = await fresh(() => kr.balanceOf(this.account, { blockTag: r.blockNumber }), (n) => n > 0n);
        st.textContent = `铸造成功：第 ${id} 张庄园纪念卡。你已收藏 ${count} 张。`;
        this.txLine(out, '交易', r.hash);
        el('p', 'cp-fine', '卡面指纹 ' + short(imageHash) + ' · 手记指纹 ' + short(noteHash), out);
      } catch (e) { st.textContent = friendly(e); }
      finally { go.disabled = false; }
    });
    return box;
  }

  // ── 支持艺术家（自动分账）─────────────────────────────
  hasSplit(key) { return (this.cfg.splitArtworks || []).includes(key); }
  async splitInfo(key, blockTag = 'latest') {
    const s = await (await this.contract('PatronageSplitter')).splitOf(key, { blockTag });
    return { active: s.active, total: s.totalReceived, count: s.supportCount };
  }
  mountSupport(parent) {
    const box = el('div', 'cp-chain-box', null, parent); box.hidden = true;
    el('p', 'cp-chain-h', '支持艺术家 · Support the artist', box);
    const rule = el('p', 'cp-fine', '', box);
    const stats = el('p', 'cp-fine', '', box);
    const row = el('div', 'cp-actions', null, box);
    let amount = AMOUNTS[0];
    const pills = AMOUNTS.map((v) => { const b = btn(v + ' MEC', row, () => { amount = v; pills.forEach((p) => p.classList.toggle('on', p === b)); }, 'cp-pill'); return b; });
    pills[0].classList.add('on');
    const msg = el('input', 'cp-input cp-chain-msg', null, box); msg.maxLength = 60; msg.placeholder = '留一句话给艺术家（可留空，会公开记在链上）';
    const go = btn('支持这件作品', box, null, 'cp-btn cp-primary');
    const out = el('div', '', null, box);
    const st = el('p', 'cp-status', '', box);
    const roles = (this.cfg.splitRoles || []).map((r, i) => `${ROLE[r] || r} ${(this.cfg.splitBps[i] / 100)}%`).join(' · ');
    const api = {
      show: async (entry) => {
        this._supportKey = entry && this.hasSplit(entry.key) ? entry.key : null;
        box.hidden = !this._supportKey; out.replaceChildren(); st.textContent = '';
        if (!this._supportKey) return;
        rule.textContent = `用测试网 MEC 支持《${entry.short}》。付款当场由合约分给：${roles}。`;
        stats.textContent = '正在读取链上记录…';
        const key = this._supportKey;
        try {
          const E = await this.lib(); const s = await this.splitInfo(key);
          if (key === this._supportKey) stats.textContent = `链上已有 ${s.count} 次支持，累计 ${E.formatEther(s.total)} MEC。`;
        } catch { if (key === this._supportKey) stats.textContent = '暂时读不到链上记录。'; }
      },
    };
    go.addEventListener('click', async () => {
      const key = this._supportKey; if (!key) return;
      go.disabled = true; out.replaceChildren(); st.textContent = '';
      try {
        const E = await this.lib();
        const prev = await this.splitInfo(key).then((x) => x.count).catch(() => -1n);
        const sp = await this.contract('PatronageSplitter', await this.signer());
        st.textContent = '请在钱包里确认。';
        const tx = await sp.support(key, msg.value.trim().slice(0, 60), { value: E.parseEther(amount) });
        st.textContent = '已发送，等待 ME Network 确认…';
        const r = await tx.wait();
        const logs = r.logs.map((l) => { try { return sp.interface.parseLog(l); } catch { return null; } }).filter((x) => x && (x.name === 'Paid' || x.name === 'Owed'));
        const parts = logs.map((x, i) => `${ROLE[this.cfg.splitRoles[i]] || '收款人'} ${E.formatEther(x.args.amount)}`).join(' + ');
        st.textContent = `谢谢你的支持！${amount} MEC 已当场分账：${parts} MEC。`;
        this.txLine(out, '交易', r.hash);
        msg.value = '';
        const s = await fresh(() => this.splitInfo(key, r.blockNumber), (x) => prev < 0n || x.count > prev);
        if (s) stats.textContent = `链上已有 ${s.count} 次支持，累计 ${E.formatEther(s.total)} MEC。`;
      } catch (e) { st.textContent = friendly(e); }
      finally { go.disabled = false; }
    });
    return api;
  }

  // ── 存证（愿望 kind=1，AI 回答 kind=2）────────────────
  async verify(text, blockTag = 'latest') {
    const E = await this.lib(); const h = E.keccak256(E.toUtf8Bytes(text));
    const [found, rec] = await (await this.contract('ProvenanceRegistry')).verify(h, { blockTag });
    return { hash: h, found, at: found ? new Date(Number(rec.anchoredAt) * 1000) : null, ref: found ? rec.ref : '' };
  }
  mountAnchor(parent, text, kind, ref = '', label = '上链存证') {
    const wrap = el('span', 'cp-chain-anchor', null, parent);
    const b = btn(label, wrap, null, 'cp-pill');
    const st = el('span', 'cp-fine', '', wrap);
    const done = (v) => {
      b.hidden = true; st.replaceChildren();
      st.append(v && v.found ? '✓ 已在 ME Network 存证 ' + v.at.toLocaleString() + (v.ref ? ' · ' + v.ref : '') : '✓ 交易已确认，存证记录稍后可查');
    };
    b.addEventListener('click', async () => {
      b.disabled = true; st.textContent = ' 检查中…';
      try {
        const v = await this.verify(text);
        if (v.found) { done(v); return; }
        const reg = await this.contract('ProvenanceRegistry', await this.signer());
        st.textContent = ' 请在钱包里确认…';
        const tx = await reg.anchor(v.hash, kind, String(ref).slice(0, 96));
        st.textContent = ' 等待确认…';
        const r = await tx.wait();
        done(await fresh(() => this.verify(text, r.blockNumber), (x) => x.found));
        const a = el('a', '', ' 交易 ' + short(r.hash), st); a.href = this.txUrl(r.hash); a.target = '_blank'; a.rel = 'noopener';
      } catch (e) { st.textContent = ' ' + friendly(e); b.disabled = false; }
    });
    return wrap;
  }
}

// ── 挂到参观随身册上 ────────────────────────────────────
// 包一层 Companion 的几个方法：随身册搭好框架后放钱包条、作品「支持艺术家」、纪念卡「上链」，
// 真 AI 回答和寄出的愿望旁边放「存证」按钮。都只是往已有的界面里加元素。
function install() {
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = 'css/chain.css'; document.head.append(link);
  const chain = new ManorChain();
  const P = Companion.prototype;
  const wrap = (name, after) => {
    const orig = P[name];
    P[name] = function (...args) {
      const r = orig.apply(this, args);
      const run = (v) => { try { after.call(this, v, args); } catch (e) { console.warn('ME Network', name, e); } return v; };
      return r && typeof r.then === 'function' ? r.then(run) : run(r);
    };
  };
  // 海外演示站（Hugging Face）：愿望收件服务（WorkBuddy 云数据库）不接受这个域名的跨域请求。
  // 这里改成「只在本机漂流」：寄出的愿望不进公开列表，但可以把指纹存证到 ME Network。页面上照实说明。
  const localWishes = /\.hf\.space$/.test(location.hostname);
  if (localWishes) {
    const rows = [];
    const q = { select() { return q; }, eq() { return q; }, order() { return q; }, limit: async () => ({ data: rows.slice() }), insert: async (r) => { rows.unshift(r); return { error: null }; } };
    P.cloud = function () { return (this._cloud = this._cloud || { database: { from: () => q } }); };
    wrap('loadPublic', function () { if (!this.publicLetters.length) this.pubStatus.textContent = '这个海外演示站连不上愿望收件服务，河上是灵感示例。你寄出的愿望只在这台设备上漂流，可以把它的指纹存证到 ME Network。'; });
  }
  wrap('build', function () {
    this.chain = chain;
    const head = this.root.querySelector('.cp-head');
    const slot = el('div', 'cp-chain-slot'); head.after(slot); chain.mountBar(slot);
    const acts = this.views.get('story').querySelector('.cp-stage .cp-actions');
    const storySlot = el('div', 'cp-chain-slot-story'); acts.after(storySlot);
    this.chainSupport = chain.mountSupport(storySlot);
    chain.mountKeepsake(this.views.get('keepsake').querySelector('.cp-card-preview'),
      () => ({ key: this.cardKey, canvas: this.ready ? this.canvas : null, note: this.note(this.cardKey).note }));
  });
  wrap('renderStory', function () { this.chainSupport?.show(this.entry(this.current)); });
  // 真 AI 的回答可以存证（记下模型名）；离线讲解只是馆方资料，不存证
  wrap('addMsg', function (p, [m]) { if (p && m && m.role === 'assistant' && !m.offline && m.model) chain.mountAnchor(p, m.content, 2, m.model, '把这段回答存证上链'); });
  wrap('wishSent', function () {
    if (!this.pending) return;
    if (localWishes) {
      this.pubStatus.textContent = '你的愿望正在你这里的河上漂流（演示站不会把它寄进公开列表）。';
      const p = this.wishDone.querySelector('p'); if (p) p.textContent = '这个海外演示站不会把愿望寄进公开列表，它只在你这台设备上漂流。你可以把它的指纹存证到 ME Network：原文不上链，只证明这封愿望在这一刻存在过。';
    }
    chain.mountAnchor(this.wishDone, this.pending.content, 1, '', '把这封愿望存证上链 · ME Network');
  });
  window.__manorChain = chain;
}
if (chainEnabled && typeof document !== 'undefined') install();
