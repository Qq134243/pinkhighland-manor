// 界面：加载页、准星与提示、分区指引、藏品介绍面板（图片 / 可旋转 3D）、藏品图录与楼层导览、设置、触屏摇杆。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STOPS, FOUNDER } from './content.js';
import { pt } from './orient.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ZONE = {
  ext: { name: 'Forecourt', en: 'Outside', hint: 'Follow the lamps up the front steps and into the Great Hall' },
  f1: { name: 'Great Hall', en: 'Ground Floor', hint: 'Aim at a painting or object to read about it · the arch on the right leads to the spiral stair' },
  stair: { name: 'Stair Hall', en: 'Spiral Stair', hint: 'Climb the spiral stair to the Long Gallery and the Library · the stone steps to the north go down to the Workshop' },
  f2: { name: 'Long Gallery', en: 'First Floor', hint: 'Objects and drawings by Helbron Cedner · the glass cases hold 3D pieces' },
  f3: { name: 'Library & Watchmaker’s Room', en: 'Second Floor', hint: 'The great desk and the antique cabinets · the watchmaker’s room lies behind the glass partition' },
  shaft: { name: 'Basement Stairs', en: 'To the Workshop', hint: 'Go down the stone steps to the west; the Workshop is through the arch' },
  b1: { name: 'Basement Workshop', en: 'Below Stairs', hint: 'A vaulted workshop: lathes, a drill press and an anvil · spanners and tools line the north wall' },
};
const FLOOR_OF = { ext: 'Forecourt', f1: 'Ground floor', stair: 'Stair hall', f2: 'First floor', f3: 'Second floor', b1: 'Basement', shaft: 'Stair hall' };

// 介绍面板与藏馆手册共用的“资料”行
export function metaRows(t) {
  const d = t.data || {}, rows = [];
  if (t.type === 'work') {
    rows.push(['Maker', d.by || FOUNDER]); rows.push(['Type', d.kind]);
    if (d.year) rows.push(['Date', d.year]); if (d.medium) rows.push(['Medium', d.medium]);
    rows.push(['Image', 'Photograph of the founder’s work']);
  } else if (t.type === 'art') {
    rows.push(['Artist', d.by]); rows.push(['Date', d.year]); rows.push(['Collection', d.at]); rows.push(['Note', 'A reproduction of a public-domain work, hung for reference; not part of this collection']);
  } else if (t.type === 'object') {
    rows.push(['Type', d.kind]); rows.push(['Source', 'Manor furnishing · 3D model (not a physical piece; no date or provenance claimed)']);
  } else rows.push(['Type', d.kind]);
  return rows.filter((r) => r[1]);
}
export const FLOOR_NAME = { ext: 'Forecourt', f1: 'Great Hall · ground floor', stair: 'Stair Hall', f2: 'Long Gallery · first floor', f3: 'Library & Watchmaker’s Room · second floor', b1: 'Basement Workshop', shaft: 'Basement Stairs' };

export class UI {
  constructor({ isTouch }) {
    this.isTouch = isTouch; this.panelOpen = false; this.seen = new Set();
    try { for (const k of JSON.parse(localStorage.getItem('phm.seen') || '[]')) this.seen.add(k); } catch { /* */ }
    document.body.classList.toggle('touch', isTouch);
    if (isTouch) document.querySelector('#panel .tip').textContent = 'Tap × or outside to return to the visit';
    // 封面 → 参观指南（操作说明）→ 开始参观
    this.motes = coverMotes($('#motes'));
    $('#enter').addEventListener('click', () => { if (!this._ready) return; $('#loader').classList.add('gone'); setTimeout(() => this.motes.stop(), 1500); $('#intro').classList.add('open'); this.onCover && this.onCover(); });
    $('#begin').addEventListener('click', () => { $('#intro').classList.remove('open'); this.started = true; document.body.classList.add('playing'); this.onEnter && this.onEnter(); });
    $('#resume').addEventListener('click', () => this.onEnter && this.onEnter());
    $('#panel-close').addEventListener('click', () => this.closePanel());
    $('#panel').addEventListener('click', (e) => { if (e.target.id === 'panel') this.closePanel(); });
    $('#btn-cat').addEventListener('click', () => this.toggleCatalog());
    $('#btn-time').addEventListener('click', () => this.onTime && this.onTime(this.time === 'dusk' ? 'night' : 'dusk'));
    $('#btn-set').addEventListener('click', () => $('#settings').classList.toggle('open'));
    $('#btn-snd').addEventListener('click', () => this.onMute && this.onMute());
    $('#cat-close').addEventListener('click', () => this.toggleCatalog(false));
    $('#catalog').addEventListener('click', (e) => { if (e.target.id === 'catalog') this.toggleCatalog(false); });
    for (const b of document.querySelectorAll('[data-q]')) b.addEventListener('click', () => this.onQuality && this.onQuality(b.dataset.q));
    for (const b of document.querySelectorAll('[data-t]')) b.addEventListener('click', () => this.onTime && this.onTime(b.dataset.t));
    $('#sens').addEventListener('input', (e) => this.onSens && this.onSens(Number(e.target.value)));
    try { $('#sens').value = localStorage.getItem('phm.s') || 1; } catch { /* */ }
    $('#showfps').addEventListener('change', (e) => $('#fps').classList.toggle('on', e.target.checked));
    $('#music-on').addEventListener('change', (e) => this.onMusic && this.onMusic(e.target.checked));
    $('#touch-look').addEventListener('click', () => { if (this.target) this.openPanel(this.target); });
    $('#set-close').addEventListener('click', () => $('#settings').classList.remove('open'));
    // 介绍面板底部：转到随身册的同一件藏品
    for (const b of document.querySelectorAll('[data-pa]')) b.addEventListener('click', () => { const t = this.panelItem; this.closePanel(true); this.onCompanion && this.onCompanion(b.dataset.pa, t && t.key); });
  }
  loading(p, text) { $('#bar i').style.width = (p * 100).toFixed(1) + '%'; $('#load-text').textContent = text; }
  error(msg) { $('#load-text').textContent = 'Something went wrong — please reload. (' + msg + ')'; }
  ready(items) {
    this.items = items; this._ready = true;
    this.loading(1, 'The house is ready');
    $('#enter').disabled = false; $('#loader').classList.add('ready');
    this.buildCatalog();
  }
  // paused = 玩家按 Esc 释放了鼠标（显示暂停层）；拖动模式下不显示暂停层
  setLocked(locked, paused = false) {
    document.body.classList.toggle('locked', locked || this.dragMode || this.isTouch);
    $('#pause').classList.toggle('open', this.started && paused && !this.panelOpen && !this.catalogOpen && !this.companionOpen);
  }
  setDragMode(on) {
    this.dragMode = on; document.body.classList.toggle('locked', true);
    $('#zone-hint').dataset.extra = on ? ' (hold the mouse and drag to look around)' : '';
    this.setZone(this.zone || 'ext');
  }
  setZone(z) { const Z = ZONE[z]; $('#zone-name').textContent = Z.name; $('#zone-en').textContent = Z.en; $('#zone-hint').textContent = Z.hint + ($('#zone-hint').dataset.extra || ''); this.zone = z; }
  setTime(t) { this.time = t; $('#btn-time').textContent = t === 'dusk' ? 'Dusk' : 'Night'; for (const b of document.querySelectorAll('[data-t]')) b.classList.toggle('on', b.dataset.t === t); }
  setMuted(m) { $('#btn-snd').textContent = m ? 'Muted' : 'Sound'; $('#btn-snd').classList.toggle('off', m); }
  setMusic(on) { const c = $('#music-on'); if (c) c.checked = on; }
  // 曲目提示：左下角淡入淡出几秒
  nowPlaying(t) {
    const el = $('#now'); if (!el) return;
    el.innerHTML = `<i>♪</i><b>${esc(t.composer)}</b> <span>${esc(t.title)}</span><em>${esc(t.by)}</em>`;
    el.classList.add('on'); clearTimeout(this._np); this._np = setTimeout(() => el.classList.remove('on'), 7000);
  }
  setQuality(q) { for (const b of document.querySelectorAll('[data-q]')) b.classList.toggle('on', b.dataset.q === q); }
  fps(v) { $('#fps').textContent = v.toFixed(0) + ' fps'; }
  stick(on, x, y, dx = 0, dy = 0) {
    const s = $('#stick'); s.classList.toggle('on', on); if (!on) return;
    const L = Math.hypot(dx, dy), m = Math.min(1, 50 / Math.max(L, 1));
    s.style.left = x + 'px'; s.style.top = y + 'px'; $('#stick i').style.transform = `translate(${dx * m}px, ${dy * m}px)`;
  }
  setTarget(t, touch = false) {
    if (t === this.target) return; this.target = t;
    const h = $('#hint');
    if (!t) { h.classList.remove('on'); $('#cross').classList.remove('on'); $('#touch-look').classList.remove('on'); return; }
    h.innerHTML = `<b>${esc(t.data.title)}</b><span>${touch ? 'Tap to inspect' : 'Click / E to inspect'}</span>`;
    h.classList.add('on'); $('#cross').classList.add('on'); if (touch) $('#touch-look').classList.add('on');
  }
  // ── 介绍面板
  openPanel(t, models) {
    this.models = models || this.models;
    this.panelOpen = true; this.panelItem = t; $('#pause').classList.remove('open'); this.onOpen && this.onOpen();
    const d = t.data, media = $('#panel-media');
    media.innerHTML = ''; this.stopViewer();
    const rows = metaRows(t);
    const sc = this.models?.scenes || {};
    const model3d = t.type === 'object' && t.key !== 'CLOCK' ? (sc[t.key] ? t.key : sc['X-' + t.key] ? 'X-' + t.key : null) : t.model3d;
    if (t.type === 'work' || t.type === 'art') {
      const img = new Image(); img.src = `assets/works/${t.key}.webp`; img.alt = d.title; media.append(img);
    }
    if (model3d && this.models?.scenes[model3d]) {
      const c = document.createElement('canvas'); c.className = 'viewer'; media.prepend(c);
      if (t.type === 'work') { media.classList.add('dual'); }
      this.startViewer(c, this.models.scenes[model3d]);
      if (t.model3d) rows.push(['3D piece', 'Generated by Lux3D from photographs; the photographs are authoritative']);
    } else media.classList.remove('dual');
    media.classList.toggle('empty', !media.children.length);
    $('#panel-kind').textContent = FLOOR_OF[t.zone] + ' · ' + (d.kind || '');
    $('#panel-title').textContent = d.title + (d.zh ? ` · ${d.zh}` : '');
    $('#panel-en').textContent = d.en && d.en.toLowerCase() !== String(d.title || '').toLowerCase() ? d.en : '';
    $('#panel-text').textContent = d.text;
    $('#panel-meta').innerHTML = rows.filter((r) => r[1]).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
    // 介绍面板底部的按钮：不在藏馆手册里的（陈设、工坊、说明牌等）不显示“藏馆手册 / 写纪念卡”
    const inBook = this.inHandbook ? this.inHandbook(t) : true;
    for (const b of document.querySelectorAll('[data-pa]')) b.hidden = b.dataset.pa !== 'chat' && !inBook;
    $('#panel-acts').hidden = t.type === 'intro';
    $('#panel').classList.add('open');
    this.seen.add(t.key); try { localStorage.setItem('phm.seen', JSON.stringify([...this.seen])); } catch { /* */ }
    this.markSeen();
  }
  closePanel(quiet) { $('#panel').classList.remove('open'); this.panelOpen = false; this.stopViewer(); if (!quiet) this.onClose && this.onClose(); }
  startViewer(canvas, src) {
    if (!this.vr) {
      this.vr = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha: true });
      this.vr.outputColorSpace = THREE.SRGBColorSpace; this.vr.toneMapping = THREE.ACESFilmicToneMapping;
      const pm = new THREE.PMREMGenerator(this.vr); this.venv = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    }
    const scene = new THREE.Scene(); scene.environment = this.venv; scene.environmentIntensity = 0.9;
    const l = new THREE.DirectionalLight(0xfff0dd, 2.2); l.position.set(2, 3, 2.5); scene.add(l, new THREE.HemisphereLight(0xffe8cc, 0x302018, 0.8));
    const obj = src.clone(true); const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), cen = box.getCenter(new THREE.Vector3());
    const R = Math.max(size.x, size.y, size.z); obj.position.sub(cen);
    const pivot = new THREE.Group(); pivot.add(obj); scene.add(pivot);
    const cam = new THREE.PerspectiveCamera(32, 1, R * 0.02, R * 20);
    let dist = R * 2.1, yaw = 0.5, pitch = 0.18, drag = null, auto = true;
    const ctx2 = canvas.getContext('2d');
    const down = (e) => { drag = pt(e); auto = false; canvas.setPointerCapture?.(e.pointerId); };
    const move = (e) => { if (!drag) return; const [x, y] = pt(e); yaw += (x - drag[0]) * 0.01; pitch = Math.max(-1.2, Math.min(1.2, pitch + (y - drag[1]) * 0.01)); drag = [x, y]; };
    const up = () => { drag = null; };
    const wheel = (e) => { e.preventDefault(); dist = Math.max(R * 0.9, Math.min(R * 5, dist * (1 + Math.sign(e.deltaY) * 0.1))); };
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('wheel', wheel, { passive: false });
    const loop = () => {
      this.vraf = requestAnimationFrame(loop);
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * pr)) { canvas.width = Math.round(w * pr); canvas.height = Math.round(h * pr); }
      if (this.vr.domElement.width !== canvas.width || this.vr.domElement.height !== canvas.height) this.vr.setSize(canvas.width, canvas.height, false);
      if (auto) yaw += 0.006;
      cam.aspect = w / h; cam.updateProjectionMatrix();
      cam.position.set(Math.sin(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(0, 0, 0);
      this.vr.render(scene, cam);
      ctx2.clearRect(0, 0, canvas.width, canvas.height); ctx2.drawImage(this.vr.domElement, 0, 0);
    };
    loop();
  }
  stopViewer() { if (this.vraf) cancelAnimationFrame(this.vraf); this.vraf = null; }
  // ── 图录
  buildCatalog() {
    const byKey = new Map();
    for (const it of this.items) if (!byKey.has(it.key) || (it.model3d && !byKey.get(it.key).model3d && false)) byKey.set(it.key, it);
    // 优先用墙上 / 原位的那一个作为“前往”目标
    for (const it of this.items) { const cur = byKey.get(it.key); if (cur.inCase && !it.inCase) byKey.set(it.key, it); }
    this.unique = [...byKey.values()];
    const order = ['ext', 'f1', 'stair', 'f2', 'f3', 'b1'];
    const stops = STOPS.map((s, i) => `<button class="stop" data-stop="${i}"><b>${esc(s.name)}</b><span>${esc(s.en)}</span></button>`).join('');
    let html = `<div class="stops">${stops}</div>`;
    for (const z of order) {
      const list = this.unique.filter((i) => i.zone === z); if (!list.length) continue;
      html += `<h3>${esc(ZONE[z].name)}</h3><ul>` + list.map((it) => {
        const thumb = it.type === 'work' || it.type === 'art' ? `<img loading="lazy" src="assets/works/${it.key}.webp" alt="">` : `<i class="ico"></i>`;
        return `<li data-key="${esc(it.key)}" data-z="${z}">${thumb}<div><b>${esc(it.data.title)}</b><span>${esc(it.data.kind || '')}${it.data.by && it.type === 'art' ? ' · ' + esc(it.data.by) : ''}</span></div><button class="go">Go</button><button class="look">About</button></li>`;
      }).join('') + '</ul>';
    }
    $('#cat-body').innerHTML = html;
    $('#cat-body').addEventListener('click', (e) => {
      const st = e.target.closest('[data-stop]'); if (st) { this.toggleCatalog(false); this.onTeleport && this.onTeleport(STOPS[+st.dataset.stop]); return; }
      const li = e.target.closest('li'); if (!li) return;
      const it = this.unique.find((x) => x.key === li.dataset.key && x.zone === li.dataset.z);
      if (e.target.classList.contains('go')) { this.toggleCatalog(false); this.onGoto && this.onGoto(it); }
      else { this.toggleCatalog(false, true); this.openPanel(it); }
    });
    this.markSeen();
  }
  markSeen() { for (const li of document.querySelectorAll('#cat-body li')) li.classList.toggle('seen', this.seen.has(li.dataset.key)); }
  toggleCatalog(force, keepUnlocked) {
    const c = $('#catalog'); const open = force ?? !c.classList.contains('open');
    c.classList.toggle('open', open); this.catalogOpen = open; this.onOpen && this.onOpen();
    if (open) { $('#pause').classList.remove('open'); if (document.pointerLockElement) document.exitPointerLock(); }
    else if (!keepUnlocked && force === undefined && this.started) this.onClose && this.onClose();
  }
}

// 封面上缓缓上浮、明灭的金色微尘（只在封面显示时运行，进门后停掉）
function coverMotes(cv) {
  if (!cv) return { stop() {} };
  const g = cv.getContext('2d'); let w = 0, h = 0, raf = 0, run = true;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const N = 46, ps = [];
  const size = () => { const r = Math.min(window.devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * r; cv.height = h * r; g.setTransform(r, 0, 0, r, 0, 0); };
  const spawn = (p, init) => { p.x = Math.random() * w; p.y = init ? Math.random() * h : h + 10; p.r = 0.6 + Math.random() * 1.8; p.vy = 6 + Math.random() * 14; p.vx = (Math.random() - 0.5) * 6; p.ph = Math.random() * 6.3; p.tw = 0.6 + Math.random() * 1.6; return p; };
  size(); for (let i = 0; i < N; i++) ps.push(spawn({}, true));
  window.addEventListener('resize', size);
  let last = performance.now();
  const tick = (t) => {
    if (!run) return; const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (cv.clientWidth !== w || cv.clientHeight !== h) size();
    g.clearRect(0, 0, w, h); g.globalCompositeOperation = 'lighter';
    for (const p of ps) {
      p.y -= p.vy * dt; p.x += (p.vx + Math.sin(t / 1000 * 0.6 + p.ph) * 4) * dt;
      if (p.y < -10) spawn(p, false);
      const a = (0.35 + 0.35 * Math.sin(t / 1000 * p.tw + p.ph)) * Math.min(1, (h - p.y) / 120);
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
      gr.addColorStop(0, `rgba(255,226,170,${a})`); gr.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r * 4, 0, 6.283); g.fill();
    }
    raf = requestAnimationFrame(tick);
  };
  if (!reduce) raf = requestAnimationFrame(tick);
  return { stop() { run = false; cancelAnimationFrame(raf); window.removeEventListener('resize', size); g.clearRect(0, 0, w, h); } };
}
