// 打部署包：只拷网页运行需要的文件到 dist/，再压成 zip。
//   dist/web/        → 任意静态托管（Nginx、对象存储、GitHub Pages、Vercel、Netlify…）直接上传这一层
//   dist/modelscope/ → 魔搭创空间（Gradio SDK）：web 文件 + app.py + requirements.txt
//   dist/hf/         → Hugging Face 静态 Space（MetaEarth HARBOR 黑客松演示）：web 文件 + ME Network 链上功能
// 链上功能（js/chain.js、js/chain-config.js、vendor/ethers）只进 hf 包；web 包和魔搭包会去掉，并在最后检查一遍。
// 用法：cd tools && node package.mjs
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const WEB = ['index.html', 'css', 'js', 'vendor', 'assets'];
const CHAIN_FILES = ['js/chain.js', 'js/chain-config.js', 'css/chain.css', 'vendor/ethers'];
const CHAIN_MARK = /chain-config\.js|js\/chain\.js|chain\.css|PH_CHAIN|ManorKeepsake|PatronageSplitter|explorer-testnet|ethers\.min\.js|MetaEarth|ME Network/;
rmSync(DIST, { recursive: true, force: true });
for (const target of ['web', 'modelscope', 'hf']) {
  const dir = join(DIST, target); mkdirSync(dir, { recursive: true });
  for (const f of WEB) cpSync(join(ROOT, f), join(dir, f), { recursive: true });
  if (target === 'modelscope') for (const f of ['app.py', 'requirements.txt', 'butler.json']) cpSync(join(ROOT, f), join(dir, f));
  if (target === 'hf') cpSync(join(ROOT, 'docs', 'hf-space-README.md'), join(dir, 'README.md'));
  else cpSync(join(ROOT, 'docs', 'README-tour.md'), join(dir, 'README.md')); // 不带链上内容的说明
  if (target !== 'hf') {
    for (const f of CHAIN_FILES) rmSync(join(dir, f), { recursive: true, force: true });
    const html = readFileSync(join(dir, 'index.html'), 'utf8').split('\n').filter((l) => !/chain-config\.js|js\/chain\.js|ME Network 链上功能的公开配置/.test(l)).join('\n');
    writeFileSync(join(dir, 'index.html'), html);
  }
}
// 清掉不该发出去的东西
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const p of walk(DIST)) if (/\.DS_Store$/.test(p)) rmSync(p);
// 检查：清单里的模型都在
const man = JSON.parse(readFileSync(join(ROOT, 'assets', 'models.json'), 'utf8'));
const extra = existsSync(join(ROOT, 'assets', 'works3d.json')) ? JSON.parse(readFileSync(join(ROOT, 'assets', 'works3d.json'), 'utf8')) : {};
const missing = [...Object.keys(man).map((id) => `assets/models/${id}.glb`), ...Object.values(extra).map((m) => m.file)].filter((f) => !existsSync(join(DIST, 'web', f)));
if (missing.length) { console.error('缺少模型文件：', missing); process.exit(1); }
// 检查：web / 魔搭包里不能有任何链上功能；hf 包里必须齐全
for (const t of ['web', 'modelscope']) {
  const leak = walk(join(DIST, t)).filter((p) => /\.(html|js|py|json|md)$/.test(p) && !/vendor\/three/.test(p) && CHAIN_MARK.test(readFileSync(p, 'utf8')));
  if (leak.length) { console.error(`${t} 包里混进了链上功能：`, leak); process.exit(1); }
}
const hfMissing = CHAIN_FILES.filter((f) => !existsSync(join(DIST, 'hf', f)));
if (hfMissing.length || !/chain-config\.js/.test(readFileSync(join(DIST, 'hf', 'index.html'), 'utf8'))) { console.error('hf 包缺少链上文件：', hfMissing); process.exit(1); }
const size = (d) => walk(d).reduce((s, p) => s + statSync(p).size, 0);
console.log('hf', (size(join(DIST, 'hf')) / 1e6).toFixed(1), 'MB →', join(DIST, 'hf'), '（上传到 Hugging Face 静态 Space，不打 zip）');
for (const t of ['web', 'modelscope']) {
  const zip = join(ROOT, `PinkHighland庄园云参观-${t === 'web' ? '静态网页' : '魔搭部署'}包.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qr', '-X', zip, '.'], { cwd: join(DIST, t) });
  console.log(t, (size(join(DIST, t)) / 1e6).toFixed(1), 'MB →', zip, (statSync(zip).size / 1e6).toFixed(1), 'MB');
}
