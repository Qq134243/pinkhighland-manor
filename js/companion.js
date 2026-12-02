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
const TABS = [['story', 'Handbook', 'The collection'], ['chat', 'The Butler', 'Ask a question'], ['keepsake', 'Keepsake', 'A card of your own'], ['wish', 'Letters of Wishes', 'The river']];
const LOCAL_NOTES = [
  (t) => 'Before “' + t + '”, my steps grew quiet. I let my eyes follow its outline and folded the stillness into today\'s page.',
  (t) => 'Meeting “' + t + '” felt like pausing in an unfinished poem: the light said nothing, yet something answered.',
  (t) => 'I left the hurry outside “' + t + '”. One long look, a gentle footnote to an ordinary day, a small light kept for later.',
  (t) => '“' + t + '” gave this moment a shape. No need to explain the beauty; I keep the place my eyes rested as a bookmark.',
];
const LOOK = {
  work: 'Compare the piece with its 1:1 drawing: see where a pencilled curve becomes a line of reflected light.',
  art: 'Step back for the overall light and shade, then come close for the brushwork. It is a reproduction, so composition and colour reward you most.',
  object: 'Walk half-way round it: the side shows how it is put together, the front its ornament, and against the light its silhouette.',
  intro: 'Take in the arrangement first, then choose the smallest thing and study how it was made.',
};
const OUT_OF_SCOPE = /\b(weather|forecast|temperature|stocks?|shares|crypto|bitcoin|invest\w*|lottery|coding|programm\w*|javascript|python|software|database|medical|doctor|symptoms?|diagnos\w*|legal|lawyer|lawsuit|recipes?|cooking|takeaway|diet|fitness|flights?|book (a|my) (hotel|ticket|flight)|dating|horoscope|zodiac|jokes?|homework|maths?|equation|news|politic\w*|election)\b/i;
const WISH_EXAMPLES = [
  'To turn the garden in my dreams into a glass lamp.', 'To keep my grandmother\'s handwritten letters inside a work of art.', 'To use AI to paint the place I keep dreaming of.',
  'To join a craft session where nobody has to be good at anything.', 'To find a quiet place to talk about how I have been feeling.', 'To meet a few people who take beauty as seriously as I do.',
];
const SERVICES = [
  ['Commissions & bespoke art', 'We turn a picture in your mind, a story or a memory into a work of art in the medium that suits it, and decide the direction together.'],
  ['Hands-on making', 'No experience needed: work alongside a maker, handle the materials and enjoy finishing a piece with your own hands.'],
  ['A place to be heard', 'When you want to talk something through, or simply slow down, we offer a space to listen, share and put feelings into words.'],
  ['Salons & art conversations', 'Themed salons on art, everyday beauty and rest, where you meet people who like to share impressions and trade ideas.'],
  ['Creating with AI', 'Try AI painting, film and other new tools with us, and watch a hazy idea slowly become something you can see.'],
  ['Style & styling', 'Clothes, styling and make-up sessions for anyone who wants to refine how they present themselves.'],
  ['Into the outdoors', 'Hiking, climbing and river walks: let the body roam and take in the spirit of the landscape.'],
  ['Supper club', 'Our suppers welcome the outgoing and the quiet alike: watch a film after dinner, or pick up a guitar by the barbecue.'],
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
        kind: d.kind || (it.type === 'art' ? 'Public-domain painting · reproduction' : ''), text: d.text || '',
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
    return e.type === 'object' && !!e.scene && /antique|mechanical/i.test(e.kind);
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
    el('h2', '', 'Keep the details you love', ht).id = 'cp-title';
    el('p', 'cp-sub', 'A handbook, an AI butler, a keepsake card of your own, and a river that carries wishes.', ht);
    btn('Close ×', head, () => this.close(), 'cp-close');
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
    el('h3', '', 'The Collection', sh); this.countChip = el('span', 'cp-chip', '', sh);
    this.search = el('input', 'cp-input cp-search', null, side); this.search.type = 'search'; this.search.placeholder = 'Find a piece: letter opener, necklace, chalice…';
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
    btn('Take me there', acts, () => { const e = this.entry(this.current); if (e) { this.close(); this.goto(e.it); } }, 'cp-btn cp-primary');
    btn('Ask the Butler', acts, () => this.switchTab('chat'));
    btn('Write a keepsake', acts, () => { const e = this.entry(this.current); if (this.inCollection(e)) this.cardKey = e.key; this.switchTab('keepsake'); });
    this.stText = el('p', 'cp-text', '', main);
    this.stMeta = el('dl', 'cp-meta', null, main);
    this.stLook = el('p', 'cp-look', '', main);
  }
  renderIndex() {
    const q = (this.search.value || '').trim();
    const list = this.collection().filter((e) => !q || (e.title + e.en + e.kind + e.floor).toLowerCase().includes(q.toLowerCase()));
    this.countChip.textContent = this.collection().length + ' pieces';
    let html = '';
    for (const z of ORDER) {
      const g = list.filter((e) => e.zone === z); if (!g.length) continue;
      html += `<h4>${FLOOR_NAME[z]}</h4>`;
      html += g.map((e) => `<button type="button" data-key="${e.key}" class="${e.key === this.current ? 'on' : ''}">${e.img ? `<img loading="lazy" src="${e.img}" alt="">` : `<i class="${e.scene ? 'd3' : ''}">${e.scene ? '3D' : '◆'}</i>`}<span><b></b><small></small></span></button>`).join('');
    }
    this.index.innerHTML = html || '<p class="cp-fine">Nothing found. Try another word.</p>';
    for (const b of this.index.querySelectorAll('[data-key]')) {
      const e = this.entry(b.dataset.key); b.querySelector('b').textContent = e.title; b.querySelector('small').textContent = e.kind;
      const im = b.querySelector('img'); if (im) im.onerror = () => { this.badImg.add(e.key); b.remove(); this.countChip.textContent = this.collection().length + ' pieces'; };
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
    this.stTitle.textContent = e.title; this.stEn.textContent = e.en && e.en.toLowerCase() !== e.title.toLowerCase() ? e.en : '';
    this.stText.textContent = e.text;
    this.stMeta.innerHTML = ''; for (const [a, b] of metaRows(e.it)) { el('dt', '', a, this.stMeta); el('dd', '', b, this.stMeta); }
    this.stLook.textContent = 'How to look · ' + (LOOK[e.type] || LOOK.object);
    this.media.replaceChildren(); this.viewer = null;
    this.media.classList.remove('isimg');
    if (e.scene) {
      this.media.classList.add('is3d');
      this.media.append(this.gl().domElement);
      this.startViewer(this.getModels().scenes[e.scene]);
      this.stHint.textContent = 'Drag to turn · scroll or pinch to zoom · a 3D model, not a photograph';
    } else if (e.img) {
      this.media.classList.remove('is3d'); this.media.classList.add('isimg');
      const img = el('img', '', null, this.media); img.src = e.img; img.alt = e.title;
      img.onerror = () => { this.badImg.add(e.key); this.renderStory(); }; // 显示不了的就不出现
      this.fitImg = () => { // 按标题下面剩下的高度定图片最大高度：整张图不用滚动就能看全
        const st = this.stKind.parentElement, room = st.clientHeight - this.media.offsetTop - 30;
        img.style.maxHeight = Math.max(140, Math.min(680, room)) + 'px';
      };
      this.fitImg(); img.addEventListener('load', this.fitImg);
      this.stHint.textContent = e.type === 'art' ? 'Reproduction of a public-domain painting, shown for reference' : 'Photograph of the work';
    } else {
      this.media.classList.remove('is3d');
      el('div', 'cp-noimg', 'There is no separate image of this piece; please see it in the manor.', this.media);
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
    el('h3', 'cp-h', 'Let one question bring you closer', t);
    this.chatState = el('span', 'cp-chip', 'Connecting…', t);
    const pick = el('label', 'cp-field', null, top); el('span', 'cp-label', 'The piece we are discussing', pick);
    this.chatSelect = el('select', 'cp-input', null, pick);
    this.chatSelect.addEventListener('change', () => { this.current = this.chatSelect.value; this.renderChat(); });
    el('p', 'cp-notice', 'The Butler speaks only about the manor, its collection and art. Answers draw on the curator\'s notes and general art knowledge, without searching the web. AI interpretations can be mistaken; the curator\'s notes are the record. Please do not share private information.', v);
    this.log = el('div', 'cp-log', null, v); this.log.setAttribute('role', 'log'); this.log.setAttribute('aria-live', 'polite');
    const sug = el('div', 'cp-suggest', null, v);
    for (const q of ['Which detail rewards a closer look?', 'Is it an antique? Which period is it modelled on?', 'From which angle is it most interesting?', 'Which floor of the manor is it on?']) btn(q, sug, () => { this.chatInput.value = q; this.chatInput.focus(); }, 'cp-pill');
    const form = el('form', 'cp-chat-form', null, v);
    this.chatInput = el('textarea', 'cp-input', null, form); this.chatInput.rows = 2; this.chatInput.maxLength = 600; this.chatInput.placeholder = 'What would you like to know about this piece? (⌘ / Ctrl + Enter to send)';
    this.chatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); this.ask(); } });
    const a = el('div', 'cp-actions', null, form);
    this.sendBtn = btn('Send', a, null, 'cp-btn cp-primary'); this.sendBtn.type = 'submit';
    btn('Clear this conversation', a, () => { this.session(this.current).length = 0; this.renderLog(); }, 'cp-btn cp-quiet');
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
      this.chatState.textContent = on ? 'AI online' : 'Offline guide · curator\'s notes only';
      this.chatState.classList.toggle('off', !on);
    });
  }
  renderLog() {
    const e = this.entry(this.current), msgs = this.session(this.current);
    this.log.replaceChildren();
    if (!msgs.length) {
      const p = el('div', 'cp-msg cp-butler', null, this.log);
      el('small', '', 'Butler', p);
      el('p', '', `Good evening. ${e ? 'Before you is “' + e.short + '”, in the ' + e.floor + '.' : 'Welcome to the collection.'} Ask me about its style, how it was made, how best to look at it, or where to find it.`, p);
    }
    for (const m of msgs) this.addMsg(m);
    this.log.scrollTop = this.log.scrollHeight;
  }
  addMsg(m) {
    const p = el('div', 'cp-msg ' + (m.role === 'user' ? 'cp-user' : 'cp-butler'), null, this.log);
    el('small', '', m.role === 'user' ? 'You' : m.offline ? 'Butler · offline guide' : 'Butler', p);
    el('p', '', m.content, p);
    if (m.goto) btn('Take me to “' + this.entry(m.goto)?.short + '”', p, () => { const e = this.entry(m.goto); if (e) { this.close(); this.goto(e.it); } }, 'cp-pill');
    this.log.scrollTop = this.log.scrollHeight;
    return p;
  }
  itemFacts(e) { return { id: e.key, title: e.title, en: e.en, kind: e.kind, floor: e.floor, text: e.text, by: e.type === 'work' ? (e.d.by || FOUNDER) : e.d.by || '', year: e.d.year || '', at: e.d.at || '', source: e.type === 'art' ? 'Reproduction of a public-domain painting' : e.type === 'work' ? 'Work by the founder' : 'Manor furnishing' }; }
  async ask() {
    const q = this.chatInput.value.trim(), e = this.entry(this.current);
    if (!q || !e) { this.chatStatus.textContent = 'Please write a question first.'; return; }
    if (this.busy) return;
    if (performance.now() - this.lastAsk < 2500) { this.chatStatus.textContent = 'A little slower, please: leave a few seconds between questions.'; return; }
    this.lastAsk = performance.now();
    const msgs = this.session(e.key), history = msgs.slice(-6).map((m) => ({ role: m.role, content: m.content }));
    const um = { role: 'user', content: q }; msgs.push(um); this.addMsg(um); this.chatInput.value = '';
    this.busy = true; this.sendBtn.disabled = true; this.chatStatus.textContent = 'The Butler is thinking…';
    const pending = el('div', 'cp-msg cp-butler cp-wait', null, this.log); el('small', '', 'Butler', pending); el('p', '', '…', pending);
    let reply = null;
    if (!OUT_OF_SCOPE.test(q) && await this.checkButler()) {
      try {
        this.abort = new AbortController(); const tm = setTimeout(() => this.abort.abort(), 55000);
        const r = await fetch('api/butler', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: this.abort.signal,
          body: JSON.stringify({ mode: 'chat', item: this.itemFacts(e), catalogue: this.catalogue(), history, question: q }) });
        clearTimeout(tm);
        const j = await r.json().catch(() => ({}));
        if (j.ok && j.text) reply = { role: 'assistant', content: j.text, model: j.model || '' };
        else if (r.status === 429) this.chatStatus.textContent = 'That was quick. Please wait a few seconds and ask again.';
      } catch { /* 走离线 */ }
    }
    if (!reply) reply = this.localAnswer(q, e);
    pending.remove(); msgs.push(reply); this.addMsg(reply);
    this.busy = false; this.sendBtn.disabled = false;
    if (this.chatStatus.textContent === 'The Butler is thinking…') this.chatStatus.textContent = reply.offline ? 'Offline guide for now: answers come from the curator\'s notes only.' : '';
  }
  // 离线讲解：只用馆方资料拼答案，不编造
  localAnswer(q, cur) {
    const off = (content, extra = {}) => ({ role: 'assistant', content, offline: true, ...extra });
    if (OUT_OF_SCOPE.test(q)) return off('That is beyond what I can speak to. I would gladly look at the collection with you, or tell you where something is in the manor.');
    // 问题里提到了别的藏品？按英文单词匹配（忽略常见泛称），命中词最多的那件；没有就讲当前这件
    const STOP = new Set(['the', 'and', 'with', 'of', 'this', 'that', 'these', 'those', 'piece', 'pieces', 'item', 'object', 'work', 'works', 'drawing', 'antique', 'antiques', 'brass', 'gilt', 'manor', 'floor', 'room', 'what', 'where', 'which', 'when', 'who', 'how', 'why', 'is', 'are', 'was', 'were', 'it', 'its', 'from', 'for', 'about', 'tell', 'you', 'your', 'there', 'here', 'does', 'did', 'have', 'has', 'made', 'make', 'look', 'see', 'can', 'please', 'old', 'one', 'into', 'onto', 'any', 'more', 'most', 'best', 'very', 'detail', 'details', 'real', 'original', 'genuine']);
    const words = (str) => (String(str).toLowerCase().match(/[a-z0-9]+/g) || []).filter((w) => w.length >= 3 && !STOP.has(w));
    const qw = words(q);
    const hit = (w) => qw.some((x) => x === w || (x.length >= 4 && w.length >= 4 && (x.startsWith(w) || w.startsWith(x))));
    let best = null, bestN = 0, bestLen = 0;
    for (const e of this.entries()) {
      let n = 0, len = 0;
      for (const w of new Set(words(e.short + ' ' + (e.en || '')))) if (hit(w)) { n++; len += w.length; }
      if (n > bestN || (n && n === bestN && len > bestLen)) { best = e; bestN = n; bestLen = len; }
    }
    const e = best && bestN >= 1 ? best : cur;
    if (/\b(where|which floor|what floor|how do i get|how to get|find it|location|located)\b/i.test(q)) return off(`You will find “${e.short}” in the ${e.floor}. Press the button below and I will take you there.`, { goto: e.key });
    if (/\b(antique|original|genuine|authentic|real|how old|period|date[sd]?|century|age)\b/i.test(q)) {
      if (e.type === 'art') return off(`“${e.short}” is a reproduction of a public-domain painting${e.d.by ? ', after ' + e.d.by : ''}${e.d.year ? ' (' + e.d.year + ')' : ''}${e.d.at ? '; the original is in ' + e.d.at : ''}. It hangs here for reference and is not part of the manor\'s own collection.`);
      if (e.type === 'work') return off(`“${e.short}” is a work by the founder, ${FOUNDER}${e.d.year ? ' (' + e.d.year + ')' : ''}. ${e.text}`);
      if (/antique|mechanical|collection/i.test(e.kind)) return off(`“${e.short}” is catalogued as ${e.kind}, in the ${e.floor}. The curator\'s notes say: ${e.text} They do not record its date or history, and I will not invent one.`);
      return off(`“${e.short}” is a furnishing newly made in a historical style for the manor; it is not an antique. The curator\'s notes say: ${e.text}`);
    }
    if (/\b(detail|details|look at|looking|angle|appreciate|notice|admire|see it best)\b/i.test(q)) return off(`To look at “${e.short}”: ${LOOK[e.type] || LOOK.object} The curator\'s notes mention: ${e.text}`);
    return off(`About “${e.short}” (${e.floor}${e.kind ? ' · ' + e.kind : ''}), the curator\'s notes say: ${e.text}${e.type === 'work' ? ' It is by ' + FOUNDER + '.' : ''}`);
  }

  // ════════ 纪念卡 ════════
  buildKeepsake() {
    const v = this.views.get('keepsake');
    el('h3', 'cp-h', 'Write a field note for today\'s encounter', v);
    const lay = el('div', 'cp-card', null, v);
    const ed = el('div', 'cp-card-editor', null, lay);
    const pick = el('label', 'cp-field', null, ed); el('span', 'cp-label', 'Choose a piece', pick);
    this.cardSelect = el('select', 'cp-input', null, pick);
    this.cardSelect.addEventListener('change', () => { this.cardKey = this.cardSelect.value; this.fillNote(); this.drawCard(); });
    const nl = el('label', 'cp-field', null, ed); el('span', 'cp-label', 'Your name (optional)', nl);
    this.cardName = el('input', 'cp-input', null, nl); this.cardName.maxLength = 24; this.cardName.placeholder = 'Leave blank to sign as \u201cA Visitor\u201d';
    const tl = el('label', 'cp-field', null, ed); const lab = el('span', 'cp-label', 'Field note · edit freely', tl); this.noteCount = el('em', '', '', lab);
    this.cardNote = el('textarea', 'cp-input', null, tl); this.cardNote.rows = 4; this.cardNote.maxLength = 180;
    for (const [inp, k] of [[this.cardName, 'name'], [this.cardNote, 'note']]) inp.addEventListener('input', () => { this.note(this.cardKey)[k] = inp.value; this.noteCount.textContent = this.cardNote.value.length + ' / 180'; this.scheduleCard(); });
    const a = el('div', 'cp-actions', null, ed);
    this.polishBtn = btn('Ask the Butler to polish', a, () => this.polish());
    btn('Try another line', a, () => { const n = this.note(this.cardKey); n.i = (n.i + 1) % LOCAL_NOTES.length; n.note = LOCAL_NOTES[n.i](this.entry(this.cardKey).short); this.fillNote(); this.drawCard(); }, 'cp-btn cp-quiet');
    this.cardStatus = el('p', 'cp-status', '', ed); this.cardStatus.setAttribute('aria-live', 'polite');
    el('p', 'cp-notice', 'The card uses the PinkHighland keepsake layout: the piece\'s image, its name and your note fill the reserved spaces. Only \u201cAsk the Butler to polish\u201d sends the piece\'s notes and your text to the AI on our server; your name is never sent. Reloading the page clears what you typed.', ed);
    const pv = el('div', 'cp-card-preview', null, lay);
    this.canvas = el('canvas', 'cp-canvas', null, pv); this.canvas.width = 1200; this.canvas.height = 1600;
    this.canvas.setAttribute('role', 'img');
    this.dlBtn = btn('Download keepsake · PNG', pv, () => this.download(), 'cp-btn cp-primary');
    el('p', 'cp-fine', '1200 × 1600 · PinkHighland keepsake layout', pv);
  }
  note(key) {
    if (!this.notes.has(key)) { const i = Math.floor(Math.random() * LOCAL_NOTES.length); this.notes.set(key, { i, note: LOCAL_NOTES[i](this.entry(key)?.short || 'this moment'), name: this.cardName?.value || '' }); }
    return this.notes.get(key);
  }
  fillNote() { const n = this.note(this.cardKey); this.cardNote.value = n.note; this.noteCount.textContent = n.note.length + ' / 180'; }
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
    if (!this._tpl) this._tpl = new Promise((res) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => { this._tpl = null; res(null); }; i.src = 'assets/brand/card-v2-en.jpg'; });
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
    if (!tpl) { this.cardStatus.textContent = 'The keepsake layout did not load. Please reload the page and try again.'; return false; }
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
    const SERIF = '"Cormorant Garamond", Georgia, "Times New Roman", serif';
    ctx.textAlign = 'left'; ctx.fillStyle = '#e8c791';
    const title = limit(plain(e.short), 34);
    let ts = 28; do { ctx.font = `600 ${ts}px ${SERIF}`; ts--; } while (ctx.measureText(title).width > 380 && ts > 16);
    ctx.fillText(title, 556, 1219, 380);
    const text = limit(String(n.note || '').replace(/^\s*field\s*notes?\s*[|:：｜·-]?\s*/i, ''), 180) || 'A meeting with “' + e.short + '”: this moment\'s light, gently kept.';
    ctx.fillStyle = '#f0dfc4'; ctx.font = `italic 21px ${SERIF}`;
    const rules = [1255, 1299, 1343, 1387], widths = [700, 700, 640, 520];
    // 按单词换行：放不下就整词挪到下一行；单个超长的词才按字母切开
    let line = '', li = 0;
    const flush = () => { if (li < rules.length) ctx.fillText(line, 300, rules[li]); li++; line = ''; };
    for (const para of text.split('\n')) {
      for (const word of para.split(/\s+/).filter(Boolean)) {
        if (li >= rules.length) break;
        const tryLine = line ? line + ' ' + word : word;
        if (ctx.measureText(tryLine).width <= widths[li]) { line = tryLine; continue; }
        if (line) flush();
        if (li >= rules.length) break;
        let w = word;
        while (li < rules.length && ctx.measureText(w).width > widths[li]) {
          let k = w.length; while (k > 1 && ctx.measureText(w.slice(0, k)).width > widths[li]) k--;
          line = w.slice(0, k); flush(); w = w.slice(k);
        }
        line = w;
      }
      if (line && li < rules.length) flush();
    }
    if (line && li < rules.length) flush();
    ctx.fillStyle = '#2b181e'; ctx.fillRect(52, 1440, 210, 32);
    const sign = 'Signed ' + limit((n.name || this.cardName.value || 'A Visitor').trim() || 'A Visitor', 24);
    let size = 26; ctx.fillStyle = '#e8c791';
    do { ctx.font = `600 ${size}px ${SERIF}`; size--; } while (ctx.measureText(sign).width > 198 && size > 12);
    ctx.fillText(sign, 55, 1463);
    this.canvas.setAttribute('aria-label', `Keepsake card preview for “${e.short}”: ${text} ${sign}`);
    this.ready = true; this.dlBtn.disabled = false;
    if (!img) this.cardStatus.textContent = 'The image of this piece could not be made, so its space on the card is left empty.';
    return true;
  }
  async polish() {
    const e = this.entry(this.cardKey); if (!e || this.busy) return;
    const n = this.note(e.key);
    this.busy = true; this.polishBtn.disabled = true; this.cardStatus.textContent = 'The Butler is polishing your note…';
    let text = null;
    if (await this.checkButler()) {
      try {
        const r = await fetch('api/butler', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'polish', item: this.itemFacts(e), note: n.note }) });
        const j = await r.json().catch(() => ({})); if (j.ok && j.text) text = j.text;
      } catch { /* 离线 */ }
    }
    if (text) { n.note = limit(text.replace(/\s+/g, ' ').replace(/^["\u201c\u2018']+|["\u201d\u2019']+$/g, '').trim(), 180); this.cardStatus.textContent = 'Polished. You can keep editing it.'; }
    else { n.i = (n.i + 1) % LOCAL_NOTES.length; n.note = LOCAL_NOTES[n.i](e.short); this.cardStatus.textContent = 'The AI Butler is offline, so here is another line instead.'; }
    this.fillNote(); await this.drawCard();
    this.busy = false; this.polishBtn.disabled = false;
  }
  async download() {
    if (!await this.drawCard()) return;
    const e = this.entry(this.cardKey);
    const name = `PinkHighland-Keepsake-${plain(e.short).replace(/[\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.png`;
    // 微信 / QQ 内置浏览器不支持下载：显示图片，长按保存
    if (/MicroMessenger|QQ\//i.test(navigator.userAgent || '')) {
      const layer = el('div', 'cp-save', null, this.root);
      const img = el('img', '', null, layer); img.src = this.canvas.toDataURL('image/png'); img.alt = 'PinkHighland keepsake card';
      el('p', '', 'Press and hold the image to save it', layer); btn('Close', layer, () => layer.remove());
      return;
    }
    this.canvas.toBlob((blob) => {
      if (!blob) { this.cardStatus.textContent = 'The image could not be exported. Please try a newer browser.'; return; }
      const url = URL.createObjectURL(blob), a = el('a', null, null, document.body); a.href = url; a.download = name; a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      this.cardStatus.textContent = 'The PNG has been handed to your browser. On a phone, look in the browser\'s downloads if it did not save automatically.';
    }, 'image/png');
  }

  // ════════ 愿望来信 ════════
  buildWish() {
    const v = this.views.get('wish');
    const intro = el('header', 'wr-intro', null, v);
    el('p', 'cp-eyebrow', 'PinkHighland · The Room of Wishes', intro);
    el('h3', 'wr-title', 'Every wish has a room of its own.', intro);
    el('p', 'wr-lead', 'The thoughts you carry, we keep close.', intro);
    el('p', 'wr-copy', 'At PinkHighland we work with artists, makers, people from fashion, AI creators, readers of Eastern and Western psychology and friends in sound healing, to explore how a wish might come true.', intro);
    el('p', 'wr-copy', 'Bring an artistic idea that has not yet taken shape, a memory you want to keep, or an experience you would like to live. Together we shape the idea, find the right makers, materials and form, and slowly turn imagination into a finished piece, while making room, through craft, conversation and company, for how you feel.', intro);
    const drift = el('section', 'wr-drift', null, v);
    const bar = el('div', 'wr-bar', null, drift);
    el('h3', 'wr-h', 'Let your wish drift into a gentle dream.', bar);
    el('p', 'cp-fine', 'Rest your cursor on a paper boat, or hold it with a finger, and it stops to unfold its letter. Let go, and it drifts slowly on.', bar);
    this.pauseBtn = btn('Pause the river', bar, () => { this.river.paused = !this.river.paused; this.pauseBtn.textContent = this.river.paused ? 'Let it drift' : 'Pause the river'; }, 'cp-btn cp-quiet');
    this.riverBox = el('div', 'wr-river', null, drift);
    el('span', 'wr-caption', 'R I V E R   O F   W I S H E S', this.riverBox).setAttribute('aria-hidden', 'true');
    this.pubStatus = el('p', 'cp-fine wr-pub', '', drift); this.pubStatus.setAttribute('role', 'status');
    this.retryBtn = btn('Reload public wishes', drift, () => this.loadPublic(true), 'cp-btn cp-quiet'); this.retryBtn.hidden = true;
    const det = el('details', 'wr-letters', null, drift); this.lettersSum = el('summary', '', '', det); this.lettersList = el('ul', '', null, det);
    const inv = el('div', 'wr-invite', null, v);
    this.openFormBtn = btn('Send my wish', inv, () => { this.formBox.hidden = false; this.formBox.scrollIntoView({ behavior: 'smooth', block: 'start' }); this.wishText.focus({ preventScroll: true }); }, 'cp-btn cp-primary');
    el('p', 'cp-fine', 'Share it under your name or anonymously. Once published, your wish sets off on a paper boat.', inv);
    const svc = el('section', 'wr-section', null, v); el('h3', 'wr-h', 'Your wish can begin here.', svc);
    const grid = el('div', 'wr-services', null, svc);
    for (const [n, c] of SERVICES) { const d = el('details', 'wr-service', null, grid); el('summary', '', n, d); el('p', '', c, d); }
    const com = el('section', 'wr-section', null, v); el('h3', 'wr-h', 'What happens after you send a wish?', com);
    el('p', 'wr-copy', 'Once published, your wish appears straight away as a paper boat on the river and in the list of public wishes, and we read every one with care. If you would like to talk it through, please contact our team. Together we will find the right creative or event direction, and agree how, when and at what cost before anything begins.', com);
    el('p', 'wr-copy', 'Some wishes begin with a single piece, some need a gathering, and some deserve to be explored slowly. We treasure every thought that is spoken aloud, and we will tell you honestly how we can move forward together.', com);
    // 表单
    const fs = this.formBox = el('section', 'wr-section wr-form', null, v); fs.hidden = true;
    el('h3', 'wr-h', 'Write your wish here.', fs);
    const form = this.wishForm = el('form', '', null, fs);
    const cl = el('label', 'cp-field', null, form); const lab = el('span', 'cp-label', 'Your wish (required)', cl); const cnt = el('em', '', '0 / 1000', lab);
    this.wishText = el('textarea', 'cp-input', null, cl); this.wishText.rows = 5; this.wishText.maxLength = 1000; this.wishText.required = true; this.wishText.placeholder = 'An idea, a memory, or an experience you would like to have…';
    this.wishText.addEventListener('input', () => { cnt.textContent = this.wishText.value.length + ' / 1000'; });
    el('p', 'cp-fine', 'To talk your wish through further, please contact our team.', form);
    const pv = el('fieldset', 'wr-privacy', null, form); el('legend', 'cp-label', 'How your wish is shared', pv);
    for (const [val, txt] of [['anonymous', 'Share it anonymously'], ['named', 'Share it under my name']]) {
      const l = el('label', 'wr-choice', null, pv); const r = el('input', '', null, l); r.type = 'radio'; r.name = 'wr-public'; r.value = val; r.checked = val === 'anonymous'; el('span', '', txt, l);
    }
    const al = el('label', 'cp-field', null, form); al.hidden = true; el('span', 'cp-label', 'Name to show (required, up to 40 characters)', al);
    this.wishAuthor = el('input', 'cp-input', null, al); this.wishAuthor.maxLength = 40; this.wishAuthor.placeholder = 'Your name or nickname';
    pv.addEventListener('change', () => { const named = pv.querySelector('input[value="named"]').checked; al.hidden = !named; this.wishAuthor.required = named; });
    this.wishSubmit = btn('Send my wish', form, null, 'cp-btn cp-primary'); this.wishSubmit.type = 'submit';
    this.wishStatus = el('p', 'cp-status', '', form); this.wishStatus.setAttribute('aria-live', 'polite');
    this.wishDone = el('div', 'wr-done', null, fs); this.wishDone.hidden = true;
    form.addEventListener('submit', (e) => { e.preventDefault(); this.sendWish(); });
    this.publicLetters = []; this.renderLetters([]);
    this.pubStatus.textContent = 'The paper boats carry examples for inspiration. Public wishes will load shortly.';
  }
  renderWish() {
    if (!this.river) this.river = new WishRiver();
    try {
      this.river.mount(this.riverBox, this.gl()); this.riverOn = true;
    } catch (err) { this.riverOn = false; console.warn('The river of wishes did not start', err); }
    this.loadPublic();
  }
  letterLabel(x) { return x.example ? 'Inspiration' : x.author_name ? 'Signed · ' + x.author_name : 'Anonymous public wish'; }
  renderLetters(letters) {
    this.publicLetters = letters;
    const list = letters.length ? letters : WISH_EXAMPLES.map((content) => ({ content, example: true }));
    if (!this.river) this.river = new WishRiver();
    this.river.setLetters(list.map((x) => ({ label: this.letterLabel(x), content: x.content })));
    this.lettersSum.textContent = letters.length ? `Read the public wishes (${letters.length})` : 'Read all the examples';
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
      this.pubStatus.textContent = letters.length ? 'On the river float public wishes, signed and anonymous: the same river as the PinkHighland cloud gallery. Open the list below to read them in full.' : 'There are no public wishes yet; the river carries six examples for inspiration.';
    } catch {
      this.pubStatus.textContent = this.publicLetters.length ? 'The latest wishes could not be fetched just now, so these stay for the moment.' : 'The public wishes could not be read just now; the river carries examples. Please try again later.';
      this.retryBtn.hidden = false;
    } finally { this.loadingPub = false; }
  }
  async sendWish() {
    if (this.sending) return;
    const content = this.wishText.value.trim(), named = this.wishForm.querySelector('input[value="named"]').checked, author = this.wishAuthor.value.trim();
    if (!content) { this.wishStatus.textContent = 'Please write your wish before sending it.'; this.wishText.focus(); return; }
    if (named && !author) { this.wishStatus.textContent = 'Please enter the name to show.'; this.wishAuthor.focus(); return; }
    const letter = { content, contact: '', wants_contact: false, is_public: true, author_name: named ? author : '', approved: false };
    // 同样的内容重试时沿用同一个编号，避免重复收件
    if (!this.pending || Object.keys(letter).some((k) => this.pending[k] !== letter[k])) this.pending = { id: uuid(), ...letter };
    this.sending = true; this.wishSubmit.disabled = true; this.wishSubmit.textContent = 'Sending…'; this.wishStatus.textContent = 'Sending your wish, one moment.';
    try {
      const r = await this.cloud().database.from('ph_wish_letters').insert({ ...this.pending });
      const code = String(r.error?.code || '').replace(/^DATABASE_/, '');
      if (r.error && code !== '23505') throw r.error;
      this.wishSent();
    } catch (err) {
      const code = String(err?.code || '').replace(/^DATABASE_/, ''), msg = String(err?.message || '');
      if (code === '23505') this.wishSent();
      else this.wishStatus.textContent = (/quota|credit|limit_exceeded/i.test(code + msg) ? 'The wish service has run out of quota for now. Please try again later.' : /42501|permission|forbidden|unauthorized/i.test(code + msg) ? 'The wish service cannot accept letters at the moment. Please try again later.' : 'Delivery could not be confirmed this time. Please check your connection and try again; the same text keeps the same delivery number, so it will not arrive twice.') + ' Your words are still here.';
    } finally { this.sending = false; this.wishSubmit.disabled = false; this.wishSubmit.textContent = 'Send my wish'; }
  }
  wishSent() {
    const p = this.pending;
    this.renderLetters([p, ...this.publicLetters.filter((x) => x.id !== p.id)].slice(0, 24));
    this.river.launch({ label: this.letterLabel(p), content: p.content });
    this.pubStatus.textContent = 'Your wish is public and drifting on the river.';
    this.wishForm.hidden = true; this.wishDone.hidden = false; this.wishDone.replaceChildren();
    el('h3', 'wr-h', 'Your wish is safe with us.', this.wishDone);
    el('p', 'wr-copy', p.author_name ? 'Shared under the name ' + p.author_name + '. It has joined the river on a paper boat.' : 'Shared anonymously; your name is not shown. It has joined the river on a paper boat.', this.wishDone);
    const a = el('div', 'cp-actions', null, this.wishDone);
    btn('See my paper boat', a, () => this.riverBox.scrollIntoView({ behavior: 'smooth', block: 'center' }), 'cp-btn cp-primary');
    btn('Write another wish', a, () => { this.pending = null; this.wishForm.reset(); this.wishForm.hidden = false; this.wishDone.hidden = true; this.wishStatus.textContent = ''; this.wishText.focus(); }, 'cp-btn cp-quiet');
  }
}
