// Structure check for downloaded Lux3D GLBs: meshes, triangles, bbox, materials, textures.
// Run from tools/: node lux3d/inspect_models.mjs  -> writes lux3d/logs/inspection.json
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { getBounds } from '@gltf-transform/functions';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [planFile = 'plan.json', modelDir = 'models', outFile = 'logs/inspection.json'] = process.argv.slice(2);
const plan = JSON.parse(fs.readFileSync(path.join(HERE, planFile), 'utf8'));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const out = [];
for (const it of plan.items) {
  const file = path.join(HERE, modelDir, `${it.id}_glb.glb`);
  if (!fs.existsSync(file)) { out.push({ id: it.id, missing: true }); continue; }
  try {
    const doc = await io.read(file);
    const root = doc.getRoot();
    let tris = 0, verts = 0, prims = 0;
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) {
      prims++;
      const pos = p.getAttribute('POSITION'); verts += pos ? pos.getCount() : 0;
      const idx = p.getIndices();
      if (p.getMode() === 4) tris += (idx ? idx.getCount() : (pos ? pos.getCount() : 0)) / 3;
    }
    const scene = root.getDefaultScene() || root.listScenes()[0];
    const b = getBounds(scene);
    const size = b.max.map((v, i) => +(v - b.min[i]).toFixed(4));
    const textures = root.listTextures().map((t) => ({ mime: t.getMimeType(), size: t.getSize(), bytes: t.getImage()?.byteLength }));
    const materials = root.listMaterials().map((m) => ({
      name: m.getName(), baseColorTex: !!m.getBaseColorTexture(), normalTex: !!m.getNormalTexture(),
      mrTex: !!m.getMetallicRoughnessTexture(), metallic: m.getMetallicFactor(), roughness: m.getRoughnessFactor(), alphaMode: m.getAlphaMode(),
    }));
    out.push({ id: it.id, file, bytes: fs.statSync(file).size, meshes: root.listMeshes().length, primitives: prims,
      triangles: tris, vertices: verts, bboxMin: b.min.map((v) => +v.toFixed(4)), bboxMax: b.max.map((v) => +v.toFixed(4)), size,
      extensionsUsed: root.listExtensionsUsed().map((e) => e.extensionName), materials, textures, animations: root.listAnimations().length });
  } catch (e) { out.push({ id: it.id, file, error: String(e.message || e).slice(0, 300) }); }
}
fs.writeFileSync(path.join(HERE, outFile), JSON.stringify(out, null, 2) + '\n');
for (const r of out) console.log(r.missing ? `${r.id}\tMISSING` : r.error ? `${r.id}\tERROR ${r.error}` :
  `${r.id}\t${r.triangles} tris\t${r.vertices} verts\tsize ${r.size.join(' x ')}\t${(r.bytes / 1e6).toFixed(2)} MB\ttex ${r.textures.map((t) => t.size?.join('x')).join(',')}`);
