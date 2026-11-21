// 英国鼎盛时期（乔治—摄政—维多利亚）的室内装饰层：在已建好的房间上加
//   · 胡桃木护墙板（墙裙）+ 鎏金扶手线（chair rail）
//   · 鎏金檐下饰带（frieze）
//   · 带鎏金柱头的凹槽壁柱（pilaster）
//   · 鎏金三烛壁灯（sconce）
//   · 窗间壁的鎏金框落地镜（pier glass）
// 只做装饰，不挡路（都贴墙，凸出不超过 0.12m；玩家半径 0.3m，不会穿模）。
import * as THREE from 'three';
import * as T from './textures.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;

export function decorate(ctx, F, C) {
  const { groups: G, mats, glows, pool } = ctx;
  const gold = mats.gold;
  const wain = T.wainscot(1);
  const wainMat = new THREE.MeshStandardMaterial({ map: wain.map.clone(), roughness: 0.55, color: 0xb08a6a });
  wainMat.map.wrapS = THREE.RepeatWrapping; wainMat.map.needsUpdate = true;
  const flutMat = new THREE.MeshStandardMaterial({ map: T.fluted().map, roughness: 0.45, color: 0xf0e6d2 });
  // 一楼大厅走暗色调：黑色大理石凹槽壁柱 + 深色胡桃木墙裙
  const flutDark = new THREE.MeshStandardMaterial({ map: T.fluted().map, roughness: 0.22, color: 0x34302c, envMapIntensity: 1.2 });
  const wainDark = new THREE.MeshStandardMaterial({ map: wain.map.clone(), roughness: 0.45, color: 0x5a3e2c });
  wainDark.map.wrapS = THREE.RepeatWrapping; wainDark.map.needsUpdate = true;
  const mirror = new THREE.MeshStandardMaterial({ color: 0xcfcac0, metalness: 1, roughness: 0.06, envMapIntensity: 1.5 });

  // 沿一面墙的“内表面”放东西：wall = [x0,z0,x1,z1]（内表面所在线），n = 指向室内的法线
  const along = (wall) => { const [x0, z0, x1, z1] = wall, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L; return { x0, z0, L, ux, uz }; };
  const inward = (wall, interior) => { const w = along(wall); let nx = -w.uz, nz = w.ux; const mx = (wall[0] + wall[2]) / 2 + nx, mz = (wall[1] + wall[3]) / 2 + nz; if ((interior[0] - mx) ** 2 + (interior[1] - mz) ** 2 > (interior[0] - (mx - 2 * nx)) ** 2 + (interior[1] - (mz - 2 * nz)) ** 2) { nx = -nx; nz = -nz; } return { ...w, nx, nz }; };

  // ── 墙裙：沿墙一段段（gaps = 要跳过的区间，单位为沿墙距离）
  const dado = (group, wall, interior, y, h, gaps = [], mat = wainMat) => {
    const w = inward(wall, interior), geos = [], rails = [];
    const cuts = [[0, 0], ...gaps.slice().sort((a, b) => a[0] - b[0]), [w.L, w.L]];
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i][1], b = cuts[i + 1][0]; if (b - a < 0.2) continue;
      const len = b - a, mid = (a + b) / 2;
      const cx = w.x0 + w.ux * mid + w.nx * 0.02, cz = w.z0 + w.uz * mid + w.nz * 0.02, rot = Math.atan2(-w.uz, w.ux);
      const pg = new THREE.BoxGeometry(len, h, 0.03);
      const uv = pg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * len / 1.5);
      pg.rotateY(rot); pg.translate(cx, y + h / 2, cz); geos.push(pg);
      const rg = new THREE.BoxGeometry(len, 0.06, 0.07); rg.rotateY(rot); rg.translate(w.x0 + w.ux * mid + w.nx * 0.035, y + h + 0.03, w.z0 + w.uz * mid + w.nz * 0.035); rails.push(rg);
      const rg2 = new THREE.BoxGeometry(len, 0.02, 0.05); rg2.rotateY(rot); rg2.translate(w.x0 + w.ux * mid + w.nx * 0.03, y + h - 0.04, w.z0 + w.uz * mid + w.nz * 0.03); rails.push(rg2);
    }
    if (geos.length) group.add(new THREE.Mesh(mergeGeometries(geos), mat));
    if (rails.length) group.add(new THREE.Mesh(mergeGeometries(rails), gold));
  };
  // ── 檐下鎏金饰带（整圈）
  const frieze = (group, rect, y) => {
    const [x0, z0, x1, z1] = rect, geos = [];
    for (const [h, d, dy] of [[0.07, 0.05, 0], [0.025, 0.07, 0.06], [0.025, 0.07, -0.06]]) {
      geos.push(new THREE.BoxGeometry(x1 - x0, h, d).translate((x0 + x1) / 2, y + dy, z0 + d / 2));
      geos.push(new THREE.BoxGeometry(x1 - x0, h, d).translate((x0 + x1) / 2, y + dy, z1 - d / 2));
      geos.push(new THREE.BoxGeometry(d, h, z1 - z0 - 2 * d).translate(x0 + d / 2, y + dy, (z0 + z1) / 2));
      geos.push(new THREE.BoxGeometry(d, h, z1 - z0 - 2 * d).translate(x1 - d / 2, y + dy, (z0 + z1) / 2));
    }
    group.add(new THREE.Mesh(mergeGeometries(geos), gold));
  };
  // ── 壁柱（贴在墙内表面某点 u）
  const pilasters = (group, wall, interior, us, y0, y1, mat = flutMat) => {
    const w = inward(wall, interior), shafts = [], gilt = [];
    const rot = Math.atan2(-w.uz, w.ux);
    for (const u of us) {
      const bx = w.x0 + w.ux * u, bz = w.z0 + w.uz * u;
      const at = (d) => [bx + w.nx * d, bz + w.nz * d];
      const H = y1 - y0 - 0.55;
      const sg = new THREE.BoxGeometry(0.42, H, 0.1); const uv = sg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * H);
      sg.rotateY(rot); const [sx, sz] = at(0.05); sg.translate(sx, y0 + 0.3 + H / 2, sz); shafts.push(sg);
      const base = new THREE.BoxGeometry(0.52, 0.3, 0.14); base.rotateY(rot); const [b1, b2] = at(0.07); base.translate(b1, y0 + 0.15, b2); gilt.push(base);
      const cap = new THREE.BoxGeometry(0.56, 0.14, 0.15); cap.rotateY(rot); cap.translate(b1, y1 - 0.18, b2); gilt.push(cap);
      const abac = new THREE.BoxGeometry(0.62, 0.06, 0.17); abac.rotateY(rot); const [a1, a2] = at(0.085); abac.translate(a1, y1 - 0.08, a2); gilt.push(abac);
      for (const s of [-1, 1]) { const vol = new THREE.CylinderGeometry(0.045, 0.045, 0.15, 12); vol.rotateX(PI / 2); vol.rotateY(rot); const ox = w.ux * s * 0.24, oz = w.uz * s * 0.24; const [v1, v2] = at(0.085); vol.translate(v1 + ox, y1 - 0.2, v2 + oz); gilt.push(vol); }
      const neck = new THREE.BoxGeometry(0.46, 0.03, 0.12); neck.rotateY(rot); neck.translate(sx + 0, y1 - 0.27, sz); gilt.push(neck);
    }
    if (shafts.length) group.add(new THREE.Mesh(mergeGeometries(shafts), mat));
    if (gilt.length) group.add(new THREE.Mesh(mergeGeometries(gilt), gold));
  };
  // ── 鎏金三烛壁灯
  const sconce = (group, zone, wall, interior, u, y, light = false, off = 0) => {
    const w = inward(wall, interior), bx = w.x0 + w.ux * u + w.nx * off, bz = w.z0 + w.uz * u + w.nz * off, rot = Math.atan2(-w.uz, w.ux);
    const s = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 16), gold); plate.rotation.x = PI / 2; plate.position.z = 0.015; s.add(plate);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), gold); stem.rotation.x = PI / 2; stem.position.set(0, 0, 0.1); s.add(stem);
    const candles = [];
    for (const [ax, ay] of [[-0.17, 0.02], [0, 0.1], [0.17, 0.02]]) {
      const arm = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 14, PI * 0.9), gold); arm.position.set(ax * 0.5, ay - 0.06, 0.17); arm.rotation.set(0, 0, ax < 0 ? 0.2 : ax > 0 ? PI - 0.2 : PI / 2 - 0.1); if (ax === 0) arm.visible = false; s.add(arm);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.02, 0.04, 12), gold); cup.position.set(ax, ay, 0.2); s.add(cup);
      const cnd = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 8), new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.6, emissive: 0x3a2a10 })); cnd.position.set(ax, ay + 0.085, 0.2); s.add(cnd);
      candles.push([ax, ay + 0.17, 0.2]);
    }
    s.position.set(bx + w.nx * 0.0, y, bz + w.nz * 0.0); s.rotation.y = rot + (w.nx * Math.sin(rot) + w.nz * Math.cos(rot) < 0 ? PI : 0);
    group.add(s); s.updateMatrixWorld(true);
    for (const c of candles) { const p = new THREE.Vector3(...c).applyMatrix4(s.matrixWorld); glows.add(p, 0.05, 0xffb050, 0); }
    const pc = new THREE.Vector3(0, 0.12, 0.25).applyMatrix4(s.matrixWorld);
    glows.add(pc, 0.9, 0xffb868, 2);
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.2), new THREE.MeshBasicMaterial({ map: T.radial(), color: 0xffc480, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
    wash.position.set(bx + w.nx * 0.045, y + 0.12, bz + w.nz * 0.045); wash.rotation.y = s.rotation.y; group.add(wash);
    if (light) pool.add(pc, { intensity: 2.5, distance: 6, zone, flicker: 0.12 });
  };
  // ── 窗间壁的鎏金框落地镜
  const pierGlass = (group, wall, interior, u, y, h = 2.5, wd = 0.86) => {
    const w = inward(wall, interior), bx = w.x0 + w.ux * u, bz = w.z0 + w.uz * u, rot = Math.atan2(-w.uz, w.ux);
    const flip = w.nx * Math.sin(rot) + w.nz * Math.cos(rot) < 0 ? PI : 0;
    const g = new THREE.Group();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, h), mirror); m.position.z = 0.045; g.add(m);
    const bar = (bw, bh, px, py) => { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.07), gold); b.position.set(px, py, 0.035); g.add(b); };
    bar(wd + 0.16, 0.09, 0, h / 2 + 0.045); bar(wd + 0.16, 0.09, 0, -h / 2 - 0.045); bar(0.09, h, -wd / 2 - 0.045, 0); bar(0.09, h, wd / 2 + 0.045, 0);
    // 顶部的鎏金卷草冠饰
    const crest = new THREE.Shape(); crest.moveTo(-wd / 2 - 0.08, 0); crest.quadraticCurveTo(-wd / 4, 0.12, 0, 0.32); crest.quadraticCurveTo(wd / 4, 0.12, wd / 2 + 0.08, 0); crest.lineTo(-wd / 2 - 0.08, 0);
    const cm = new THREE.Mesh(new THREE.ExtrudeGeometry(crest, { depth: 0.04, bevelEnabled: false }), gold); cm.position.set(0, h / 2 + 0.09, 0.015); g.add(cm);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 8, 0, PI * 2, 0, PI / 2), gold); shell.rotation.x = PI / 2; shell.position.set(0, h / 2 + 0.36, 0.04); g.add(shell);
    g.position.set(bx, y + h / 2, bz); g.rotation.y = rot + flip; group.add(g);
  };

  // ════ 一楼大厅（墙面：深绿丝绸锦缎 + 金纹，见 world.js 里的 wp1）
  const y1 = F[0], hall = [-5, -8];
  dado(G.f1, [-21.4, -0.6, 11.8, -0.6], hall, y1, 0.62, [[19.34, 24.06]], wainDark);
  dado(G.f1, [11.8, -15.4, -21.4, -15.4], hall, y1, 0.62, [[14.2, 19.2]], wainDark);
  dado(G.f1, [-21.4, -15.4, -21.4, -0.6], hall, y1, 0.62, [], wainDark);
  dado(G.f1, [11.8, -0.6, 11.8, -15.4], hall, y1, 0.62, [[4.48, 10.32]], wainDark);
  frieze(G.f1, [-21.4, -15.4, 11.8, -0.6], C[0] - 0.45);
  pilasters(G.f1, [11.8, -15.4, -21.4, -15.4], hall, [11.8 + 13.3, 11.8 + 8.6, 11.8 + 1.4, 11.8 - 4.2].map((v) => v), y1, C[0] - 0.5, flutDark);
  pilasters(G.f1, [-21.4, -15.4, -21.4, -0.6], hall, [5.4, 9.4], y1, C[0] - 0.5, flutDark);
  for (const x of [-15.75, -11.25, -6.75, 6.75]) pierGlass(G.f1, [-21.4, -0.6, 11.8, -0.6], hall, x + 21.4, y1 + 0.75, 2.6);
  for (const [u, l] of [[11.8 + 13.3, true], [11.8 + 8.6, false], [11.8 + 1.4, false], [11.8 - 4.2, true]]) sconce(G.f1, 'f1', [11.8, -15.4, -21.4, -15.4], hall, u, y1 + 2.5, l, 0.1);
  for (const u of [5.4, 9.4]) sconce(G.f1, 'f1', [-21.4, -15.4, -21.4, -0.6], hall, u, y1 + 2.5, true, 0.1);

  // ════ 二楼长廊（墙面：深红丝绸锦缎，见 wp2）
  const y2 = F[1], galE = [3, -8], galW = [-14, -8];
  dado(G.f2, [-6.55, -0.6, 11.8, -0.6], galE, y2, 0.75);
  dado(G.f2, [-21.4, -0.6, -6.95, -0.6], galW, y2, 0.75);
  dado(G.f2, [11.8, -15.4, -6.55, -15.4], galE, y2, 0.75);
  dado(G.f2, [-6.95, -15.4, -21.4, -15.4], galW, y2, 0.75);
  dado(G.f2, [-21.4, -15.4, -21.4, -0.6], galW, y2, 0.75);
  dado(G.f2, [11.8, -0.6, 11.8, -15.4], galE, y2, 0.75, [[4.78, 10.02]]);
  dado(G.f2, [-6.55, -0.6, -6.55, -15.4], galE, y2, 0.75, [[4.78, 10.02]]);
  dado(G.f2, [-6.95, -0.6, -6.95, -15.4], galW, y2, 0.75, [[4.78, 10.02]]);
  frieze(G.f2, [-6.55, -15.4, 11.8, -0.6], C[1] - 0.45); frieze(G.f2, [-21.4, -15.4, -6.95, -0.6], C[1] - 0.45);
  const northE = [11.8, -15.4, -6.55, -15.4], northW = [-6.95, -15.4, -21.4, -15.4];
  pilasters(G.f2, northE, galE, [8.5, 5.5, 2.5, -0.5, -3.5].map((x) => 11.8 - x), y2, C[1] - 0.5);
  pilasters(G.f2, northW, galW, [-8.4, -12.05, -14.95, -17.9, -20.6].map((x) => -6.95 - x), y2, C[1] - 0.5);
  for (const x of [5.5, -0.5]) sconce(G.f2, 'f2', northE, galE, 11.8 - x, y2 + 3.4, true, 0.1);
  for (const x of [-12.05, -17.9]) sconce(G.f2, 'f2', northW, galW, -6.95 - x, y2 + 3.4, true, 0.1);
  for (const x of [-15.75, -11.25]) pierGlass(G.f2, [-21.4, -0.6, -6.95, -0.6], galW, x + 21.4, y2 + 0.85, 2.7);
  for (const x of [-2.25, 2.25, 6.75]) pierGlass(G.f2, [-6.55, -0.6, 11.8, -0.6], galE, x + 6.55, y2 + 0.85, 2.7);

  // ════ 三楼书房（墙面：胡桃木护墙板）：鎏金扶手线、檐下饰带、壁灯
  const y3 = F[2], lib = [-10, -6];
  const rail3 = (wall, gaps) => dado(G.f3, wall, lib, y3 + 0.8, 0.0001, gaps);
  rail3([-21.4, -0.6, 11.8, -0.6]); rail3([-4, -15.4, -21.4, -15.4]); rail3([-21.4, -15.4, -21.4, -0.6]); rail3([11.8, -0.6, 11.8, -10.2], [[5.1, 9.7]]);
  frieze(G.f3, [-21.4, -15.4, 11.8, -0.6], C[2] - 0.45);
  for (const x of [-15.75, -11.25, 11.1]) sconce(G.f3, 'f3', [-21.4, -0.6, 11.8, -0.6], lib, x + 21.4, y3 + 2.4, x !== 11.1);
  for (const z of [-2.0, -14.0]) sconce(G.f3, 'f3', [-21.4, -15.4, -21.4, -0.6], lib, z + 15.4, y3 + 2.4, true);

  // ════ 楼梯厅：每层檐下一道鎏金饰带
  for (const k of [1, 2]) frieze(G.stair, [12.2, -15.4, 23.4, -0.6], C[k] - 0.45);
}

// ── 亚当式白色雕像级大理石壁炉（正面朝 +z；zW = 烟囱墙正面）
//   烟囱墙也包同色丝绸；壁炉架：黑色大理石炉膛边、两侧壁柱 + 爱奥尼小柱、额枋、带中央浮雕板的饰带、壁炉台面；
//   铸铁炉背和炉篦；黑色大理石炉前石 + 黄铜炉围。
export function chimneypiece(ctx, g, x, y, zW, o) {
  const { breastMat, breastDepth = 0.7, breastW = 4.8, breastH = 6 } = o;
  const mats = ctx.mats;
  const statuary = new THREE.MeshStandardMaterial({ map: T.marble(false).map, roughness: 0.18, color: 0xfbf8f1, envMapIntensity: 1.2 });
  const black = new THREE.MeshStandardMaterial({ map: T.marble(true).map, roughness: 0.14, envMapIntensity: 1.2 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x141211, metalness: 0.55, roughness: 0.6 });
  const P = { w: [], b: [], i: [], gd: [] };
  const B = (k, w, h, d, px, py, pz) => P[k].push(new THREE.BoxGeometry(w, h, d).translate(x + px, y + py, zW + pz));
  // 烟囱墙（丝绸墙面，UV 按米）
  const face = new THREE.PlaneGeometry(breastW, breastH); scaleUV(face, breastW, breastH); face.translate(x, y + breastH / 2, zW + 0.001);
  const sides = [-1, 1].map((s) => { const p = new THREE.PlaneGeometry(breastDepth, breastH); scaleUV(p, breastDepth, breastH); p.rotateY(s * PI / 2); p.translate(x + s * breastW / 2, y + breastH / 2, zW - breastDepth / 2); return p; });
  g.add(new THREE.Mesh(mergeGeometries([face, ...sides]), breastMat));
  // 踢脚 + 檐下鎏金带（与四周墙一致）
  const sk = [new THREE.BoxGeometry(breastW + 0.06, 0.22, 0.03).translate(x, y + 0.11, zW + 0.015), ...[-1, 1].map((s) => new THREE.BoxGeometry(0.03, 0.22, breastDepth).translate(x + s * (breastW / 2 + 0.015), y + 0.11, zW - breastDepth / 2))];
  g.add(new THREE.Mesh(mergeGeometries(sk), mats.walnutDark));
  B('gd', breastW + 0.1, 0.07, 0.05, 0, breastH - 0.45, 0.025);
  // 炉口 1.3 × 1.1
  const ow = 1.3, oh = 1.1;
  // 黑色大理石炉膛边
  for (const s of [-1, 1]) B('b', 0.11, oh + 0.11, 0.36, s * (ow / 2 + 0.055), (oh + 0.11) / 2, 0.18);
  B('b', ow + 0.22, 0.11, 0.36, 0, oh + 0.055, 0.18);
  // 壁柱 + 爱奥尼小柱
  for (const s of [-1, 1]) {
    const px = s * 0.96;
    B('w', 0.42, 1.25, 0.3, px, 0.625, 0.15);
    B('w', 0.48, 0.12, 0.36, px, 0.06, 0.18);
    B('w', 0.24, 0.1, 0.24, px, 0.17, 0.34);
    P.w.push(new THREE.CylinderGeometry(0.075, 0.085, 0.92, 20).translate(x + px, y + 0.68, zW + 0.34));
    B('w', 0.26, 0.05, 0.22, px, 1.165, 0.34);
    for (const v of [-1, 1]) P.w.push(new THREE.TorusGeometry(0.035, 0.016, 6, 12).translate(x + px + v * 0.12, y + 1.13, zW + 0.4));
  }
  // 额枋、上方凸块（压在柱子上）、饰带、檐线、台面
  B('w', 2.4, 0.08, 0.36, 0, 1.29, 0.18);
  for (const s of [-1, 1]) B('w', 0.32, 0.25, 0.46, s * 0.96, 1.455, 0.23);
  B('w', 1.6, 0.25, 0.3, 0, 1.455, 0.15);
  B('w', 2.55, 0.04, 0.42, 0, 1.6, 0.21);
  B('w', 2.8, 0.045, 0.5, 0, 1.6425, 0.25);
  // 饰带中央浮雕板：垂穗花环 + 中心圆饰；两侧凸块上各一枚圆饰
  B('w', 0.66, 0.2, 0.03, 0, 1.455, 0.315);
  const swag = new THREE.TorusGeometry(0.2, 0.02, 6, 20, PI); swag.rotateZ(PI); swag.translate(x, y + 1.51, zW + 0.335); P.w.push(swag);
  P.w.push(new THREE.SphereGeometry(0.035, 10, 8).translate(x, y + 1.36, zW + 0.335));
  for (const s of [-1, 1]) { const pt = new THREE.CylinderGeometry(0.065, 0.065, 0.025, 18); pt.rotateX(PI / 2); pt.translate(x + s * 0.96, y + 1.455, zW + 0.47); P.w.push(pt); const bs = new THREE.SphereGeometry(0.03, 8, 6); bs.translate(x + s * 0.96, y + 1.455, zW + 0.485); P.w.push(bs); }
  // 铸铁炉背、两侧炉颊、炉顶；炉篦
  B('i', ow, oh, 0.04, 0, oh / 2, 0.02);
  for (const s of [-1, 1]) B('i', 0.04, oh, 0.34, s * (ow / 2 - 0.02), oh / 2, 0.17);
  B('i', ow, 0.04, 0.34, 0, oh - 0.02, 0.17);
  for (const yy of [0.12, 0.3]) B('i', 0.84, 0.025, 0.025, 0, yy, 0.33);
  for (let k = 0; k < 7; k++) B('i', 0.022, 0.22, 0.022, -0.39 + k * 0.13, 0.2, 0.33);
  B('i', 0.84, 0.03, 0.3, 0, 0.09, 0.2);
  for (const s of [-1, 1]) B('i', 0.05, 0.1, 0.05, s * 0.4, 0.05, 0.33);
  // 黑色大理石炉前石 + 黄铜炉围
  B('b', 2.6, 0.035, 0.6, 0, 0.0175, 0.66);
  B('gd', 1.9, 0.09, 0.025, 0, 0.1, 0.9);
  for (const s of [-1, 1]) B('gd', 0.025, 0.09, 0.5, s * 0.95, 0.1, 0.66);
  const mk = (k, m, cast = true) => { if (!P[k].length) return; const me = new THREE.Mesh(mergeGeometries(P[k]), m); me.castShadow = cast; me.receiveShadow = true; g.add(me); };
  mk('w', statuary); mk('b', black, false); mk('i', iron, false); mk('gd', mats.gold, false);
}
function scaleUV(geo, sx, sy) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); }
