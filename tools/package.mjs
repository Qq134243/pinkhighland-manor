// 打部署包：只拷网页运行需要的文件到 dist/，再压成 zip。
//   dist/web/        → 任意静态托管（Nginx、对象存储、GitHub Pages、Vercel、Netlify…）直接上传这一层
//   dist/modelscope/ → 魔搭创空间（Gradio SDK）：web 文件 + app.py + requirements.txt
// 用法：cd tools && node package.mjs
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const WEB = ['index.html', 'css', 'js', 'vendor', 'assets'];
rmSync(DIST, { recursive: true, force: true });
for (const target of ['web', 'modelscope']) {
  const dir = join(DIST, target); mkdirSync(dir, { recursive: true });
  for (const f of WEB) cpSync(join(ROOT, f), join(dir, f), { recursive: true });
  if (target === 'modelscope') for (const f of ['app.py', 'requirements.txt', 'butler.json']) cpSync(join(ROOT, f), join(dir, f));
  cpSync(join(ROOT, 'README.md'), join(dir, 'README.md'));
}
// 清掉不该发出去的东西
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const p of walk(DIST)) if (/\.DS_Store$/.test(p)) rmSync(p);
// 检查：清单里的模型都在
const man = JSON.parse(readFileSync(join(ROOT, 'assets', 'models.json'), 'utf8'));
const extra = existsSync(join(ROOT, 'assets', 'works3d.json')) ? JSON.parse(readFileSync(join(ROOT, 'assets', 'works3d.json'), 'utf8')) : {};
const missing = [...Object.keys(man).map((id) => `assets/models/${id}.glb`), ...Object.values(extra).map((m) => m.file)].filter((f) => !existsSync(join(DIST, 'web', f)));
if (missing.length) { console.error('缺少模型文件：', missing); process.exit(1); }
const size = (d) => walk(d).reduce((s, p) => s + statSync(p).size, 0);
for (const t of ['web', 'modelscope']) {
  const zip = join(ROOT, `PinkHighland庄园云参观-${t === 'web' ? '静态网页' : '魔搭部署'}包.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qr', '-X', zip, '.'], { cwd: join(DIST, t) });
  console.log(t, (size(join(DIST, t)) / 1e6).toFixed(1), 'MB →', zip, (statSync(zip).size / 1e6).toFixed(1), 'MB');
}
