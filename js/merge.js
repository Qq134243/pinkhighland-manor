// 静态几何合并：建完场景后，把每个分组里“同一材质”的普通网格合并成一个（应用世界矩阵），
// 窗框、窗套、线脚、踏步这些上千个小件会变成几十次绘制。实例化网格、动画件、特效不合并。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv'];
function prep(geo, matrix) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
  // 量化 / 交错属性先转成 Float32，否则变换到世界坐标会溢出
  for (const [k, a] of Object.entries(g.attributes)) {
    if (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute && !a.normalized) continue;
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent ? a.getComponent(i, c) : [a.getX(i), a.getY(i), a.getZ(i), a.getW(i)][c];
    g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  g.applyMatrix4(matrix);
  g.clearGroups();
  return g;
}
function slice(geo, start, count) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, new THREE.BufferAttribute(a.array.slice(start * a.itemSize, (start + count) * a.itemSize), a.itemSize));
  return g;
}

export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map(); const remove = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.noMerge) return;
    if (o.material.isShaderMaterial || (Array.isArray(o.material) && o.material.some((m) => m.isShaderMaterial))) return;
    // 祖先里有动画 / 不合并标记的跳过
    for (let p = o.parent; p && p !== root; p = p.parent) if (p.userData.noMerge) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let base = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    if (Array.isArray(o.material) && base.groups.length) {
      for (const gr of base.groups) {
        const m = mats[gr.materialIndex]; if (!m) continue;
        const key = m.uuid + '|' + o.renderOrder;
        if (!buckets.has(key)) buckets.set(key, { mat: m, order: o.renderOrder, geos: [], shadow: o.castShadow });
        buckets.get(key).geos.push(prep(slice(base, gr.start, Math.min(gr.count, base.attributes.position.count - gr.start)), o.matrixWorld));
      }
    } else {
      const key = mats[0].uuid + '|' + o.renderOrder;
      if (!buckets.has(key)) buckets.set(key, { mat: mats[0], order: o.renderOrder, geos: [], shadow: o.castShadow });
      buckets.get(key).geos.push(prep(base, o.matrixWorld));
    }
    remove.push(o);
  });
  for (const o of remove) o.parent.remove(o);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  let n = 0;
  for (const b of buckets.values()) {
    if (!b.geos.length) continue;
    const g = mergeGeometries(b.geos, false); if (!g) continue;
    g.applyMatrix4(inv); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, b.mat); m.renderOrder = b.order; m.receiveShadow = true; m.castShadow = b.shadow;
    root.add(m); n++;
  }
  return { merged: remove.length, meshes: n };
}
