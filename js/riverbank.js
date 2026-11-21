// 愿望来信的河岸：全部是真 3D（不是立牌、不是剪影）。
// - 石砖河堤：一块块带倒角的石砖错缝砌起来（三种长度、各自色差），砖缝凹进去，近水的几层发暗长苔，顶上是压顶石
// - 树：树干 + 枝杈 + 上千片叶团（意大利柏树、圆冠椴树、钻天杨三种），叶团有里暗外亮的色差
// - 庄园：帕拉第奥式主楼 + 两翼，石材墙面、石板瓦四坡屋顶、烟囱、四柱门廊与三角山花，窗有窗套、窗棂，一部分亮着灯
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
// 石面：细颗粒、麻点、淡淡的水渍
function stoneSurface(base) {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 5000; i++) { const v = Math.random() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd(0.02, 0.07)})`; g.fillRect(rnd(0, W), rnd(0, H), rnd(1, 3), rnd(1, 3)); }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0.08, 0.2)})`; g.beginPath(); g.arc(rnd(0, W), rnd(0, H), rnd(0.8, 2.4), 0, TAU); g.fill(); }
    for (let i = 0; i < 6; i++) { const gr = g.createRadialGradient(rnd(0, W), rnd(0, H), 0, rnd(0, W), rnd(0, H), rnd(40, 120)); gr.addColorStop(0, 'rgba(60,50,40,.12)'); gr.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  });
}
// 一块带倒角的石砖（长 L、高 H、深 D），正面朝 +z
function blockGeo(L, H, D, bevel = 0.018) {
  const s = new THREE.Shape(); s.moveTo(-L / 2 + bevel, -H / 2 + bevel); s.lineTo(L / 2 - bevel, -H / 2 + bevel); s.lineTo(L / 2 - bevel, H / 2 - bevel); s.lineTo(-L / 2 + bevel, H / 2 - bevel); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: D - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
  g.translate(0, 0, -D + bevel); // 正面在 z=0
  return g;
}

// ── 石砖河堤 ────────────────────────────────────────────
export function buildWall(scene, { z = -7.5, top = 1.04, bottom = -0.32, x0 = -30, x1 = 30 } = {}) {
  const rowH = 0.22, rows = Math.round((top - bottom) / rowH);
  const lengths = [0.46, 0.62, 0.78];
  const mat = new THREE.MeshStandardMaterial({ map: stoneSurface('#8a7f70'), roughness: 0.93 });
  mat.map.repeat.set(1.4, 1.4);
  const lists = lengths.map(() => []);
  for (let r = 0; r < rows; r++) {
    let x = x0 - rnd(0, 0.6);
    while (x < x1) {
      const k = Math.floor(Math.random() * 3), L = lengths[k];
      lists[k].push({ x: x + L / 2, y: bottom + r * rowH + rowH / 2, r, out: rnd(-0.012, 0.012), tilt: rnd(-0.012, 0.012) });
      x += L + 0.016; // 0.016 的砖缝
    }
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  lists.forEach((list, k) => {
    const im = new THREE.InstancedMesh(blockGeo(lengths[k], rowH - 0.016, 0.34), mat, list.length);
    list.forEach((b, i) => {
      q.setFromEuler(e.set(b.tilt, rnd(-0.01, 0.01), b.tilt * 0.6));
      m4.compose(new THREE.Vector3(b.x, b.y, z + b.out), q, new THREE.Vector3(1, 1, 1));
      im.setMatrixAt(i, m4);
      // 色差：暖灰、褐、偏青；越靠近水面越暗、越发绿（湿、长苔）
      const wet = THREE.MathUtils.clamp(1 - (b.y - bottom) / 0.75, 0, 1);
      col.setHSL(rnd(0.07, 0.12) - wet * 0.03 + (Math.random() < 0.12 ? 0.4 : 0) * 0.15, rnd(0.08, 0.2) + wet * 0.1, rnd(0.42, 0.62) * (1 - wet * 0.55));
      if (wet > 0.4) col.lerp(new THREE.Color(0x2c3a26), (wet - 0.4) * 0.8);
      im.setColorAt(i, col);
    });
    scene.add(im);
  });
  // 砖缝：砖后面一整片凹进去的灰浆
  const mortar = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 2, top - bottom, 0.2), new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: 1 }));
  mortar.position.set((x0 + x1) / 2, (top + bottom) / 2, z - 0.13); scene.add(mortar);
  // 压顶石：更大、更浅、略微挑出墙面
  const copeMat = new THREE.MeshStandardMaterial({ map: stoneSurface('#a39886'), roughness: 0.85 });
  const cg = blockGeo(0.9, 0.13, 0.66, 0.022), list = [];
  for (let x = x0; x < x1; x += 0.915) list.push(x + 0.45);
  const cope = new THREE.InstancedMesh(cg, copeMat, list.length);
  list.forEach((x, i) => { cope.setMatrixAt(i, m4.compose(new THREE.Vector3(x, top + 0.075, z + 0.07), q.identity(), new THREE.Vector3(1, 1, 1))); cope.setColorAt(i, col.setHSL(0.09, 0.1, rnd(0.55, 0.7))); });
  scene.add(cope);
  // 堤顶的步道（碎石）与草地
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 40, 3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: stoneSurface('#4d463d'), roughness: 1 }));
  walk.material.map.repeat.set(30, 2); walk.position.set((x0 + x1) / 2, top + 0.13, z - 1.9); scene.add(walk);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 140).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1d2619, roughness: 1 }));
  grass.position.set(0, top + 0.12, z - 3.4 - 70); scene.add(grass);
}

// ── 树 ────────────────────────────────────────────────
function leafTexture() {
  return canvasTex(256, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { // 一团叶子：一片片带尖的椭圆叶，深浅不一
      const a = rnd(0, TAU), r = Math.pow(Math.random(), 0.7) * W * 0.42, x = W / 2 + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r;
      const L = rnd(16, 28), w = L * rnd(0.38, 0.55), rot = rnd(0, TAU), l = rnd(22, 48) + (1 - r / (W * 0.42)) * -8;
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillStyle = `hsl(${rnd(85, 115)},${rnd(25, 45)}%,${l}%)`;
      g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -w, L / 2, 0); g.quadraticCurveTo(0, w, -L / 2, 0); g.fill();
      g.strokeStyle = 'rgba(20,40,15,.35)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-L / 2, 0); g.lineTo(L / 2, 0); g.stroke();
      g.restore();
    }
  });
}
function barkTexture() {
  return canvasTex(64, 256, (g, W, H) => {
    g.fillStyle = '#3a3128'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${Math.random() < 0.5 ? '20,15,10' : '110,100,85'},${rnd(0.2, 0.5)})`; g.lineWidth = rnd(1, 3); const x = rnd(0, W); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd(-6, 6), H / 3, x + rnd(-6, 6), H * 2 / 3, x + rnd(-4, 4), H); g.stroke(); }
  }, [2, 3]);
}
const UP = new THREE.Vector3(0, 1, 0);
function limb(from, to, r0, r1) { // 从 from 长到 to 的一段树枝
  const d = to.clone().sub(from), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, 6, 1, true).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(from.x, from.y, from.z);
  return g;
}
// 一棵树：返回树干几何（已放到世界坐标）和叶团列表
function growTree(kind, x, y0, z, h) {
  const geos = [], cards = [];
  const base = new THREE.Vector3(x, y0, z);
  let crown;
  if (kind === 'round') {
    const tH = h * 0.42, top = new THREE.Vector3(x + rnd(-0.2, 0.2), y0 + tH, z);
    geos.push(limb(base, top, h * 0.035, h * 0.026));
    crown = { cy: y0 + h * 0.64, rx: h * 0.34, ry: h * 0.3, rz: h * 0.32 };
    for (let i = 0; i < 7; i++) { // 主枝伸进树冠
      const a = i / 7 * TAU + rnd(-0.3, 0.3), e = new THREE.Vector3(x + Math.cos(a) * crown.rx * 0.7, crown.cy + rnd(-0.1, 0.35) * crown.ry, z + Math.sin(a) * crown.rz * 0.7);
      geos.push(limb(top, e, h * 0.016, h * 0.006));
    }
  } else {
    const tH = h * 0.95, top = new THREE.Vector3(x, y0 + tH, z);
    geos.push(limb(base, top, h * (kind === 'cypress' ? 0.022 : 0.026), h * 0.006));
    crown = kind === 'cypress' ? { cy: y0 + h * 0.55, rx: h * 0.11, ry: h * 0.47, rz: h * 0.11, spindle: true } : { cy: y0 + h * 0.58, rx: h * 0.15, ry: h * 0.44, rz: h * 0.15, spindle: true };
  }
  const n = kind === 'round' ? 720 : kind === 'cypress' ? 560 : 600;
  for (let i = 0; i < n; i++) {
    // 叶团偏向树冠外层（外层才是看得见的叶面）
    let p;
    do { p = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); } while (p.lengthSq() > 1);
    const depth = Math.pow(p.length(), 0.45); p.setLength(depth);
    if (crown.spindle) { const t = (p.y + 1) / 2, k = Math.pow(Math.sin(Math.min(1, t * 1.05) * Math.PI), kind === 'cypress' ? 0.9 : 0.6); p.x *= k; p.z *= k; }
    const pos = new THREE.Vector3(x + p.x * crown.rx, crown.cy + p.y * crown.ry, z + p.z * crown.rz);
    // 里暗外亮、下暗上亮、朝月亮那一侧（左前方）更亮
    const light = 0.35 + depth * 0.4 + (p.y * 0.5 + 0.5) * 0.25 + Math.max(0, -p.x * 0.5 + p.z * 0.5) * 0.15;
    cards.push({ pos, size: (kind === 'round' ? h * 0.19 : h * 0.1) * rnd(0.75, 1.3), light });
  }
  return { geos, cards };
}
export function buildTrees(scene, spots) {
  const trunks = [], cards = [];
  for (const s of spots) { const t = growTree(s.kind, s.x, s.y, s.z, s.h); trunks.push(...t.geos); cards.push(...t.cards); }
  const trunk = new THREE.Mesh(mergeGeometries(trunks), new THREE.MeshStandardMaterial({ map: barkTexture(), roughness: 1, color: 0x9a8f80 }));
  scene.add(trunk);
  const mat = new THREE.MeshLambertMaterial({ map: leafTexture(), alphaTest: 0.45, side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, cards.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color(), sc = new THREE.Vector3();
  cards.forEach((c, i) => {
    q.setFromEuler(e.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)));
    im.setMatrixAt(i, m4.compose(c.pos, q, sc.setScalar(c.size)));
    im.setColorAt(i, col.setRGB(0.46, 0.54, 0.46).multiplyScalar(c.light * rnd(0.85, 1.1)));
  });
  scene.add(im);
  return im;
}

// ── 庄园 ──────────────────────────────────────────────
function ashlar() { // 浅色巴斯石：错缝方石的分缝线
  return canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = '#c9bb9c'; g.fillRect(0, 0, W, H);
    const rh = 32;
    for (let y = 0; y < H; y += rh) {
      let x = (y / rh) % 2 ? -40 : 0;
      while (x < W) { const w = rnd(60, 110); g.fillStyle = `rgba(${rnd(150, 210)},${rnd(135, 190)},${rnd(110, 160)},.35)`; g.fillRect(x + 1, y + 1, w - 2, rh - 2); g.fillStyle = 'rgba(70,60,45,.55)'; g.fillRect(x, y, 2, rh); x += w; }
      g.fillStyle = 'rgba(70,60,45,.55)'; g.fillRect(0, y, W, 2);
    }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0.02, 0.06)})`; g.fillRect(rnd(0, W), rnd(0, H), 2, 2); }
  }, [1, 1]);
}
function slate() {
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = '#3a3e48'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) { let x = (y / 16) % 2 ? -10 : 0; while (x < W) { const w = rnd(18, 26); g.fillStyle = `hsl(220,${rnd(6, 14)}%,${rnd(20, 32)}%)`; g.fillRect(x + 1, y + 1, w - 2, 14); x += w; } }
  }, [1, 1]);
}
// 四坡屋顶：底边 w×d，高 h，屋脊沿 x
function hipRoof(w, d, h) {
  const r = Math.max(0.01, (w - d) / 2), A = [-w / 2, 0, d / 2], B = [w / 2, 0, d / 2], C = [w / 2, 0, -d / 2], D = [-w / 2, 0, -d / 2], R1 = [-r, h, 0], R2 = [r, h, 0];
  const P = [], U = [];
  const tri = (a, b, c) => { for (const v of [a, b, c]) { P.push(...v); U.push(v[0] / 3, (v[1] + Math.abs(v[2])) / 3); } };
  tri(A, B, R2); tri(A, R2, R1); tri(C, D, R1); tri(C, R1, R2); tri(B, C, R2); tri(D, A, R1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals();
  return g;
}
export function buildManor(scene, { x, y, z, rot = 0 }) {
  const g = new THREE.Group();
  const wallT = ashlar(), stone = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.85, color: 0xb8b0a4 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xcfc8bb, roughness: 0.7 });
  const roofM = new THREE.MeshStandardMaterial({ map: slate(), roughness: 0.6, metalness: 0.1 });
  const lit = new THREE.MeshBasicMaterial({ color: 0xffc47e });
  const dark = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.08, metalness: 0.6 });
  const box = (w, h, d, px, py, pz, m = stone, uvScale = true) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (uvScale) { const uv = geo.attributes.uv, n = geo.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)) > 0.5 ? d : w, ay = Math.abs(n.getY(i)) > 0.5 ? d : h; uv.setXY(i, uv.getX(i) * ax / 6, uv.getY(i) * ay / 6); } }
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(px, py, pz); g.add(mesh); return mesh;
  };
  // 台基 + 主楼 + 两翼
  box(46, 1.4, 22, 0, 0.7, 0, stone);
  const blocks = [{ w: 22, h: 11, d: 13, x: 0, z: 0 }, { w: 10, h: 8.5, d: 11, x: -16, z: 0.8 }, { w: 10, h: 8.5, d: 11, x: 16, z: 0.8 }];
  const winSpots = [];
  for (const b of blocks) {
    box(b.w, b.h, b.d, b.x, 1.4 + b.h / 2, b.z);
    box(b.w + 0.7, 0.55, b.d + 0.7, b.x, 1.4 + b.h + 0.27, b.z, trim);          // 檐口
    box(b.w + 0.1, 0.35, b.d + 0.1, b.x, 1.4 + 3.9, b.z, trim);               // 楼层腰线
    const roof = new THREE.Mesh(hipRoof(b.w + 0.4, b.d + 0.4, b.w > 15 ? 4.2 : 3.2), roofM); roof.position.set(b.x, 1.4 + b.h + 0.55, b.z); g.add(roof);
    const bays = Math.round(b.w / 3.1);
    for (let i = 0; i < bays; i++) for (const fy of [2.9, 7.4].filter((v) => v < b.h - 1)) {
      const wx = b.x - b.w / 2 + (i + 0.5) * b.w / bays;
      if (b.w > 15 && Math.abs(wx) < 2 && fy < 4) continue; // 正门
      winSpots.push({ x: wx, y: 1.4 + fy, z: b.z + b.d / 2, tall: fy < 4 });
    }
  }
  for (const [cx, cz] of [[-6, -2], [6, -2], [-16, 0], [16, 0]]) box(1.1, 2.6, 1.1, cx, 1.4 + 11 + 2.2, cz, stone); // 烟囱
  // 窗：窗套（四条凸出的石线 + 窗楣）、玻璃（亮灯 / 暗）、窗棂
  const frames = [], bars = [], lits = [], darks = [];
  for (const w of winSpots) {
    const W = 1.35, H = w.tall ? 2.5 : 2.2, fz = w.z + 0.01;
    (Math.random() < 0.55 ? lits : darks).push([w.x, w.y, fz + 0.01, W, H]);
    frames.push([w.x, w.y + H / 2 + 0.1, fz + 0.08, W + 0.5, 0.2], [w.x, w.y - H / 2 - 0.1, fz + 0.08, W + 0.5, 0.2], [w.x - W / 2 - 0.1, w.y, fz + 0.06, 0.2, H], [w.x + W / 2 + 0.1, w.y, fz + 0.06, 0.2, H]);
    if (w.tall) frames.push([w.x, w.y + H / 2 + 0.42, fz + 0.14, W + 0.9, 0.18]); // 一楼窗楣
    bars.push([w.x, w.y, fz + 0.03, 0.06, H], [w.x, w.y + H / 6, fz + 0.03, W, 0.06], [w.x, w.y - H / 6, fz + 0.03, W, 0.06]);
  }
  const inst = (list, mat, depth) => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, depth), mat, list.length), m4 = new THREE.Matrix4();
    list.forEach(([px, py, pz, sx, sy], i) => im.setMatrixAt(i, m4.makeScale(sx, sy, 1).setPosition(px, py, pz)));
    g.add(im);
  };
  inst(lits, lit, 0.02); inst(darks, dark, 0.02); inst(frames, trim, 0.16); inst(bars, new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 0.6 }), 0.04);
  // 四柱门廊 + 三角山花 + 台阶 + 门
  const pz = 6.5 + 2.4;
  for (const cx of [-3.3, -1.1, 1.1, 3.3]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, 8.2, 16), trim); col.position.set(cx, 1.4 + 4.1, pz); g.add(col);
    box(1.1, 0.35, 1.1, cx, 1.4 + 0.17, pz, trim, false); box(1.05, 0.4, 1.05, cx, 1.4 + 8.4, pz, trim, false);
  }
  box(8.6, 1.0, 3.4, 0, 1.4 + 9.1, pz - 0.6, trim);
  const ped = new THREE.Shape(); ped.moveTo(-4.6, 0); ped.lineTo(4.6, 0); ped.lineTo(0, 2.3); ped.closePath();
  const pg = new THREE.ExtrudeGeometry(ped, { depth: 3.4, bevelEnabled: false }); pg.translate(0, 1.4 + 9.6, pz - 2.3);
  g.add(new THREE.Mesh(pg, trim));
  for (let i = 0; i < 4; i++) box(9 - i * 0.3, 0.35, 1.0, 0, 1.4 - 0.17 - i * 0.35 + 0.35, pz + 1.1 + i * 0.8, trim, false);
  box(2.0, 3.6, 0.2, 0, 1.4 + 1.8, 6.55, lit);
  // 门廊下的灯：照亮立面
  const pl = new THREE.PointLight(0xffb070, 90, 30, 1.8); pl.position.set(0, 5, pz + 3); g.add(pl);
  for (const s of [-1, 1]) { const l = new THREE.PointLight(0xffb070, 35, 22, 1.8); l.position.set(s * 16, 3.5, 9); g.add(l); }
  g.position.set(x, y, z); g.rotation.y = rot;
  scene.add(g);
  return g;
}
