// 地下室工坊用的 3D 工具（代码生成，不花 Lux3D 额度）：开口扳手、梅花扳手、活动扳手、锤子、钳子、
// 游标卡尺、齿轮、台钳、油壶、螺丝刀、锉刀。尺寸按真实工具（米）。每个函数返回一个 Group，原点在工具中心、平躺（y 向上为厚度）。
import * as THREE from 'three';

const PI = Math.PI;
export const toolMats = () => ({
  steel: new THREE.MeshStandardMaterial({ color: 0xa9aeb3, metalness: 0.9, roughness: 0.32, envMapIntensity: 1.2 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x2a2c2e, metalness: 0.7, roughness: 0.45 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.55 }),
  red: new THREE.MeshStandardMaterial({ color: 0x8c1d18, roughness: 0.5 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc19a52, metalness: 0.9, roughness: 0.3 }),
  green: new THREE.MeshStandardMaterial({ color: 0x2f4a36, metalness: 0.3, roughness: 0.5 }),
});
const ext = (shape, depth, mat, bevel = 0.0015) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 20 });
  g.translate(0, 0, -depth / 2); g.rotateX(-PI / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; return m;
};

// 开口 + 梅花两用扳手，长 L
export function wrench(L, M) {
  const g = new THREE.Group(), w = L * 0.09, R = L * 0.11;
  const h = new THREE.Shape(); h.moveTo(-L / 2 + R * 0.6, -w / 2); h.lineTo(L / 2 - R * 0.6, -w / 2); h.lineTo(L / 2 - R * 0.6, w / 2); h.lineTo(-L / 2 + R * 0.6, w / 2); h.lineTo(-L / 2 + R * 0.6, -w / 2);
  g.add(ext(h, L * 0.025, M.steel));
  // 开口端（C 形，开口朝外，稍微斜 15°）
  const c = new THREE.Shape(), a = 0.55, r = R * 0.55, cx = L / 2 - R * 0.3;
  c.absarc(cx, 0, R, a, 2 * PI - a, false);
  c.lineTo(cx + Math.cos(-a) * r, Math.sin(-a) * r);
  c.absarc(cx, 0, r, 2 * PI - a, a, true);
  c.lineTo(cx + Math.cos(a) * R, Math.sin(a) * R);
  const cm = ext(c, L * 0.03, M.steel); cm.rotation.y = 0; g.add(cm);
  // 梅花端（圆环 + 十二角孔）
  const ring = new THREE.Shape(), ox = -L / 2 + R * 0.3; ring.absarc(ox, 0, R * 0.95, 0, 2 * PI, false);
  const hole = new THREE.Path(); for (let i = 0; i <= 24; i++) { const ang = i / 24 * 2 * PI, rr = R * (i % 2 ? 0.5 : 0.58); i ? hole.lineTo(ox + Math.cos(ang) * rr, Math.sin(ang) * rr) : hole.moveTo(ox + rr, 0); }
  ring.holes.push(hole); g.add(ext(ring, L * 0.034, M.steel));
  return g;
}
// 活动扳手
export function adjustable(L, M) {
  const g = new THREE.Group(), w = L * 0.12;
  const h = new THREE.Shape(); h.moveTo(-L / 2, -w / 2); h.lineTo(L * 0.25, -w * 0.6); h.lineTo(L * 0.25, w * 0.6); h.lineTo(-L / 2, w / 2); h.lineTo(-L / 2, -w / 2);
  g.add(ext(h, L * 0.04, M.steel));
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.22, w * 0.22, L * 0.05, 14), M.dark); hole.position.x = -L * 0.43; g.add(hole);
  const jaw = new THREE.Shape(); const x0 = L * 0.22;
  jaw.moveTo(x0, -w * 0.9); jaw.lineTo(L / 2, -w * 0.9); jaw.lineTo(L / 2, -w * 0.25); jaw.lineTo(x0 + L * 0.12, -w * 0.25); jaw.lineTo(x0 + L * 0.12, w * 0.9); jaw.lineTo(x0, w * 0.9); jaw.lineTo(x0, -w * 0.9);
  g.add(ext(jaw, L * 0.05, M.steel));
  const mov = new THREE.Mesh(new THREE.BoxGeometry(L * 0.16, L * 0.045, w * 0.5), M.steel); mov.position.set(L * 0.42, 0, w * 0.55); g.add(mov);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.18, w * 0.18, w * 0.6, 12), M.brass); screw.rotation.x = PI / 2; screw.position.set(L * 0.3, 0, w * 0.1); g.add(screw);
  return g;
}
// 锤子（木柄）
export function hammer(L, M) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.04, L * 0.05, L, 10), M.wood); handle.rotation.z = PI / 2; g.add(handle);
  const head = new THREE.Mesh(new THREE.BoxGeometry(L * 0.12, L * 0.12, L * 0.42), M.dark); head.position.set(L * 0.44, 0, 0); g.add(head);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.07, L * 0.07, L * 0.06, 14), M.steel); face.rotation.x = PI / 2; face.position.set(L * 0.44, 0, L * 0.23); g.add(face);
  return g;
}
// 钳子
export function pliers(L, M) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const hnd = new THREE.Mesh(new THREE.BoxGeometry(L * 0.62, L * 0.04, L * 0.05), M.red); hnd.position.set(-L * 0.18, 0, s * L * 0.06); hnd.rotation.y = s * 0.12; g.add(hnd);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(L * 0.32, L * 0.045, L * 0.045), M.steel); jaw.position.set(L * 0.3, 0, s * L * 0.018); jaw.rotation.y = -s * 0.08; g.add(jaw);
  }
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.05, L * 0.05, L * 0.06, 12), M.steel); pivot.position.set(L * 0.13, 0, 0); g.add(pivot);
  return g;
}
// 游标卡尺
export function caliper(L, M) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new THREE.BoxGeometry(L, L * 0.012, L * 0.06), M.steel); g.add(bar);
  for (let i = 0; i < 30; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(L * 0.002, L * 0.013, L * (i % 5 ? 0.012 : 0.02)), M.dark); t.position.set(-L * 0.4 + i * L * 0.027, 0.0008, -L * 0.02); g.add(t); }
  const j1 = new THREE.Mesh(new THREE.BoxGeometry(L * 0.05, L * 0.012, L * 0.22), M.steel); j1.position.set(-L / 2 + L * 0.025, 0, L * 0.12); g.add(j1);
  const slide = new THREE.Mesh(new THREE.BoxGeometry(L * 0.14, L * 0.02, L * 0.09), M.steel); slide.position.set(-L * 0.15, 0, 0); g.add(slide);
  const j2 = new THREE.Mesh(new THREE.BoxGeometry(L * 0.045, L * 0.012, L * 0.2), M.steel); j2.position.set(-L * 0.2, 0, L * 0.11); g.add(j2);
  return g;
}
// 齿轮
export function gear(R, teeth, thick, mat) {
  const s = new THREE.Shape(), n = teeth * 4;
  for (let i = 0; i <= n; i++) { const a = i / n * 2 * PI, r = (i % 4 < 2) ? R : R * 0.86; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(r, 0); }
  const h = new THREE.Path(); h.absarc(0, 0, R * 0.25, 0, 2 * PI, true); s.holes.push(h);
  for (let k = 0; k < 4; k++) { const p = new THREE.Path(), a = k * PI / 2 + PI / 4; p.absarc(Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.55, R * 0.16, 0, 2 * PI, true); s.holes.push(p); }
  return ext(s, thick, mat, 0.001);
}
// 台钳（立着装在台面上，高约 0.2）
export function vise(M) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.16), M.green); base.position.y = 0.02; g.add(base);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.1), M.green); body.position.y = 0.08; g.add(body);
  for (const x of [-0.06, 0.06]) { const jw = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.12), M.green); jw.position.set(x, 0.16, 0); g.add(jw); const pad = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.05, 0.12), M.steel); pad.position.set(x * 0.6, 0.17, 0); g.add(pad); }
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 10), M.steel); screw.rotation.z = PI / 2; screw.position.set(0.19, 0.1, 0); g.add(screw);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 8), M.steel); bar.position.set(0.29, 0.1, 0); bar.rotation.x = PI / 2; g.add(bar);
  return g;
}
// 油壶（立着）
export function oilCan(M) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 20), M.red); body.position.y = 0.035; g.add(body);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.05, 20), M.brass); cone.position.y = 0.095; g.add(cone);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, 0.16, 8), M.brass); spout.position.set(0.04, 0.17, 0); spout.rotation.z = -0.5; g.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.005, 6, 14, PI), M.dark); handle.position.set(-0.07, 0.06, 0); handle.rotation.z = PI / 2; g.add(handle);
  return g;
}
export function screwdriver(L, M) {
  const g = new THREE.Group();
  const hnd = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.07, L * 0.08, L * 0.4, 10), M.wood); hnd.rotation.z = PI / 2; hnd.position.x = -L * 0.3; g.add(hnd);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.018, L * 0.018, L * 0.6, 8), M.steel); sh.rotation.z = PI / 2; sh.position.x = L * 0.2; g.add(sh);
  return g;
}
export function file(L, M) {
  const g = new THREE.Group();
  const hnd = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.06, L * 0.07, L * 0.32, 10), M.wood); hnd.rotation.z = PI / 2; hnd.position.x = -L * 0.34; g.add(hnd);
  const bl = new THREE.Mesh(new THREE.BoxGeometry(L * 0.68, L * 0.025, L * 0.07), M.dark); bl.position.x = L * 0.16; g.add(bl);
  return g;
}
