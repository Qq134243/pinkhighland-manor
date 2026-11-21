// 第二批 Lux3D 新道具（制表仪器、欧洲古董、地下室机器）：tools/lux3d/models/batch2/<编号>_glb.glb
// → 压缩、按真实尺寸缩放、底部中心归零 → assets/models/X-<编号>.glb，登记到 assets/props3d.json。
// 场景代码里看到 X-<编号> 就用模型，没有就用代码搭的替身。用法：node build-props3d.mjs [--skip=编号,...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, weld, simplify, prune, meshopt, flatten } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, 'lux3d', 'models', 'batch2'), OUT = join(HERE, '..', 'assets', 'models'), MAN = join(HERE, '..', 'assets', 'props3d.json');
// 真实尺寸：h = 高度，L = 最长边（米）
const SIZE = { W01: { L: 0.45 }, W02: { h: 0.6 }, W03: { h: 0.35 }, W05: { h: 0.34 }, A01: { h: 0.35 }, A02: { L: 1.0 }, A03: { h: 0.25 }, A04: { h: 0.3 },
  A05: { h: 0.3 }, A06: { L: 0.14 }, A07: { L: 0.3 }, A08: { h: 0.3 }, B01: { L: 1.8 }, B02: { h: 1.7 }, B03: { h: 0.9 }, B04: { h: 1.0 }, B06: { L: 0.8 } };
const skip = new Set(((process.argv.find((a) => a.startsWith('--skip=')) || '').slice(7)).split(',').filter(Boolean));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tris = (doc) => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
function bbox(doc) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const n of doc.getRoot().listNodes()) { const me = n.getMesh(); if (!me) continue; const m = n.getWorldMatrix();
    for (const p of me.listPrimitives()) { const a = p.getAttribute('POSITION'), v = [0, 0, 0]; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v);
      const w = [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], w[k]); mx[k] = Math.max(mx[k], w[k]); } } } }
  return { min: mn, max: mx };
}
const mul = (a, b) => { const o = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) o[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i]; return o; };
const man = existsSync(MAN) ? JSON.parse(readFileSync(MAN, 'utf8')) : {};
for (const k of skip) delete man['X-' + k];
const files = existsSync(SRC) ? readdirSync(SRC).filter((f) => /_glb\.glb$/.test(f)) : [];
for (const f of files) {
  const id = f.replace('_glb.glb', ''); if (skip.has(id) || !SIZE[id]) continue;
  let doc; try { doc = await io.read(join(SRC, f)); } catch (e) { console.log(id, '读取失败（可能还在下载）'); continue; }
  doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
  const t0 = tris(doc);
  await doc.transform(flatten(), dedup(), weld());
  const b = bbox(doc), sz = [0, 1, 2].map((i) => b.max[i] - b.min[i]);
  const k = SIZE[id].h ? SIZE[id].h / sz[1] : SIZE[id].L / Math.max(...sz);
  const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
  const fix = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, -cx * k, -b.min[1] * k, -cz * k, 1];
  for (const n of doc.getRoot().listNodes()) if (n.getMesh()) { const w = n.getWorldMatrix(); for (const p of n.listParents()) if (p.propertyType === 'Node') p.removeChild(n); doc.getRoot().listScenes()[0].addChild(n); n.setMatrix(mul(fix, w)); }
  await MeshoptSimplifier.ready;
  if (tris(doc) > 16000) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 16000 / tris(doc), error: 0.005 }));
  // 生成模型的材质偶尔带半透明标记，会被当成玻璃渲染：一律改成不透明
  for (const m of doc.getRoot().listMaterials()) { m.setAlphaMode('OPAQUE'); const c = m.getBaseColorFactor(); m.setBaseColorFactor([c[0], c[1], c[2], 1]); }
  for (const tex of doc.getRoot().listTextures()) {
    const isBase = doc.getRoot().listMaterials().some((m) => m.getBaseColorTexture() === tex);
    tex.setImage(await sharp(tex.getImage()).resize(isBase ? 1024 : 512, isBase ? 1024 : 512, { fit: 'inside' }).webp({ quality: 82 }).toBuffer()).setMimeType('image/webp');
  }
  doc.createExtension(EXTTextureWebP).setRequired(true);
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const glb = await io.writeBinary(doc), xid = 'X-' + id;
  writeFileSync(join(OUT, xid + '.glb'), glb);
  const bb = bbox(doc), r = (v) => Math.round(v * 1000) / 1000;
  man[xid] = { file: `assets/models/${xid}.glb`, bytes: glb.length, tris: tris(doc), size: [0, 1, 2].map((i) => r(bb.max[i] - bb.min[i])), min: bb.min.map(r), max: bb.max.map(r) };
  console.log(xid, t0, '→', tris(doc), '面', (glb.length / 1024).toFixed(0) + ' KB', man[xid].size.join('×'));
}
writeFileSync(MAN, JSON.stringify(man, null, 1));
console.log('props3d.json:', Object.keys(man).length, '件');
