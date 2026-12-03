// PinkHighland 庄园云参观：入口。渲染器、画质档、加载流程、分区显示、昼夜、主循环。
import { initOrientation, checkOrientation, tryLockLandscape, viewW, viewH, pt, orient } from './orient.js';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
// 环境光遮蔽（墙角、家具脚下、线脚缝里的柔和阴影）——只在“高”画质开。
// 透明且不写深度的东西（玻璃、光晕片、火焰）不参与遮蔽计算，免得在它们后面出现假阴影。
class AOPass extends GTAOPass {
  overrideVisibility() {
    const cache = this._visibilityCache;
    this.scene.traverse((o) => { cache.set(o, o.visible); const m = o.material; if (o.isPoints || o.isLine || o.isSprite || (m && !Array.isArray(m) && m.transparent && m.depthWrite === false)) o.visible = false; });
  }
}
import { Physics, Player } from './physics.js';
import { Models } from './models.js';
import { buildWorld, MODEL_IDS, F, inspectBox } from './world.js';
import { makeSky, uniforms, LightPool } from './fx.js';
import { setAniso } from './textures.js';
import { UI } from './ui.js';
import { Companion } from './companion.js';
import { STOPS, WORKS } from './content.js';
import { fillCases } from './cases.js';
import { mergeStatic } from './merge.js';
import { Ambience } from './audio.js';
import { Music } from './music.js';

const Q = new URLSearchParams(location.search);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
initOrientation(isTouch);

// ── 画质档：低（手机、集显）/ 中 / 高
const PRESETS = {
  low: { ratio: 1, maxRatio: 1, lights: 4, bloom: false, shadows: false, aniso: 2, motes: false },
  medium: { ratio: 1.25, maxRatio: 1.5, lights: 6, bloom: true, shadows: false, aniso: 4, motes: true },
  high: { ratio: 1.5, maxRatio: 2, lights: 8, bloom: true, shadows: true, aniso: 8, motes: true, ao: true },
};
function pickQuality() {
  const saved = (() => { try { return localStorage.getItem('phm.q'); } catch { return null; } })();
  if (Q.get('q')) return Q.get('q');
  if (saved && PRESETS[saved]) return saved;
  if (isTouch || (navigator.hardwareConcurrency || 4) <= 4) return isTouch ? 'low' : 'medium';
  return 'high';
}
let quality = pickQuality();
let P = PRESETS[quality];

// ── 渲染器
const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !P.bloom, powerPreference: 'high-performance', stencil: false });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.info.autoReset = false;
const stats = { calls: 0, tris: 0 };
setAniso(Math.min(P.aniso, renderer.capabilities.getMaxAnisotropy()));
let pixelRatio = Math.min(window.devicePixelRatio || 1, P.ratio);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 600);
scene.add(camera);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
scene.fog = new THREE.FogExp2(0x1a1e2a, 0.012);

// 灯光：半球光（随室内外切换）、平行光（月 / 夕阳，只在高画质投影）
const hemi = new THREE.HemisphereLight(0xffdcb0, 0x2a1e16, 0.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffb27a, 1); sun.position.set(-40, 30, 30); sun.target.position.set(-2, 0, 12);
scene.add(sun, sun.target);
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 5, far: 140 });
sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
const sky = makeSky(); scene.add(sky.group);

// ── 后期：泛光 + 暗角
let composer = null, bloomPass = null, aoPass = null;
const VignetteShader = {
  uniforms: { tDiffuse: { value: null }, uAmt: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float uAmt; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv-.5; c.rgb *= 1.-uAmt*smoothstep(.25,.85,length(d)*1.25); gl_FragColor = c; }',
};
function setupComposer() {
  if (!P.bloom) { composer = null; return; }
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  if (P.ao) {
    const w = viewW() * pixelRatio, h = viewH() * pixelRatio;
    aoPass = new AOPass(scene, camera, w, h, undefined, { radius: 0.55, distanceExponent: 1.5, thickness: 1.2, scale: 1.15, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
    aoPass.blendIntensity = 0.85;
    aoPass.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.addPass(aoPass);
  } else aoPass = null;
  bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.42, 0.5, 0.9);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(VignetteShader));
}

// ── 世界
const phys = new Physics();
const player = new Player(phys, camera);
const models = new Models();
const pool = new LightPool(scene, PRESETS.high.lights);
const ctx = { scene, phys, models, pool, aniso: Math.min(P.aniso, renderer.capabilities.getMaxAnisotropy()) };
const ui = new UI({ isTouch });
const audio = new Ambience();
try { audio.muted = localStorage.getItem('phm.mute') === '1'; } catch { /* */ }
ui.setMuted(audio.muted);
const music = new Music((t) => ui.nowPlaying(t));
try { music.enabled = localStorage.getItem('phm.music') !== '0' && !audio.muted; } catch { /* */ }
ui.setMusic(music.enabled);

// ── 昼夜：黄昏（默认）/ 夜
const TIMES = {
  dusk: { zenith: 0x1d2c52, horizon: 0xd88a5a, glow: 0xffb070, glowAmt: 1, sunCol: 0xffb07a, sunI: 1.6, sunDir: [-0.86, 0.32, 0.3], stars: 0.25, hemiOut: [0x8090b8, 0x3a2a20, 0.75], fog: 0x3a3a4a, exposure: 1.0, night: 0.55, shaft: 1, fireflies: 0, moon: 0 },
  night: { zenith: 0x040814, horizon: 0x1a2442, glow: 0x3a4c7a, glowAmt: 0.6, sunCol: 0x9fb4ff, sunI: 0.45, sunDir: [0.45, 0.6, -0.6], stars: 1, hemiOut: [0x34446e, 0x120e0a, 0.42], fog: 0x0c1220, exposure: 1.12, night: 1, shaft: 0.18, fireflies: 1, moon: 1 },
};
let timeKey = Q.get('time') || (() => { try { return localStorage.getItem('phm.t'); } catch { return null; } })() || 'dusk';
if (!TIMES[timeKey]) timeKey = 'dusk';
function applyTime() {
  const t = TIMES[timeKey];
  const m = sky.mat.uniforms;
  m.uZenith.value.set(t.zenith); m.uHorizon.value.set(t.horizon); m.uGlow.value.set(t.glow); m.uGlowAmt.value = t.glowAmt;
  const d = new THREE.Vector3(...t.sunDir).normalize();
  m.uSunDir.value.copy(timeKey === 'night' ? sky.moon.position.clone().normalize() : d);
  sky.starMat.uniforms.uAmt.value = t.stars;
  sky.moon.visible = sky.moonDisc.visible = !!t.moon;
  sun.color.set(t.sunCol); sun.position.copy(d.clone().multiplyScalar(60)).add(sun.target.position);
  env.sunI = t.sunI; env.hemiOut = t.hemiOut; env.fogOut = new THREE.Color(t.fog); env.expOut = t.exposure;
  if (ctx.glows?.mat) ctx.glows.mat.uniforms.uNight.value = t.night;
  for (const s of ctx.fx?.shafts || []) s.opacity = 0.12 * t.shaft;
  for (const p of ctx.fx?.patches || []) { p.material.opacity = 0.32 * t.shaft; p.material.color.set(timeKey === 'night' ? 0x8aa0ff : 0xffc890); }
  for (const s of ctx.fx?.shafts || []) s.color.set(timeKey === 'night' ? 0x9fb4ff : 0xffd9a0);
  if (ctx.fx?.fireflies) ctx.fx.fireflies.visible = !!t.fireflies;
  ctx.mats && (ctx.mats.glassOut.color.set(timeKey === 'night' ? 0xffc080 : 0xd9a070), ctx.mats.glassOutF1.color.set(timeKey === 'night' ? 0xffc080 : 0xd9a070));
  renderer.shadowMap.needsUpdate = true;
  ui.setTime(timeKey);
}
const env = { k: 0, sunI: 1, hemiOut: [0, 0, 0], fogOut: new THREE.Color(), expOut: 1 };

// ── 分区：院子 ext / 一楼 f1 / 二楼 f2 / 三楼 f3 / 楼梯厅 stair；每区决定哪些组要画
const VIS = {
  // shell = 建筑外墙与窗（任何位置都画，避免从地下室 / 楼梯井看到外面的天空）
  ext: ['ext', 'f1', 'shell'], f1: ['f1', 'stair', 'ext', 'shell'], f2: ['f2', 'stair', 'ext', 'shell'], f3: ['f3', 'stair', 'ext', 'shell'], stair: ['stair', 'f1', 'f2', 'f3', 'ext', 'shell'], b1: ['b1', 'stair', 'shell'], shaft: ['stair', 'b1', 'f1', 'shell'],
};
let zone = 'ext';
function zoneAt(p) {
  if (p.z > -0.45 || p.x < -21.6 || p.x > 23.6) return 'ext';
  if (p.y < -1.5 && p.x < 12.3) return 'b1';
  if (p.x > 12.05) return p.z < -12.4 && p.y < 1.6 ? 'shaft' : 'stair';
  return p.y < 4 ? 'f1' : p.y < 10.8 ? 'f2' : 'f3';
}
let activeZones = new Set(VIS.ext);
function setZone(z) {
  zone = z; activeZones = new Set(VIS[z]);
  for (const [k, g] of Object.entries(ctx.groups)) g.visible = activeZones.has(k);
  ui.setZone(z);
}

// ── 尺寸
function resize() {
  checkOrientation();
  const w = viewW(), h = viewH();
  renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(pixelRatio); composer.setSize(w, h); }
  if (ctx.glows?.mat) ctx.glows.mat.uniforms.uScale.value = h * pixelRatio * 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));

function applyQuality(q) {
  quality = q; P = PRESETS[q];
  try { localStorage.setItem('phm.q', q); } catch { /* 隐私模式 */ }
  pixelRatio = Math.min(window.devicePixelRatio || 1, P.ratio);
  sun.castShadow = P.shadows; renderer.shadowMap.needsUpdate = true;
  pool.lights.forEach((l, i) => { l.visible = i < P.lights; l.intensity = 0; l.userData.anchor = null; l.userData.k = 0; });
  setupComposer(); resize();
  for (const m of ctx.fx?.motes || []) m.visible = P.motes;
  ui.setQuality(q);
}

// ── 加载
async function boot() {
  ui.loading(0, 'Preparing the house…');
  await models.loadManifest();
  const extraIds = Object.keys(models.extra);
  await models.loadAll([...MODEL_IDS, ...extraIds], (a, b) => ui.loading(a / b * 0.82, `Unpacking the collection · ${Math.round(a / b * 100)}%`));
  ui.loading(0.84, 'Laying out the rooms…');
  await new Promise((r) => setTimeout(r, 30));
  let texDone = 0;
  ctx.onTex = () => { texDone++; ui.loading(0.86 + 0.1 * texDone / Math.max(1, ctx.texCount), `Hanging the pictures · ${texDone} of ${ctx.texCount}`); };
  buildWorld(ctx);
  fillCases(ctx, models, inspectBox);
  models.flush();
  for (const [k, g] of Object.entries(ctx.groups)) { const r = mergeStatic(g); console.log('merged', k, r.merged, '→', r.meshes); }
  // 等画作贴图到齐（最多 20 秒）
  const t0 = performance.now();
  while (texDone < ctx.texCount && performance.now() - t0 < 20000) await new Promise((r) => setTimeout(r, 100));
  ui.loading(0.97, 'Lighting the candles…');
  applyQuality(quality); applyTime();
  for (const g of Object.values(ctx.groups)) g.visible = true;
  if (isTouch) shrinkTextures(512); // 手机：首次上传显卡前把贴图缩到 ≤512，避免显存超限被系统强制刷新
  const stop = STOPS[0];
  player.place(...stop.pos, stop.yaw, -0.04);
  await renderer.compileAsync(scene, camera).catch(() => renderer.compile(scene, camera));
  renderer.shadowMap.needsUpdate = true;
  setZone(zoneAt(player.pos));
  ui.ready(ctx.inspect);
  window.__tour.ready = true;
}

// ── 输入
const keys = new Set();
const KEYMAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
window.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
  if (companion.isOpen) { if (e.code === 'Escape') companion.close(); return; }
  if (e.code === 'KeyH' && started) { companion.open(); return; }
  if (KEYMAP[e.code]) { keys.add(KEYMAP[e.code]); e.preventDefault(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.add('run');
  if (e.code === 'KeyE' || e.code === 'Enter') { if (ui.panelOpen) ui.closePanel(); else tryInspect(); }
  if (e.code === 'KeyM' || e.code === 'Tab') { e.preventDefault(); ui.toggleCatalog(); }
  if (e.code === 'KeyT') { timeKey = timeKey === 'dusk' ? 'night' : 'dusk'; try { localStorage.setItem('phm.t', timeKey); } catch { /* */ } applyTime(); }
  if (e.code === 'Escape' && ui.panelOpen) ui.closePanel();
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code]) keys.delete(KEYMAP[e.code]);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.delete('run');
});
window.addEventListener('blur', () => keys.clear());
let sens = (() => { try { return Number(localStorage.getItem('phm.s')) || 1; } catch { return 1; } })();
// 鼠标：优先锁定指针（像游戏一样转视角）；浏览器不给锁定时（iframe、部分浏览器），改为按住拖动转视角
let started = false, lockFailed = false, wasLocked = false, drag = null;
document.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas) { player.look(e.movementX * 0.0022 * sens, e.movementY * 0.0022 * sens); return; }
  if (drag && started) { player.look((e.clientX - drag[0]) * 0.004 * sens, (e.clientY - drag[1]) * 0.004 * sens); drag[2] += Math.abs(e.clientX - drag[0]) + Math.abs(e.clientY - drag[1]); drag[0] = e.clientX; drag[1] = e.clientY; }
});
canvas.addEventListener('mousedown', (e) => { if (!isTouch && document.pointerLockElement !== canvas) drag = [e.clientX, e.clientY, 0]; });
window.addEventListener('mouseup', () => { setTimeout(() => (drag = null), 0); });
canvas.addEventListener('click', (e) => {
  if (!window.__tour.ready || isTouch || !started) return;
  if (document.pointerLockElement === canvas) { if (target) tryInspect(); return; }
  const dragged = drag && drag[2] > 6;
  if (dragged) return;
  // 未锁定：点到藏品就查看，否则尝试锁定指针
  const t = pick(new THREE.Vector2(e.clientX / viewW() * 2 - 1, -(e.clientY / viewH()) * 2 + 1));
  if (t) { ui.openPanel(t, models); return; }
  if (!lockFailed) lock();
});
function lock() {
  if (isTouch || lockFailed) return;
  try { const p = canvas.requestPointerLock?.(); if (p && p.catch) p.catch(() => onLockFail()); } catch { onLockFail(); }
}
function onLockFail() { lockFailed = true; ui.setDragMode(true); updateEnabled(); }
document.addEventListener('pointerlockerror', onLockFail);
function updateEnabled() { player.enabled = started && !ui.panelOpen && !ui.catalogOpen && !ui.companionOpen; }
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (locked) wasLocked = true;
  ui.setLocked(locked, wasLocked && !locked && !lockFailed);
  updateEnabled();
});
// 触屏：左下摇杆移动，其余区域拖动转视角，点按查看
const touch = { id: null, ox: 0, oy: 0, x: 0, y: 0, look: null, lx: 0, ly: 0, moved: 0 };
if (isTouch) {
  canvas.addEventListener('touchstart', (e) => {
    for (const t of e.changedTouches) {
      const [cx, cy] = pt(t); // 页面转了 90° 时换算成页面坐标
      if (cx < viewW() * 0.4 && cy > viewH() * 0.45 && touch.id === null) { touch.id = t.identifier; touch.ox = touch.x = cx; touch.oy = touch.y = cy; ui.stick(true, touch.ox, touch.oy, 0, 0); }
      else if (touch.look === null) { touch.look = t.identifier; touch.lx = cx; touch.ly = cy; touch.moved = 0; touch.sx = cx; touch.sy = cy; }
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    for (const t of e.changedTouches) {
      const [cx, cy] = pt(t);
      if (t.identifier === touch.id) { touch.x = cx; touch.y = cy; ui.stick(true, touch.ox, touch.oy, touch.x - touch.ox, touch.y - touch.oy); }
      if (t.identifier === touch.look) { const dx = cx - touch.lx, dy = cy - touch.ly; touch.lx = cx; touch.ly = cy; touch.moved += Math.abs(dx) + Math.abs(dy); player.look(dx * 0.0045 * sens, dy * 0.0045 * sens); }
    }
    e.preventDefault();
  }, { passive: false });
  const end = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) { touch.id = null; ui.stick(false); }
      if (t.identifier === touch.look) { touch.look = null; if (touch.moved < 12) tapInspect(...pt(t)); }
    }
  };
  canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
}

// ── 查看藏品：屏幕中心射线（或触屏点按位置）+ 距离 4.2m 以内
const ray = new THREE.Raycaster(); ray.far = 4.2;
let target = null;
const center = new THREE.Vector2(0, 0);
function pick(ndc) {
  ray.setFromCamera(ndc, camera);
  const list = ctx.inspect.filter((i) => activeZones.has(i.zone) && i.center.distanceToSquared(camera.position) < 30);
  const hits = ray.intersectObjects(list.map((i) => i.mesh), false);
  if (!hits.length) return null;
  // 被墙挡住的不算：射线到命中点之间每 0.25m 检查一次是否在墙体里
  const h = hits[0], dir = ray.ray.direction;
  for (let d = 0.3; d < h.distance - 0.2; d += 0.25) { const p = camera.position.clone().addScaledVector(dir, d); if (phys.blocked(p.x, p.z, p.y)) return null; }
  return list.find((i) => i.mesh === h.object);
}
function tryInspect() { const t = target || pick(center); if (t) { if (document.pointerLockElement) document.exitPointerLock(); ui.openPanel(t, models); } }
function tapInspect(x, y) { const t = pick(new THREE.Vector2(x / viewW() * 2 - 1, -(y / viewH()) * 2 + 1)); if (t) ui.openPanel(t, models); }
ui.onClose = () => { updateEnabled(); if (!isTouch) lock(); };
ui.onOpen = () => updateEnabled();
// 参观随身册：打开时停下 3D 参观（主画面暂停渲染），关上后回到原处
const companion = new Companion({
  ui, getModels: () => models, goto: (it) => ui.onGoto(it),
  onOpen: () => { ui.companionOpen = true; keys.clear(); ui.stick(false); touch.id = null; updateEnabled(); },
  onClose: () => { ui.companionOpen = false; updateEnabled(); if (!isTouch) lock(); },
});
ui.onCompanion = (tab, key) => companion.open(tab, key);
ui.inHandbook = (t) => companion.inCollection(companion.entry(t.key));
ui.onTeleport = (stop) => { player.place(...stop.pos, stop.yaw, 0); setZone(zoneAt(player.pos)); if (!isTouch) lock(); };
ui.onGoto = (item) => {
  // 走到藏品前方约 2m 处、面向它；落点必须在藏品同一层、能站、中间没有墙
  const c = item.center;
  const floorY = item.zone === 'ext' ? 0 : item.zone === 'f1' ? F[0] : item.zone === 'f2' ? F[1] : item.zone === 'f3' ? F[2] : F.reduce((b, f) => Math.abs(f - (c.y - 1)) < Math.abs(b - (c.y - 1)) ? f : b, F[0]);
  const base = item.facing ? item.facing.clone() : new THREE.Vector3(camera.position.x - c.x, 0, camera.position.z - c.z).normalize();
  const clear = (x, z) => { for (let t = 0.15; t < 0.85; t += 0.05) { const px = x + (c.x - x) * t, pz = z + (c.z - z) * t; if (phys.blocked(px, pz, floorY + 1.5)) return false; } return true; };
  let best = null;
  outer: for (const d of [2.2, 1.8, 2.8, 1.5, 3.4]) for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.8, -1.8, 3.14]) {
    const dir = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a), x = c.x + dir.x * d, z = c.z + dir.z * d;
    const g = phys.groundAt(x, z, floorY, 0.3, 0.3);
    if (g === null) continue;
    const [px, pz] = phys.pushOut(x, z, g, 0.3);
    if (Math.hypot(px - x, pz - z) > 0.01 || !clear(x, z)) continue;
    best = [x, g, z]; break outer;
  }
  if (!best) return;
  const yaw = Math.atan2(-(c.x - best[0]), -(c.z - best[2]));
  const pitch = Math.atan2(c.y - (best[1] + 1.62), Math.hypot(c.x - best[0], c.z - best[2]));
  player.place(best[0], best[1], best[2], yaw, pitch); setZone(zoneAt(player.pos));
  if (!isTouch) lock();
};
ui.onQuality = (q) => applyQuality(q);
ui.onTime = (t) => { timeKey = t; try { localStorage.setItem('phm.t', t); } catch { /* */ } applyTime(); };
ui.onSens = (s) => { sens = s; try { localStorage.setItem('phm.s', String(s)); } catch { /* */ } };
ui.onCover = () => audio.start();
ui.onEnter = () => { tryLockLandscape(); audio.start(); started = true; updateEnabled(); if (isTouch) ui.setLocked(true); else lock(); };
ui.onMute = () => { audio.setMuted(!audio.muted); music.setEnabled(!audio.muted); ui.setMusic(music.enabled); try { localStorage.setItem('phm.mute', audio.muted ? '1' : '0'); } catch { /* */ } ui.setMuted(audio.muted); };
ui.onMusic = (on) => { music.setEnabled(on); ui.setMusic(on); try { localStorage.setItem('phm.music', on ? '1' : '0'); } catch { /* */ } };

let lastStep = 0;
function surfaceAt(p) {
  if (zone === 'ext') return p.y > 0.3 ? 'marble' : 'stone';
  if (zone === 'b1' || zone === 'shaft') return p.y < 0.8 ? 'stone' : 'marble';
  if (zone === 'stair') { const r = Math.hypot(p.x - 18, p.z + 8); return r > 1.3 && r < 3.9 && p.y > F[0] + 0.2 && Math.abs(p.y - F[1]) > 0.05 && Math.abs(p.y - F[2]) > 0.05 ? 'carpet' : 'marble'; }
  return zone === 'f3' ? 'wood' : 'carpet';
}
// ── 主循环
const clock = new THREE.Clock();
let fpsT = 0, fpsN = 0, fps = 60, lowFor = 0;
// 手机显存很紧：实测整座庄园的贴图约 790 MB（255 张，132 张大于 512），iPhone Safari 会因此把页面强制重载。
// 在第一次渲染之前，把场景里所有大于 limit 的贴图画到小画布上换掉（同一张源图只缩一次，克隆的贴图共用）。
function shrinkTextures(limit) {
  const done = new Map(); let n = 0, before = 0, after = 0;
  const shrink = (img) => {
    if (done.has(img)) return done.get(img);
    const w = img.width || img.naturalWidth || 0, h = img.height || img.naturalHeight || 0;
    let out = img;
    if (w && h && Math.max(w, h) > limit) {
      const k = limit / Math.max(w, h), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      out = c; n++; before += w * h; after += c.width * c.height;
      if (typeof img.close === 'function') { try { img.close(); } catch { /* ImageBitmap 已释放 */ } }
    }
    done.set(img, out); return out;
  };
  scene.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) for (const key in m) {
      const t = m[key];
      if (!t || !t.isTexture || t.isRenderTargetTexture || !t.image || t.isDataTexture || t.isCompressedTexture) continue;
      const img = shrink(t.image);
      if (img !== t.image) { t.image = img; t.needsUpdate = true; }
    }
  });
  console.log(`mobile textures: ${n} shrunk to ≤${limit}px, ${(before * 5.3 / 1e6).toFixed(0)} MB → ${(after * 5.3 / 1e6).toFixed(0)} MB (RGBA + mipmaps)`);
}

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  uniforms.uTime.value += dt;
  if (!window.__tour.ready) return;
  if (ui.companionOpen) return; // 随身册盖住了整个画面：不画 3D，省电
  // 输入 → 玩家
  let f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
  if (touch.id !== null) { const dx = touch.x - touch.ox, dy = touch.y - touch.oy, L = Math.hypot(dx, dy), R = 60; if (L > 6) { f = -dy / Math.max(L, R); s = dx / Math.max(L, R); } }
  player.input.f = f; player.input.s = s; player.input.run = keys.has('run') || (touch.id !== null && Math.hypot(touch.x - touch.ox, touch.y - touch.oy) > 90);
  if (!ui.panelOpen) player.update(dt);
  // 分区
  const z = zoneAt(player.pos); if (z !== zone) setZone(z);
  // 室内外环境平滑过渡
  const outside = zone === 'ext' ? 1 : 0;
  const under = zone === 'b1' ? 1 : 0;
  env.k += (outside - env.k) * (1 - Math.exp(-dt * 3));
  const k = env.k;
  hemi.color.setHex(0xffdcb0).lerp(new THREE.Color(env.hemiOut[0]), k);
  hemi.groundColor.setHex(0x2a1e16).lerp(new THREE.Color(env.hemiOut[1]), k);
  hemi.intensity = THREE.MathUtils.lerp(0.55, env.hemiOut[2], k);
  sun.intensity = THREE.MathUtils.lerp(env.sunI * 0.15, env.sunI, k);
  scene.environmentIntensity = THREE.MathUtils.lerp(0.32, 0.12, k);
  scene.fog.color.copy(new THREE.Color(0x2a2018)).lerp(env.fogOut, k);
  scene.fog.density = THREE.MathUtils.lerp(0.004, 0.011, k);
  renderer.toneMappingExposure = THREE.MathUtils.lerp(1.05, env.expOut, k) + under * 0.1;
  if (under) { hemi.intensity = 0.3; hemi.color.setHex(0xffd2a0); }
  // 灯光池
  pool.update(dt, camera.position, activeZones, uniforms.uTime.value);
  ctx.clock?.update();
  // 脚步声：头部晃动每过半个周期踩一步；地面材质按位置判断
  const stepN = Math.floor(player.bob / Math.PI);
  if (stepN !== lastStep) { lastStep = stepN; if (Math.hypot(player.vel.x, player.vel.y) > 0.5) audio.step(surfaceAt(player.pos)); }
  // 背景音乐：第一次进到室内（大厅）时开始
  if (started && zone !== 'ext') music.start();
  music.update(dt, zone);
  audio.update(dt, camera.position, { fountain: { x: -7, z: 14 }, fire: { x: -5, y: 1.5, z: -14 }, outside: zone === 'ext', night: timeKey === 'night' });
  for (const fn of ctx.anim || []) fn(dt, uniforms.uTime.value);
  // 阴影只在院子里时偶尔更新（静态场景）
  // （场景是静态的：阴影只在开场、切换昼夜 / 画质时各画一次，不做周期刷新，避免卡顿）
  // 对准的藏品
  if (!ui.panelOpen && !isTouch) { target = player.enabled ? pick(center) : null; ui.setTarget(target); }
  else if (isTouch && !ui.panelOpen) { target = pick(center); ui.setTarget(target, true); }
  // 渲染
  renderer.info.reset();
  if (composer) composer.render(); else renderer.render(scene, camera);
  stats.calls = renderer.info.render.calls; stats.tris = renderer.info.render.triangles;
  // 动态分辨率：持续低帧率时降低像素比
  fpsN++; fpsT += dt;
  if (fpsT > 1) {
    fps = fpsN / fpsT; fpsN = 0; fpsT = 0; ui.fps(fps);
    if (fps < 40) lowFor++; else lowFor = Math.max(0, lowFor - 1);
    if (lowFor >= 3 && pixelRatio > 0.75) { pixelRatio = Math.max(0.75, pixelRatio - 0.15); resize(); lowFor = 0; }
    if (fps > 58 && pixelRatio < Math.min(window.devicePixelRatio || 1, P.ratio)) { pixelRatio = Math.min(P.ratio, pixelRatio + 0.05); resize(); }
  }
}

// 调试 / 自测接口（tools/selftest.mjs 用）
window.__tour = {
  ready: false, THREE, player, phys, ctx, camera, renderer, scene,
  stats, music, companion, get zone() { return zone; }, get fps() { return fps; }, get target() { return target ? target.key : null; },
  teleport(x, y, z, yaw = 0, pitch = 0) { player.place(x, y, z, yaw, pitch); setZone(zoneAt(player.pos)); },
  setTime(t) { timeKey = t; applyTime(); }, setQuality: applyQuality,
  inspect() { return tryInspect(); },
  // 开发用：同步渲染 n 帧（每帧读 1 像素强制 GPU 完成），返回每帧毫秒数
  bench(n = 20) { const gl = renderer.getContext(), px = new Uint8Array(4); const t0 = performance.now(); for (let i = 0; i < n; i++) { if (composer) composer.render(); else renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; },
};

resize();
frame();
boot().catch((e) => { console.error(e); ui.error(String(e && e.message || e)); });
