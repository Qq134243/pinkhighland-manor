// 资源管线：庄园资源包里的 29 个 Lux3D 网页适配 GLB（每个 5–15 MB，两张 2K PNG）
//        →  云参观用的小 GLB（几何减面 + meshopt 压缩，贴图缩小并转 WebP，保留多材质与玻璃）
// 用法（在 tools/ 里）：
//   node build-assets.mjs              全部重建
//   node build-assets.mjs N07,R01      只建指定的
// 预算表在下面 BUDGET：t = 目标三角面，tex = 底色贴图边长，mr = 金属/粗糙度贴图边长。
// 想更精细就调大，想更轻就调小，再重跑。
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, simplify, prune, textureCompress, meshopt, flatten, join as joinPrims } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const SOURCE = process.env.MANOR_SRC
  || '/Users/Helbroncedner/Desktop/haochenz/Lux3D_庄园云参观_四区手绘资源/交付资源包';
const OUT = join(HERE, '..', 'assets', 'models');

const B = (t, tex = 1024, mr = 256, maxErr = 0.01) => ({ t, tex, mr, maxErr });
// 旧资源包（16 张场景资源库，150 个 Lux3D 模型）里挑来用的件：src = 文件，h = 摆进庄园时的真实高度（米），
// 管线会把它们移到“底部中心为原点”并缩放到这个高度（旧包没有统一尺寸）
export const OLD_SRC = process.env.OLD_SRC || '/Users/Helbroncedner/Desktop/haochenz/Lux3D_场景资源包/delivery_v3_available';
const O = (dir, h, t, tex = 1024, maxErr = 0.01) => ({ src: `${OLD_SRC}/${dir}/glb.glb`, h, t, tex, mr: 256, maxErr, old: true });
export const BUDGET = {
  N01: B(8000, 1024), // 绿绒雕花扶手椅（摆很多张）
  N02: B(10000, 1024), // 切斯特菲尔德沙发
  N03: B(8000, 1024), // 雕花大圆桌
  N04: B(4000, 512),   // 褶罩台灯
  N05: B(20000, 1024), // 粗石壁炉
  N06: B(8000, 1024), // 拉扣长软凳
  N07: B(12000, 1024), // 玻璃展柜
  N08: B(36000, 1024), // 机械天文仪（近看藏品）
  N09: B(26000, 1024), // 三级喷泉
  N10: B(30000, 1024), // 持罐女神像（近看藏品）
  N11: B(18000, 1024), // 帐篷
  N12: B(5000, 512, 256, 0.08),   // 绣球灌木（摆很多丛）
  N13: B(7000, 512),  // 铁艺椅
  N14: B(6000, 512),   // 木餐桌
  N15: B(18000, 1024), // 落地地球仪（藏品）
  N16: B(6637, 512),   // 落地风灯
  R01: B(18000, 1024), // 水晶吊灯
  R02: B(6000, 1024), // 满书书柜
  R03: B(14000, 1024), // 书桌
  R04: B(5000, 1024), // 雕花画框（每幅画一个）
  R05: B(14000, 1024), // 胸像（近看藏品）
  R06: B(6000, 1024), // 窗帘
  R07: B(8000, 1024), // 餐边柜
  R08: B(8000, 512, 256, 0.08),  // 桌花
  R09: B(16000, 1024), // 庭院树
  R10: B(8000, 512),   // 石花盆
  R11: B(8000, 512),   // 悬挂灯笼
  R12: B(6000, 512),  // 烛台（藏品）
  R13: B(5000, 512),   // 小圆边桌
  // ── 旧资源包：三楼大办公桌的椅子、展柜里的欧洲古董、地下室工坊的家具与器物
  B065: O('assets/B065-retry1', 1.15, 9000),       // 棕皮翼背扶手椅
  B132: O('assets/B132-retry1', 0.95, 9000),       // 棕皮圆背沙发椅
  A04: O('assets/A04-first', 0.55, 7000, 512),     // 多臂黄铜烛台
  A10: O('assets/A10-first', 0.5, 9000, 1024),     // 黄铜古董地球仪
  A11: O('assets/A11-first', 0.45, 5000, 512),     // 绿玻璃银行台灯
  B058: O('assets/B058-retry1', 0.42, 6000, 1024), // 青花瓷花瓶
  B008: O('assets/B008-first', 0.22, 5000, 512),   // 青花瓷茶壶
  B011: O('assets/B011-first', 0.42, 7000, 512),   // 三层银质点心架
  B046: O('assets/B046-retry1', 0.45, 6000, 512),  // 古铜大水罐
  B105: O('assets/B105-first', 0.32, 7000, 512),   // 狮环铜香炉
  B134: O('assets/B134-retry1', 0.32, 6000, 1024), // 打开古籍与阅读书托
  B088: O('assets/B088-first', 0.12, 4000, 512),   // 羊皮纸卷轴
  B069: O('assets/B069-retry1', 0.28, 4000, 512),  // 古籍堆
  B064: O('assets/B064-retry1', 0.9, 8000, 1024),  // 图书馆阅读长桌（地下室工作台）
  B056: O('assets/B056-retry1', 1.1, 7000, 1024),  // 木斗柜
  B045: O('assets/B045-retry1', 2.0, 9000, 1024),  // 开放壁架
  B062: O('assets/B062-retry1', 0.32, 5000, 512),  // 木质工具箱
  A16: O('assets/A16-first', 2.0, 8000, 1024),     // 档案柜
  B030: O('assets/B030-first', 0.55, 4000, 512),   // 棕陶储物罐
  B039: O('assets/B039-first', 0.6, 6000, 512),    // 黑铁玻璃吊灯笼
  B017: O('assets/B017-first', 1.1, 12000, 1024),  // 黄铜多臂蜡烛吊灯
  A06: O('assets/A06-first', 1.3, 12000, 1024),    // 铸铁铜饰老式炉灶
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder,
});
const QUIET = { debug() {}, info() {}, warn() {}, error(m) { console.error(m); } };

function bbox(doc) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const a = p.getAttribute('POSITION'); const v = [0, 0, 0];
      for (let i = 0; i < a.getCount(); i++) {
        a.getElement(i, v);
        const x = m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12];
        const y = m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13];
        const z = m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14];
        min[0] = Math.min(min[0], x); min[1] = Math.min(min[1], y); min[2] = Math.min(min[2], z);
        max[0] = Math.max(max[0], x); max[1] = Math.max(max[1], y); max[2] = Math.max(max[2], z);
      }
    }
  }
  return { min, max };
}
const tris = (doc) => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives()
  .reduce((t, p) => t + (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3, 0), 0);

async function buildOne(id) {
  const cfg = BUDGET[id];
  const doc = await io.read(cfg.src || join(SOURCE, 'assets', `${id}-web`, 'glb.glb'));
  doc.setLogger(QUIET);
  const srcTris = tris(doc);
  await doc.transform(flatten(), dedup(), weld());
  if (cfg.h) {
    // 旧包：底部中心归零 + 缩放到真实高度
    const b0 = bbox(doc), H = b0.max[1] - b0.min[1], k = cfg.h / H;
    const cx = (b0.min[0] + b0.max[0]) / 2, cz = (b0.min[2] + b0.max[2]) / 2;
    const fix = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, -cx * k, -b0.min[1] * k, -cz * k, 1];
    const mul = (a, b) => { const o = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) o[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i]; return o; };
    for (const n of doc.getRoot().listNodes()) if (n.getMesh()) { const w = n.getWorldMatrix(); for (const p of n.listParents()) if (p.propertyType === 'Node') p.removeChild(n); doc.getRoot().listScenes()[0].addChild(n); n.setMatrix(mul(fix, w)); }
  }
  const now = tris(doc);
  if (now > cfg.t) {
    await MeshoptSimplifier.ready;
    // 先试保守误差，不够再放宽，保护画框雕花、灯臂这类细节
    for (const error of [0.002, 0.005, 0.01, 0.02, 0.04, 0.08].filter((e) => e <= cfg.maxErr)) {
      await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: cfg.t / tris(doc), error, lockBorder: false }));
      if (tris(doc) <= cfg.t * 1.08) break;
    }
  }
  // 贴图：底色/自发光 tex，其余（金属粗糙度、法线）mr
  const root = doc.getRoot();
  const slots = new Map();
  for (const mat of root.listMaterials()) {
    const b = mat.getBaseColorTexture(); if (b) slots.set(b, 'base');
    const mr = mat.getMetallicRoughnessTexture(); if (mr && !slots.has(mr)) slots.set(mr, 'mr');
    const n = mat.getNormalTexture(); if (n && !slots.has(n)) slots.set(n, 'mr');
    mat.setDoubleSided(mat.getAlphaMode() === 'BLEND' || mat.getDoubleSided());
  }
  for (const [tex, slot] of slots) {
    const size = slot === 'base' ? cfg.tex : cfg.mr;
    const img = sharp(tex.getImage()).resize(size, size, { fit: 'fill' });
    const webp = await img.webp({ quality: slot === 'base' ? 82 : 70, effort: 5 }).toBuffer();
    tex.setImage(webp).setMimeType('image/webp');
    if (tex.getURI()) tex.setURI(tex.getURI().replace(/\.\w+$/, '.webp'));
  }
  const { EXTTextureWebP } = await import('@gltf-transform/extensions');
  doc.createExtension(EXTTextureWebP).setRequired(true);
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const glb = await io.writeBinary(doc);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, id + '.glb'), glb);
  const bb = bbox(doc);
  const r = (v) => Math.round(v * 1000) / 1000;
  return {
    id, bytes: glb.length, srcTris, tris: tris(doc), mats: root.listMaterials().length,
    size: [0, 1, 2].map((i) => r(bb.max[i] - bb.min[i])), min: bb.min.map(r), max: bb.max.map(r),
  };
}

const only = process.argv[2] ? process.argv[2].split(',') : Object.keys(BUDGET);
const catalog = JSON.parse(readFileSync(join(SOURCE, 'asset_catalog.json'), 'utf8'));
try { for (const r of JSON.parse(readFileSync(join(OLD_SRC, 'resource-catalog.json'), 'utf8')).resources) catalog.push({ assetId: r.id, title: r.name, zones: [], interaction: 'environment', description: '' }); } catch { /* 没有旧包 */ }
const manifestPath = join(HERE, '..', 'assets', 'models.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
for (const id of only) {
  const t0 = Date.now();
  try {
    const m = await buildOne(id);
    const c = catalog.find((x) => x.assetId === id) || {};
    manifest[id] = { ...m, title: c.title, zones: c.zones, interaction: c.interaction, description: c.description };
    console.log(`${id} ${c.title}  ${m.srcTris}→${m.tris} 面  ${(m.bytes / 1024).toFixed(0)} KB  尺寸 ${m.size.join('×')}  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
  } catch (e) { console.log(`${id} 失败: ${String(e.stack || e).split('\n').slice(0, 4).join(' | ')}`); }
}
const tot = Object.values(manifest).reduce((s, m) => s + m.bytes, 0);
console.log(`合计 ${Object.keys(manifest).length} 个，${(tot / 1e6).toFixed(1)} MB`);
