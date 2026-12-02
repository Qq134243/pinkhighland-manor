// 地下室：拱顶石砌工坊（参考图 地下室.png）。在主厅正下方，地面 y = -5.1。
// 入口：一楼楼梯厅北侧开口，沿北墙的直跑石阶向西下行，从隔墙下的拱门进入工坊。
// 结构：7×3 个十字拱（交叉拱顶）+ 方形石墩 + 拱肋；四周石墙。陈设：车床、钻床、砂轮机、铁砧、锻炉、
// 工作台、工具板、刀具展柜（放创始人作品的立体件）、裱框刀具陈列、书柜、胸像、盾徽、铁艺吊灯、工业壁灯。
// 有 Lux3D 新模型（X-xxx）就用模型，没有就用代码搭的简化件。
import * as THREE from 'three';
import * as T from './textures.js';
import * as A from './arch.js';
import { floorDecal } from './fx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toolMats, wrench, adjustable, hammer, pliers, caliper, gear, vise, oilCan, screwdriver, file } from './tools3d.js';

const TOOL_TEXT = {
  set1: { title: 'Spanners and Gauges', en: 'Spanners and gauges', kind: 'Workshop · Tools', text: 'A set of combination spanners laid out by size, beside a vernier calliper, an adjustable spanner and two brass gears.' },
  set2: { title: 'Bench Tools', en: 'Bench tools', kind: 'Workshop · Tools', text: 'Hammer, pliers, screwdrivers, files and a small oil can: the everyday things of a fitter\'s bench.' },
};

export const FB = -5.1;            // 地下室地面
const X0 = -21.4, X1 = 12.2, Z0 = -15.4, Z1 = -0.6; // 拱顶区
const SPRING = FB + 2.6;           // 拱脚高度
const NX = 7, NZ = 3, PIER = 0.8;
// 地下室楼梯：沿楼梯厅北墙一跑，宽 2.8m（z -15.4 … -12.6）
export const SZ0 = -15.4, SZ1 = -12.6;
const STAIR_U = -0.6 - (SZ0 + SZ1) / 2;
const PI = Math.PI;

export function buildBasement(ctx, h) {
  const { phys, models: M, mats, glows, pool } = ctx, g = ctx.groups.b1;
  const z = 'b1';
  const stone = new THREE.MeshStandardMaterial({ map: T.stoneAshlar(1).map, bumpMap: T.stoneAshlar(1).bump, bumpScale: 3, roughness: 0.95, color: 0xc9bca8 });
  stone.map = stone.map.clone(); stone.bumpMap = stone.bumpMap.clone(); stone.map.repeat.set(0.5, 0.5); stone.bumpMap.repeat.set(0.5, 0.5); stone.map.needsUpdate = stone.bumpMap.needsUpdate = true;
  const vaultMat = stone.clone(); vaultMat.side = THREE.DoubleSide; vaultMat.color.set(0x9c8f7c);
  const fl = T.flagstones();
  const floorMat = new THREE.MeshStandardMaterial({ map: fl.map, bumpMap: fl.bump, bumpScale: 2, roughness: 0.7, envMapIntensity: 0.6, color: 0x8f877c });
  floorMat.map.repeat.set(0.25, 0.25); floorMat.bumpMap.repeat.set(0.25, 0.25);
  const pierMat = mats.trimInt.clone(); pierMat.color.set(0xa99d8a);
  const iron = mats.iron, wood = mats.walnut, woodD = mats.walnutDark, brass = mats.brass;

  // ── 地面、墙
  A.slab(g, [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], null, FB, 0.2, floorMat, null, null, 1, 1);
  // 墙只砌到 y=0（往上是一楼外墙，避免两面墙重叠共面闪烁）；墙上不开洞，免得从缝里看到外面
  const W = (o) => A.wall(g, phys, { tile: { a: 1, b: 1 }, t: 0.6, y0: FB, h: 0 - FB, skins: { a: stone, b: stone, edge: pierMat }, ...o });
  W({ x0: -22, z0: -0.3, x1: 12.4, z1: -0.3 });
  W({ x0: 12.4, z0: -15.7, x1: -22, z1: -15.7 });
  W({ x0: -21.7, z0: -15.4, x1: -21.7, z1: -0.6 });
  // 东墙（一楼隔墙正下方），北端开拱门通往楼梯
  // 这面墙一直砌到一楼地面下 1cm：否则一楼楼板（只有顶面）和隔墙之间留一道缝，下楼梯时能从缝里看到大厅
  W({ x0: 12.2, z0: -0.6, x1: 12.2, z1: -15.4, t: 0.4, h: 0.89 - FB, openings: [{ u: STAIR_U, w: 2.5, h: 3.5, v0: 0, arch: true, pass: true }] });
  A.archTrim(g, { x0: 12.2, z0: -0.6, x1: 12.2, z1: -15.4, y0: FB, u: STAIR_U, w: 2.5, h: 3.5, v0: 0, border: 0.34, depth: 0.6, mat: pierMat, keystone: true });
  // 南墙高处的“采光井”：贴在墙面上的磨砂铅条窗（墙体本身不开洞）
  const lw = [-19, -9.4, 0.2, 9.8];
  const wellMat = new THREE.MeshBasicMaterial({ map: T.leadedGlass('rgba(150,170,200,0.92)').map, color: 0x7a90b0 });
  wellMat.map = wellMat.map.clone(); wellMat.map.repeat.set(2, 2); wellMat.map.needsUpdate = true;
  for (const x of lw) {
    const s2 = new THREE.Shape(); s2.moveTo(-0.6, 0); s2.lineTo(0.6, 0); s2.lineTo(0.6, 1.05); s2.absarc(0, 1.05, 0.6, 0, PI, false); s2.lineTo(-0.6, 0);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s2, 16), wellMat); m.position.set(x, FB + 3.15, -0.62); m.rotation.y = PI; g.add(m);
    A.archTrim(g, { x0: x - 1, z0: -0.6, x1: x + 1, z1: -0.6, y0: FB, u: 1, w: 1.2, h: 1.65, v0: 3.15, border: 0.16, depth: 0.12, mat: pierMat, keystone: true });
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.22), pierMat); sill.position.set(x, FB + 3.1, -0.7); g.add(sill);
    glows.add(new THREE.Vector3(x, FB + 3.8, -0.75), 1.2, 0x8aa8d8, 2);
  }

  // ── 十字拱顶
  const dx = (X1 - X0) / NX, dz = (Z1 - Z0) / NZ;
  const geos = [];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) geos.push(groinVault(X0 + i * dx, Z0 + j * dz, X0 + (i + 1) * dx, Z0 + (j + 1) * dz, SPRING, 18));
  const vault = new THREE.Mesh(mergeGeometries(geos), vaultMat); vault.receiveShadow = true; g.add(vault);
  // 石墩（中间）与墙上的半墩
  const pierGeo = [];
  const pier = (x, zz, w, d) => {
    pierGeo.push(new THREE.BoxGeometry(w + 0.2, 0.3, d + 0.2).translate(x, FB + 0.15, zz));
    pierGeo.push(new THREE.BoxGeometry(w, SPRING - FB - 0.5, d).translate(x, (FB + 0.3 + SPRING - 0.2) / 2, zz));
    pierGeo.push(new THREE.BoxGeometry(w + 0.24, 0.22, d + 0.24).translate(x, SPRING - 0.11, zz));
  };
  for (let i = 1; i < NX; i++) for (let j = 1; j < NZ; j++) { const x = X0 + i * dx, zz = Z0 + j * dz; pier(x, zz, PIER, PIER); phys.aabb(x - 0.52, zz - 0.52, x + 0.52, zz + 0.52, FB, 0.9, 'wall'); }
  for (let i = 1; i < NX; i++) { pier(X0 + i * dx, Z0 + 0.2, PIER, 0.4); pier(X0 + i * dx, Z1 - 0.2, PIER, 0.4); }
  for (let j = 1; j < NZ; j++) { pier(X0 + 0.2, Z0 + j * dz, 0.4, PIER); pier(X1 - 0.2, Z0 + j * dz, 0.4, PIER); }
  g.add(new THREE.Mesh(mergeGeometries(pierGeo), pierMat));
  // 拱肋（墩与墩之间的横拱）
  const ribH = (span) => (SPRING - FB) + (span - PIER) / 2;
  for (let i = 1; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const x = X0 + i * dx, za = Z0 + j * dz, zb = za + dz;
    A.archTrim(g, { x0: x, z0: za, x1: x, z1: zb, y0: FB, u: dz / 2, w: dz - PIER, h: ribH(dz), v0: 0, border: 0.42, depth: 0.55, mat: pierMat, keystone: false });
  }
  for (let j = 1; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const zz = Z0 + j * dz, xa = X0 + i * dx, xb = xa + dx;
    A.archTrim(g, { x0: xa, z0: zz, x1: xb, z1: zz, y0: FB, u: dx / 2, w: dx - PIER, h: ribH(dx), v0: 0, border: 0.42, depth: 0.55, mat: pierMat, keystone: false });
  }

  // ── 楼梯井：一楼楼梯厅北侧，x 13 → 22.4 一跑石阶（底 FB，顶 0.9）
  const S0 = 13.0, S1 = 22.4, n = 32;
  const steps = [];
  for (let i = 0; i < n; i++) {
    const xa = S0 + (S1 - S0) * i / n, xb = S0 + (S1 - S0) * (i + 1) / n, top = FB + (0.9 - FB) * (i + 1) / n;
    // 踏步两侧各内缩 3cm，不与井壁共面（否则会一闪一闪）
    steps.push(new THREE.BoxGeometry(xb - xa, top - FB, SZ1 - SZ0 - 0.06).translate((xa + xb) / 2, (FB + top) / 2, (SZ0 + SZ1) / 2));
  }
  const st = new THREE.Mesh(mergeGeometries(steps), pierMat); st.receiveShadow = true; ctx.groups.stair.add(st);
  // 井壁
  const shaftW = (o) => A.wall(ctx.groups.stair, phys, { tile: { a: 1, b: 1 }, y0: FB, skins: { a: stone, b: stone, edge: pierMat }, ...o });
  // 南侧井壁顶面比一楼地面低 2cm（不共面）；北、东井壁只砌到 y=0，上面接一楼外墙
  shaftW({ x0: 12.4, z0: SZ1 + 0.15, x1: 23.4, z1: SZ1 + 0.15, t: 0.3, h: 0.88 - FB });
  shaftW({ x0: 24, z0: -15.7, x1: 12.4, z1: -15.7, t: 0.6, h: 0 - FB });
  shaftW({ x0: 23.7, z0: SZ1 + 0.3, x1: 23.7, z1: -15.4, t: 0.6, h: 0 - FB });
  A.slab(ctx.groups.stair, [[12.2, SZ0], [S0, SZ0], [S0, SZ1], [12.2, SZ1]], null, FB, 0.2, floorMat, null, null, 1, 1);
  // 井壁上的木扶手
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Math.hypot(S1 - S0, 0.9 - FB), 8), wood);
  rail.rotation.z = PI / 2 + Math.atan2(0.9 - FB, S1 - S0); rail.position.set((S0 + S1) / 2, (FB + 0.9) / 2 + 0.95, SZ1 - 0.08); ctx.groups.stair.add(rail);
  // 一楼开口的铁栏杆
  A.balustrade(ctx.groups.stair, [new THREE.Vector3(S1, 0.9, SZ1 + 0.06), new THREE.Vector3(S0, 0.9, SZ1 + 0.06), new THREE.Vector3(S0, 0.9, SZ0 + 0.06)].map((p) => p), { postMat: iron, railMat: wood, height: 1.0, spacing: 0.15 });
  phys.seg(S1, SZ1, S0, SZ1, 0.1, 0.6, 2.0, 'rail'); phys.seg(S0, SZ1, S0, SZ0, 0.1, 0.6, 2.0, 'rail');
  // 碰撞：楼梯坡面、井底平地、工坊地面
  phys.addRamp(S0, SZ0 + 0.05, S1, SZ1 - 0.05, 'x', S0, FB, S1, 0.9);
  phys.addFlat(12.0, SZ0, S0 + 0.05, SZ1, FB);
  phys.addFlat(X0, Z0, X1, Z1, FB, { name: 'basement' });
  // 楼梯口的提示灯
  for (const x of [14.5, 18, 21.5]) { const p = new THREE.Vector3(x, FB + (0.9 - FB) * (x - S0) / (S1 - S0) + 1.9, -15.3); glows.add(p, 0.06, 0xffc070, 0); glows.add(p, 0.8, 0xffb060, 2); pool.add(p, { intensity: 3, distance: 6, zone: 'stair' }); }

  // ════ 陈设 ════
  const has = (id) => !!M.scenes[id];
  const TM = toolMats();
  ctx.cases = ctx.cases || [];
  const toolCase = (x, set) => {
    S('N07', x, -14.85, 0, { scale: 1.15, pad: 0.98 });
    const top = FB + 0.42 * 1.15 + 0.02;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.02, 0.64), new THREE.MeshStandardMaterial({ color: 0x1d2a22, roughness: 0.95 })); tray.position.set(x, top + 0.01, -14.85); g.add(tray);
    toolSet(g, TM, x, top + 0.02, -14.85, set);
    pool.add(new THREE.Vector3(x, FB + 2.0, -14.2), { intensity: 3, distance: 4, zone: z });
    ctx.glows.add(new THREE.Vector3(x, top + 0.9, -14.85), 0.5, 0xfff0d8, 1);
    ctx.inspect.push(h.inspectBox(ctx, 'intro', 'toolcase-' + set, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, top + 0.3, -14.85), new THREE.Vector3(2.0, 0.8, 0.9)), z, { data: TOOL_TEXT[set] }));
  };
  const S = (id, x, zz, rot = 0, o = {}) => M.many(id, { pos: [x, o.y ?? FB, zz], rot, group: g, phys, shadow: o.shadow !== false, floorY: FB, ...o });
  const one = (id, x, zz, rot = 0, o = {}) => M.place(id, { pos: [x, o.y ?? FB, zz], rot, group: g, phys, shadow: o.shadow !== false, floorY: FB, ...o });
  const look = (key, x, y, zz, sx = 1.2, sy = 1.6, sz = 1.2) => ctx.inspect.push(h.inspectBox(ctx, 'object', key, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, zz), new THREE.Vector3(sx, sy, sz)), z));

  // 陈设都放在两根石墩之间（开间中心 x = -19 / -14.2 / -9.4 / -4.6 / 0.2 / 5.0 / 9.8），不会被柱子挡住
  // 南墙一线：车床、工具板 + 工作台、钻床与砂轮机、斗柜 + 工具板、车床、壁架、锻炉 + 档案柜
  machine('B01', -19.0, -1.6, PI, () => lathe(g, iron, brass, -19.0, -1.6, PI));
  toolBoard(g, wood, iron, brass, -14.2, FB + 1.85, -0.6, 1.8, TM);
  S('B064', -14.2, -1.25, PI); benchTools(g, iron, brass, wood, -14.2, FB + 0.9, -1.25, 0, TM);
  machine('B02', -10.4, -1.25, PI, () => drill(g, iron, brass, -10.4, -1.25, PI));
  machine('B04', -8.3, -1.35, PI, () => grinder(g, iron, wood, -8.3, -1.35, PI));
  toolBoard(g, wood, iron, brass, -4.6, FB + 1.85, -0.6, 1.8, TM);
  S('B056', -4.6, -1.05, PI); M.many('B062', { pos: [-4.6, FB + 1.1, -1.05], rot: PI + 0.1, group: g });
  machine('B01', 0.2, -1.6, PI, () => lathe(g, iron, brass, 0.2, -1.6, PI));
  S('B045', 5.0, -0.95, PI);
  for (const [x, y, id] of [[4.4, FB + 0.06, 'B030'], [5.5, FB + 0.06, 'B030'], [4.5, FB + 0.72, 'B046'], [5.4, FB + 0.72, 'B069'], [5.0, FB + 1.38, 'B069']]) M.many(id, { pos: [x, y, -0.95], rot: x, group: g });
  S('A06', 9.1, -1.1, PI);
  { const p = new THREE.Vector3(8.6, FB + 0.55, -1.6); glows.add(p, 1.2, 0xff7a30, 2); pool.add(p, { color: 0xff8a3a, intensity: 8, distance: 7, zone: z, flicker: 0.35 }); floorDecal(g, 8.6, FB, -2.4, 3, 2, 'glow', 0xff9a50, 0.3); }
  look('A06', 9.1, FB + 0.7, -1.2, 2.2, 1.4, 1.0);
  S('A16', 10.95, -1.0, PI);

  // 北墙一线：书柜、工具展柜 + 扳手陈列板、斗柜 + 工具板、工具展柜、胸像 + 盾徽、台灯斗柜、书柜
  S('R02', -20.0, -15.02, 0, { shadow: false }); S('R02', -18.15, -15.02, 0, { shadow: false });
  toolCase(-14.2, 'set1'); spannerFrame(ctx, g, -14.2, FB + 2.6, -15.4, TM, z, h);
  S('B056', -9.4, -14.95, 0); M.many('B062', { pos: [-9.4, FB + 1.1, -14.95], rot: 0.1, group: g });
  toolBoard(g, wood, iron, brass, -9.4, FB + 2.2, -15.4 + 0.02, 1.8, TM, true);
  toolCase(-4.6, 'set2');
  h.bust(ctx, mats, g, z, 0.2, FB, -14.9, 0);
  shield(g, 0.2, FB + 3.0, -15.38);
  S('B056', 5.0, -14.95, 0); M.many('A11', { pos: [4.6, FB + 1.1, -14.95], rot: 0.3, group: g }); lampGlow(ctx, 4.6, FB + 1.5, -14.95, z, 4);
  M.many('B062', { pos: [5.4, FB + 1.1, -14.95], rot: -0.2, group: g });
  S('R02', 9.6, -15.02, 0, { shadow: false });
  // 西墙：长凳、两只陶罐
  S('B064', -20.5, -8, PI / 2);
  benchTools(g, iron, brass, wood, -20.5, FB + 0.9, -8, PI / 2, TM);
  for (const zz of [-4.0, -12.0]) M.many('B030', { pos: [-20.8, FB, zz], rot: zz, group: g });
  phys.circle(-20.8, -4, 0.28, FB, FB + 0.6); phys.circle(-20.8, -12, 0.28, FB, FB + 0.6);

  // 中间：铁砧、主工作台（台钳、扳手、卡尺、齿轮）、两张工作台
  machine('B03', -14.2, -8, 0.3, () => anvil(g, iron, -14.2, -8, 0.3), 'circle');
  masterBench(ctx, g, -9.4, -8, z, h, TM);
  for (const x of [-0.2, 5.0]) { S('B064', x, -8, 0); benchTools(g, iron, brass, wood, x, FB + 0.9, -8, 0, TM); M.many('A11', { pos: [x + 0.55, FB + 0.9, -8.25], rot: -0.4, group: g }); lampGlow(ctx, x + 0.55, FB + 1.3, -8.25, z, 3.5); }
  for (const [x, zz] of [[-0.6, -6.9], [5.5, -6.9], [-9.9, -6.5], [-8.7, -6.5]]) stool(g, iron, x, zz, phys);

  // ── 灯：铜蜡烛吊灯（旧资源包 B017）+ 工业摇臂壁灯
  for (const x of [-14.2, -4.6, 5.0]) {
    const top = SPRING + 2.4;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, top - (FB + 3.65), 6), iron); chain.position.set(x, (top + FB + 3.65) / 2, -8); g.add(chain);
    M.many('B017', { pos: [x, FB + 2.55, -8], group: g });
    const p = new THREE.Vector3(x, FB + 3.0, -8); glows.add(p, 1.8, 0xffc27a, 2);
    pool.add(p, { intensity: 14, distance: 13, zone: z, flicker: 0.05 });
  }
  for (const [x, zz, r] of [[-16.6, -1.0, PI], [-11.8, -1.0, PI], [-2.2, -1.0, PI], [7.4, -1.0, PI], [-11.8, -15.0, 0], [-7.0, -15.0, 0], [2.6, -15.0, 0], [-21.38, -8, PI / 2]]) wallLamp(ctx, g, x, FB + 2.75, zz, r, z);
  floorDecal(g, -9.4, FB, -8, 6, 4, 'glow', 0xffc48a, 0.16);

  // ── 浮尘
  return g;

  // —— 小工具
  function machine(id, x, zz, rot, fallback, solid = 'box') {
    const xid = 'X-' + id;
    if (has(xid)) one(xid, x, zz, rot, { solid, pad: 0.85 });
    else { fallback(); }
    const m = M.manifest[xid]; const H = m ? m.size[1] : 1.4;
    look(id, x, FB + H / 2, zz, 1.4, H, 1.4);
  }
}

function lampGlow(ctx, x, y, z, zone, I) {
  const p = new THREE.Vector3(x, y, z); ctx.glows.add(p, 0.4, 0xc8f0a0, 1); ctx.glows.add(p, 1.2, 0xffd49a, 2); ctx.pool.add(p, { intensity: I, distance: 6, zone });
}

// 十字拱：两条筒拱相交，天花高度 = max(沿 x 的筒拱, 沿 z 的筒拱)
function groinVault(x0, z0, x1, z1, spring, N) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ax = (x1 - x0) / 2, az = (z1 - z0) / 2;
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const u = -1 + 2 * i / N, v = -1 + 2 * j / N;
    const y = spring + Math.max(az * Math.sqrt(Math.max(0, 1 - v * v)), ax * Math.sqrt(Math.max(0, 1 - u * u)));
    const x = cx + u * ax, z = cz + v * az;
    pos.push(x, y, z); uv.push((x + y * 0.3) / 2.5, (z + y * 0.3) / 2.5);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g.toNonIndexed();
}

// 代码搭的简化机器（Lux3D 模型没到之前的替身）
function grp(x, z, rot, y = FB) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; return g; }
function lathe(parent, iron, brass, x, z, rot) {
  const g = grp(x, z, rot), add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  for (const sx of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.22, 0.85, 0.42), iron, sx, 0.425, 0);
  add(new THREE.BoxGeometry(1.8, 0.14, 0.32), iron, 0, 0.92, 0);
  add(new THREE.BoxGeometry(0.42, 0.36, 0.36), iron, -0.65, 1.17, 0);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 20), brass, -0.38, 1.17, 0).rotation.z = PI / 2;
  add(new THREE.BoxGeometry(0.22, 0.26, 0.24), iron, 0.6, 1.12, 0);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), brass, 0.1, 1.05, 0.18).rotation.z = PI / 2;
  const wheel = add(new THREE.TorusGeometry(0.28, 0.035, 8, 28), iron, -0.65, 1.55, -0.05); wheel.rotation.y = PI / 2;
  add(new THREE.BoxGeometry(0.03, 0.5, 0.02), iron, -0.65, 1.3, 0.02);
  for (const [px, r] of [[0.25, 0.06], [0.45, 0.05]]) add(new THREE.CylinderGeometry(r, r, 0.08, 12), brass, px, 1.03, 0.24).rotation.x = PI / 2;
  parent.add(g); parent.parent; ctxPhys(parent, x, z, rot, 0.95, 0.3, 1.8);
}
function drill(parent, iron, brass, x, z, rot) {
  const g = grp(x, z, rot), add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); g.add(o); return o; };
  add(new THREE.BoxGeometry(0.55, 0.12, 0.6), iron, 0, 0.06, 0);
  add(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 12), iron, 0, 0.9, -0.15);
  add(new THREE.BoxGeometry(0.4, 0.3, 0.45), iron, 0, 1.5, 0);
  add(new THREE.BoxGeometry(0.36, 0.05, 0.36), iron, 0, 0.75, 0.05);
  add(new THREE.CylinderGeometry(0.03, 0.015, 0.25, 8), brass, 0, 1.22, 0.1);
  const w = add(new THREE.TorusGeometry(0.18, 0.02, 6, 20), iron, 0.25, 1.45, 0); w.rotation.y = PI / 2;
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 20), iron, 0, 1.7, -0.05);
  parent.add(g); ctxPhys(parent, x, z, rot, 0.35, 0.35, 1.8);
}
function grinder(parent, iron, wood, x, z, rot) {
  const g = grp(x, z, rot), add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); g.add(o); return o; };
  for (const sx of [-0.25, 0.25]) add(new THREE.BoxGeometry(0.06, 0.8, 0.5), wood, sx, 0.4, 0);
  add(new THREE.BoxGeometry(0.6, 0.06, 0.5), wood, 0, 0.8, 0);
  const st = new THREE.MeshStandardMaterial({ color: 0x8a8378, roughness: 0.95 });
  const wh = add(new THREE.CylinderGeometry(0.3, 0.3, 0.08, 28), st, 0, 1.1, 0); wh.rotation.z = PI / 2;
  add(new THREE.BoxGeometry(0.12, 0.12, 0.12), iron, 0.12, 0.86, 0);
  add(new THREE.BoxGeometry(0.4, 0.04, 0.1), iron, 0, 0.12, 0.25);
  parent.add(g); ctxPhys(parent, x, z, rot, 0.35, 0.3, 1.4);
}
function anvil(parent, iron, x, z, rot) {
  const g = grp(x, z, rot);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.55, 18), new THREE.MeshStandardMaterial({ map: T.bark().map, roughness: 1 })); stump.position.y = 0.275; g.add(stump);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 18), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9 })); top.position.y = 0.56; g.add(top);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.16), iron); body.position.y = 0.68; g.add(body);
  const waist = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.12), iron); waist.position.y = 0.6; g.add(waist);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.28, 12), iron); horn.rotation.z = PI / 2; horn.position.set(0.34, 0.73, 0); g.add(horn);
  parent.add(g); ctxPhys(parent, x, z, rot, 0.4, 0.4, 0.9, 'circle');
}
let _phys = null;
export function setBasementPhys(p) { _phys = p; }
function ctxPhys(parent, x, z, rot, hx, hz, h, kind) { if (!_phys) return; if (kind === 'circle') _phys.circle(x, z, Math.max(hx, hz), FB, FB + h); else _phys.box(x, z, hx, hz, rot, FB, FB + h, 'prop'); }

// 墙挂工具板：木板上挂一排扳手、锤子、钳子、螺丝刀（都是立体的工具模型）
function toolBoard(g, wood, iron, brass, x, y, z, w, TM, north = false) {
  const b = new THREE.Group();
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, 1.0, 0.04), wood); board.position.z = 0.02; b.add(board);
  const hang = (obj, px, py, rz = 0) => { const holder = new THREE.Group(); obj.rotation.x = PI / 2; holder.add(obj); holder.rotation.z = rz; holder.position.set(px, py, 0.075); b.add(holder); };
  const n = 6;
  for (let i = 0; i < n; i++) hang(wrench(0.16 + i * 0.03, TM), -w / 2 + 0.16 + i * 0.13, 0.22, PI / 2);
  hang(adjustable(0.3, TM), w / 2 - 0.42, 0.25, PI / 2);
  hang(hammer(0.32, TM), w / 2 - 0.18, 0.2, -PI / 2);
  hang(pliers(0.2, TM), -w / 2 + 0.25, -0.28, PI / 2);
  for (let i = 0; i < 4; i++) hang(screwdriver(0.18 + i * 0.02, TM), -w / 2 + 0.5 + i * 0.09, -0.26, -PI / 2);
  hang(file(0.28, TM), w / 2 - 0.55, -0.25, -PI / 2);
  for (let i = 0; i < 9; i++) { const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), brass); peg.rotation.x = PI / 2; peg.position.set(-w / 2 + 0.16 + i * 0.17, 0.36, 0.06); b.add(peg); }
  b.position.set(x, y, north ? z : z); b.rotation.y = north ? 0 : PI; g.add(b);
}
// 一盒工具摆进展柜（平放）
function toolSet(g, TM, x, y, z, set) {
  const put = (o, px, pz, ry = 0, yy = 0) => { o.position.set(x + px, y + yy, z + pz); o.rotation.y = ry; g.add(o); };
  if (set === 'set1') {
    for (let i = 0; i < 6; i++) put(wrench(0.14 + i * 0.035, TM), -0.62 + i * 0.13, 0.02, PI / 2, 0.006);
    put(caliper(0.3, TM), 0.35, -0.12, 0, 0.005);
    put(adjustable(0.3, TM), 0.35, 0.14, 0.15, 0.008);
    put(gear(0.07, 18, 0.015, TM.brass), 0.78, -0.12, 0, 0.008); put(gear(0.045, 12, 0.012, TM.brass), 0.78, 0.12, 0.3, 0.007);
  } else {
    put(hammer(0.3, TM), -0.55, 0, 0.3, 0.02);
    put(pliers(0.22, TM), -0.15, -0.1, 0.4, 0.012);
    for (let i = 0; i < 3; i++) put(screwdriver(0.2, TM), 0.15 + i * 0.07, 0.08, PI / 2, 0.014);
    put(file(0.28, TM), 0.45, -0.15, 0.2, 0.012);
    put(oilCan(TM), 0.72, 0.08, 0.5, 0);
  }
}
// 扳手陈列板：金框深绿底，挂一组由小到大的扳手与一把卡尺
function spannerFrame(ctx, g, x, y, z, TM, zone, h) {
  const W = 1.9, H = 1.05, frame = new THREE.Group();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: 0x1f3326, roughness: 0.95 })); back.position.z = 0.03; frame.add(back);
  for (const [w, hh, px, py] of [[W + 0.16, 0.1, 0, H / 2 + 0.05], [W + 0.16, 0.1, 0, -H / 2 - 0.05], [0.1, H, -W / 2 - 0.05, 0], [0.1, H, W / 2 + 0.05, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.08), ctx.mats.gold); b.position.set(px, py, 0.04); frame.add(b); }
  for (let i = 0; i < 8; i++) { const L = 0.18 + i * 0.07; const w = wrench(L, TM); w.rotation.x = PI / 2; const hold = new THREE.Group(); hold.add(w); hold.rotation.z = PI / 2; hold.position.set(-W / 2 + 0.16 + i * 0.2, -0.05, 0.07); frame.add(hold); }
  const c = caliper(0.4, TM); c.rotation.x = PI / 2; const ch = new THREE.Group(); ch.add(c); ch.position.set(W / 2 - 0.2, 0.3, 0.07); ch.rotation.z = PI / 2; frame.add(ch);
  frame.position.set(x, y, z); g.add(frame);
  const light = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), ctx.mats.brass); light.rotation.z = PI / 2; light.position.set(x, y + H / 2 + 0.2, z + 0.22); g.add(light);
  ctx.glows.add(new THREE.Vector3(x, y + H / 2 + 0.15, z + 0.24), 0.4, 0xffd9a0, 1);
  ctx.inspect.push(h.inspectBox(ctx, 'intro', 'spanner-frame', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z + 0.1), new THREE.Vector3(W + 0.2, H + 0.2, 0.4)), zone,
    { data: { title: 'Spanners on the Wall', en: 'Spanners on the wall', kind: 'Workshop · Tools', text: 'Eight combination spanners, smallest to largest, on a dark green board in a gilt frame, with a vernier calliper hung at the top right.' } }));
}
// 工作台上的工具（小件）
function benchTools(g, iron, brass, wood, x, y, z, rot = 0, TM) {
  const t = new THREE.Group();
  if (TM) { const w1 = wrench(0.24, TM); w1.position.set(-0.1, 0.012, -0.12); w1.rotation.y = 0.4; t.add(w1); const hm = hammer(0.3, TM); hm.position.set(0.15, 0.02, 0.12); hm.rotation.y = -0.3; t.add(hm); }
  const mat = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.006, 0.5), new THREE.MeshStandardMaterial({ color: 0x1e1a16, roughness: 0.9 })); mat.position.y = 0.004; t.add(mat);
  for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.02), iron); f.position.set(-0.35 + i * 0.12, 0.012, 0.05 * (i % 2)); f.rotation.y = 0.2 * (i - 2); t.add(f); }
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.16), wood); box.position.set(0.55, 0.06, -0.12); t.add(box);
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 12), brass); c.position.set(0.3 + i * 0.09, 0.035, 0.18); t.add(c); }
  t.position.set(x, y, z); t.rotation.y = rot; g.add(t);
}
function stool(g, iron, x, z, phys) {
  const s = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.1, 20), new THREE.MeshStandardMaterial({ color: 0x5a2e18, roughness: 0.55 })); seat.position.y = 0.72; seat.scale.y = 1; s.add(seat);
  const cush = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 8, 0, PI * 2, 0, PI / 2), seat.material); cush.scale.y = 0.25; cush.position.y = 0.77; s.add(cush);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.66, 8), iron); pole.position.y = 0.36; s.add(pole);
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.03), iron); l.rotation.y = i * PI / 4; l.position.y = 0.03; s.add(l); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 5, 20), iron); ring.rotation.x = PI / 2; ring.position.y = 0.28; s.add(ring);
  s.position.set(x, FB, z); g.add(s); phys.circle(x, z, 0.22, FB, FB + 0.8, 'prop');
}
// 工业摇臂壁灯（黑色搪瓷灯罩）
function wallLamp(ctx, g, x, y, z, rot, zone) {
  const l = new THREE.Group(), iron = ctx.mats.iron;
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.04), iron); l.add(plate);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.7, 8), iron); arm.rotation.x = PI / 2; arm.position.set(0, 0.06, 0.36); l.add(arm);
  const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), iron); brace.rotation.x = PI / 4; brace.position.set(0, -0.1, 0.18); l.add(brace);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.22, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x1a1d1b, metalness: 0.3, roughness: 0.35, side: THREE.DoubleSide })); shade.position.set(0, -0.04, 0.72); l.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0 })); bulb.position.set(0, -0.1, 0.72); l.add(bulb);
  const has = ctx.models.scenes['X-B06'];
  if (has) {
    // Lux3D 壁灯：灯臂沿 +x 生成，转到 +z（伸出墙面），底座贴墙
    l.clear(); const m = has.clone(true); m.rotation.y = -PI / 2; const w = new THREE.Group(); w.add(m); w.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(w); m.position.set(-(b.min.x + b.max.x) / 2, -b.max.y + 0.2, -b.min.z + 0.01); l.add(w);
  }
  l.position.set(x, y, z); l.rotation.y = rot; g.add(l);
  const p = new THREE.Vector3(0, -0.14, 0.72).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot).add(new THREE.Vector3(x, y, z));
  ctx.glows.add(p, 0.9, 0xffc884, 2); ctx.pool.add(p, { intensity: 5, distance: 7, zone });
  floorDecal(g, p.x, FB, p.z, 2.4, 2.4, 'glow', 0xffc48a, 0.2);
}
// 瑞士十字盾徽
function shield(g, x, y, z) {
  const s = new THREE.Shape(); s.moveTo(-0.4, 0.45); s.lineTo(0.4, 0.45); s.lineTo(0.4, 0.0); s.quadraticCurveTo(0.38, -0.38, 0, -0.55); s.quadraticCurveTo(-0.38, -0.38, -0.4, 0.0); s.lineTo(-0.4, 0.45);
  const red = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: 0xb01a1a, roughness: 0.5 }));
  const gold = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0xb48a43, metalness: 0.8, roughness: 0.35 })); gold.scale.set(1.12, 1.1, 1); gold.position.z = -0.02;
  const cw = new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: 0.5 });
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.03), cw); c1.position.set(0, -0.02, 0.09);
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.03), cw); c2.position.set(0, -0.02, 0.09);
  const grp2 = new THREE.Group(); grp2.add(gold, red, c1, c2); grp2.position.set(x, y, z + 0.02); g.add(grp2);
}
// 主工作台：厚木台面、抽屉、皮垫，上面平放几把创始人的刀与工具
function masterBench(ctx, g, x, z, zone, h, TM) {
  const { mats } = ctx, b = new THREE.Group(), L = 3.0, D = 1.2, H = 0.92;
  const top = new THREE.Mesh(new THREE.BoxGeometry(L, 0.08, D), mats.walnut); top.position.y = H - 0.04; b.add(top);
  const body = new THREE.Mesh(new THREE.BoxGeometry(L - 0.1, H - 0.2, D - 0.1), mats.walnutDark); body.position.y = (H - 0.2) / 2 + 0.08; b.add(body);
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    const dr = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.02), mats.walnut); dr.position.set(sx * 1.05, 0.2 + i * 0.17, D / 2 - 0.04); b.add(dr);
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), mats.brass); k.position.set(sx * 1.05, 0.2 + i * 0.17, D / 2 - 0.02); b.add(k);
  }
  const leather = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.006, 0.6), new THREE.MeshStandardMaterial({ color: 0x1c1a17, roughness: 0.85 })); leather.position.set(-0.3, H + 0.003, 0); b.add(leather);
  
  b.position.set(x, FB, z); g.add(b);
  ctx.phys.aabb(x - L / 2, z - D / 2, x + L / 2, z + D / 2, FB, FB + H + 0.2, 'prop');
  floorDecal(g, x, FB, z, L + 0.5, D + 0.5, 'shadow', 0, 0.5);
  // 台面上：台钳、扳手、卡尺、齿轮、锤子、油壶
  const put = (o, px, pz, ry = 0, yy = 0) => { o.position.set(x + px, FB + H + yy, z + pz); o.rotation.y = ry; g.add(o); };
  put(vise(TM), -1.2, -0.3, 0); put(wrench(0.26, TM), -0.6, 0.05, 0.3, 0.008); put(wrench(0.2, TM), -0.35, -0.12, -0.2, 0.008);
  put(caliper(0.3, TM), -0.1, 0.12, 0.1, 0.008); put(gear(0.08, 20, 0.015, TM.brass), 0.25, -0.15, 0, 0.012); put(gear(0.05, 14, 0.012, TM.brass), 0.42, -0.05, 0.4, 0.01);
  put(hammer(0.32, TM), 0.15, 0.3, -0.4, 0.02); put(oilCan(TM), 0.75, 0.3, 0.3, 0);
  // 台灯
  ctx.models.many('A11', { pos: [x + 1.1, FB + H, z - 0.35], rot: -0.5, group: g });
  lampGlow(ctx, x + 1.1, FB + H + 0.4, z - 0.35, zone, 4);
  ctx.inspect.push(h.inspectBox(ctx, 'intro', 'master-bench', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, FB + 1.0, z), new THREE.Vector3(L, 0.6, D)), zone,
    { data: { title: 'The Workbench', en: 'The workbench', kind: 'Workshop', text: 'A thick wooden top laid with a leather mat and a vice at one end; spanners, a vernier calliper, brass gears, a hammer and an oil can lie scattered across it.' } }));
}
