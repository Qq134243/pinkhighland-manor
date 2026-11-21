// 二楼玻璃展柜的内容：有 Lux3D 立体件（assets/works3d.json 里登记的 3D-<作品名>）就放在小铜座上慢慢转，
// 旁边斜放一张作品照片卡；没有立体件的，放一张立着的照片卡。每件都可以点开看介绍。
import * as THREE from 'three';

export function fillCases(ctx, models, inspectBox) {
  const loader = new THREE.TextureLoader();
  const velvet = new THREE.MeshStandardMaterial({ color: 0x4a1016, roughness: 0.95 });
  const brass = ctx.mats.brass, wood = ctx.mats.walnutDark;
  ctx.anim = ctx.anim || [];
  for (const c of ctx.cases || []) {
    const g = c.group;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.02, 0.64), velvet); tray.position.set(c.x, c.top + 0.01, c.z); g.add(tray);
    const n = c.items.length, xs = n === 1 ? [0] : n === 3 ? [-0.6, 0, 0.6] : [-0.46, 0.46];
    c.items.forEach((key, i) => {
      const x = c.x + xs[i], y = c.top + 0.02, z = c.z;
      const tex = loader.load(`assets/works/${key}.webp`); tex.colorSpace = THREE.SRGBColorSpace;
      const id3 = '3D-' + key, has3 = !!models.scenes[id3];
      const card = (w, h, px, py, pz, tilt) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }));
        m.position.set(px, py, pz); m.rotation.x = -tilt; g.add(m);
        const b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, h + 0.02, 0.008), brass); b.position.set(px, py, pz - 0.006); b.rotation.x = -tilt; g.add(b);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.012, h * 0.9, 0.012), brass); leg.position.set(px, py - 0.02, pz - Math.sin(tilt) * h * 0.4 - 0.05); leg.rotation.x = 0.35; g.add(leg);
      };
      if (has3 && c.flat) {
        // 地下室刀具柜：平放在丝绒上，刀尖朝前
        const obj = models.scenes[id3].clone(true);
        const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), cen = box.getCenter(new THREE.Vector3());
        const s = 0.34 / size.y; obj.scale.setScalar(s); obj.position.set(-cen.x * s, -cen.y * s, -cen.z * s);
        const holder = new THREE.Group(); holder.userData.noMerge = true; holder.add(obj);
        holder.rotation.set(-Math.PI / 2, 0, 0.5); holder.position.set(x, y + 0.03, z); g.add(holder);
        card(0.12, 0.16, x + 0.22, y + 0.08, z + 0.2, 0.6);
      } else if (has3) {
        // 铜座
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 24), wood); base.position.set(x, y + 0.015, z - 0.06); g.add(base);
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), brass); rod.position.set(x, y + 0.055, z - 0.06); g.add(rod);
        const obj = models.scenes[id3].clone(true);
        const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
        // 细长的拆信刀立起来约 42cm，吊坠、项链约 26cm（放大陈列，便于隔着玻璃看清）
        const H = size.y / Math.max(size.x, size.z) > 2.5 ? 0.42 : 0.26;
        const s = Math.min(H / size.y, 0.5 / Math.max(size.x, size.z));
        const holder = new THREE.Group(); holder.userData.noMerge = true; holder.position.set(x, y + 0.08, z - 0.06);
        obj.scale.setScalar(s); const cen = box.getCenter(new THREE.Vector3());
        obj.position.set(-cen.x * s, -box.min.y * s, -cen.z * s);
        holder.add(obj); g.add(holder);
        const ph = Math.random() * 6;
        ctx.anim.push((dt, t) => { holder.rotation.y = t * 0.35 + ph; });
        card(0.15, 0.2, x + 0.2, y + 0.1, z + 0.18, 0.5);
      } else {
        card(0.27, 0.36, x, y + 0.2, z, 0.12);
      }
      const p = new THREE.Vector3(x, y + 0.25, z);
      ctx.glows.add(p.clone().setY(c.top + 0.9), 0.4, 0xfff0d8, 1);
      ctx.inspect.push(inspectBox(ctx, 'work', key, new THREE.Box3().setFromCenterAndSize(p.clone().setY(c.top + 0.45), new THREE.Vector3(n === 3 ? 0.58 : 0.86, 0.9, 0.84)), c.zone || 'f2', { model3d: has3 ? id3 : null, inCase: true }));
    });
  }
}
