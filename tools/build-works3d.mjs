// 把 Lux3D 按作品照片生成的立体件（tools/lux3d/models/<作品>_glb.glb）压成网页用 GLB，
// 输出 assets/models/3D-work-<作品>.glb，并登记到 assets/works3d.json（展柜会自动把它们放上铜座）。
// 用法：node build-works3d.mjs [作品名,...]      不写就处理全部；--skip=作品名,... 排除效果不好的
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, weld, simplify, prune, meshopt, flatten } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { readdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, 'lux3d', 'models'), OUT = join(HERE, '..', 'assets', 'models'), MAN = join(HERE, '..', 'assets', 'works3d.json');
const args = process.argv.slice(2);
const skip = new Set((args.find((a) => a.startsWith('--skip=')) || '--skip=').slice(7).split(',').filter(Boolean));
const only = args.find((a) => !a.startsWith('--'));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tris = (doc) => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);
const keys = readdirSync(SRC).filter((f) => f.endsWith('_glb.glb')).map((f) => f.replace('_glb.glb', '')).filter((k) => (!only || only.split(',').includes(k)) && !skip.has(k));
const man = existsSync(MAN) ? JSON.parse(readFileSync(MAN, 'utf8')) : {};
for (const k of skip) delete man['3D-work-' + k];
for (const k of keys) {
  let doc;
  try { doc = await io.read(join(SRC, k + '_glb.glb')); } catch (e) { console.log(k, '读取失败（可能还在下载）：', e.message); continue; } doc.setLogger({ debug() {}, info() {}, warn() {}, error: console.error });
  const t0 = tris(doc);
  await doc.transform(flatten(), dedup(), weld());
  await MeshoptSimplifier.ready;
  if (tris(doc) > 14000) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: 14000 / tris(doc), error: 0.005 }));
  // 生成模型的材质偶尔带半透明标记，会被当成玻璃渲染：一律改成不透明
  for (const m of doc.getRoot().listMaterials()) { m.setAlphaMode('OPAQUE'); const c = m.getBaseColorFactor(); m.setBaseColorFactor([c[0], c[1], c[2], 1]); }
  for (const tex of doc.getRoot().listTextures()) {
    const isBase = doc.getRoot().listMaterials().some((m) => m.getBaseColorTexture() === tex);
    tex.setImage(await sharp(tex.getImage()).resize(isBase ? 1024 : 512, isBase ? 1024 : 512, { fit: 'inside' }).webp({ quality: 82 }).toBuffer()).setMimeType('image/webp');
  }
  doc.createExtension(EXTTextureWebP).setRequired(true);
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const glb = await io.writeBinary(doc);
  const id = '3D-work-' + k, file = `assets/models/${id}.glb`;
  writeFileSync(join(OUT, id + '.glb'), glb);
  man[id] = { file, bytes: glb.length, tris: tris(doc), key: 'work-' + k };
  console.log(id, t0, '→', tris(doc), '面', (glb.length / 1024).toFixed(0) + ' KB');
}
writeFileSync(MAN, JSON.stringify(man, null, 1));
console.log('works3d.json:', Object.keys(man).length, '件');
