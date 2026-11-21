// 开发用：截“愿望来信”的河。node river.mjs <输出目录> [秒数] [js]
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'out'; mkdirSync(out, { recursive: true });
const b = await launch({ port: 9850 + Math.floor(Math.random() * 40), width: 1180, height: 640 });
await b.goto('http://localhost:8090/tools/river.html');
await b.waitFor('window.ready', 30000, 'ready');
if (process.argv[4]) await b.ev(process.argv[4]);
await sleep(Number(process.argv[3] || 3) * 1000);
await b.shot(`${out}/river.jpg`);
if (b.errors.length) console.log([...new Set(b.errors)].join('\n'));
await b.close();
