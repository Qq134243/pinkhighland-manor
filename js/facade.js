// 外立面的帕拉第奥 / 乔治时代装饰（参考 Kedleston、Holkham 这类英国鼎盛时期大宅的正立面）：
//   · 中央四根科林斯巨柱（贯穿二、三楼）+ 檐部（额枋、刻字饰带、带托檐口）+ 三角山花（圆窗 + 顶端石瓶）
//   · 屋檐一圈石栏杆（宝瓶栏杆柱）+ 转角墩座和石瓶
//   · 主檐下的托檐石（modillion）
//   · 二、三楼转角的隅石（quoin，长短交替）
//   · 二楼（主楼层 piano nobile）窗上的三角 / 弧形窗楣 + 托架
// 都在 y > 7.6 的高处，不影响行走和碰撞。外墙外表面：南 z=0、北 z=-16、西 x=-22、东 x=24；主檐顶 y=20.6。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;

// 宝瓶栏杆柱、石瓶的旋转剖面
const BALUSTER = [[0, 0], [0.09, 0], [0.09, 0.05], [0.06, 0.075], [0.05, 0.12], [0.085, 0.28], [0.09, 0.34], [0.06, 0.46], [0.038, 0.55], [0.056, 0.6], [0.078, 0.65], [0.078, 0.74], [0, 0.74]];
const URN = [[0, 0], [0.2, 0], [0.2, 0.08], [0.1, 0.12], [0.08, 0.22], [0.24, 0.42], [0.28, 0.6], [0.22, 0.78], [0.26, 0.82], [0.26, 0.88], [0.12, 0.92], [0.06, 1.02], [0.09, 1.1], [0, 1.2]];
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

export function buildFacade(ctx, mats) {
  const g = ctx.groups.ext, stone = mats.trim;
  const parts = [];
  const box = (w, h, d, x, y, z, ry = 0) => { const b = new THREE.BoxGeometry(w, h, d); if (ry) b.rotateY(ry); b.translate(x, y, z); parts.push(b); };
  const urnGeo = lathe(URN, 16);
  const urns = [];
  const urnAt = (x, y, z, s = 1) => urns.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));

  // ════ 1. 中央巨柱式门廊立面
  const cols = [-6.75, -2.25, 2.25, 6.75], zc = 0.32, R0 = 0.5, R1 = 0.43;
  const yPed = 7.65, yBase = 8.85, yCap = 18.55, yAbacus = 19.3;
  const shafts = [], caps = [];
  for (const x of cols) {
    // 墩座：座身 + 上下线脚
    box(1.36, 0.14, 1.26, x, yPed + 0.07, zc - 0.04);
    box(1.2, 0.8, 1.1, x, yPed + 0.54, zc - 0.04);
    box(1.36, 0.12, 1.26, x, yPed + 1.0, zc - 0.04);
    // 柱础：方板 + 圆环
    box(1.16, 0.1, 1.16, x, yPed + 1.11, zc);
    const t1 = new THREE.TorusGeometry(R0 + 0.03, 0.07, 8, 28); t1.rotateX(PI / 2); t1.translate(x, yBase - 0.1, zc); parts.push(t1);
    const t2 = new THREE.TorusGeometry(R0 - 0.01, 0.045, 8, 28); t2.rotateX(PI / 2); t2.translate(x, yBase + 0.02, zc); parts.push(t2);
    // 柱身（略收分）+ 柱颈线
    const sh = new THREE.CylinderGeometry(R1, R0, yCap - yBase, 32, 1, true); sh.translate(x, (yBase + yCap) / 2, zc); shafts.push(sh);
    const nk = new THREE.TorusGeometry(R1 + 0.01, 0.035, 6, 28); nk.rotateX(PI / 2); nk.translate(x, yCap + 0.02, zc); parts.push(nk);
    // 科林斯柱头：钟形 + 两圈茛苕叶 + 四角涡卷 + 顶板
    const bell = new THREE.CylinderGeometry(0.56, R1, yAbacus - yCap, 24); bell.translate(x, (yCap + yAbacus) / 2, zc); caps.push(bell);
    for (const [ry, rr, n, hh, off] of [[yCap + 0.2, 0.47, 8, 0.2, 0], [yCap + 0.47, 0.53, 8, 0.2, PI / 8]]) {
      for (let k = 0; k < n; k++) {
        const a = off + k / n * PI * 2;
        const lf = new THREE.SphereGeometry(0.1, 8, 6, 0, PI * 2, 0, PI * 0.62); lf.scale(1, hh / 0.1, 0.55); lf.rotateX(-0.35); lf.rotateY(a + PI / 2);
        lf.translate(x + Math.cos(a) * rr, ry, zc - Math.sin(a) * rr); caps.push(lf);
      }
    }
    for (let k = 0; k < 4; k++) {
      const a = PI / 4 + k * PI / 2, v = new THREE.TorusGeometry(0.085, 0.032, 6, 14); v.rotateY(a + PI / 2);
      v.translate(x + Math.cos(a) * 0.58, yAbacus - 0.12, zc - Math.sin(a) * 0.58); caps.push(v);
    }
    box(1.26, 0.13, 1.26, x, yAbacus + 0.065, zc);
  }
  g.add(mesh(mergeGeometries(shafts), stone, true));
  g.add(mesh(mergeGeometries(caps), stone, false));

  // 檐部：额枋（三层退台）、饰带（刻 PINKHIGHLAND）、檐口（压在原主檐带上，再往外挑）
  const xA = 7.55, yE0 = yAbacus + 0.13;
  box(xA * 2, 0.14, 0.82, 0, yE0 + 0.07, 0.41);
  box(xA * 2, 0.14, 0.86, 0, yE0 + 0.21, 0.43);
  box(xA * 2, 0.12, 0.9, 0, yE0 + 0.34, 0.45);
  const yFr = yE0 + 0.4; // 饰带 19.83..20.1
  box(xA * 2, 20.1 - yFr, 0.84, 0, (yFr + 20.1) / 2, 0.42);
  box(xA * 2 + 0.6, 0.5, 1.3, 0, 20.35, 0.65);
  // 饰带刻字（凹刻阴影字，不发光）
  const ins = inscription('PINKHIGHLAND');
  const insMesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.23), new THREE.MeshStandardMaterial({ map: ins, transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }));
  insMesh.position.set(0, (yFr + 20.1) / 2, 0.845); g.add(insMesh);

  // 三角山花：山花面（凹进）+ 斜檐口 + 圆窗 + 三个顶端墩座与石瓶
  const pw = xA + 0.3, ph = 3.1, yP = 20.6;
  const tri = new THREE.Shape(); tri.moveTo(-pw, 0); tri.lineTo(pw, 0); tri.lineTo(0, ph); tri.lineTo(-pw, 0);
  const tg = new THREE.ExtrudeGeometry(tri, { depth: 0.75, bevelEnabled: false }); tg.translate(0, yP, -0.2); parts.push(tg);
  const ang = Math.atan2(ph, pw), L = Math.hypot(pw, ph);
  for (const s of [-1, 1]) {
    for (const [hh, dd, lift] of [[0.42, 1.3, 0.21], [0.12, 1.42, 0.45]]) {
      const rk = new THREE.BoxGeometry(L + 0.5, hh, dd); rk.rotateZ(s * -ang);
      rk.translate(s * pw / 2 + s * Math.sin(ang) * lift, yP + ph / 2 + lift * Math.cos(ang), dd / 2);
      parts.push(rk);
    }
  }
  // 圆窗（牛眼窗）
  const ring = new THREE.TorusGeometry(0.72, 0.12, 10, 36); ring.translate(0, yP + 1.25, 0.58); parts.push(ring);
  for (let k = 0; k < 4; k++) { const a = k * PI / 2; box(0.2, 0.3, 0.3, Math.cos(a) * 0.82, yP + 1.25 + Math.sin(a) * 0.82, 0.6, 0); }
  const ox = new THREE.Mesh(new THREE.CircleGeometry(0.66, 36), mats.glassOut); ox.position.set(0, yP + 1.25, 0.56); ox.renderOrder = 2; g.add(ox);
  const oxBars = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(1.3, 0.05, 0.04), new THREE.BoxGeometry(0.05, 1.3, 0.04)]), mats.frame); oxBars.position.set(0, yP + 1.25, 0.58); g.add(oxBars);
  ctx.glows.add(new THREE.Vector3(0, yP + 1.25, 0.7), 1.0, 0xffb060, 2);
  for (const [x, y, s] of [[0, yP + ph + 0.12, 1.2], [-pw + 0.15, yP + 0.5, 1], [pw - 0.15, yP + 0.5, 1]]) { box(0.8, 0.6, 0.8, x, y + 0.3, 0.55); box(0.92, 0.08, 0.92, x, y + 0.64, 0.55); urnAt(x, y + 0.68, 0.55, s); }

  // ════ 2. 屋檐石栏杆（南立面避开山花）
  const zS = 0.2, zN = -16.2, xW = -22.2, xE = 24.2, yB = 20.6;
  const balM = [];
  const run = (ax, az, bx, bz, ends = true) => {
    const Lr = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / Lr, uz = (bz - az) / Lr, ry = Math.atan2(-uz, ux);
    const nSeg = Math.max(1, Math.round(Lr / 3.4));
    for (let i = 0; i <= nSeg; i++) {
      if (!ends && (i === 0 || i === nSeg)) continue;
      const t = i / nSeg * Lr; box(0.56, 1.06, 0.56, ax + ux * t, yB + 0.53, az + uz * t, ry); box(0.66, 0.08, 0.66, ax + ux * t, yB + 1.1, az + uz * t, ry);
    }
    box(Lr, 0.16, 0.44, (ax + bx) / 2, yB + 0.08, (az + bz) / 2, ry);
    box(Lr, 0.13, 0.48, (ax + bx) / 2, yB + 0.96, (az + bz) / 2, ry);
    for (let i = 0; i < nSeg; i++) {
      const t0 = i / nSeg * Lr + 0.42, t1 = (i + 1) / nSeg * Lr - 0.42, n = Math.max(1, Math.round((t1 - t0) / 0.3));
      for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; balM.push(new THREE.Matrix4().makeTranslation(ax + ux * t, yB + 0.16, az + uz * t)); }
    }
  };
  run(xW, zS, -pw - 0.2, zS); run(pw + 0.2, zS, xE, zS);
  run(xW, zS, xW, zN, false); run(xE, zS, xE, zN, false); run(xW, zN, xE, zN);
  for (const [x, z] of [[xW, zS], [xE, zS], [xW, zN], [xE, zN]]) urnAt(x, yB + 1.14, z, 0.9);
  const bal = new THREE.InstancedMesh(lathe(BALUSTER, 8), stone, balM.length);
  balM.forEach((m, i) => bal.setMatrixAt(i, m)); bal.castShadow = false; bal.receiveShadow = true; g.add(bal);

  // ════ 3. 主檐下的托檐石（南、东、西、北四面；中央檐部那段不重复放）
  const modM = [];
  const mods = (ax, az, bx, bz, nx, nz) => { const Lr = Math.hypot(bx - ax, bz - az), n = Math.floor(Lr / 0.62); for (let i = 0; i <= n; i++) { const t = i / n; const x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (nz > 0 && Math.abs(x) < xA + 0.4) continue; modM.push(new THREE.Matrix4().compose(new THREE.Vector3(x + nx * 0.2, 20.03, z + nz * 0.2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(nx, nz)), new THREE.Vector3(1, 1, 1))); } };
  mods(-22, 0, 24, 0, 0, 1); mods(-22, -16, 24, -16, 0, -1); mods(-22, 0, -22, -16, -1, 0); mods(24, 0, 24, -16, 1, 0);
  const modGeo = new THREE.BoxGeometry(0.14, 0.14, 0.4);
  const mod = new THREE.InstancedMesh(modGeo, stone, modM.length); modM.forEach((m, i) => mod.setMatrixAt(i, m)); g.add(mod);

  // ════ 4. 隅石（二、三楼的四个外墙角，长短交替）
  const qh = 0.42, qg = 0.035;
  for (const [cx, cz, sx, sz] of [[-22, 0, 1, 1], [24, 0, -1, 1], [-22, -16, 1, -1], [24, -16, -1, -1]]) {
    let i = 0;
    for (let y = 7.7; y + qh < 20.05; y += qh + qg, i++) {
      const long = i % 2 === 0, a = long ? 1.0 : 0.6, b = long ? 0.6 : 1.0;
      box(a, qh, 0.07, cx + sx * a / 2, y + qh / 2, cz + sz * 0.035);   // 南 / 北面上的那块
      box(0.07, qh, b, cx - sx * 0.035, y + qh / 2, cz - sz * b / 2);   // 东 / 西面上的那块
    }
  }

  // ════ 5. 二楼窗楣（三角、弧形交替）+ 托架
  const cap = (px, pz, ry, w, yTop, tri) => {
    const local = [];
    const B = (bw, bh, bd, x, y, z) => local.push(new THREE.BoxGeometry(bw, bh, bd).translate(x, y, z));
    const W2 = w + 1.0, yc = yTop + 0.28;
    for (const s of [-1, 1]) { B(0.17, 0.72, 0.34, s * (w / 2 + 0.36), yc - 0.36, 0.17); B(0.21, 0.1, 0.4, s * (w / 2 + 0.36), yc - 0.05, 0.2); }
    B(W2, 0.14, 0.44, 0, yc + 0.07, 0.22);
    if (tri) {
      const sh = new THREE.Shape(); sh.moveTo(-W2 / 2, 0); sh.lineTo(W2 / 2, 0); sh.lineTo(0, 0.62); sh.lineTo(-W2 / 2, 0);
      const e = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); e.translate(0, yc + 0.14, 0); local.push(e);
      const a2 = Math.atan2(0.62, W2 / 2), L2 = Math.hypot(W2 / 2, 0.62);
      for (const s of [-1, 1]) local.push(new THREE.BoxGeometry(L2 + 0.12, 0.11, 0.42).rotateZ(-s * a2).translate(s * W2 / 4, yc + 0.14 + 0.31 + 0.05, 0.21));
    } else {
      // 弧形窗楣：一段圆弓（弦在下）+ 外圈一道挑出的弧形线脚
      const th = 0.7, r = W2 / 2 / Math.sin(th), base = yc + 0.14 - r * Math.cos(th);
      const seg = new THREE.Shape(); seg.absarc(0, 0, r, PI / 2 - th, PI / 2 + th, false); seg.closePath();
      const e = new THREE.ExtrudeGeometry(seg, { depth: 0.3, bevelEnabled: false, curveSegments: 18 }); e.translate(0, base, 0); local.push(e);
      const band = new THREE.Shape(); band.absarc(0, 0, r + 0.12, PI / 2 - th - 0.02, PI / 2 + th + 0.02, false); band.absarc(0, 0, r, PI / 2 + th, PI / 2 - th, true); band.closePath();
      const e2 = new THREE.ExtrudeGeometry(band, { depth: 0.42, bevelEnabled: false, curveSegments: 18 }); e2.translate(0, base, 0); local.push(e2);
    }
    for (const gg of local) { gg.rotateY(ry); gg.translate(px, 0, pz); parts.push(gg); }
  };
  const yT2 = 7.5 + 0.8 + 3.6 + 0.24, yT2s = 7.5 + 0.9 + 3.6 + 0.24;
  [-18, -13.5, -9, -4.5, 0, 4.5, 9].forEach((x, i) => cap(x, 0, 0, 2.0, yT2, i % 2 === 0));
  [15, 21].forEach((x, i) => cap(x, 0, 0, 1.8, yT2s, i === 0));
  [-12, -8, -4].forEach((z, i) => cap(-22, z, -PI / 2, 2.0, yT2, i % 2 === 0));
  [-3, -13].forEach((z) => cap(24, z, PI / 2, 1.8, yT2s, true));

  // 合并所有石作
  const all = mesh(mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p).map(stripUV)), stone, false);
  g.add(all);
  const um = new THREE.InstancedMesh(urnGeo, stone, urns.length); urns.forEach((m, i) => um.setMatrixAt(i, m)); g.add(um);
}

function mesh(geo, mat, cast) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
// 合并前统一属性（只留 position / normal / uv）
function stripUV(geo) {
  for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
  // 按世界坐标给石材贴图（米）——避免拉伸
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const u = ax > 0.6 ? p.getZ(i) : p.getX(i), v = ay > 0.6 ? p.getZ(i) : p.getY(i);
    uv.setXY(i, u / 1.5, v / 1.5);
  }
  return geo;
}

// 饰带上的凹刻铭文（罗马大写，阴影 + 高光，看起来是刻进石头里的）
function inscription(text) {
  const W = 2048, H = 74, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.font = '600 58px Cinzel, "Trajan Pro", "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const spaced = text.split('').join('  ');
  g.fillStyle = 'rgba(255,250,235,0.55)'; g.fillText(spaced, W / 2 + 1.5, H / 2 + 2);
  g.fillStyle = 'rgba(60,46,30,0.85)'; g.fillText(spaced, W / 2, H / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
