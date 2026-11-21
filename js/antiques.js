// 十八、十九世纪欧洲大宅 / 城堡的陈设（全部用代码搭，不花 Lux3D 额度）：
//   落地座钟、三角钢琴、踏板竖琴、英式台球桌、玻璃陈列柜（瓷器 / 银器 / 珍奇）、
//   鎏金铜饰五斗柜、国际象棋桌、帆船模型、黄铜望远镜、浑天仪、绿叶挂毯、盾牌与交叉剑、
//   以及柜面上的小摆件（塞夫尔式带盖瓶、座钟、银烛台、醒酒器、玻璃罩鸟枝、墨水台）。
// 每个构件函数返回一个 Group：原点在落地中心，正面朝 +z。furnish(ctx) 负责摆放、碰撞和可查看登记。
// 这些都是照旧样式新做的陈设，介绍里也这样写（content.js），不编年代和出处。
import * as THREE from 'three';
import * as T from './textures.js';
import { floorDecal } from './fx.js';
import { inspectBox } from './world.js';
import { mergeGeometries as _mg } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
let M = null; // 共享材质（同一材质的小件在 mergeStatic 里会合成一次绘制）

function mats(ctx) {
  if (M) return M;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const wood = (tone, color, rough) => { const m = std({ map: T.mahogany(tone).map, color, roughness: rough, envMapIntensity: 1.0 }); return m; };
  M = {
    mahog: wood(0, 0xffffff, 0.34),
    rose: wood(1, 0x9a7a70, 0.16),          // 玫瑰木（钢琴）：深、抛光很亮
    walnut: wood(2, 0xffffff, 0.4),
    gilt: ctx.mats.gold, brass: ctx.mats.brass, iron: ctx.mats.iron,
    silver: std({ color: 0xdcdcdc, metalness: 1, roughness: 0.16 }),
    steel: std({ color: 0xc4c8cc, metalness: 1, roughness: 0.2, envMapIntensity: 1.3 }),
    steelDark: std({ color: 0x2a2c30, metalness: 0.8, roughness: 0.35 }),
    porc: std({ color: 0xf6f2ea, roughness: 0.12, envMapIntensity: 1.2 }),
    celeste: std({ color: 0x86c0dc, roughness: 0.12, envMapIntensity: 1.2 }),
    royal: std({ color: 0x1c347e, roughness: 0.12, envMapIntensity: 1.2 }),
    rosePorc: std({ color: 0xe0909e, roughness: 0.12, envMapIntensity: 1.2 }),
    green: std({ color: 0x2f6a4c, roughness: 0.14, envMapIntensity: 1.2 }),
    ivory: std({ color: 0xf0e6d0, roughness: 0.3 }),
    ebony: std({ color: 0x0c0a09, roughness: 0.25 }),
    baize: std({ color: 0x1d5a33, roughness: 1 }),
    leather: std({ color: 0x4a2216, roughness: 0.55 }),
    velvetR: std({ color: 0x4a1014, roughness: 0.95 }),
    velvetG: std({ color: 0x15281e, roughness: 0.95 }),
    velvetB: std({ color: 0x14203a, roughness: 0.95 }),
    marbleW: ctx.mats.trimInt,
    marbleK: ctx.mats.marbleDark,
    breche: std({ map: T.marble(true).map, color: 0xb07a68, roughness: 0.18 }),
    wax: std({ color: 0xf4ecd8, roughness: 0.6, emissive: 0x3a2a10 }),
    satin: std({ color: 0xc89a62, roughness: 0.45 }),
    string: std({ color: 0xe8d4a0, metalness: 0.6, roughness: 0.3 }),
    sail: std({ color: 0xe8dcc0, roughness: 0.9, side: THREE.DoubleSide }),
    coral: std({ color: 0xc8402e, roughness: 0.6 }),
    shell: std({ color: 0xf0d6c0, roughness: 0.35 }),
    amethyst: std({ color: 0x6a3a9a, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 }),
    quartz: std({ color: 0xe8f0f4, roughness: 0.05, transparent: true, opacity: 0.6, depthWrite: false }),
    malachite: std({ color: 0x1e6a48, roughness: 0.2 }),
    amber: std({ color: 0xb0601a, roughness: 0.05, transparent: true, opacity: 0.7, depthWrite: false }),
    crystal: std({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 2 }),
    glass: ctx.mats.clearGlass,
    feather: std({ color: 0xf2efe8, roughness: 0.8, side: THREE.DoubleSide }),
    bird: std({ color: 0x9a4a2a, roughness: 0.7 }),
    bird2: std({ color: 0x3a5a7a, roughness: 0.7 }),
    shade: std({ color: 0x1e4a2c, roughness: 0.4, side: THREE.DoubleSide }),
    bulb: new THREE.MeshBasicMaterial({ color: 0xfff0c8 }),
    dial: std({ map: T.clockFace(), roughness: 0.4 }),
    chess: std({ map: T.chessboard().map, roughness: 0.25 }),
  };
  const tp = T.tapestry();
  M.tapestry = std({ map: tp.map, bumpMap: tp.bump, bumpScale: 1.2, roughness: 1, side: THREE.DoubleSide });
  return M;
}

// ── 小工具
const add = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
// 盒子：UV 按米（木纹不被拉伸）；(x,y,z) 是中心
function boxGeo(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0], uv.getY(i) * dims[f][1]); }
  return geo;
}
const box = (g, m, w, h, d, x, y, z) => add(g, boxGeo(w, h, d), m, x, y, z);
const cyl = (g, m, rt, rb, h, x, y, z, seg = 16) => add(g, new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
const sph = (g, m, r, x, y, z, sc = [1, 1, 1], seg = 14) => { const o = add(g, new THREE.SphereGeometry(r, seg, Math.max(6, seg >> 1)), m, x, y, z); o.scale.set(...sc); return o; };
// 车削件：pts = [[半径, 高度], ...]（自下而上），(x,y,z) 是底面中心
const lathe = (g, m, pts, x, y, z, seg = 20, s = 1) => add(g, new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(0.0005, r * s), h * s)), seg), m, x, y, z);
// 两点之间的圆杆
function rod(g, m, r, a, b, seg = 8, r2 = r) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const o = add(g, new THREE.CylinderGeometry(r2, r, L, seg), m);
  o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const torus = (g, m, R, r, x, y, z, rx = PI / 2, arc = PI * 2) => { const o = add(g, new THREE.TorusGeometry(R, r, 6, 28, arc), m, x, y, z); o.rotation.x = rx; return o; };

// 车削的小柱腿（家具）
const LEG = [[0.035, 0], [0.03, 0.04], [0.022, 0.1], [0.028, 0.2], [0.04, 0.32], [0.032, 0.42], [0.026, 0.5], [0.034, 0.56], [0.04, 0.6]];

// ════════ 落地座钟（乔治时期英式：桃花心木箱、拱顶黄铜表盘、天鹅颈山花） ════════
export function longcaseClock(ctx) {
  const g = new THREE.Group(), w = M.mahog;
  box(g, w, 0.6, 0.04, 0.33, 0, 0.02, 0); box(g, w, 0.56, 0.32, 0.29, 0, 0.2, 0);
  box(g, w, 0.6, 0.04, 0.32, 0, 0.38, 0);
  box(g, w, 0.44, 1.04, 0.24, 0, 0.92, 0);
  box(g, w, 0.32, 0.82, 0.012, 0, 0.9, 0.125);
  box(g, M.brass, 0.03, 0.05, 0.006, 0.12, 0.92, 0.133);
  box(g, w, 0.52, 0.05, 0.29, 0, 1.465, 0);
  box(g, w, 0.54, 0.6, 0.3, 0, 1.79, 0);
  // 表盘：方形黄铜盘 + 上方半圆拱 + 白钟面
  box(g, M.brass, 0.38, 0.38, 0.01, 0, 1.74, 0.153);
  const arch = add(g, new THREE.CircleGeometry(0.19, 24, 0, PI), M.brass, 0, 1.93, 0.153);
  arch.position.z = 0.158;
  add(g, new THREE.CircleGeometry(0.155, 40), M.dial, 0, 1.74, 0.161);
  for (const sx of [-1, 1]) { cyl(g, M.mahog, 0.022, 0.022, 0.5, sx * 0.24, 1.79, 0.14); cyl(g, M.gilt, 0.03, 0.03, 0.03, sx * 0.24, 2.05, 0.14); cyl(g, M.gilt, 0.03, 0.03, 0.03, sx * 0.24, 1.53, 0.14); }
  box(g, w, 0.62, 0.07, 0.34, 0, 2.125, 0);
  // 天鹅颈山花（两段弧）+ 三只铜顶饰
  torus(g, w, 0.13, 0.03, 0.14, 2.16, 0.13, 0, PI * 0.62); torus(g, w, 0.13, 0.03, -0.14, 2.16, 0.13, 0, PI * 0.62).rotation.z = PI * 0.38;
  for (const x of [-0.27, 0, 0.27]) { cyl(g, w, 0.035, 0.035, 0.06, x, 2.19, 0.12); sph(g, M.brass, 0.032, x, 2.26, 0.12); add(g, new THREE.ConeGeometry(0.012, 0.07, 8), M.brass, x, 2.32, 0.12); }
  // 指针（实时走）
  const hands = new THREE.Group(); hands.userData.noMerge = true; hands.position.set(0, 1.74, 0.166); g.add(hands);
  const hand = (len, wd) => { const h = new THREE.Mesh(new THREE.BoxGeometry(wd, len, 0.004), M.ebony); h.geometry.translate(0, len / 2 - 0.015, 0); hands.add(h); return h; };
  const hh = hand(0.085, 0.012), mh = hand(0.125, 0.008);
  ctx.anim = ctx.anim || [];
  ctx.anim.push(() => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60; mh.rotation.z = -m / 60 * PI * 2; hh.rotation.z = -h / 12 * PI * 2; });
  return g;
}

// ════════ 三角钢琴（十九世纪玫瑰木壳；键盘在 +z 一侧，琴身向 -z 延伸） ════════
export function grandPiano() {
  const g = new THREE.Group(), r = M.rose;
  // 琴身平面轮廓：sy=-1 时向 -y 延伸（拉伸后转成水平用），sy=1 向 +y；k 为向中心收缩的比例（做空心侧板）
  const outline = (sy, k = 1, P = null) => {
    const s = P || new THREE.Shape(), q = (x, y) => [x * k, (y + 1.0) * k - 1.0].map((v, i) => (i ? -v * sy : v));
    s.moveTo(...q(-0.75, 0)); s.lineTo(...q(0.75, 0)); s.lineTo(...q(0.75, -0.45)); s.bezierCurveTo(...q(0.75, -0.95), ...q(0.1, -1.05), ...q(0.0, -1.5));
    s.quadraticCurveTo(...q(-0.15, -2.05), ...q(-0.5, -2.05)); s.quadraticCurveTo(...q(-0.75, -2.05), ...q(-0.75, -1.8)); s.lineTo(...q(-0.75, 0)); return s;
  };
  // 琴身（空心侧板）：拉伸后转成水平
  const rim = outline(-1); rim.holes.push(outline(-1, 0.955, new THREE.Path()));
  const body = new THREE.ExtrudeGeometry(rim, { depth: 0.3, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24 });
  body.rotateX(PI / 2); body.translate(0, 0.98, 0); add(g, body, r);
  // 底板（朝下）、音板（朝上）、金色铸铁架
  const bot = new THREE.ShapeGeometry(outline(-1), 24); bot.rotateX(PI / 2); add(g, bot, r, 0, 0.685, 0);
  const sb = new THREE.ShapeGeometry(outline(1, 0.96), 24); sb.rotateX(-PI / 2); add(g, sb, M.satin, 0, 0.9, 0);
  const fr = new THREE.ShapeGeometry(outline(1, 0.8), 24); fr.rotateX(-PI / 2); add(g, fr, M.gilt, 0, 0.93, 0);
  for (let i = 0; i < 22; i++) { const x = -0.6 + i * 0.055; rod(g, M.string, 0.0018, V(x, 0.945, -0.12), V(x * 0.85 - 0.08, 0.945, -1.85 + (x + 0.6) * 0.45)); }
  // 琴盖：铰链在左侧直边，右侧撑起
  const lid = new THREE.ExtrudeGeometry(outline(-1), { depth: 0.02, bevelEnabled: false, curveSegments: 24 });
  lid.rotateX(PI / 2); lid.translate(0.75, 0.02, 0);
  const lm = add(g, lid, r, -0.75, 0.99, 0); lm.rotation.z = 0.5;
  rod(g, r, 0.012, V(0.6, 0.99, -0.9), V(-0.75 + 1.35 * Math.cos(0.5) - 0.02, 0.99 + 1.35 * Math.sin(0.5) - 0.03, -0.9));
  // 键盘
  box(g, r, 1.56, 0.08, 0.32, 0, 0.71, 0.15);
  for (const sx of [-1, 1]) box(g, r, 0.07, 0.14, 0.32, sx * 0.745, 0.79, 0.15);
  box(g, M.ivory, 1.4, 0.025, 0.16, 0, 0.762, 0.2);
  const blk = [];
  for (let i = 0; i < 52; i++) { const n = i % 7; if (n === 2 || n === 6) continue; blk.push(boxGeo(0.013, 0.014, 0.095).translate(-0.69 + i * 0.0269 + 0.0135, 0.78, 0.16)); }
  add(g, _mg(blk), M.ebony);
  box(g, r, 1.44, 0.11, 0.03, 0, 0.83, 0.05);
  const desk = box(g, r, 0.9, 0.3, 0.02, 0, 1.13, -0.08); desk.rotation.x = -0.25;
  // 腿（车削）+ 竖琴形踏板架
  for (const [x, z] of [[-0.66, -0.06], [0.64, -0.12], [-0.5, -1.82]]) lathe(g, r, [[0.05, 0], [0.04, 0.05], [0.055, 0.18], [0.075, 0.42], [0.07, 0.55], [0.085, 0.65], [0.09, 0.68]], x, 0, z, 16);
  box(g, r, 0.24, 0.05, 0.08, 0, 0.1, -0.32);
  for (const sx of [-1, 1]) { const l = box(g, r, 0.03, 0.56, 0.03, sx * 0.08, 0.38, -0.32); l.rotation.z = sx * 0.12; }
  for (const x of [-0.06, 0, 0.06]) box(g, M.brass, 0.025, 0.012, 0.09, x, 0.08, -0.25);
  return g;
}

// 钢琴凳（皮面）
export function pianoBench() {
  const g = new THREE.Group();
  box(g, M.leather, 0.86, 0.08, 0.36, 0, 0.5, 0); box(g, M.rose, 0.9, 0.06, 0.4, 0, 0.44, 0);
  for (const [x, z] of [[-0.4, -0.15], [0.4, -0.15], [-0.4, 0.15], [0.4, 0.15]]) lathe(g, M.rose, LEG, x, 0, z, 12, 0.7);
  return g;
}

// ════════ 踏板竖琴（鎏金柱、侧视为三角形） ════════
export function harp() {
  const g = new THREE.Group();
  box(g, M.gilt, 0.34, 0.08, 0.52, 0, 0.04, 0.02);
  for (let i = 0; i < 7; i++) box(g, M.brass, 0.02, 0.01, 0.07, -0.15 + i * 0.05, 0.03, 0.3);
  // 前柱
  lathe(g, M.gilt, [[0.05, 0], [0.04, 0.06], [0.034, 0.3], [0.036, 1.4], [0.05, 1.46], [0.07, 1.52], [0.06, 1.6], [0.04, 1.66]], 0, 0.08, 0.3, 16);
  sph(g, M.gilt, 0.05, 0, 1.78, 0.3);
  // 共鸣箱：下宽上窄，斜向后
  const sb = new THREE.BoxGeometry(1, 1, 1), p = sb.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5; p.setX(i, p.getX(i) * (0.32 - 0.22 * t)); p.setZ(i, p.getZ(i) * (0.2 - 0.12 * t)); }
  sb.computeVertexNormals();
  const a = V(0, 0.12, 0.2), b = V(0, 1.45, -0.26), d = new THREE.Vector3().subVectors(b, a), L = d.length();
  sb.scale(1, L, 1);
  const box1 = add(g, sb, M.satin); box1.position.copy(a).addScaledVector(d, 0.5); box1.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  // 琴颈：从共鸣箱顶部拱到前柱顶
  const neck = new THREE.CubicBezierCurve3(V(0, 1.45, -0.26), V(0, 1.82, -0.18), V(0, 1.48, 0.12), V(0, 1.7, 0.3));
  add(g, new THREE.TubeGeometry(neck, 32, 0.032, 8, false), M.gilt);
  // 琴弦：从共鸣箱中线竖直向上到琴颈
  const pts = neck.getPoints(80), strs = [];
  for (let i = 0; i < 34; i++) {
    const t = 0.06 + i * 0.026, sp = V(0, a.y + d.y * t, a.z + d.z * t);
    let best = pts[0]; for (const q of pts) if (Math.abs(q.z - sp.z) < Math.abs(best.z - sp.z) && q.y > sp.y) best = q;
    if (best.y <= sp.y + 0.05) continue;
    strs.push(new THREE.CylinderGeometry(0.0016, 0.0016, best.y - sp.y, 4).translate(0, (best.y + sp.y) / 2, sp.z + 0.015));
  }
  if (strs.length) add(g, _mg(strs), M.string);
  return g;
}
export function musicStand() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3; rod(g, M.walnut, 0.012, V(0, 0.25, 0), V(Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22)); }
  rod(g, M.walnut, 0.014, V(0, 0.2, 0), V(0, 1.1, 0));
  const d = box(g, M.walnut, 0.48, 0.32, 0.015, 0, 1.22, 0.02); d.rotation.x = -0.35;
  const sheet = box(g, M.porc, 0.42, 0.28, 0.004, 0, 1.225, 0.032); sheet.rotation.x = -0.35;
  return g;
}

// ════════ 英式台球桌（十九世纪：桃花心木、八条车削腿、绿呢、三球） ════════
export function billiardTable() {
  const g = new THREE.Group(), L = 3.7, Wd = 1.95, w = M.mahog;
  box(g, M.baize, L - 0.3, 0.04, Wd - 0.27, 0, 0.8, 0);
  for (const sz of [-1, 1]) { box(g, w, L, 0.08, 0.13, 0, 0.84, sz * (Wd / 2 - 0.065)); box(g, M.baize, L - 0.3, 0.035, 0.04, 0, 0.838, sz * (Wd / 2 - 0.15)); }
  for (const sx of [-1, 1]) { box(g, w, 0.13, 0.08, Wd - 0.26, sx * (L / 2 - 0.065), 0.84, 0); box(g, M.baize, 0.04, 0.035, Wd - 0.3, sx * (L / 2 - 0.15), 0.838, 0); }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) {
    const px = x * (L / 2 - 0.12), pz = z * (Wd / 2 - 0.1);
    cyl(g, M.ebony, 0.055, 0.055, 0.012, px, 0.885, pz); sph(g, M.leather, 0.07, px, 0.72, pz, [1, 0.8, 1]);
  }
  box(g, w, L - 0.12, 0.22, Wd - 0.12, 0, 0.68, 0);
  box(g, M.brass, L - 0.1, 0.015, Wd - 0.1, 0, 0.575, 0);
  for (const x of [-1.55, -0.52, 0.52, 1.55]) for (const z of [-0.78, 0.78]) lathe(g, w, [[0.07, 0], [0.09, 0.03], [0.075, 0.08], [0.06, 0.13], [0.1, 0.26], [0.11, 0.34], [0.09, 0.43], [0.07, 0.49], [0.085, 0.54], [0.095, 0.57]], x, 0, z, 14);
  sph(g, M.ivory, 0.026, -0.9, 0.846, 0.12); sph(g, M.ivory, 0.026, 0.65, 0.846, -0.3); sph(g, M.coral, 0.026, 1.2, 0.846, 0.1);
  rod(g, M.walnut, 0.007, V(-1.6, 0.875, 0.5), V(-0.15, 0.875, 0.32), 8, 0.004);
  return g;
}
// 台球桌上方的三盏绿罩灯（从天花垂下）
export function billiardLamp(drop) {
  const g = new THREE.Group();
  for (const x of [-0.9, 0.9]) rod(g, M.brass, 0.008, V(x, drop, 0), V(x * 0.3, 0.12, 0));
  box(g, M.brass, 2.3, 0.03, 0.03, 0, 0.12, 0);
  for (const x of [-1, 0, 1]) {
    const sh = add(g, new THREE.CylinderGeometry(0.05, 0.22, 0.18, 20, 1, true), M.shade, x, 0, 0);
    sph(g, M.bulb, 0.04, x, -0.03, 0);
    cyl(g, M.brass, 0.012, 0.012, 0.06, x, 0.1, 0);
    sh.userData.k = 1;
  }
  return g;
}
export function cueStand() {
  const g = new THREE.Group();
  lathe(g, M.mahog, [[0.2, 0], [0.2, 0.05], [0.16, 0.08], [0.05, 0.12], [0.04, 1.0], [0.06, 1.05], [0.03, 1.1]], 0, 0, 0, 20);
  torus(g, M.mahog, 0.15, 0.02, 0, 1.0, 0); torus(g, M.mahog, 0.15, 0.02, 0, 0.12, 0);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; rod(g, M.walnut, 0.012, V(Math.cos(a) * 0.14, 0.1, Math.sin(a) * 0.14), V(Math.cos(a) * 0.16, 1.48, Math.sin(a) * 0.16), 6, 0.006); }
  return g;
}

// ════════ 小摆件 ════════
// 塞夫尔式带盖瓶：彩釉瓶身 + 鎏金圈 + 金钮。h = 总高
export function urn(g, color, h, x, y, z) {
  const k = h / 0.9;
  lathe(g, color, [[0.0, 0], [0.2, 0], [0.22, 0.04], [0.12, 0.1], [0.1, 0.16], [0.24, 0.3], [0.32, 0.46], [0.31, 0.6], [0.2, 0.72], [0.15, 0.78], [0.19, 0.8], [0.2, 0.84], [0.0, 0.88]], x, y, z, 24, k);
  for (const [R, yy] of [[0.21, 0.03], [0.11, 0.16], [0.24, 0.66], [0.195, 0.81]]) torus(g, M.gilt, R * k, 0.012 * k, x, y + yy * k, z);
  sph(g, M.gilt, 0.05 * k, x, y + 0.9 * k, z);
}
export function candlestick(g, m, x, y, z, h = 0.3, lit = null) {
  const k = h / 0.3;
  lathe(g, m, [[0.07, 0], [0.065, 0.015], [0.03, 0.03], [0.018, 0.06], [0.026, 0.12], [0.016, 0.2], [0.02, 0.26], [0.032, 0.28], [0.03, 0.3]], x, y, z, 16, k);
  cyl(g, M.wax, 0.012, 0.012, 0.12, x, y + h + 0.06, z, 8);
  if (lit) lit.glows.add(V(x, y + h + 0.135, z), 0.045, 0xffb050, 0);
}
export function mantelClock(g, x, y, z, rot = 0) {
  const c = new THREE.Group();
  box(c, M.marbleW, 0.4, 0.05, 0.16, 0, 0.045, 0);
  for (const [dx, dz] of [[-0.17, -0.06], [0.17, -0.06], [-0.17, 0.06], [0.17, 0.06]]) sph(c, M.gilt, 0.022, dx, 0.018, dz);
  box(c, M.gilt, 0.2, 0.08, 0.12, 0, 0.11, 0);
  const drum = cyl(c, M.gilt, 0.1, 0.1, 0.11, 0, 0.25, 0, 28); drum.rotation.x = PI / 2;
  const face = add(c, new THREE.CircleGeometry(0.078, 32), M.dial, 0, 0.25, 0.0565);
  face.userData.k = 1;
  torus(c, M.gilt, 0.085, 0.01, 0, 0.25, 0.056, 0);
  lathe(c, M.gilt, [[0.04, 0], [0.025, 0.03], [0.04, 0.07], [0.02, 0.1], [0.0, 0.12]], 0, 0.35, 0, 16);
  for (const sx of [-1, 1]) { sph(c, M.porc, 0.03, sx * 0.15, 0.1, 0, [1, 1.6, 1]); sph(c, M.porc, 0.018, sx * 0.15, 0.17, 0); }
  c.position.set(x, y, z); c.rotation.y = rot; g.add(c);
}
export function decanterSet(g, x, y, z) {
  cyl(g, M.silver, 0.2, 0.2, 0.012, x, y + 0.006, z, 32); torus(g, M.silver, 0.2, 0.006, x, y + 0.013, z);
  for (const dx of [-0.07, 0.07]) {
    lathe(g, M.amber, [[0.0, 0], [0.06, 0], [0.065, 0.08], [0.055, 0.14], [0.02, 0.18], [0.018, 0.22], [0.025, 0.23]], x + dx, y + 0.012, z - 0.05, 16);
    sph(g, M.crystal, 0.022, x + dx, y + 0.27, z - 0.05);
  }
  for (const [dx, dz] of [[-0.11, 0.09], [-0.04, 0.12], [0.04, 0.12], [0.11, 0.09]]) lathe(g, M.crystal, [[0.0, 0], [0.025, 0], [0.004, 0.01], [0.004, 0.05], [0.03, 0.07], [0.032, 0.11]], x + dx, y + 0.012, z + dz, 12);
}
export function bellJar(g, x, y, z) {
  cyl(g, M.ebony, 0.14, 0.15, 0.04, x, y + 0.02, z, 28);
  rod(g, M.walnut, 0.012, V(x - 0.06, y + 0.04, z), V(x + 0.03, y + 0.22, z + 0.02));
  rod(g, M.walnut, 0.008, V(x, y + 0.14, z), V(x + 0.08, y + 0.2, z - 0.03));
  for (let i = 0; i < 6; i++) sph(g, M.green, 0.018, x + 0.02 + i * 0.012, y + 0.2 + (i % 2) * 0.02, z - 0.02 + (i % 3) * 0.012, [1.6, 0.4, 1]);
  sph(g, M.bird, 0.032, x + 0.02, y + 0.255, z, [1.4, 1, 1]); sph(g, M.bird2, 0.02, x + 0.058, y + 0.275, z); add(g, new THREE.ConeGeometry(0.006, 0.02, 6), M.gilt, x + 0.08, y + 0.275, z).rotation.z = -PI / 2;
  const dome = new THREE.Group(); dome.userData.noMerge = true;
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 28, 1, true), M.glass); c.position.y = 0.17; dome.add(c);
  const hm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 28, 8, 0, PI * 2, 0, PI / 2), M.glass); hm.position.y = 0.3; dome.add(hm);
  dome.children.forEach((o) => (o.renderOrder = 4)); dome.position.set(x, y, z); g.add(dome);
}
export function inkstand(g, x, y, z, rot = 0) {
  const c = new THREE.Group();
  box(c, M.silver, 0.32, 0.015, 0.2, 0, 0.008, 0);
  for (const dx of [-0.08, 0.08]) { cyl(c, M.crystal, 0.035, 0.035, 0.06, dx, 0.045, -0.02, 12); cyl(c, M.silver, 0.038, 0.038, 0.012, dx, 0.08, -0.02, 12); }
  const q = add(c, new THREE.PlaneGeometry(0.03, 0.22), M.feather, 0.1, 0.16, -0.02); q.rotation.z = -0.35;
  rod(c, M.ivory, 0.003, V(0.07, 0.04, -0.02), V(0.12, 0.25, -0.02));
  c.position.set(x, y, z); c.rotation.y = rot; g.add(c);
}

// ════════ 玻璃陈列柜（城堡藏品柜）：下部带门矮柜 + 上部三面玻璃 + 两层隔板 ════════
// kind: porcelain 瓷器 / silver 银器 / curio 珍奇柜。返回 { g, shelves: [y...] }
export function vitrine(ctx, kind, W = 1.3) {
  const g = new THREE.Group(), w = M.mahog, D = 0.5, back = kind === 'silver' ? M.velvetB : kind === 'curio' ? M.velvetG : M.velvetR;
  box(g, w, W, 0.1, D, 0, 0.05, 0);
  box(g, w, W - 0.04, 0.72, D - 0.04, 0, 0.46, 0);
  for (const sx of [-1, 1]) { box(g, w, W / 2 - 0.1, 0.56, 0.014, sx * W / 4, 0.46, D / 2 - 0.013); sph(g, M.gilt, 0.014, sx * 0.05, 0.5, D / 2); }
  box(g, M.gilt, W, 0.025, D, 0, 0.835, 0);
  const y0 = 0.85, H = 1.35;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, w, 0.045, H, 0.045, sx * (W / 2 - 0.0225), y0 + H / 2, sz * (D / 2 - 0.0225));
  box(g, back, W - 0.04, H, 0.02, 0, y0 + H / 2, -D / 2 + 0.03);
  box(g, w, W, 0.06, D, 0, y0 + H + 0.03, 0);
  box(g, w, W + 0.08, 0.1, D + 0.06, 0, y0 + H + 0.11, 0.0);
  box(g, M.gilt, W + 0.1, 0.02, D + 0.08, 0, y0 + H + 0.17, 0);
  // 顶上的鎏金冠饰：中央涡卷牌 + 两只小瓶顶饰
  sph(g, M.gilt, 0.1, 0, y0 + H + 0.27, 0.02, [1.3, 0.9, 0.25]);
  for (const sx of [-1, 1]) lathe(g, M.gilt, [[0.04, 0], [0.025, 0.03], [0.045, 0.08], [0.02, 0.12], [0.0, 0.15]], sx * (W / 2 - 0.06), y0 + H + 0.18, 0, 14);
  const shelves = [y0 + 0.45, y0 + 0.9];
  for (const sy of shelves) box(g, w, W - 0.09, 0.018, D - 0.08, 0, sy, -0.01);
  // 玻璃：正面 + 两侧（最后画）
  const gl = [];
  gl.push(new THREE.PlaneGeometry(W - 0.09, H - 0.02).translate(0, y0 + H / 2, D / 2 - 0.02));
  for (const sx of [-1, 1]) gl.push(new THREE.PlaneGeometry(D - 0.09, H - 0.02).rotateY(PI / 2).translate(sx * (W / 2 - 0.02), y0 + H / 2, 0));
  const gm = add(g, _mg(gl), M.glass); gm.renderOrder = 3;
  // 内容
  const fill = { porcelain: fillPorcelain, silver: fillSilver, curio: fillCurio }[kind];
  fill(ctx, g, [y0 + 0.012, shelves[0] + 0.01, shelves[1] + 0.01], W);
  return { g, shelves };
}
function plateOnStand(g, m, rim, x, y, z, r = 0.12) {
  const p = add(g, new THREE.CylinderGeometry(r, r * 0.7, 0.012, 28), m, x, y + r + 0.01, z - 0.12); p.rotation.x = PI / 2 - 0.25;
  const t = torus(g, rim, r * 0.92, 0.008, x, y + r + 0.01, z - 0.114, 0.25); t.rotation.x = -0.25;
  const c = add(g, new THREE.CircleGeometry(r * 0.45, 20), rim, x, y + r + 0.013, z - 0.11); c.rotation.x = -0.25;
  rod(g, M.brass, 0.004, V(x - 0.05, y, z - 0.08), V(x, y + r * 0.6, z - 0.13)); rod(g, M.brass, 0.004, V(x + 0.05, y, z - 0.08), V(x, y + r * 0.6, z - 0.13));
}
function cup(g, m, x, y, z) {
  cyl(g, m, 0.05, 0.05, 0.006, x, y + 0.003, z, 20);
  lathe(g, m, [[0.0, 0], [0.022, 0], [0.03, 0.02], [0.036, 0.055], [0.037, 0.06]], x, y + 0.006, z, 16);
  torus(g, M.gilt, 0.036, 0.003, x, y + 0.064, z);
  const h = torus(g, m, 0.014, 0.004, x + 0.04, y + 0.035, z, 0, PI * 2); h.rotation.set(0, 0, 0);
}
function figurine(g, dress, x, y, z) {
  cyl(g, M.porc, 0.035, 0.04, 0.012, x, y + 0.006, z, 16);
  add(g, new THREE.ConeGeometry(0.035, 0.09, 16), dress, x, y + 0.057, z);
  sph(g, M.porc, 0.016, x, y + 0.112, z, [1, 1.3, 1]); sph(g, M.porc, 0.013, x, y + 0.14, z);
}
function fillPorcelain(ctx, g, ys, W) {
  urn(g, M.celeste, 0.38, -W * 0.3, ys[0], 0); urn(g, M.celeste, 0.38, W * 0.3, ys[0], 0);
  plateOnStand(g, M.porc, M.royal, 0, ys[0], 0.02, 0.14);
  for (const [i, m] of [[-1, M.rosePorc], [0, M.porc], [1, M.rosePorc]]) cup(g, m, i * W * 0.24, ys[1], 0.04);
  plateOnStand(g, M.porc, M.green, -W * 0.36, ys[1], 0.02, 0.1); plateOnStand(g, M.porc, M.green, W * 0.36, ys[1], 0.02, 0.1);
  urn(g, M.royal, 0.3, 0, ys[2], -0.02);
  figurine(g, M.rosePorc, -W * 0.28, ys[2], 0.05); figurine(g, M.celeste, W * 0.28, ys[2], 0.05);
  ctx.models.many('B008', { pos: [W * 0.12, ys[1], -0.06], rot: 0.4, scale: 0.6, group: g });
}
function goblet(g, x, y, z, h = 0.2) { lathe(g, M.silver, [[0.0, 0], [0.05, 0], [0.045, 0.01], [0.012, 0.03], [0.01, 0.09], [0.02, 0.11], [0.045, 0.14], [0.05, 0.2], [0.048, 0.2]].map(([r, yy]) => [r, yy * h / 0.2]), x, y, z, 18); }
function tankard(g, x, y, z) { lathe(g, M.silver, [[0.0, 0], [0.05, 0], [0.052, 0.01], [0.045, 0.03], [0.045, 0.14], [0.05, 0.15], [0.05, 0.155]], x, y, z, 18); const h = torus(g, M.silver, 0.035, 0.007, x + 0.05, y + 0.08, z, 0, PI); h.rotation.set(0, 0, -PI / 2); }
function fillSilver(ctx, g, ys, W) {
  ctx.models.many('B011', { pos: [0, ys[0], 0], scale: 0.85, group: g });
  candlestick(g, M.silver, -W * 0.33, ys[0], 0, 0.3); candlestick(g, M.silver, W * 0.33, ys[0], 0, 0.3);
  plateOnStand(g, M.silver, M.gilt, -W * 0.16, ys[0], 0.02, 0.13);
  for (const i of [-1.5, -0.5, 0.5, 1.5]) goblet(g, i * W * 0.17, ys[1], 0.03, 0.2);
  tankard(g, -W * 0.36, ys[2], 0.0); tankard(g, W * 0.36, ys[2], 0.0);
  plateOnStand(g, M.silver, M.gilt, 0, ys[2], 0.0, 0.15);
}
function fillCurio(ctx, g, ys, W) {
  // 底层：红珊瑚枝、鸵鸟蛋杯、大海螺
  const coral = (x, y, z) => { const br = (a, b, d) => { rod(g, M.coral, 0.008 * (3 - d) / 3 + 0.003, a, b, 6); if (d < 3) for (const s of [-1, 1]) { const dir = new THREE.Vector3().subVectors(b, a).multiplyScalar(0.7); dir.applyAxisAngle(V(0, 0, 1), s * 0.55).applyAxisAngle(V(0, 1, 0), s * 0.8); br(b, b.clone().add(dir), d + 1); } }; cyl(g, M.ebony, 0.05, 0.06, 0.04, x, y + 0.02, z, 16); br(V(x, y + 0.04, z), V(x, y + 0.14, z), 0); };
  coral(-W * 0.3, ys[0], 0);
  cyl(g, M.gilt, 0.05, 0.06, 0.02, 0, ys[0] + 0.01, 0, 16); rod(g, M.gilt, 0.012, V(0, ys[0] + 0.02, 0), V(0, ys[0] + 0.12, 0)); sph(g, M.ivory, 0.07, 0, ys[0] + 0.2, 0, [1, 1.3, 1]); torus(g, M.gilt, 0.068, 0.006, 0, ys[0] + 0.2, 0);
  const conch = add(g, new THREE.ConeGeometry(0.06, 0.2, 18), M.shell, W * 0.3, ys[0] + 0.06, 0.02); conch.rotation.z = PI / 2 + 0.3; torus(g, M.shell, 0.04, 0.02, W * 0.3 + 0.08, ys[0] + 0.04, 0.02, 0);
  // 中层：矿物晶簇（紫晶、水晶、孔雀石）
  const crystal = (m, x, y, z, n) => { for (let i = 0; i < n; i++) { const c = add(g, new THREE.OctahedronGeometry(0.03 + (i % 3) * 0.012), m, x + Math.sin(i * 2.1) * 0.05, y + 0.03 + (i % 2) * 0.02, z + Math.cos(i * 1.7) * 0.03); c.scale.set(0.6, 1.6, 0.6); c.rotation.set(Math.sin(i) * 0.5, i, Math.cos(i) * 0.4); } };
  crystal(M.amethyst, -W * 0.3, ys[1], 0.02, 7); crystal(M.quartz, 0, ys[1], 0.02, 6);
  sph(g, M.malachite, 0.06, W * 0.3, ys[1] + 0.04, 0.02, [1.3, 0.7, 1]);
  // 上层：菊石、扇贝、羊皮卷
  for (let i = 0; i < 4; i++) torus(g, M.shell, 0.06 - i * 0.014, 0.013 - i * 0.002, -W * 0.3 + i * 0.006, ys[2] + 0.07, 0.02, 0);
  const sc = add(g, new THREE.CircleGeometry(0.07, 14, 0, PI), M.shell, 0, ys[2] + 0.02, 0.04); sc.rotation.x = -0.3;
  ctx.models.many('B088', { pos: [W * 0.3, ys[2], 0.02], rot: 0.5, scale: 1.1, group: g });
}

// ════════ 鎏金铜饰五斗柜（大理石面）。返回柜面高度 ════════
export function commode(W = 1.3) {
  const g = new THREE.Group(), w = M.walnut, D = 0.58;
  box(g, w, W - 0.04, 0.62, D - 0.04, 0, 0.47, 0);
  for (const [yy, hh] of [[0.62, 0.24], [0.33, 0.24]]) {
    box(g, M.mahog, W - 0.16, hh, 0.02, 0, yy, D / 2 - 0.01);
    for (const sx of [-1, 1]) { const h = torus(g, M.gilt, 0.035, 0.007, sx * W * 0.25, yy - 0.02, D / 2 + 0.012, 0, PI); h.rotation.set(0, 0, PI); box(g, M.gilt, 0.05, 0.03, 0.01, sx * W * 0.25, yy + 0.02, D / 2 + 0.008); }
    box(g, M.gilt, 0.05, 0.06, 0.01, 0, yy, D / 2 + 0.006);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(g, M.gilt, 0.04, 0.24, 0.04, sx * (W / 2 - 0.02), 0.66, sz * (D / 2 - 0.02));
    const leg = new THREE.QuadraticBezierCurve3(V(0, 0.16, 0), V(sx * 0.05, 0.08, sz * 0.05), V(sx * 0.02, 0, sz * 0.02));
    const t = add(g, new THREE.TubeGeometry(leg, 8, 0.028, 8), w, sx * (W / 2 - 0.06), 0, sz * (D / 2 - 0.06)); t.userData.k = 1;
    sph(g, M.gilt, 0.025, sx * (W / 2 - 0.04), 0.012, sz * (D / 2 - 0.04));
  }
  box(g, w, W - 0.06, 0.05, 0.02, 0, 0.14, D / 2 - 0.02);
  box(g, M.breche, W + 0.04, 0.035, D + 0.03, 0, 0.8, 0);
  return g;
}
// 长方桌（车削腿）
export function sideTable(W = 1.2, D = 0.6, H = 0.78) {
  const g = new THREE.Group();
  box(g, M.mahog, W, 0.04, D, 0, H - 0.02, 0); box(g, M.mahog, W - 0.1, 0.12, D - 0.1, 0, H - 0.1, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) lathe(g, M.mahog, LEG, sx * (W / 2 - 0.08), 0, sz * (D / 2 - 0.08), 12, (H - 0.16) / 0.6);
  return g;
}
// 黑大理石方柱展台
export function plinth(h = 1.0, w = 0.5) {
  const g = new THREE.Group();
  box(g, M.marbleK, w + 0.1, 0.08, w + 0.1, 0, 0.04, 0); box(g, M.marbleK, w, h - 0.16, w, 0, h / 2, 0); box(g, M.marbleK, w + 0.08, 0.08, w + 0.08, 0, h - 0.04, 0);
  box(g, M.gilt, w + 0.005, 0.02, w + 0.005, 0, h - 0.12, 0);
  return g;
}

// ════════ 国际象棋桌（三足单柱桌 + 嵌木棋盘 + 32 枚车削棋子） ════════
export function chessTable() {
  const g = new THREE.Group(), H = 0.74, S = 0.62;
  box(g, M.mahog, S, 0.035, S, 0, H - 0.0175, 0);
  const top = add(g, new THREE.PlaneGeometry(S, S), M.chess, 0, H + 0.001, 0); top.rotation.x = -PI / 2;
  lathe(g, M.mahog, [[0.05, 0], [0.06, 0.08], [0.04, 0.14], [0.035, 0.35], [0.05, 0.5], [0.04, 0.58], [0.06, 0.66], [0.08, 0.7]], 0, 0.0, 0, 16);
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + PI / 2; const c = new THREE.QuadraticBezierCurve3(V(0, 0.12, 0), V(Math.cos(a) * 0.2, 0.1, Math.sin(a) * 0.2), V(Math.cos(a) * 0.3, 0.01, Math.sin(a) * 0.3)); add(g, new THREE.TubeGeometry(c, 10, 0.022, 8), M.mahog).userData.k = 1; }
  const q = (S - 2 * S * 40 / 512) / 8, o = -S / 2 + S * 40 / 512 + q / 2;
  const sq = (i, j) => [o + i * q, o + j * q];
  const piece = (kind, m, i, j) => {
    const [x, z] = sq(i, j), y = H;
    const base = [[0.018, 0], [0.018, 0.005], [0.013, 0.009]];
    if (kind === 'p') { lathe(g, m, [...base, [0.008, 0.022], [0.011, 0.025], [0.006, 0.028]], x, y, z, 12); sph(g, m, 0.009, x, y + 0.034, z, [1, 1, 1], 10); }
    else if (kind === 'r') lathe(g, m, [...base, [0.011, 0.03], [0.014, 0.034], [0.014, 0.042], [0.0, 0.042]], x, y, z, 12);
    else if (kind === 'n') { lathe(g, m, [...base, [0.011, 0.016]], x, y, z, 12); const h = box(g, m, 0.012, 0.03, 0.022, x, y + 0.03, z); h.rotation.x = j < 4 ? 0.35 : -0.35; }
    else if (kind === 'b') { lathe(g, m, [...base, [0.008, 0.03], [0.012, 0.034]], x, y, z, 12); sph(g, m, 0.011, x, y + 0.046, z, [1, 1.5, 1], 10); }
    else { const tall = kind === 'k' ? 0.05 : 0.046; lathe(g, m, [...base, [0.009, tall - 0.012], [0.015, tall - 0.006], [0.012, tall], [0.0, tall]], x, y, z, 12); if (kind === 'k') { box(g, m, 0.004, 0.02, 0.004, x, y + tall + 0.01, z); box(g, m, 0.013, 0.004, 0.004, x, y + tall + 0.012, z); } else sph(g, m, 0.006, x, y + tall + 0.004, z, [1, 1, 1], 8); }
  };
  const back = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let i = 0; i < 8; i++) { piece(back[i], M.ivory, i, 7); piece('p', M.ivory, i, 6); piece(back[i], M.ebony, i, 0); piece('p', M.ebony, i, 1); }
  return g;
}

// ════════ 三桅帆船模型（玻璃罩 + 桃花心木座） ════════
export function shipModel() {
  const g = new THREE.Group();
  box(g, M.mahog, 1.0, 0.06, 0.42, 0, 0.03, 0);
  // 船体：纺锤形车削件横放、压扁
  const hull = new THREE.LatheGeometry([[0, 0], [0.05, 0.04], [0.075, 0.14], [0.08, 0.4], [0.075, 0.62], [0.06, 0.72], [0, 0.78]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
  hull.translate(0, -0.39, 0); hull.rotateZ(-PI / 2); hull.scale(1, 1.1, 0.95);
  const hm = add(g, hull, M.walnut, 0, 0.2, 0); hm.userData.k = 1;
  box(g, M.satin, 0.7, 0.012, 0.13, 0, 0.27, 0);
  box(g, M.walnut, 0.16, 0.08, 0.14, -0.3, 0.3, 0);
  box(g, M.gilt, 0.7, 0.01, 0.152, 0, 0.23, 0);
  for (const x of [-0.24, 0.24]) { rod(g, M.brass, 0.008, V(x, 0.06, 0), V(x, 0.15, 0)); }
  const mast = (x, h) => {
    rod(g, M.walnut, 0.008, V(x, 0.27, 0), V(x, 0.27 + h, 0));
    for (const [yy, w] of [[0.38, 1], [0.62, 0.8]]) {
      const y = 0.27 + h * yy, sw = 0.22 * w;
      rod(g, M.walnut, 0.004, V(x, y + 0.11 * w, -sw / 2), V(x, y + 0.11 * w, sw / 2));
      const sail = new THREE.PlaneGeometry(sw, 0.2 * w, 4, 1), p = sail.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) / sw * PI) * 0.025);
      sail.rotateY(PI / 2); sail.translate(x + 0.01, y, 0); add(g, sail, M.sail);
    }
  };
  mast(-0.2, 0.42); mast(0.02, 0.5); mast(0.22, 0.38);
  rod(g, M.walnut, 0.006, V(0.38, 0.28, 0), V(0.6, 0.36, 0));
  const jib = new THREE.BufferGeometry().setFromPoints([V(0.58, 0.355, 0), V(0.24, 0.62, 0), V(0.3, 0.3, 0)]); jib.computeVertexNormals(); add(g, jib, M.sail);
  const flag = add(g, new THREE.PlaneGeometry(0.06, 0.035), M.coral, 0.04, 0.8, 0); flag.rotation.y = PI / 2;
  // 玻璃罩
  const gl = new THREE.Group(); gl.userData.noMerge = true;
  const gc = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 0.38), M.glass); gc.position.y = 0.37; gc.renderOrder = 4; gl.add(gc);
  g.add(gl);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, M.brass, 0.012, 0.62, 0.012, sx * 0.48, 0.37, sz * 0.19);
  box(g, M.mahog, 1.0, 0.03, 0.42, 0, 0.695, 0);
  return g;
}

// ════════ 黄铜望远镜（三脚木架） ════════
export function telescope() {
  const g = new THREE.Group(), top = V(0, 1.1, 0);
  for (let i = 0; i < 3; i++) { const a = i * PI * 2 / 3 + PI / 6; rod(g, M.mahog, 0.018, top, V(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42), 8, 0.012); }
  cyl(g, M.brass, 0.05, 0.05, 0.06, 0, 1.12, 0, 16);
  const a = V(0, 1.2, -0.45), b = V(0, 1.55, 0.6);
  rod(g, M.brass, 0.032, a, b, 20, 0.045);
  rod(g, M.brass, 0.05, b, b.clone().add(V(0, 0.05, 0.14)), 20, 0.052);
  rod(g, M.ebony, 0.012, a.clone().add(V(0, -0.03, -0.09)), a, 10, 0.02);
  for (const t of [0.25, 0.55]) torus(g, M.brass, 0.045, 0.006, 0, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t, Math.atan2(b.y - a.y, b.z - a.z) * -1 + PI / 2);
  rod(g, M.brass, 0.012, V(0, 1.14, 0), V(0, 1.36, 0.05));
  return g;
}

// ════════ 落地浑天仪 ════════
export function armillary() {
  const g = new THREE.Group();
  lathe(g, M.mahog, [[0.26, 0], [0.26, 0.04], [0.2, 0.07], [0.06, 0.12], [0.045, 0.5], [0.07, 0.58], [0.05, 0.66], [0.09, 0.72]], 0, 0, 0, 20);
  const c = V(0, 1.02, 0);
  const ring = (R, rx, rz, m = M.brass) => { const t = add(g, new THREE.TorusGeometry(R, 0.007, 6, 48), m, c.x, c.y, c.z); t.rotation.set(rx, 0, rz); return t; };
  ring(0.28, 0, 0, M.gilt);                 // 子午圈（竖）
  ring(0.29, PI / 2, 0, M.mahog);           // 地平圈（横）
  ring(0.24, PI / 2 - 0.41, 0);             // 赤道
  ring(0.24, PI / 2 + 0.41, 0);             // 黄道
  ring(0.24, 0, PI / 2);
  for (const t of [-0.6, 0.6]) { const r = add(g, new THREE.TorusGeometry(0.2, 0.005, 6, 40), M.brass, 0, c.y + t * 0.16, 0); r.rotation.x = PI / 2; }
  box(g, M.mahog, 0.04, 0.3, 0.04, 0.29, 0.86, 0); box(g, M.mahog, 0.04, 0.3, 0.04, -0.29, 0.86, 0);
  sph(g, M.royal, 0.05, c.x, c.y, c.z);
  rod(g, M.brass, 0.005, V(0, c.y - 0.3, 0).applyAxisAngle(V(1, 0, 0), 0), V(0, c.y + 0.3, 0));
  return g;
}

// ════════ 挂毯（带铜挂杆，布面轻微起伏） ════════
export function tapestry(w, h) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(w, h, 24, 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 7) * 0.018 + 0.03);
  geo.computeVertexNormals();
  add(g, geo, M.tapestry, 0, 0, 0);
  rod(g, M.brass, 0.02, V(-w / 2 - 0.12, h / 2 + 0.04, 0.05), V(w / 2 + 0.12, h / 2 + 0.04, 0.05), 12);
  for (const sx of [-1, 1]) sph(g, M.gilt, 0.045, sx * (w / 2 + 0.14), h / 2 + 0.04, 0.05);
  return g;
}
// 盾牌与交叉的剑（墙上的兵器装饰）
export function trophy() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const sw = new THREE.Group();
    box(sw, M.steel, 0.035, 0.9, 0.006, 0, 0.15, 0); box(sw, M.gilt, 0.2, 0.025, 0.02, 0, -0.3, 0); box(sw, M.leather, 0.03, 0.16, 0.03, 0, -0.39, 0); sph(sw, M.gilt, 0.025, 0, -0.48, 0);
    sw.rotation.z = s * 0.7; sw.position.z = 0.02; g.add(sw);
  }
  const sh = add(g, new THREE.CylinderGeometry(0.24, 0.24, 0.03, 28), M.steelDark, 0, 0, 0.06); sh.rotation.x = PI / 2; sh.scale.set(1, 1, 1.25);
  torus(g, M.gilt, 0.235, 0.012, 0, 0, 0.078, 0).scale.set(1, 1.25, 1);
  sph(g, M.gilt, 0.06, 0, 0, 0.08, [1, 1, 0.6]);
  return g;
}

// ════════════════ 摆放 ════════════════
export function furnish(ctx, F, C) {
  mats(ctx);
  const { groups: G, phys } = ctx;
  const put = (group, obj, x, y, z, rot = 0) => { obj.position.set(x, y, z); obj.rotation.y = rot; group.add(obj); return obj; };
  // 局部偏移 (lx,lz) 的碰撞盒（随物体旋转）
  const col = (x, z, rot, lx, lz, hw, hd, y0, y1, tag = 'prop') => { const c = Math.cos(rot), s = Math.sin(rot); phys.box(x + lx * c + lz * s, z - lx * s + lz * c, hw, hd, rot, y0, y1, tag); };
  const look = (key, x, y, z, sx, sy, sz, zone, extra = {}) => ctx.inspect.push(inspectBox(ctx, 'object', key, new THREE.Box3().setFromCenterAndSize(V(x, y, z), V(sx, sy, sz)), zone, extra));
  const shadow = (group, x, y, z, w, d, rot = 0, o = 0.42) => floorDecal(group, x, y, z, w, d, 'shadow', 0, o, rot);
  const vit = (group, zone, kind, x, y, z, rot, W = 1.3) => {
    const v = vitrine(ctx, kind, W); put(group, v.g, x, y, z, rot);
    col(x, z, rot, 0, 0, W / 2, 0.25, y, y + 2.4);
    shadow(group, x, y, z, W + 0.4, 0.8, rot);
    const c = Math.cos(rot), s = Math.sin(rot);
    look('VIT_' + kind.toUpperCase(), x + 0.1 * s, y + 1.5, z + 0.1 * c, Math.abs(c) * W + Math.abs(s) * 0.7, 1.4, Math.abs(s) * W + Math.abs(c) * 0.7, zone);
    ctx.glows.add(V(x, y + 2.1, z), 0.55, 0xfff0d8, 1);
  };


  // 介绍面板左侧的 3D 小窗：每种陈设另做一份登记成“模型”，面板里可以拖动转着看
  const sc = ctx.models.scenes, showcase = {
    PIANO: () => grandPiano(), HARP: () => harp(), BILLIARD: () => billiardTable(), CHESS: () => chessTable(),
    SHIP: () => shipModel(), TELESCOPE: () => telescope(), ARMILLARY: () => armillary(), LONGCASE: () => longcaseClock({}),
    TAPESTRY: () => tapestry(1.7, 1.2), VIT_PORCELAIN: () => vitrine(ctx, 'porcelain').g, VIT_SILVER: () => vitrine(ctx, 'silver').g, VIT_CURIO: () => vitrine(ctx, 'curio').g,
    URN: () => { const g = plinth(0.5, 0.3); urn(g, M.royal, 0.62, 0, 0.5, 0); return g; },
  };
  for (const [k, fn] of Object.entries(showcase)) if (!sc[k]) sc[k] = fn();

  // ════ 一楼大厅
  {
    const g = G.f1, y = F[0], z1 = 'f1';
    // 正门两侧墙上：盾牌与交叉剑
    for (const sx of [-1, 1]) put(g, trophy(), sx * 2.72, y + 3.45, -0.62, PI);
    // 东侧：三角钢琴 + 琴凳（键盘朝西，琴尾朝隔墙）
    put(g, grandPiano(), 7.35, y, -4.6, -PI / 2);
    col(7.35, -4.6, -PI / 2, 0, -1.02, 0.76, 1.06, y, y + 1.1);
    put(g, pianoBench(), 6.75, y, -4.6, -PI / 2); col(6.75, -4.6, 0, 0, 0, 0.2, 0.45, y, y + 0.6);
    shadow(g, 8.4, y, -4.6, 3.0, 2.0);
    put(g, musicStand(), 6.2, y, -3.35, -2.2); phys.circle(6.2, -3.35, 0.2, y, y + 1.3, 'prop');
    look('PIANO', 8.4, y + 0.9, -4.6, 2.8, 1.6, 1.7, z1);
    // 西侧：国际象棋桌 + 两把扶手椅
    put(g, chessTable(), -10.6, y, -4.4, 0); phys.circle(-10.6, -4.4, 0.36, y, y + 0.8, 'prop'); shadow(g, -10.6, y, -4.4, 1.0, 1.0);
    ctx.models.many('N01', { pos: [-11.55, y, -4.4], rot: PI / 2, group: g, phys, shadow: true, floorY: y });
    ctx.models.many('N01', { pos: [-9.65, y, -4.4], rot: -PI / 2, group: g, phys, shadow: true, floorY: y });
    look('CHESS', -10.6, y + 0.8, -4.4, 0.8, 0.5, 0.8, z1);
    // 北墙：瓷器柜（西）与银器柜（东），以壁炉为中轴对称
    vit(g, z1, 'porcelain', -12.55, y, -15.13, 0, 1.1);
    vit(g, z1, 'silver', 2.85, y, -15.13, 0, 1.1);
    // 壁炉台中央的座钟
    mantelClock(g, -5, y + 1.665, -14.47);
  }

  // ════ 二楼长廊
  {
    const g = G.f2, y = F[1], z2 = 'f2';
    // 东端拱门两侧：黑大理石展台 + 塞夫尔式大瓶
    for (const z of [-4.8, -11.2]) { put(g, plinth(1.0, 0.46), 11.2, y, z); phys.aabb(11.2 - 0.3, z - 0.3, 11.2 + 0.3, z + 0.3, y, y + 1.7, 'prop'); const ug = new THREE.Group(); urn(ug, M.royal, 0.62, 11.2, y + 1.0, z); g.add(ug); look('URN', 11.2, y + 1.3, z, 0.6, 0.7, 0.6, z2); }
    // 东厅：瓷器陈列柜（贴东隔墙）
    vit(g, z2, 'porcelain', 11.53, y, -2.6, -PI / 2, 1.3);
    // 西厅：竖琴 + 乐谱架
    put(g, harp(), -19.75, y, -14.45, 0.35); phys.circle(-19.75, -14.45, 0.4, y, y + 1.9, 'prop'); shadow(g, -19.75, y, -14.45, 1.0, 1.0);
    put(g, musicStand(), -18.7, y, -13.6, 0.35 + PI); phys.circle(-18.7, -13.6, 0.2, y, y + 1.3, 'prop');
    look('HARP', -19.75, y + 0.95, -14.45, 0.9, 1.9, 0.9, z2);
    // 西厅入口：长桌上的帆船模型
    put(g, sideTable(1.25, 0.6, 0.8), -9.7, y, -8, 0); phys.aabb(-10.35, -8.33, -9.05, -7.67, y, y + 1.6, 'prop'); shadow(g, -9.7, y, -8, 1.6, 1.0);
    put(g, shipModel(), -9.7, y + 0.8, -8, 0);
    look('SHIP', -9.7, y + 1.15, -8, 1.1, 0.8, 0.6, z2);
  }

  // ════ 三楼书房
  {
    const g = G.f3, y = F[2], z3 = 'f3';
    // 台球区（制表室外、东南角）
    put(g, billiardTable(), 5.6, y, -5.3, 0); phys.aabb(5.6 - 1.86, -5.3 - 0.98, 5.6 + 1.86, -5.3 + 0.98, y, y + 0.95, 'prop'); shadow(g, 5.6, y, -5.3, 4.4, 2.6, 0, 0.5);
    const lampDrop = (C[2] - 0.05) - (y + 1.85);
    const bl = put(g, billiardLamp(lampDrop), 5.6, y + 1.85, -5.3, 0);
    for (const x of [-1, 0, 1]) { const p = V(5.6 + x, y + 1.82, -5.3); ctx.glows.add(p, 0.08, 0xfff0c8, 0); ctx.glows.add(V(5.6 + x, y + 1.4, -5.3), 0.9, 0xffe0a0, 2); }
    ctx.pool.add(V(5.6, y + 1.6, -5.3), { intensity: 7, distance: 6, zone: z3 });
    floorDecal(g, 5.6, y + 0.82, -5.3, 3.6, 1.8, 'glow', 0xfff0c0, 0.12);
    look('BILLIARD', 5.6, y + 0.6, -5.3, 3.8, 1.2, 2.0, z3);
    put(g, cueStand(), 1.5, y, -2.4); phys.circle(1.5, -2.4, 0.26, y, y + 1.5, 'prop'); shadow(g, 1.5, y, -2.4, 0.7, 0.7);
    // 观赛的两把棕皮圆背椅 + 小边桌（靠东隔墙）
    // 两把椅子面对面朝着中间的小圆桌（模型正面是自身 -z），稍微向房间里侧一点
    ctx.models.many('B132', { pos: [10.6, y, -4.3], rot: PI - 0.35, group: g, phys, shadow: true, floorY: y });
    ctx.models.many('B132', { pos: [10.6, y, -2.1], rot: 0.35, group: g, phys, shadow: true, floorY: y });
    ctx.models.many('R13', { pos: [10.8, y, -3.2], group: g, phys, shadow: true, floorY: y });
    decanterSet(g, 10.8, y + 0.65, -3.2);
    // 珍奇柜（贴制表室玻璃隔断南侧）
    vit(g, z3, 'curio', -1.0, y, -9.92, 0, 1.3);
    // 浑天仪、望远镜
    put(g, armillary(), -1.6, y, -4.6); phys.circle(-1.6, -4.6, 0.32, y, y + 1.4, 'prop'); shadow(g, -1.6, y, -4.6, 0.8, 0.8);
    look('ARMILLARY', -1.6, y + 0.9, -4.6, 0.7, 1.4, 0.7, z3);
    put(g, telescope(), -9.0, y, -1.95, 0); phys.circle(-9.0, -1.95, 0.42, y, y + 1.7, 'prop'); shadow(g, -9.0, y, -1.95, 1.0, 1.0);
    look('TELESCOPE', -9.0, y + 1.2, -1.95, 0.9, 1.4, 1.2, z3);
    // 大办公桌旁：墨水台
    inkstand(g, -12.1, y + 0.8, -12.85, 0.2);
    // 书房中央圆桌上换成玻璃罩鸟枝
    bellJar(g, -6.0 + 0.45, y + 0.78, -6.0 + 0.1);
  }

  // ════ 楼梯厅
  {
    const g = G.stair, y = F[0];
    put(g, longcaseClock(ctx), 12.42, y, -11.6, PI / 2); phys.aabb(12.2, -11.92, 12.62, -11.28, y, y + 2.4, 'prop'); shadow(g, 12.42, y, -11.6, 0.6, 0.9);
    look('LONGCASE', 12.45, y + 1.2, -11.6, 0.5, 2.4, 0.8, 'stair');
    put(g, tapestry(3.4, 2.4), 23.4, y + 4.2, -8, -PI / 2);
    look('TAPESTRY', 23.25, y + 4.2, -8, 0.3, 2.4, 3.4, 'stair');
    put(g, trophy(), 23.38, F[1] + 3.6, -8, -PI / 2);
    // 二楼平台：黑大理石展台上的大瓶
    put(g, plinth(1.0, 0.46), 13.0, F[1], -1.4); phys.aabb(12.7, -1.7, 13.3, -1.1, F[1], F[1] + 1.7, 'prop');
    const ug = new THREE.Group(); urn(ug, M.celeste, 0.6, 13.0, F[1] + 1.0, -1.4); g.add(ug);
  }
}
