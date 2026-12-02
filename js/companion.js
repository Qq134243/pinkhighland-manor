// 参观随身册：藏馆手册 · AI 管家 · 纪念卡 · 愿望来信（借鉴 PinkHighland 云展厅的同名板块，按庄园的藏品改写）。
// 打开时暂停 3D 参观（主画面不再渲染），四个板块共用一个 WebGL 画布：手册里转 3D 藏品、愿望来信里的河，都画在它上面。
// - AI 管家：问题发给本站服务器 /api/butler（魔搭 API-Inference；令牌只在服务器）。没有服务器或没配令牌时，
//   改用“离线讲解”：只引用馆方资料回答，不编造。
// - 纪念卡：沿用云展厅的 card-v2 版式原图，只把藏品影像、名字、手记、署名填进预留位。
// - 愿望来信：和云展厅共用同一个公开愿望列表（WorkBuddy 云数据库 ph_wish_letters，匿名可读、可投递）。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STOPS, FOUNDER } from './content.js';
import { metaRows, FLOOR_NAME } from './ui.js';
import { pt } from './orient.js';
import { WishRiver } from './wishriver.js';

const ORDER = ['ext', 'f1', 'stair', 'f2', 'f3', 'b1'];
const TABS = [['story', '藏馆手册', 'Handbook'], ['chat', 'AI 管家', 'The Butler'], ['keepsake', '纪念卡', 'Keepsake'], ['wish', '愿望来信', 'Letters of Wishes']];
const LOCAL_NOTES = [
  (t) => '观展手记｜在《' + t + '》前，脚步轻下来。让目光沿着轮廓缓缓游走，把这一刻的宁静，折进今天的书页。',
  (t) => '观展手记｜与《' + t + '》相遇，像在一页未读完的诗里停留。光影无声，而细看的片刻，已有回响。',
  (t) => '观展手记｜把匆忙留在《' + t + '》之外。眼前的一次凝视，是写给日常的温柔旁注，也是今天悄悄收藏的一束光。',
  (t) => '观展手记｜《' + t + '》让这一刻有了形状。不急着给美一个答案，只把目光停过的地方，留作心里的书签。',
];
const LOOK = {
  work: '先看器物与它的 1:1 手稿怎样对应：线稿里的弧度，落到实物上变成了哪一道反光。',
  art: '先退后一步看整体的明暗，再走近看笔触；这是复制品，看构图与色调最有收获。',
  object: '绕着它走半圈：从侧面看结构怎样交接，正面看装饰，背光处看轮廓。',
  intro: '先看整体的排列，再挑一件最小的东西细看它的做工。',
};
const OUT_OF_SCOPE = /(天气|气温|股票|基金|投资|理财|彩票|编程|代码|写程序|服务器|数据库|医疗|看病|症状|药物|法律|律师|合同|诉讼|做饭|菜谱|外卖|减肥|健身|旅游攻略|订票|酒店|恋爱|情感咨询|星座|讲笑话|写作业|数学题|新闻|时政|政治)/;
const WISH_EXAMPLES = [
  '想把梦里的花园，做成一盏玻璃灯。', '想把奶奶的手写信，留在一件作品里。', '想用 AI，把反复梦见的地方画出来。',
  '想参加一场不必擅长任何事的手作。', '想找一个地方，安静地说说最近的心情。', '想认识几个，愿意一起认真感受美的人。',
];
const SERVICES = [
  ['艺术创作与定制', '把你心里的画面、故事或记忆，转化为不同类型、材质的艺术作品。我们会一起讨论创作方向，寻找适合的表达方式。'],
  ['手作体验', '不必先有经验，跟随创作者接触材料、尝试制作，享受亲手完成一件作品的过程。'],
  ['情绪关照', '当你想说说心事，或只是需要放慢脚步，我们希望提供一个可以交流、倾听和表达感受的空间。'],
  ['疗愈沙龙与艺术交流', '围绕艺术、生活美学与身心放松，参与主题沙龙，认识可以分享感受、交换灵感的朋友。'],
  ['AI 创作活动', '和我们一起尝试 AI 绘画、影像及其他创作方式，让脑海中模糊的想象，逐渐变得看得见。'],
  ['时尚穿搭妆造', '围绕个人形象服饰搭配、妆造打造来改变个人气质形象，欢迎想提高衣着妆造审美的朋友。'],
  ['户外探索', '徒步、攀岩、溯溪，让身体在大自然的世界中遨游，感受天地的灵气吧。'],
  ['社交家宴', '我们的家宴活动欢迎E人和I人一起参加，你可以吃完饭静静看放映的影片、也可以弹弹吉他和大家一起烧烤。'],
];

function el(tag, cls, text, parent) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = text;
  if (parent) parent.append(n);
  return n;
}
function btn(text, parent, fn, cls = 'cp-btn') { const b = el('button', cls, text, parent); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
const limit = (v, n) => Array.from(String(v || '')).slice(0, n).join('');
const plain = (s) => String(s || '').replace(/[《》]/g, '');
function uuid() {
  const c = window.crypto;
  if (c && typeof c.randomUUID === 'function') { try { return c.randomUUID(); } catch { /* 落到下方 */ } }
  const b = new Uint8Array(16); if (c && c.getRandomValues) c.getRandomValues(b); else for (let k = 0; k < 16; k++) b[k] = Math.random() * 256 | 0;
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export class Companion {
  constructor({ ui, getModels, goto, onOpen, onClose }) {
    Object.assign(this, { ui, getModels, goto, onOpen, onClose });
    this.isOpen = false; this.tab = 'story'; this.built = false;
    this.sessions = new Map(); this.notes = new Map(); this.shots = new Map(); this.badImg = new Set();
    this.butlerOnline = null; this.busy = false; this.lastAsk = 0;
    this.root = document.getElementById('companion');
    this.root.addEventListener('click', (e) => { if (e.target === this.root) this.close(); });
    for (const b of document.querySelectorAll('[data-cp]')) b.addEventListener('click', () => this.open(b.dataset.cp));
    this.loop = this.loop.bind(this);
  }

  // ── 数据：从图录的唯一藏品表生成
  entries() {
    if (this._entries) return this._entries;
    const sc = this.getModels()?.scenes || {};
    const list = (this.ui.unique || []).filter((it) => it.data && it.data.title);
    list.sort((a, b) => ORDER.indexOf(a.zone) - ORDER.indexOf(b.zone));
    this._entries = list.map((it) => {
      const d = it.data;
      const scene = it.key === 'CLOCK' ? null : (it.model3d && sc[it.model3d]) ? it.model3d : sc[it.key] ? it.key : sc['X-' + it.key] ? 'X-' + it.key : null;
      return {
        key: it.key, it, type: it.type, zone: it.zone, floor: FLOOR_NAME[it.zone] || '', d,
        title: d.title + (d.zh ? ' · ' + d.zh : ''), short: plain(d.title), en: d.en || (it.type === 'art' ? d.title : ''),
        kind: d.kind || (it.type === 'art' ? '公共领域藏画 · 复制品' : ''), text: d.text || '',
        img: it.type === 'work' || it.type === 'art' ? `assets/works/${it.key}.webp` : null, scene,
      };
    });
    return this._entries;
  }
  entry(key) { return this.entries().find((e) => e.key === key) || null; }
  // 藏馆手册 / 纪念卡只收“藏品”：有照片的作品与藏画全部保留；3D 只留古董和机械藏品；
  // 工坊、工具、展览说明、家徽、陈设家具、显示不了影像的都不放
  inCollection(e) {
    if (!e || !(e.img || e.scene)) return false;
    if (e.type === 'intro' || /^crest/.test(e.key) || e.zone === 'b1' || e.zone === 'shaft') return false;
    if (e.type === 'work' || e.type === 'art') return !!e.img && !this.badImg.has(e.key);
    return e.type === 'object' && !!e.scene && /古董|机械藏品/.test(e.kind);
  }
  collection() { return this.entries().filter((e) => this.inCollection(e)); }
  catalogue() { return this.entries().map((e) => `${e.short}·${e.floor}·${e.kind}`).join('；'); }

  // ── 打开 / 关闭
  open(tab = this.tab, key) {
    if (!this.ui.unique) return; // 还没加载好
    if (!this.built) this.build();
    if (key && this.entry(key)) { this.current = key; if (this.inCollection(this.entry(key))) this.cardKey = key; }
    if (!this.isOpen) {
      this.isOpen = true; this.root.classList.add('open'); this.root.setAttribute('aria-hidden', 'false');
      if (document.pointerLockElement) document.exitPointerLock();
      this.onOpen && this.onOpen();
      this.last = performance.now(); this.raf = requestAnimationFrame(this.loop);
    }
    this.switchTab(tab, true);
  }
  close() {
    if (!this.isOpen) return;
    this.isOpen = false; this.root.classList.remove('open'); this.root.setAttribute('aria-hidden', 'true');
    cancelAnimationFrame(this.raf); this.river?.unmount();
    this.abort?.abort();
    this.onClose && this.onClose();
  }
  switchTab(tab, force) {
    if (tab === this.tab && !force) return;
    if (this.tab === 'wish' && tab !== 'wish') this.river?.unmount();
    this.tab = tab;
    for (const [k, t] of this.tabs) { const on = k === tab; t.classList.toggle('on', on); t.setAttribute('aria-selected', String(on)); this.views.get(k).hidden = !on; }
    this.views.get(tab).scrollTop = 0;
    if (tab === 'story') this.renderStory();
    if (tab === 'chat') this.renderChat();
    if (tab === 'keepsake') this.renderKeepsake();
    if (tab === 'wish') this.renderWish();
  }

  // 共用的 WebGL 画布（手册 3D 观看、纪念卡静像、愿望来信的河）
  gl() {
    if (this._gl) return this._gl;
    const r = this._gl = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.domElement.className = 'cp-gl';
    this.env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    return r;
  }
  loop(now) {
    if (!this.isOpen) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.tab === 'story' && this.viewer) this.drawViewer(dt);
    if (this.tab === 'story' && !this.viewer && this.fitImg && this.media.classList.contains('isimg')) { const k = this.stKind.parentElement.clientHeight; if (k !== this._fitH) { this._fitH = k; this.fitImg(); } }
    if (this.tab === 'wish' && this.river && this.riverOn) this.river.render(dt);
  }

  // ── 框架
  build() {
    this.built = true;
    const sheet = el('div', 'cp-sheet', null, this.root);
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'cp-title');
    el('div', 'cp-frame', null, sheet).setAttribute('aria-hidden', 'true');
    const head = el('header', 'cp-head', null, sheet);
    const ht = el('div', '', null, head);
    el('p', 'cp-eyebrow', 'PinkHighland · Visitor Companion', ht);
    el('h2', '', '把喜欢的细节，留在心里', ht).id = 'cp-title';
    el('p', 'cp-sub', '藏馆手册、AI 管家、一张属于你的纪念卡，和一条载着愿望的河。', ht);
    btn('关闭 ×', head, () => this.close(), 'cp-close');
    const tabs = el('nav', 'cp-tabs', null, sheet); tabs.setAttribute('role', 'tablist');
    this.tabs = new Map(); this.views = new Map();
    TABS.forEach(([k, zh, en], i) => {
      const t = btn('', tabs, () => this.switchTab(k), 'cp-tab'); t.setAttribute('role', 'tab');
      el('i', '', ['I', 'II', 'III', 'IV'][i], t); el('b', '', zh, t); el('small', '', en, t);
      this.tabs.set(k, t);
      const v = el('section', 'cp-view cp-v-' + k, null, sheet); v.setAttribute('role', 'tabpanel'); v.hidden = true; this.views.set(k, v);
    });
    this.buildStory(); this.buildChat(); this.buildKeepsake(); this.buildWish();
    sheet.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); this.close(); } });
  }

  // ════════ 藏馆手册 ════════
  buildStory() {
    const v = this.views.get('story');
    const lay = el('div', 'cp-story', null, v);
    const side = el('aside', 'cp-index', null, lay);
    const sh = el('div', 'cp-index-head', null, side);
    el('h3', '', '馆藏目录', sh); this.countChip = el('span', 'cp-chip', '', sh);
    this.search = el('input', 'cp-input cp-search', null, side); this.search.type = 'search'; this.search.placeholder = '找一件藏品：拆信刀、项链、圣杯…';
    this.search.addEventListener('input', () => this.renderIndex());
    this.index = el('div', 'cp-index-list', null, side);
    this.index.addEventListener('click', (e) => { const li = e.target.closest('[data-key]'); if (li) { this.current = li.dataset.key; this.renderStory(); } });
    const main = el('article', 'cp-stage', null, lay);
    this.stKind = el('p', 'cp-kind', '', main);
    this.stTitle = el('h3', 'cp-title', '', main);
    this.stEn = el('p', 'cp-en', '', main);
    this.media = el('div', 'cp-media', null, main);
    this.stHint = el('p', 'cp-fine', '', main);
    const acts = el('div', 'cp-actions', null, main);
    btn('带我去看', acts, () => { const e = this.entry(this.current); if (e) { this.close(); this.goto(e.it); } }, 'cp-btn cp-primary');
    btn('问问 AI 管家', acts, () => this.switchTab('chat'));
    btn('写一张纪念卡', acts, () => { const e = this.entry(this.current); if (this.inCollection(e)) this.cardKey = e.key; this.switchTab('keepsake'); });
    this.stText = el('p', 'cp-text', '', main);
    this.stMeta = el('dl', 'cp-meta', null, main);
    this.stLook = el('p', 'cp-look', '', main);
  }
  renderIndex() {
    const q = (this.search.value || '').trim();
    const list = this.collection().filter((e) => !q || (e.title + e.en + e.kind + e.floor).toLowerCase().includes(q.toLowerCase()));
    this.countChip.textContent = this.collection().length + ' 件';
    let html = '';
    for (const z of ORDER) {
      const g = list.filter((e) => e.zone === z); if (!g.length) continue;
      html += `<h4>${FLOOR_NAME[z]}</h4>`;
      html += g.map((e) => `<button type="button" data-key="${e.key}" class="${e.key === this.current ? 'on' : ''}">${e.img ? `<img loading="lazy" src="${e.img}" alt="">` : `<i class="${e.scene ? 'd3' : ''}">${e.scene ? '3D' : '◆'}</i>`}<span><b></b><small></small></span></button>`).join('');
    }
    this.index.innerHTML = html || '<p class="cp-fine">没有找到。换个词试试。</p>';
    for (const b of this.index.querySelectorAll('[data-key]')) {
      const e = this.entry(b.dataset.key); b.querySelector('b').textContent = e.title; b.querySelector('small').textContent = e.kind;
      const im = b.querySelector('img'); if (im) im.onerror = () => { this.badImg.add(e.key); b.remove(); this.countChip.textContent = this.collection().length + ' 件'; };
    }
  }
  renderStory() {
    const col = this.collection();
    if (!this.inCollection(this.entry(this.current))) this.current = (col.find((e) => e.scene) || col[0])?.key;
    this.renderIndex();
    const e = this.entry(this.current); if (!e) return;
    this.index.querySelector(`[data-key="${CSS.escape(e.key)}"]`)?.scrollIntoView({ block: 'nearest' });
    this.stKind.parentElement.scrollTop = 0; // 换一件就回到顶上，标题和图先完整露出来
    this.stKind.textContent = e.floor + (e.kind ? ' · ' + e.kind : '');
    this.stTitle.textContent = e.title; this.stEn.textContent = e.en;
    this.stText.textContent = e.text;
    this.stMeta.innerHTML = ''; for (const [a, b] of metaRows(e.it)) { el('dt', '', a, this.stMeta); el('dd', '', b, this.stMeta); }
    this.stLook.textContent = '怎么看 · ' + (LOOK[e.type] || LOOK.object);
    this.media.replaceChildren(); this.viewer = null;
    this.media.classList.remove('isimg');
    if (e.scene) {
      this.media.classList.add('is3d');
      this.media.append(this.gl().domElement);
      this.startViewer(this.getModels().scenes[e.scene]);
      this.stHint.textContent = '拖动旋转 · 滚轮或双指缩放 · 这是 3D 模型，不是实物照片';
    } else if (e.img) {
      this.media.classList.remove('is3d'); this.media.classList.add('isimg');
      const img = el('img', '', null, this.media); img.src = e.img; img.alt = e.title;
      img.onerror = () => { this.badImg.add(e.key); this.renderStory(); }; // 显示不了的就不出现
      this.fitImg = () => { // 按标题下面剩下的高度定图片最大高度：整张图不用滚动就能看全
        const st = this.stKind.parentElement, room = st.clientHeight - this.media.offsetTop - 30;
        img.style.maxHeight = Math.max(140, Math.min(680, room)) + 'px';
      };
      this.fitImg(); img.addEventListener('load', this.fitImg);
      this.stHint.textContent = e.type === 'art' ? '公共领域藏画的复制品，作为参照陈列' : '作品照片';
    } else {
      this.media.classList.remove('is3d');
      el('div', 'cp-noimg', '这件陈设没有单独的影像，请到现场去看。', this.media);
      this.stHint.textContent = '';
    }
  }
  startViewer(src) {
    const scene = new THREE.Scene(); scene.environment = this.env; scene.environmentIntensity = 0.9;
    const l = new THREE.DirectionalLight(0xfff0dd, 2.2); l.position.set(2, 3, 2.5);
    scene.add(l, new THREE.HemisphereLight(0xffe8cc, 0x302018, 0.8));
    const obj = src.clone(true), box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
    obj.position.sub(box.getCenter(new THREE.Vector3()));
    const R = Math.max(size.x, size.y, size.z), pivot = new THREE.Group(); pivot.add(obj); scene.add(pivot);
    const v = this.viewer = { scene, cam: new THREE.PerspectiveCamera(32, 1, R * 0.02, R * 20), R, dist: R * 2.1, yaw: 0.5, pitch: 0.18, auto: true, drag: null };
    const cv = this.gl().domElement;
    if (!this._viewerEvents) {
      this._viewerEvents = true;
      cv.addEventListener('pointerdown', (e) => { if (this.tab !== 'story' || !this.viewer) return; this.viewer.drag = pt(e); this.viewer.auto = false; cv.setPointerCapture?.(e.pointerId); });
      cv.addEventListener('pointermove', (e) => { const w = this.viewer; if (this.tab !== 'story' || !w || !w.drag) return; const [x, y] = pt(e); w.yaw += (x - w.drag[0]) * 0.01; w.pitch = Math.max(-1.2, Math.min(1.2, w.pitch + (y - w.drag[1]) * 0.01)); w.drag = [x, y]; });
      cv.addEventListener('pointerup', () => { if (this.viewer) this.viewer.drag = null; });
      cv.addEventListener('wheel', (e) => { const w = this.viewer; if (this.tab !== 'story' || !w) return; e.preventDefault(); w.dist = Math.max(w.R * 0.9, Math.min(w.R * 5, w.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
    }
    return v;
  }
  drawViewer(dt) {
    const v = this.viewer, r = this.gl(), cv = r.domElement, host = this.media;
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    const pr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr)) { r.setPixelRatio(pr); r.setSize(w, h, true); }
    if (v.auto) v.yaw += dt * 0.35;
    v.cam.aspect = w / h; v.cam.updateProjectionMatrix();
    v.cam.position.set(Math.sin(v.yaw) * Math.cos(v.pitch) * v.dist, Math.sin(v.pitch) * v.dist, Math.cos(v.yaw) * Math.cos(v.pitch) * v.dist); v.cam.lookAt(0, 0, 0);
    r.setClearColor(0x000000, 0); r.render(v.scene, v.cam);
  }

  // ════════ AI 管家 ════════
  buildChat() {
    const v = this.views.get('chat');
    const top = el('div', 'cp-chat-top', null, v);
    const t = el('div', '', null, top);
    el('h3', 'cp-h', '让一个问题，带你看得更近', t);
    this.chatState = el('span', 'cp-chip', '正在连接…', t);
    const pick = el('label', 'cp-field', null, top); el('span', 'cp-label', '正在讲解的藏品', pick);
    this.chatSelect = el('select', 'cp-input', null, pick);
    this.chatSelect.addEventListener('change', () => { this.current = this.chatSelect.value; this.renderChat(); });
    el('p', 'cp-notice', '管家只讲庄园、藏品与艺术。依据馆方资料和一般艺术知识回答，不检索网页；AI 的解读可能有误，藏品事实以馆方资料为准。请不要输入隐私信息。', v);
    this.log = el('div', 'cp-log', null, v); this.log.setAttribute('role', 'log'); this.log.setAttribute('aria-live', 'polite');
    const sug = el('div', 'cp-suggest', null, v);
    for (const q of ['这件东西最耐看的细节在哪里？', '它是古董吗？是照什么年代的样子做的？', '从哪个角度看它最有意思？', '它在庄园的哪一层？']) btn(q, sug, () => { this.chatInput.value = q; this.chatInput.focus(); }, 'cp-pill');
    const form = el('form', 'cp-chat-form', null, v);
    this.chatInput = el('textarea', 'cp-input', null, form); this.chatInput.rows = 2; this.chatInput.maxLength = 600; this.chatInput.placeholder = '关于这件藏品，你想多知道什么？（⌘ / Ctrl + Enter 发送）';
    this.chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); this.ask(); } });
    const a = el('div', 'cp-actions', null, form);
    this.sendBtn = btn('发送', a, null, 'cp-btn cp-primary'); this.sendBtn.type = 'submit';
    btn('清空这件的对话', a, () => { this.session(this.current).length = 0; this.renderLog(); }, 'cp-btn cp-quiet');
    this.chatStatus = el('p', 'cp-status', '', v); this.chatStatus.setAttribute('aria-live', 'polite');
    form.addEventListener('submit', (e) => { e.preventDefault(); this.ask(); });
  }
  session(key) { if (!this.sessions.has(key)) this.sessions.set(key, []); return this.sessions.get(key); }
  async checkButler() {
    if (this.butlerOnline !== null) return this.butlerOnline;
    try { const r = await fetch('api/butler', { cache: 'no-store' }); this.butlerOnline = r.ok && (await r.json()).online === true; }
    catch { this.butlerOnline = false; }
    return this.butlerOnline;
  }
  renderChat() {
    const es = this.entries().filter((e) => e.type !== 'intro' && !/^crest/.test(e.key));
    if (!es.find((e) => e.key === this.current)) this.current = (this.collection()[0] || es[0])?.key;
    if (!this.current) this.current = es[0]?.key;
    if (this.chatSelect.options.length !== es.length) {
      this.chatSelect.replaceChildren();
      for (const z of ORDER) {
        const g = es.filter((e) => e.zone === z); if (!g.length) continue;
        const og = el('optgroup', null, null, this.chatSelect); og.label = FLOOR_NAME[z];
        for (const e of g) { const o = el('option', null, e.title, og); o.value = e.key; }
      }
    }
    this.chatSelect.value = this.current;
    this.renderLog();
    this.checkButler().then((on) => {
      this.chatState.textContent = on ? 'AI 在线 · 魔搭大模型' : '离线讲解 · 只引用馆方资料';
      this.chatState.classList.toggle('off', !on);
    });
  }
  renderLog() {
    const e = this.entry(this.current), msgs = this.session(this.current);
    this.log.replaceChildren();
    if (!msgs.length) {
      const p = el('div', 'cp-msg cp-butler', null, this.log);
      el('small', '', '管家', p);
      el('p', '', `晚上好。这是${e ? e.floor + '的《' + e.short + '》' : '庄园的藏品'}。你可以问我它的样式、做工、该怎么看，或者它在哪一层。`, p);
    }
    for (const m of msgs) this.addMsg(m);
    this.log.scrollTop = this.log.scrollHeight;
  }
  addMsg(m) {
    const p = el('div', 'cp-msg ' + (m.role === 'user' ? 'cp-user' : 'cp-butler'), null, this.log);
    el('small', '', m.role === 'user' ? '你' : m.offline ? '管家 · 离线讲解' : '管家', p);
    el('p', '', m.content, p);
    if (m.goto) btn('带我去看《' + this.entry(m.goto)?.short + '》', p, () => { const e = this.entry(m.goto); if (e) { this.close(); this.goto(e.it); } }, 'cp-pill');
    this.log.scrollTop = this.log.scrollHeight;
    return p;
  }
  itemFacts(e) { return { id: e.key, title: e.title, en: e.en, kind: e.kind, floor: e.floor, text: e.text, by: e.type === 'work' ? (e.d.by || FOUNDER) : e.d.by || '', year: e.d.year || '', at: e.d.at || '', source: e.type === 'art' ? '公共领域藏画复制品' : e.type === 'work' ? '创始人作品' : '庄园陈设' }; }
  async ask() {
    const q = this.chatInput.value.trim(), e = this.entry(this.current);
    if (!q || !e) { this.chatStatus.textContent = '先写下一个问题。'; return; }
    if (this.busy) return;
    if (performance.now() - this.lastAsk < 2500) { this.chatStatus.textContent = '慢一点，两次提问请间隔几秒。'; return; }
    this.lastAsk = performance.now();
    const msgs = this.session(e.key), history = msgs.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    const um = { role: 'user', content: q }; msgs.push(um); this.addMsg(um); this.chatInput.value = '';
    this.busy = true; this.sendBtn.disabled = true; this.chatStatus.textContent = '管家正在想…';
    const pending = el('div', 'cp-msg cp-butler cp-wait', null, this.log); el('small', '', '管家', pending); el('p', '', '……', pending);
    let reply = null;
    if (!OUT_OF_SCOPE.test(q) && await this.checkButler()) {
      try {
        this.abort = new AbortController(); const tm = setTimeout(() => this.abort.abort(), 55000);
        const r = await fetch('api/butler', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: this.abort.signal,
          body: JSON.stringify({ mode: 'chat', item: this.itemFacts(e), catalogue: this.catalogue(), history, question: q }) });
        clearTimeout(tm);
        const j = await r.json().catch(() => ({}));
        if (j.ok && j.text) reply = { role: 'assistant', content: j.text, model: j.model || '' };
        else if (r.status === 429) this.chatStatus.textContent = '提问太快了，稍等几秒再问。';
      } catch { /* 走离线 */ }
    }
    if (!reply) reply = this.localAnswer(q, e);
    pending.remove(); msgs.push(reply); this.addMsg(reply);
    this.busy = false; this.sendBtn.disabled = false;
    if (this.chatStatus.textContent === '管家正在想…') this.chatStatus.textContent = reply.offline ? '现在是离线讲解：只按馆方资料回答。' : '';
  }
  // 离线讲解：只用馆方资料拼答案，不编造
  localAnswer(q, cur) {
    const off = (content, extra = {}) => ({ role: 'assistant', content, offline: true, ...extra });
    if (OUT_OF_SCOPE.test(q)) return off('这超出了我能讲解的范围。我可以陪你细看庄园里的藏品，或者告诉你某件东西在哪一层。');
    // 问题里提到了别的藏品？按名字的最长公共片段找
    // 常见的泛称（古董、藏品、黄铜…）不算点名
    const STOP = /^(古董|古籍|藏品|作品|手稿|陈设|黄铜|镀金|这件|那件|什么|哪里|一楼|二楼|三楼|大厅|庄园|拆信|木柄|石雕|瓷器|雕塑|地下|室内|欧洲|英式|落地)$/;
    let best = null, bestLen = 1;
    for (const e of this.entries()) {
      const t = e.short.replace(/\s/g, '');
      for (let i = 0; i < t.length; i++) for (let j = i + bestLen + 1; j <= t.length; j++) {
        const piece = t.slice(i, j);
        if (!q.includes(piece)) break;
        if (!STOP.test(piece)) { best = e; bestLen = j - i; }
      }
    }
    const e = best && bestLen >= 2 ? best : cur;
    if (/在哪|哪里|哪儿|怎么去|几楼|哪一层|位置/.test(q)) return off(`《${e.short}》在${e.floor}。点下面的按钮，我带你走过去。`, { goto: e.key });
    if (/古董|真品|真的|年代|多少年|几百年/.test(q)) {
      if (e.type === 'art') return off(`《${e.short}》是公共领域藏画的复制品，原作${e.d.by ? '出自 ' + e.d.by : ''}${e.d.year ? '，' + e.d.year + ' 年' : ''}${e.d.at ? '，现藏' + e.d.at : ''}。挂在这里作为参照陈列，不是本馆藏品。`);
      if (e.type === 'work') return off(`《${e.short}》是创始人 ${FOUNDER} 的作品${e.d.year ? '（' + e.d.year + '）' : ''}。${e.text}`);
      if (/古董|藏品/.test(e.kind)) return off(`《${e.short}》是${e.floor}的${e.kind.replace(/\s/g, '')}。馆方资料是这样写的：${e.text} 资料里没有写它的年代和来历，我不替它编。`);
      return off(`《${e.short}》是庄园里照样式新做的陈设，不是古董。馆方资料是这样写的：${e.text}`);
    }
    if (/细节|怎么看|角度|耐看|欣赏/.test(q)) return off(`看《${e.short}》，${LOOK[e.type] || LOOK.object} 馆方资料里提到：${e.text}`);
    return off(`关于《${e.short}》（${e.floor}${e.kind ? ' · ' + e.kind : ''}），馆方资料是这样写的：${e.text}${e.type === 'work' ? ' 作者是 ' + FOUNDER + '。' : ''}`);
  }

  // ════════ 纪念卡 ════════
  buildKeepsake() {
    const v = this.views.get('keepsake');
    el('h3', 'cp-h', '为今天的相遇，写一页观展手记', v);
    const lay = el('div', 'cp-card', null, v);
    const ed = el('div', 'cp-card-editor', null, lay);
    const pick = el('label', 'cp-field', null, ed); el('span', 'cp-label', '选一件藏品', pick);
    this.cardSelect = el('select', 'cp-input', null, pick);
    this.cardSelect.addEventListener('change', () => { this.cardKey = this.cardSelect.value; this.fillNote(); this.drawCard(); });
    const nl = el('label', 'cp-field', null, ed); el('span', 'cp-label', '你的名字（可留空）', nl);
    this.cardName = el('input', 'cp-input', null, nl); this.cardName.maxLength = 20; this.cardName.placeholder = '留空则署名「一位观展者」';
    const tl = el('label', 'cp-field', null, ed); const lab = el('span', 'cp-label', '观展手记 · 可自由编辑', tl); this.noteCount = el('em', '', '', lab);
    this.cardNote = el('textarea', 'cp-input', null, tl); this.cardNote.rows = 4; this.cardNote.maxLength = 100;
    for (const [inp, k] of [[this.cardName, 'name'], [this.cardNote, 'note']]) inp.addEventListener('input', () => { this.note(this.cardKey)[k] = inp.value; this.noteCount.textContent = this.cardNote.value.length + ' / 100'; this.scheduleCard(); });
    const a = el('div', 'cp-actions', null, ed);
    this.polishBtn = btn('请管家润色', a, () => this.polish());
    btn('换一句本地手记', a, () => { const n = this.note(this.cardKey); n.i = (n.i + 1) % LOCAL_NOTES.length; n.note = LOCAL_NOTES[n.i](this.entry(this.cardKey).short); this.fillNote(); this.drawCard(); }, 'cp-btn cp-quiet');
    this.cardStatus = el('p', 'cp-status', '', ed); this.cardStatus.setAttribute('aria-live', 'polite');
    el('p', 'cp-notice', '沿用 PinkHighland 云展厅的纪念卡版式，把藏品影像、名字与手记填进预留位。只有点「请管家润色」时，才会把这件藏品的资料和你写的手记发给服务器上的 AI，不发送名字。刷新页面后输入会清空。', ed);
    const pv = el('div', 'cp-card-preview', null, lay);
    this.canvas = el('canvas', 'cp-canvas', null, pv); this.canvas.width = 1200; this.canvas.height = 1600;
    this.canvas.setAttribute('role', 'img');
    this.dlBtn = btn('下载纪念卡 · PNG', pv, () => this.download(), 'cp-btn cp-primary');
    el('p', 'cp-fine', '1200 × 1600 · 云展厅纪念卡版式', pv);
  }
  note(key) {
    if (!this.notes.has(key)) { const i = Math.floor(Math.random() * LOCAL_NOTES.length); this.notes.set(key, { i, note: LOCAL_NOTES[i](this.entry(key)?.short || '此刻的相遇'), name: this.cardName?.value || '' }); }
    return this.notes.get(key);
  }
  fillNote() { const n = this.note(this.cardKey); this.cardNote.value = n.note; this.noteCount.textContent = n.note.length + ' / 100'; }
  renderKeepsake() {
    const es = this.collection();
    if (!this.cardKey || !es.find((e) => e.key === this.cardKey)) this.cardKey = (es.find((e) => e.key === this.current) || es[0])?.key;
    if (this.cardSelect.options.length !== es.length) {
      this.cardSelect.replaceChildren();
      for (const z of ORDER) {
        const g = es.filter((e) => e.zone === z); if (!g.length) continue;
        const og = el('optgroup', null, null, this.cardSelect); og.label = FLOOR_NAME[z];
        for (const e of g) { const o = el('option', null, e.title, og); o.value = e.key; }
      }
    }
    this.cardSelect.value = this.cardKey;
    this.fillNote(); this.drawCard();
  }
  scheduleCard() { clearTimeout(this._cardT); this._cardT = setTimeout(() => this.drawCard(), 140); }
  template() {
    // crossOrigin：图片走 CDN 跳转（如 Hugging Face）时，画布仍可导出 PNG
    if (!this._tpl) this._tpl = new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => { this._tpl = null; res(null); }; i.src = 'assets/brand/card-v2.jpg'; });
    return this._tpl;
  }
  // 藏品影像：照片直接用；3D 藏品在共用画布上拍一张静像
  async shot(e) {
    if (this.shots.has(e.key)) return this.shots.get(e.key);
    let img = null;
    if (e.img) img = await new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = e.img; });
    else if (e.scene && this.getModels()?.scenes[e.scene]) {
      const r = this.gl(), v = this.startViewer(this.getModels().scenes[e.scene]); this.viewer = null;
      const W = 386, H = 458;
      r.setPixelRatio(1); r.setSize(W, H, false);
      v.cam.aspect = W / H; v.cam.updateProjectionMatrix();
      v.cam.position.set(Math.sin(0.6) * Math.cos(0.22) * v.dist * 0.95, Math.sin(0.22) * v.dist * 0.95, Math.cos(0.6) * Math.cos(0.22) * v.dist * 0.95); v.cam.lookAt(0, 0, 0);
      r.setClearColor(0x2a171d, 1); r.render(v.scene, v.cam); r.setClearColor(0x000000, 0);
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(r.domElement, 0, 0, W, H, 0, 0, W, H);
      img = c;
    }
    if (img) this.shots.set(e.key, img);
    return img;
  }
  async drawCard() {
    const ver = (this._cardVer = (this._cardVer || 0) + 1);
    const e = this.entry(this.cardKey), ctx = this.canvas.getContext('2d'); if (!e) return false;
    this.ready = false; this.dlBtn.disabled = true;
    const tpl = await this.template(); if (ver !== this._cardVer) return false;
    if (document.fonts?.ready) await document.fonts.ready;
    if (!tpl) { this.cardStatus.textContent = '纪念卡版式图片没有加载成功，请刷新页面再试。'; return false; }
    const img = await this.shot(e); if (ver !== this._cardVer) return false;
    const n = this.note(e.key);
    ctx.drawImage(tpl, 0, 0, 1200, 1600);
    // 版式坐标（与云展厅一致）：左下影像位 x60 y1202 193×229；右侧四条横线；标题留白 x556 y1219
    const S = { x: 60, y: 1202, w: 193, h: 229 };
    // 整张图按原比例完整放进影像位（不裁切）
    ctx.save(); ctx.beginPath(); ctx.rect(S.x, S.y, S.w, S.h); ctx.clip(); ctx.fillStyle = '#2a171d'; ctx.fillRect(S.x, S.y, S.w, S.h);
    if (img) { const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.min(S.w / iw, S.h / ih); ctx.drawImage(img, S.x + (S.w - iw * k) / 2, S.y + (S.h - ih * k) / 2, iw * k, ih * k); }
    ctx.restore();
    ctx.strokeStyle = 'rgba(226,190,132,.5)'; ctx.lineWidth = 1; ctx.strokeRect(S.x + 0.5, S.y + 0.5, S.w - 1, S.h - 1);
    ctx.textAlign = 'left'; ctx.fillStyle = '#e8c791'; ctx.font = '26px "Songti SC", "Noto Serif SC", SimSun, serif';
    ctx.fillText('《' + limit(e.short, 12) + '》', 556, 1219, 380);
    const text = limit(String(n.note || '').replace(/^观展手记[｜|：:]?\s*/, ''), 100) || '与《' + e.short + '》相遇，把这一刻的光，轻轻收进记忆。';
    ctx.fillStyle = '#f0dfc4'; ctx.font = '19px "Songti SC", "Noto Serif SC", SimSun, serif';
    const rules = [1255, 1299, 1343, 1387], widths = [700, 700, 640, 520];
    let line = '', li = 0;
    for (const ch of Array.from(text)) {
      if (li >= rules.length) break;
      if (ch === '\n' || (line && ctx.measureText(line + ch).width > widths[li])) { ctx.fillText(line, 300, rules[li]); li++; line = ch === '\n' ? '' : ch; }
      else line += ch;
    }
    if (line && li < rules.length) ctx.fillText(line, 300, rules[li]);
    ctx.fillStyle = '#2b181e'; ctx.fillRect(52, 1440, 210, 32);
    const sign = '署名 ' + limit((n.name || this.cardName.value || '一位观展者').trim() || '一位观展者', 9);
    let size = 26; ctx.fillStyle = '#e8c791';
    do { ctx.font = size + 'px "Songti SC", "Noto Serif SC", SimSun, serif'; size--; } while (ctx.measureText(sign).width > 198 && size > 16);
    ctx.fillText(sign, 55, 1463);
    this.canvas.setAttribute('aria-label', `《${e.short}》的纪念卡预览：${text}。${sign}`);
    this.ready = true; this.dlBtn.disabled = false;
    if (!img) this.cardStatus.textContent = '这件藏品的影像没能生成，卡片上的影像位先空着。';
    return true;
  }
  async polish() {
    const e = this.entry(this.cardKey); if (!e || this.busy) return;
    const n = this.note(e.key);
    this.busy = true; this.polishBtn.disabled = true; this.cardStatus.textContent = '管家正在润色…';
    let text = null;
    if (await this.checkButler()) {
      try {
        const r = await fetch('api/butler', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'polish', item: this.itemFacts(e), note: n.note }) });
        const j = await r.json().catch(() => ({})); if (j.ok && j.text) text = j.text;
      } catch { /* 离线 */ }
    }
    if (text) { n.note = limit(text.replace(/\s+/g, ''), 100); this.cardStatus.textContent = '润色好了，你可以接着改。'; }
    else { n.i = (n.i + 1) % LOCAL_NOTES.length; n.note = LOCAL_NOTES[n.i](e.short); this.cardStatus.textContent = 'AI 管家现在离线，先换了一句本地手记。'; }
    this.fillNote(); await this.drawCard();
    this.busy = false; this.polishBtn.disabled = false;
  }
  async download() {
    if (!await this.drawCard()) return;
    const e = this.entry(this.cardKey);
    const name = `PinkHighland-纪念卡-${plain(e.short).replace(/[\\/:*?"<>|\s]/g, '')}-${new Date().toISOString().slice(0, 10)}.png`;
    // 微信 / QQ 内置浏览器不支持下载：显示图片，长按保存
    if (/MicroMessenger|QQ\//i.test(navigator.userAgent || '')) {
      const layer = el('div', 'cp-save', null, this.root);
      const img = el('img', '', null, layer); img.src = this.canvas.toDataURL('image/png'); img.alt = 'PinkHighland 纪念卡';
      el('p', '', '长按图片 · 保存到相册', layer); btn('关 闭', layer, () => layer.remove());
      return;
    }
    this.canvas.toBlob((blob) => {
      if (!blob) { this.cardStatus.textContent = '图片导出失败，请换新版浏览器再试。'; return; }
      const url = URL.createObjectURL(blob), a = el('a', null, null, document.body); a.href = url; a.download = name; a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      this.cardStatus.textContent = 'PNG 已交给浏览器下载。手机上没自动保存的话，去浏览器的下载列表里找。';
    }, 'image/png');
  }

  // ════════ 愿望来信 ════════
  buildWish() {
    const v = this.views.get('wish');
    const intro = el('header', 'wr-intro', null, v);
    el('p', 'cp-eyebrow', '粉色高地事务所 · 愿望房间', intro);
    el('h3', 'wr-title', '每个愿望，都有一个房间。', intro);
    el('p', 'wr-lead', '你心里的那些想法，我们记在心里了。', intro);
    el('p', 'wr-copy', '在粉色高地事务所，我们与艺术家、创作者、时尚圈大咖、AI 创作、东西方心理解读师、音乐疗愈的朋友一起，陪你探索愿望实现的可能。', intro);
    el('p', 'wr-copy', '你可以带来一个尚未成形的艺术灵感、一段想要珍藏的记忆，或一次想亲身参与的体验。我们会与你一起梳理想法，寻找合适的创作者、材料与表达方式，把想象慢慢变成作品，也通过手作、交流和相聚，为心情留出被关照的空间。', intro);
    const drift = el('section', 'wr-drift', null, v);
    const bar = el('div', 'wr-bar', null, drift);
    el('h3', 'wr-h', '让愿望，漂进一场温柔的梦。', bar);
    el('p', 'cp-fine', '鼠标停在纸船上，或用手指按住，它就为你停下，展开那一封愿望。松开后，它会慢慢漂向远方。', bar);
    this.pauseBtn = btn('暂停漂流', bar, () => { this.river.paused = !this.river.paused; this.pauseBtn.textContent = this.river.paused ? '继续漂流' : '暂停漂流'; }, 'cp-btn cp-quiet');
    this.riverBox = el('div', 'wr-river', null, drift);
    el('span', 'wr-caption', 'R I V E R   O F   W I S H E S', this.riverBox).setAttribute('aria-hidden', 'true');
    this.pubStatus = el('p', 'cp-fine wr-pub', '', drift); this.pubStatus.setAttribute('role', 'status');
    this.retryBtn = btn('重新读取公开愿望', drift, () => this.loadPublic(true), 'cp-btn cp-quiet'); this.retryBtn.hidden = true;
    const det = el('details', 'wr-letters', null, drift); this.lettersSum = el('summary', '', '', det); this.lettersList = el('ul', '', null, det);
    const inv = el('div', 'wr-invite', null, v);
    this.openFormBtn = btn('寄出我的愿望', inv, () => { this.formBox.hidden = false; this.formBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); this.wishText.focus({ preventScroll: true }); }, 'cp-btn cp-primary');
    el('p', 'cp-fine', '可以署名公开，也可以匿名公开。发布后，愿望就会乘着纸船开始漂流。', inv);
    const svc = el('section', 'wr-section', null, v); el('h3', 'wr-h', '你的愿望，可以从这里开始。', svc);
    const grid = el('div', 'wr-services', null, svc);
    for (const [n, c] of SERVICES) { const d = el('details', 'wr-service', null, grid); el('summary', '', n, d); el('p', '', c, d); }
    const com = el('section', 'wr-section', null, v); el('h3', 'wr-h', '愿望寄出以后，会发生什么？', com);
    el('p', 'wr-copy', '发布后，你的愿望会立即出现在河上的纸船与公开愿望列表里。我们会认真阅读你的留言。如果你希望进一步聊聊，请联系管理人员。我们会一起讨论适合的创作或活动方向，并在开始前确认实现方式、时间与费用。', com);
    el('p', 'wr-copy', '有些愿望可以从一件作品开始，有些需要一次相聚，还有些值得慢慢探索。我们珍惜每一个被说出口的念头，也会坦诚告诉你，我们能如何一起往前走。', com);
    // 表单
    const fs = this.formBox = el('section', 'wr-section wr-form', null, v); fs.hidden = true;
    el('h3', 'wr-h', '把愿望写在这里。', fs);
    const form = this.wishForm = el('form', '', null, fs);
    const cl = el('label', 'cp-field', null, form); const lab = el('span', 'cp-label', '你的愿望（必填）', cl); const cnt = el('em', '', '0 / 1000', lab);
    this.wishText = el('textarea', 'cp-input', null, cl); this.wishText.rows = 5; this.wishText.maxLength = 1000; this.wishText.required = true; this.wishText.placeholder = '一个灵感、一段记忆，或一次想参与的体验……';
    this.wishText.addEventListener('input', () => { cnt.textContent = this.wishText.value.length + ' / 1000'; });
    el('p', 'cp-fine', '如需进一步沟通愿望，请联系管理人员。', form);
    const pv = el('fieldset', 'wr-privacy', null, form); el('legend', 'cp-label', '愿望的公开方式', pv);
    for (const [val, txt] of [['anonymous', '匿名公开愿望内容'], ['named', '署名公开愿望内容']]) {
      const l = el('label', 'wr-choice', null, pv); const r = el('input', '', null, l); r.type = 'radio'; r.name = 'wr-public'; r.value = val; r.checked = val === 'anonymous'; el('span', '', txt, l);
    }
    const al = el('label', 'cp-field', null, form); al.hidden = true; el('span', 'cp-label', '公开署名（必填，最多 40 字）', al);
    this.wishAuthor = el('input', 'cp-input', null, al); this.wishAuthor.maxLength = 40; this.wishAuthor.placeholder = '你的名字或昵称';
    pv.addEventListener('change', () => { const named = pv.querySelector('input[value="named"]').checked; al.hidden = !named; this.wishAuthor.required = named; });
    this.wishSubmit = btn('寄出我的愿望', form, null, 'cp-btn cp-primary'); this.wishSubmit.type = 'submit';
    this.wishStatus = el('p', 'cp-status', '', form); this.wishStatus.setAttribute('aria-live', 'polite');
    this.wishDone = el('div', 'wr-done', null, fs); this.wishDone.hidden = true;
    form.addEventListener('submit', (e) => { e.preventDefault(); this.sendWish(); });
    this.publicLetters = []; this.renderLetters([]);
    this.pubStatus.textContent = '纸船上是灵感示例。稍后会读取署名与匿名公开的愿望。';
  }
  renderWish() {
    if (!this.river) this.river = new WishRiver();
    try {
      this.river.mount(this.riverBox, this.gl()); this.riverOn = true;
    } catch (err) { this.riverOn = false; console.warn('愿望之河没有启动', err); }
    this.loadPublic();
  }
  letterLabel(x) { return x.example ? '灵感示例' : x.author_name ? '署名 · ' + x.author_name : '匿名公开愿望'; }
  renderLetters(letters) {
    this.publicLetters = letters;
    const list = letters.length ? letters : WISH_EXAMPLES.map((content) => ({ content, example: true }));
    if (!this.river) this.river = new WishRiver();
    this.river.setLetters(list.map((x) => ({ label: this.letterLabel(x), content: x.content })));
    this.lettersSum.textContent = letters.length ? `阅读公开愿望（${letters.length}）` : '阅读全部灵感示例';
    this.lettersList.replaceChildren();
    for (const x of list) { const li = el('li', '', null, this.lettersList); el('small', '', this.letterLabel(x), li); el('p', '', x.content, li); }
  }
  cloud() {
    if (this._cloud) return this._cloud;
    const C = window.WorkBuddyCloud, cfg = window.PH_PUBLIC_CONFIG;
    if (!C || typeof C.createWorkBuddyCloud !== 'function' || !cfg || !cfg.endpoint) throw new Error('cloud_unavailable');
    this._cloud = C.createWorkBuddyCloud({ endpoint: cfg.endpoint, publishableKey: cfg.publishableKey, oauthRelayBaseUrl: cfg.oauthRelayBaseUrl });
    return this._cloud;
  }
  async loadPublic(force) {
    if ((this.loadingPub || this.loadedPub) && !force) return;
    this.loadingPub = true; this.retryBtn.hidden = true;
    try {
      const r = await this.cloud().database.from('ph_wish_letters').select('id,content,author_name,created_at').eq('is_public', true).order('created_at', { ascending: false }).limit(24);
      if (r.error) throw r.error;
      const letters = (r.data || []).filter((x) => x && typeof x.content === 'string' && x.content.trim());
      this.renderLetters(letters); this.loadedPub = true;
      this.pubStatus.textContent = letters.length ? '河上漂着的是署名与匿名公开的愿望，和 PinkHighland 云展厅是同一条河。展开下面可以读全文。' : '暂时还没有公开的愿望，河上是六条灵感示例。';
    } catch {
      this.pubStatus.textContent = this.publicLetters.length ? '暂时同步不到最新的愿望，先保留现在这些。' : '暂时读不到公开愿望，河上是灵感示例。可以稍后重试。';
      this.retryBtn.hidden = false;
    } finally { this.loadingPub = false; }
  }
  async sendWish() {
    if (this.sending) return;
    const content = this.wishText.value.trim(), named = this.wishForm.querySelector('input[value="named"]').checked, author = this.wishAuthor.value.trim();
    if (!content) { this.wishStatus.textContent = '请写下你的愿望，再寄给我们。'; this.wishText.focus(); return; }
    if (named && !author) { this.wishStatus.textContent = '请填写公开署名。'; this.wishAuthor.focus(); return; }
    const letter = { content, contact: '', wants_contact: false, is_public: true, author_name: named ? author : '', approved: false };
    // 同样的内容重试时沿用同一个编号，避免重复收件
    if (!this.pending || Object.keys(letter).some((k) => this.pending[k] !== letter[k])) this.pending = { id: uuid(), ...letter };
    this.sending = true; this.wishSubmit.disabled = true; this.wishSubmit.textContent = '正在寄出…'; this.wishStatus.textContent = '正在寄出你的愿望，请稍候。';
    try {
      const r = await this.cloud().database.from('ph_wish_letters').insert({ ...this.pending });
      const code = String(r.error?.code || '').replace(/^DATABASE_/, '');
      if (r.error && code !== '23505') throw r.error;
      this.wishSent();
    } catch (err) {
      const code = String(err?.code || '').replace(/^DATABASE_/, ''), msg = String(err?.message || '');
      if (code === '23505') this.wishSent();
      else this.wishStatus.textContent = (/quota|credit|limit_exceeded/i.test(code + msg) ? '收件服务的额度暂时不足，请稍后再试。' : /42501|permission|forbidden|unauthorized/i.test(code + msg) ? '收件服务暂时无法接受投递，请稍后再试。' : '这次没能确认收件，请检查网络后再试；同样的内容会沿用同一个投递编号，不会重复收件。') + '你写下的内容还在这里。';
    } finally { this.sending = false; this.wishSubmit.disabled = false; this.wishSubmit.textContent = '寄出我的愿望'; }
  }
  wishSent() {
    const p = this.pending;
    this.renderLetters([p, ...this.publicLetters.filter((x) => x.id !== p.id)].slice(0, 24));
    this.river.launch({ label: this.letterLabel(p), content: p.content });
    this.pubStatus.textContent = '你的愿望已经公开，正在河上漂流。';
    this.wishForm.hidden = true; this.wishDone.hidden = false; this.wishDone.replaceChildren();
    el('h3', 'wr-h', '你的愿望，我们记在心里了。', this.wishDone);
    el('p', 'wr-copy', p.author_name ? '愿望已署名公开：' + p.author_name + '。它已乘着纸船加入漂流。' : '愿望已匿名公开，不会显示你的名字。它已乘着纸船加入漂流。', this.wishDone);
    const a = el('div', 'cp-actions', null, this.wishDone);
    btn('去看我的愿望纸船', a, () => this.riverBox.scrollIntoView({ behavior: 'smooth', block: 'center' }), 'cp-btn cp-primary');
    btn('再写一个愿望', a, () => { this.pending = null; this.wishForm.reset(); this.wishForm.hidden = false; this.wishDone.hidden = true; this.wishStatus.textContent = ''; this.wishText.focus(); }, 'cp-btn cp-quiet');
  }
}
