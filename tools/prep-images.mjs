// 把作品照片与参照画作缩成网页用 WebP（长边 1280），放进 assets/works/。开发用。
import sharp from 'sharp';
import { readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const SRC = process.env.WORKS_SRC || '/Users/Helbroncedner/haochen/evolove/261115-xxx/pinkhighland-official/site/assets/img';
const OUT = fileURLToPath(new URL('../assets/works/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const files = readdirSync(SRC).filter((f) => /^(work|obj|art)-.*\.jpg$/.test(f));
for (const f of files) {
  const img = sharp(join(SRC, f)).rotate();
  const md = await img.metadata();
  const out = join(OUT, f.replace(/\.jpg$/, '.webp'));
  const info = await img.resize(1280, 1280, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
  console.log(f, md.width + 'x' + md.height, '→', info.width + 'x' + info.height, (info.size / 1024).toFixed(0) + 'KB');
}
