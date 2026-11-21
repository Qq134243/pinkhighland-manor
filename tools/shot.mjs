// 开发用：无头 Chrome 打开一个页面，等 document.title 变成 done（或等待指定毫秒），截图。
// node shot.mjs <url> <out.jpg> [宽] [高] [等待条件JS]
import { launch, sleep } from './cdp.mjs';
const [url, out, w = 1280, h = 720, cond = 'document.title==="done"'] = process.argv.slice(2);
const b = await launch({ port: 9480 + Math.floor(Math.random() * 100), width: +w, height: +h });
await b.goto(url);
try { await b.waitFor(cond, 120000); } catch (e) { console.log(String(e.message).slice(0, 600)); }
await sleep(500); await b.shot(out);
if (b.errors.length) console.log('页面报错:\n' + b.errors.slice(0, 10).join('\n'));
await b.close();
