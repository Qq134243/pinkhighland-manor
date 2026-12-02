// 模型加载与摆放：读 assets/models.json（管线生成的清单），按字节显示进度；
// 同一个模型摆很多次时用 InstancedMesh（一次绘制）；摆放时自动生成碰撞体和地面接触软阴影。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { floorDecal } from './fx.js';

export class Models {
  constructor() {
    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    this.manifest = {}; this.scenes = {}; this.extra = {};
    this.instances = {}; // id -> [{ matrix, group }]
  }
  async loadManifest(url = 'assets/models.json') {
    this.manifest = await (await fetch(url)).json();
    try { this.extra = await (await fetch('assets/works3d.json')).json(); } catch { this.extra = {}; }
    try { Object.assign(this.extra, await (await fetch('assets/props3d.json')).json()); } catch { /* 还没有新道具 */ }
    for (const [id, m] of Object.entries(this.extra)) this.manifest[id] = { ...m, extra: true };
  }
  // 加载全部（或指定的）模型，onProgress(已下载字节, 总字节)
  async loadAll(ids, onProgress) {
    const total = ids.reduce((s, id) => s + (this.manifest[id]?.bytes || 0), 0);
    const got = {};
    const report = () => onProgress && onProgress(Object.values(got).reduce((a, b) => a + b, 0), total);
    await Promise.all(ids.map((id) => new Promise((res) => {
      const m = this.manifest[id]; if (!m) { console.warn('Model missing from manifest', id); return res(); }
      const file = m.file || `assets/models/${id}.glb`;
      this.loader.load(file, (gltf) => {
        got[id] = m.bytes; report();
        this.scenes[id] = this.prepare(gltf.scene, id); res();
      }, (e) => { got[id] = Math.min(e.loaded, m.bytes); report(); }, (err) => { console.error('Model failed to load', id, err); got[id] = m.bytes; report(); res(); });
    })));
  }
  // 物理材质换成标准材质（省一大截片元着色），玻璃保持透明且不写深度
  prepare(root, id) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      const conv = (m) => {
        let s = m;
        if (m.isMeshPhysicalMaterial) {
          s = new THREE.MeshStandardMaterial();
          for (const k of ['name', 'color', 'map', 'roughness', 'metalness', 'roughnessMap', 'metalnessMap', 'normalMap', 'normalScale', 'emissive', 'emissiveMap', 'emissiveIntensity', 'aoMap', 'alphaMap', 'transparent', 'opacity', 'side', 'alphaTest', 'vertexColors']) if (m[k] !== undefined) s[k] = m[k]?.clone && !m[k].isTexture ? m[k].clone() : m[k];
        }
        if (s.transparent) { s.depthWrite = false; s.roughness = Math.min(s.roughness, 0.1); s.envMapIntensity = 1.6; }
        else s.envMapIntensity = 0.9;
        return s;
      };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
      if (o.material.transparent) o.renderOrder = 3;
      o.castShadow = true; o.receiveShadow = true;
    });
    return root;
  }
  // 局部包围盒（模型自身坐标）
  localBox(id) {
    const m = this.manifest[id];
    if (m && m.min) return new THREE.Box3(new THREE.Vector3(...m.min), new THREE.Vector3(...m.max));
    return new THREE.Box3().setFromObject(this.scenes[id]);
  }
  // 单个摆放（返回 Object3D）。opts: pos, rot(y), scale(数或[x,y,z]), group, phys, solid('box'|'circle'|false), pad, shadow
  place(id, o) {
    const src = this.scenes[id]; if (!src) return null;
    const obj = src.clone(true); obj.userData.noMerge = true; // 量化顶点（meshopt）不参与静态合并
    this.transform(obj, o); o.group.add(obj);
    this.after(id, obj.matrix, o);
    return obj;
  }
  transform(obj, o) {
    const s = Array.isArray(o.scale) ? o.scale : [o.scale ?? 1, o.scale ?? 1, o.scale ?? 1];
    obj.position.set(...o.pos); obj.rotation.set(o.rx || 0, o.rot || 0, o.rz || 0); obj.scale.set(...s); obj.updateMatrix();
  }
  // 大量摆放：先记下来，最后 flush 成 InstancedMesh
  many(id, o) {
    const m = new THREE.Object3D(); this.transform(m, o);
    const key = id + '|' + o.group.uuid;
    (this.instances[key] ||= { id, group: o.group, list: [] }).list.push(m.matrix.clone());
    this.after(id, m.matrix, o);
  }
  flush() {
    for (const { id, group, list } of Object.values(this.instances)) {
      const src = this.scenes[id]; if (!src) continue;
      src.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length);
        const local = mesh.matrixWorld;
        list.forEach((M, i) => im.setMatrixAt(i, M.clone().multiply(local)));
        im.castShadow = mesh.castShadow; im.receiveShadow = true; im.renderOrder = mesh.renderOrder;
        im.computeBoundingSphere();
        group.add(im);
      });
    }
    this.instances = {};
  }
  // 碰撞体 + 接触阴影
  after(id, M, o) {
    if (!o.phys && !o.shadow) return;
    const b = this.localBox(id).clone().applyMatrix4(new THREE.Matrix4().makeScale(...(Array.isArray(o.scale) ? o.scale : [o.scale ?? 1, o.scale ?? 1, o.scale ?? 1])));
    const sx = (b.max.x - b.min.x) / 2, sz = (b.max.z - b.min.z) / 2;
    const cx = (b.max.x + b.min.x) / 2, cz = (b.max.z + b.min.z) / 2;
    const rot = o.rot || 0, c = Math.cos(rot), s = Math.sin(rot);
    const wx = o.pos[0] + c * cx + s * cz, wz = o.pos[2] - s * cx + c * cz;
    const y0 = o.pos[1] + b.min.y, y1 = o.pos[1] + b.max.y;
    const pad = o.pad ?? 0.9;
    if (o.phys && o.solid !== false) {
      if (o.solid === 'circle') o.phys.circle(wx, wz, Math.max(sx, sz) * pad, y0, y1, id);
      else o.phys.box(wx, wz, sx * pad, sz * pad, rot, y0, y1, id);
    }
    if (o.shadow && o.floorY !== undefined) {
      const k = o.shadowScale ?? 1.25;
      floorDecal(o.group, wx, o.floorY, wz, sx * 2 * k, sz * 2 * k, 'shadow', 0, o.shadowOpacity ?? 0.5, rot);
    }
  }
}
