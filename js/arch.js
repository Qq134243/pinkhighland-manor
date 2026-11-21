// 建筑构件：带门窗洞的墙、拱门套、窗（铅条玻璃）、檐口、踢脚、藻井天花、楼板、螺旋楼梯、栏杆。
// 全部是现算几何，单位米。每个构件会把自己加到传入的 group 上，并（需要时）往 physics 里登记阻挡体。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;

// 拱形洞口的轮廓（u 为中心，底 v0，宽 w，总高 h；arch=true 时上部为半圆）
function openingPath(path, u, v0, w, h, arch) {
  const x0 = u - w / 2, x1 = u + w / 2;
  if (!arch) { path.moveTo(x0, v0); path.lineTo(x1, v0); path.lineTo(x1, v0 + h); path.lineTo(x0, v0 + h); path.lineTo(x0, v0); return path; }
  const r = w / 2, spring = v0 + h - r;
  path.moveTo(x0, v0); path.lineTo(x1, v0); path.lineTo(x1, spring);
  path.absarc(u, spring, r, 0, Math.PI, false);
  path.lineTo(x0, v0);
  return path;
}

// 把“墙面局部坐标”（u 沿墙、v 向上、w 指向墙的法线）的几何变到世界
function wallMatrix(x0, z0, x1, z1, y0, offset) {
  const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
  const ux = dx / L, uz = dz / L; // 沿墙方向
  const nx = -uz, nz = ux;        // 法线 = 沿墙方向 × 向上（右手系；站在起点看向终点时的右手边）
  const m = new THREE.Matrix4().set(
    ux, 0, nx, x0 + nx * offset,
    0, 1, 0, y0,
    uz, 0, nz, z0 + nz * offset,
    0, 0, 0, 1);
  return { m, L, nx, nz };
}

// 平面 UV 按米：ExtrudeGeometry 的正面 UV 本来就是形状坐标（米），侧面 UV 也按米
function scaleUV(geo, sx, sy) {
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
  return geo;
}

/**
 * 墙：从 (x0,z0) 到 (x1,z1)，底 y0，高 h，厚 t（向法线两侧各 t/2）。
 * openings: [{ u, w, h, v0 = 0, arch = false }]，u 为距起点的距离。
 * skins: 两面材质 { a: 法线正面那侧, b: 背面那侧, edge: 洞口侧面 }，
 *        每面单独一层薄壳，所以墙内外可以是不同材质（外石内壁纸）。
 * tile: 材质贴图一张代表多少米（{a: m, b: m}）。
 */
export function wall(group, phys, o) {
  const { x0, z0, x1, z1, y0 = 0, h, t = 0.4, openings = [], skins, tile = {}, collide = true, tag = 'wall' } = o;
  const { m, L, nx, nz } = wallMatrix(x0, z0, x1, z1, y0, 0);
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(L, 0); shape.lineTo(L, h); shape.lineTo(0, h); shape.lineTo(0, 0);
  for (const op of openings) shape.holes.push(openingPath(new THREE.Path(), op.u, op.v0 || 0, op.w, op.h, op.arch));
  const mk = (depth, off, mat, tm, edgeMat) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 18 });
    scaleUV(g, 1 / (tm || 2), 1 / (tm || 2));
    g.translate(0, 0, off);
    g.applyMatrix4(m);
    const mesh = new THREE.Mesh(g, [mat, edgeMat || mat]);
    mesh.receiveShadow = true;
    group.add(mesh); return mesh;
  };
  const skinB = 0.04;
  if (skins.b && skins.b !== skins.a) {
    mk(t - skinB, -t / 2 + skinB, skins.a, tile.a, skins.edge);
    mk(skinB, -t / 2, skins.b, tile.b, skins.edge);
  } else mk(t, -t / 2, skins.a, tile.a, skins.edge);
  // 阻挡：把墙按洞口切成几段，洞口上方（门楣）也挡（只有很高的人才碰得到，但对楼梯上的人有意义）
  if (collide && phys) {
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    const cuts = openings.map((op) => [op.u - op.w / 2, op.u + op.w / 2, (op.v0 || 0), op.h, op.pass]).sort((a, b) => a[0] - b[0]);
    let s = 0;
    const add = (a, b, ya, yb) => {
      if (b - a < 0.01) return;
      const ca = (a + b) / 2;
      phys.box(x0 + ux * ca, z0 + uz * ca, (b - a) / 2, t / 2, -Math.atan2(uz, ux), y0 + ya, y0 + yb, tag);
    };
    for (const [a, b, v0, oh, pass] of cuts) {
      add(s, a, 0, h);
      if (!pass) add(a, b, 0, h);           // 窗：整个洞口都挡（玻璃不能穿）
      else add(a, b, v0 + oh - 0.05, h);    // 门 / 拱：只挡洞口上方
      s = b;
    }
    add(s, L, 0, h);
  }
  return { nx, nz, L };
}

// 拱门套 / 窗套：环形（外轮廓 - 内轮廓），挤出 depth，居中放在墙上
export function archTrim(group, o) {
  const { x0, z0, x1, z1, y0 = 0, u, w, h, v0 = 0, border = 0.32, depth = 0.6, mat, arch = true, keystone = true } = o;
  const { m } = wallMatrix(x0, z0, x1, z1, y0, 0);
  const outer = openingPath(new THREE.Shape(), u, v0, w + border * 2, h + border, arch);
  outer.holes.push(openingPath(new THREE.Path(), u, v0, w, h, arch));
  const g = new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1, curveSegments: 20 });
  scaleUV(g, 0.6, 0.6); g.translate(0, 0, -depth / 2); g.applyMatrix4(m);
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = false; mesh.receiveShadow = true; group.add(mesh);
  if (keystone && arch) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, depth + 0.12), mat);
    k.position.set(u, v0 + h + border * 0.45, 0); k.position.applyMatrix4(m);
    k.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); group.add(k);
  }
  // 门洞两侧壁柱的柱头线脚
  for (const sx of [-1, 1]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(border + 0.12, 0.18, depth + 0.1), mat);
    c.position.set(u + sx * (w / 2 + border / 2), v0 + (arch ? h - w / 2 : h) - 0.05, 0); c.position.applyMatrix4(m);
    c.rotation.y = Math.atan2(-(z1 - z0), x1 - x0); group.add(c);
  }
  return mesh;
}

// 窗：窗框 + 中梃 + 两层玻璃（向内一层透明看出去；向外一层带暖色自发光，从院子看过来像亮着灯）
export function windowUnit(group, o) {
  const { x0, z0, x1, z1, y0 = 0, u, w, h, v0, arch = true, frameMat, glassIn, glassOut, mullions = 1, transom = true } = o;
  const { m } = wallMatrix(x0, z0, x1, z1, y0, 0);
  const g = new THREE.Group();
  const frameShape = openingPath(new THREE.Shape(), u, v0, w, h, arch);
  frameShape.holes.push(openingPath(new THREE.Path(), u, v0 + 0.08, w - 0.16, h - 0.16, arch));
  const fg = new THREE.ExtrudeGeometry(frameShape, { depth: 0.1, bevelEnabled: false, curveSegments: 18 }); fg.translate(0, 0, -0.05);
  g.add(new THREE.Mesh(fg, frameMat));
  const bars = [];
  const spring = arch ? v0 + h - w / 2 : v0 + h;
  for (let i = 1; i <= mullions; i++) { const bu = u - w / 2 + (w * i) / (mullions + 1); bars.push(new THREE.BoxGeometry(0.07, (arch ? spring + w / 2 * 0.95 : v0 + h) - v0, 0.08).translate(bu, (v0 + (arch ? spring + w / 2 * 0.95 : v0 + h)) / 2, 0)); }
  if (transom) bars.push(new THREE.BoxGeometry(w - 0.1, 0.07, 0.08).translate(u, arch ? spring : v0 + h * 0.72, 0));
  if (bars.length) g.add(new THREE.Mesh(mergeGeometries(bars), frameMat));
  const glassShape = openingPath(new THREE.Shape(), u, v0 + 0.05, w - 0.1, h - 0.1, arch);
  const gg = new THREE.ShapeGeometry(glassShape, 18);
  scaleUV(gg, 1, 1);
  const gin = new THREE.Mesh(gg, glassIn); gin.position.z = -0.02; gin.rotation.y = Math.PI; gin.scale.x = -1; // 朝向墙的负法线（室内）
  const gout = new THREE.Mesh(gg.clone(), glassOut); gout.position.z = 0.02; // 朝外
  gin.renderOrder = 2; gout.renderOrder = 2;
  g.add(gin, gout);
  // 窗台
  const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.1, 0.62), frameMat.userData.sillMat || frameMat); sill.position.set(u, v0 - 0.05, 0); g.add(sill);
  g.applyMatrix4(m);
  group.add(g);
  return g;
}

// 沿房间内周的檐口线 / 踢脚线 / 腰线：rect 为房间内轮廓 [x0,z0,x1,z1]
export function moulding(group, rect, y, profile, mat) {
  const [x0, z0, x1, z1] = rect, geos = [];
  for (const [hgt, dep, dy] of profile) {
    geos.push(new THREE.BoxGeometry(x1 - x0, hgt, dep).translate((x0 + x1) / 2, y + dy, z0 + dep / 2));
    geos.push(new THREE.BoxGeometry(x1 - x0, hgt, dep).translate((x0 + x1) / 2, y + dy, z1 - dep / 2));
    geos.push(new THREE.BoxGeometry(dep, hgt, z1 - z0 - dep * 2).translate(x0 + dep / 2, y + dy, (z0 + z1) / 2));
    geos.push(new THREE.BoxGeometry(dep, hgt, z1 - z0 - dep * 2).translate(x1 - dep / 2, y + dy, (z0 + z1) / 2));
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat); group.add(mesh); return mesh;
}

// 藻井天花：平顶 + 井字梁 + 每个格子里的线脚；rosettes 为吊灯处的圆形花盘
export function cofferedCeiling(group, rect, y, o) {
  const [x0, z0, x1, z1] = rect;
  const { mat, beamMat, cell = 4, beamW = 0.34, beamD = 0.32, rosettes = [], gold } = o;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
  plane.rotation.x = Math.PI / 2; plane.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  const mm = mat.map; if (mm) { /* 平顶贴图按米 */ }
  scaleUV(plane.geometry, (x1 - x0) / 3, (z1 - z0) / 3);
  group.add(plane);
  const geos = [], fine = [];
  const nx = Math.max(1, Math.round((x1 - x0) / cell)), nz = Math.max(1, Math.round((z1 - z0) / cell));
  const cx = (x1 - x0) / nx, cz = (z1 - z0) / nz;
  for (let i = 1; i < nx; i++) geos.push(new THREE.BoxGeometry(beamW, beamD, z1 - z0).translate(x0 + i * cx, y - beamD / 2, (z0 + z1) / 2));
  for (let j = 1; j < nz; j++) geos.push(new THREE.BoxGeometry(x1 - x0, beamD, beamW).translate((x0 + x1) / 2, y - beamD / 2, z0 + j * cz));
  // 每格内一圈细线脚
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const ax = x0 + i * cx + beamW, bx = x0 + (i + 1) * cx - beamW, az = z0 + j * cz + beamW, bz = z0 + (j + 1) * cz - beamW;
    const w = 0.07, d = 0.06;
    fine.push(new THREE.BoxGeometry(bx - ax, d, w).translate((ax + bx) / 2, y - d / 2, az));
    fine.push(new THREE.BoxGeometry(bx - ax, d, w).translate((ax + bx) / 2, y - d / 2, bz));
    fine.push(new THREE.BoxGeometry(w, d, bz - az).translate(ax, y - d / 2, (az + bz) / 2));
    fine.push(new THREE.BoxGeometry(w, d, bz - az).translate(bx, y - d / 2, (az + bz) / 2));
  }
  // 梁交叉处的鎏金圆饰
  if (gold) for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) { fine.push(new THREE.CylinderGeometry(0.2, 0.24, 0.06, 20).translate(x0 + i * cx, y - beamD - 0.03, z0 + j * cz)); fine.push(new THREE.SphereGeometry(0.09, 12, 6).translate(x0 + i * cx, y - beamD - 0.07, z0 + j * cz)); }
  // 亚当式格心：每格一张淡彩石膏浮雕（UV 0..1，略低于天花面，避免共面闪烁）
  if (o.panelMat) {
    const pan = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const ax = x0 + i * cx + beamW / 2, bx = x0 + (i + 1) * cx - beamW / 2, az = z0 + j * cz + beamW / 2, bz = z0 + (j + 1) * cz - beamW / 2;
      const pg = new THREE.PlaneGeometry(bx - ax, bz - az); pg.rotateX(Math.PI / 2); pg.translate((ax + bx) / 2, y - 0.012, (az + bz) / 2); pan.push(pg);
    }
    group.add(new THREE.Mesh(mergeGeometries(pan), o.panelMat));
  }
  if (geos.length) group.add(new THREE.Mesh(mergeGeometries(geos), beamMat));
  if (fine.length) group.add(new THREE.Mesh(mergeGeometries(fine), gold || beamMat));
  for (const [rx, rz, rs = 1] of rosettes) {
    const ros = new THREE.Group();
    const rings = [[1.25, 0.06], [1.0, 0.1], [0.62, 0.14], [0.3, 0.2]];
    for (const [r, d] of rings) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r * rs, r * rs * 1.04, d, 40), beamMat); c.position.y = -d / 2; ros.add(c); }
    const tor = new THREE.Mesh(new THREE.TorusGeometry(0.85 * rs, 0.05, 6, 48), gold || beamMat); tor.rotation.x = Math.PI / 2; tor.position.y = -0.1; ros.add(tor);
    ros.position.set(rx, y, rz); group.add(ros);
  }
}

// 地板 / 楼板：shape 为俯视轮廓（x, -z），挤出厚度向下
export function slab(group, shapePts, holes, yTop, thick, topMat, botMat, edgeMat, tileTop = 2, tileBot = 3) {
  const s = new THREE.Shape(shapePts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes || []) s.holes.push(h);
  const top = new THREE.ShapeGeometry(s, 32); top.rotateX(-Math.PI / 2); top.translate(0, yTop, 0);
  scaleUV(top, 1 / tileTop, 1 / tileTop);
  const tm = new THREE.Mesh(top, topMat); tm.receiveShadow = true; group.add(tm);
  if (botMat) {
    // 底面 = 顶面几何下移，用背面材质（从下面看得见）
    const bot = new THREE.ShapeGeometry(s, 32); bot.rotateX(-Math.PI / 2); bot.translate(0, yTop - thick, 0);
    scaleUV(bot, 1 / tileBot, 1 / tileBot);
    if (!botMat.userData.back) { botMat.userData.back = botMat.clone(); botMat.userData.back.side = THREE.BackSide; }
    group.add(new THREE.Mesh(bot, botMat.userData.back));
  }
  if (edgeMat && holes) {
    for (const h of holes) {
      const pts = h.getPoints(48);
      const ring = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const L = Math.hypot(b.x - a.x, b.y - a.y); if (L < 1e-4) continue;
        const g = new THREE.PlaneGeometry(L, thick);
        const mx = (a.x + b.x) / 2, mz = -(a.y + b.y) / 2;
        g.rotateY(Math.atan2(-(-(b.y - a.y)), b.x - a.x));
        g.translate(mx, yTop - thick / 2, mz);
        ring.push(g);
      }
      const em = new THREE.Mesh(mergeGeometries(ring), edgeMat); em.material.side = THREE.DoubleSide; group.add(em);
    }
  }
  return tm;
}

export function circlePath(cx, cz, r) { const p = new THREE.Path(); p.absarc(cx, -cz, r, 0, TAU, true); return p; }

/**
 * 螺旋楼梯（开放中井）：圆心 (cx,cz)，踏步环带 [r0,r1]，起始角 a0（atan2(dz,dx) 约定），
 * 每圈 n 级、升 rise，共 turns 圈，从 y0 起。solidUntil：前多少弧度下方做成实心石基（落地），其余做斜底板。
 */
export function helixStair(group, o) {
  const { cx, cz, r0, r1, a0, y0, rise, turns, n = 36, treadMat, stoneMat, solidUntil = Math.PI } = o;
  const total = n * turns, dth = TAU / n, dh = rise / n, seg = 4;
  const P = (r, th, y) => [cx + r * Math.cos(th), y, cz + r * Math.sin(th)];
  const treads = [], stone = [];
  const quad = (arr, a, b, c, d, uv) => arr.push([a, b, c, d, uv]);
  for (let i = 0; i < total; i++) {
    const thA = a0 + i * dth, thB = thA + dth, yT = y0 + (i + 1) * dh, yB = y0 + i * dh;
    // 踏面（分几段弧）
    for (let k = 0; k < seg; k++) {
      const t0 = thA + dth * k / seg, t1 = thA + dth * (k + 1) / seg;
      quad(treads, P(r0, t0, yT), P(r1, t0, yT), P(r1, t1, yT), P(r0, t1, yT), [[0, 0], [1, 0], [1, 0.25], [0, 0.25]]);
    }
    // 踢面（在 thA 处，从 yB 到 yT）
    quad(treads, P(r0, thA, yB), P(r1, thA, yB), P(r1, thA, yT), P(r0, thA, yT), [[0, 0], [1, 0], [1, 0.1], [0, 0.1]]);
    // 内外侧帮（三角加上底板厚）
    const u0 = i * dth, solid = u0 < solidUntil;
    for (const r of [r0, r1]) {
      for (let k = 0; k < seg; k++) {
        const t0 = thA + dth * k / seg, t1 = thA + dth * (k + 1) / seg;
        const bot0 = solid ? y0 : y0 + (i + k / seg) * dh - 0.45, bot1 = solid ? y0 : y0 + (i + (k + 1) / seg) * dh - 0.45;
        const q = [P(r, t0, bot0), P(r, t1, bot1), P(r, t1, yT), P(r, t0, yT)];
        quad(stone, ...(r === r0 ? [q[1], q[0], q[3], q[2]] : q), null);
      }
    }
    // 底板（斜）
    if (!solid) for (let k = 0; k < seg; k++) {
      const t0 = thA + dth * k / seg, t1 = thA + dth * (k + 1) / seg;
      const b0 = y0 + (i + k / seg) * dh - 0.45, b1 = y0 + (i + (k + 1) / seg) * dh - 0.45;
      quad(stone, P(r1, t0, b0), P(r0, t0, b0), P(r0, t1, b1), P(r1, t1, b1), null);
    }
  }
  // 实心段的端面
  const iEnd = Math.ceil(solidUntil / dth), thE = a0 + iEnd * dth, yE = y0 + iEnd * dh;
  quad(stone, P(r0, thE, y0), P(r1, thE, y0), P(r1, thE, yE - 0.45), P(r0, thE, yE - 0.45), null);
  const build = (qs, uvScale = 1) => {
    const pos = [], uv = [], idx = [];
    for (const [a, b, c, d, u] of qs) {
      const base = pos.length / 3; pos.push(...a, ...b, ...c, ...d);
      if (u) uv.push(...u.flat()); else {
        // 石材用世界坐标做 UV
        for (const p of [a, b, c, d]) uv.push((p[0] + p[2]) * 0.5 * uvScale, p[1] * 0.5 * uvScale);
      }
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const tg = build(treads), sg = build(stone);
  const tm = new THREE.Mesh(tg, treadMat), sm = new THREE.Mesh(sg, stoneMat);
  tm.material.side = THREE.DoubleSide; sm.material.side = THREE.DoubleSide;
  tm.receiveShadow = sm.receiveShadow = true;
  group.add(tm, sm);
  return { heightAt: (u) => y0 + u * rise / TAU, total, dth, dh };
}

// 沿一条 3D 曲线排栏杆：立杆（InstancedMesh）+ 扶手（Tube）。points: Vector3 数组（扶手底座位置）
export function balustrade(group, points, o) {
  const { height = 1.0, spacing = 0.16, postMat, railMat, railR = 0.04, closed = false, newels = true } = o;
  const curve = new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const L = curve.getLength(), n = Math.max(2, Math.floor(L / spacing));
  const bal = new THREE.CylinderGeometry(0.014, 0.014, height - 0.08, 6); bal.translate(0, (height - 0.08) / 2 + 0.04, 0);
  // 每隔几根加一个铁艺卷花（用小圆环表示）
  const ring = new THREE.TorusGeometry(0.06, 0.008, 4, 12); ring.translate(0, height * 0.55, 0);
  const geo = mergeGeometries([bal, ring.clone().rotateY(0)]);
  const im = new THREE.InstancedMesh(geo, postMat, n + 1);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(Math.min(1, i / n)), t = curve.getTangentAt(Math.min(1, i / n));
    q.setFromAxisAngle(up, Math.atan2(-t.z, t.x));
    mtx.compose(p, q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(i, mtx);
  }
  group.add(im);
  const railPts = curve.getSpacedPoints(Math.max(8, Math.floor(L / 0.3))).map((p) => p.clone().setY(p.y + height));
  const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts, closed), Math.max(8, railPts.length * 2), railR, 8, closed), railMat);
  group.add(rail);
  // 底部扶手（细）
  const lowPts = curve.getSpacedPoints(Math.max(8, Math.floor(L / 0.3))).map((p) => p.clone().setY(p.y + 0.06));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lowPts, closed), Math.max(8, lowPts.length * 2), 0.02, 5, closed), postMat));
  if (newels && !closed) for (const p of [points[0], points[points.length - 1]]) {
    const nw = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, height + 0.1, 10), railMat); nw.position.copy(p).setY(p.y + (height + 0.1) / 2); group.add(nw);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), railMat); ball.position.copy(p).setY(p.y + height + 0.16); group.add(ball);
  }
  return curve;
}

// 简单盒子
export function box(group, w, h, d, mat, x, y, z, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
}
