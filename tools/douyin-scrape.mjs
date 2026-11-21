// 读取抖音公开分享页（手机视口、无头 Chrome），抓取作品列表接口的返回。开发用，不是网页运行依赖。
import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const SEC = process.argv[2]; const OUT = process.argv[3];
const b = await launch({ port: 9471, width: 390, height: 844 });
const reqs = new Map(); const bodies = [];
await b.send('Network.enable', { maxResourceBufferSize: 50e6, maxTotalBufferSize: 200e6 });
await b.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
await b.resize(390, 844, true);
// 用轮询 Network 事件的方式：cdp.mjs 不暴露事件，所以在页面里 hook fetch/XHR
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__caps = [];
  const of = window.fetch; window.fetch = async (...a) => { const r = await of(...a); try { const u = String(a[0].url || a[0]); if (/aweme|post/.test(u)) r.clone().text().then(t => window.__caps.push({u, t})); } catch(e){} return r; };
  const oo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function(m,u){ this.__u=u; return oo.apply(this, arguments); };
  const os = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function(){ this.addEventListener('load', () => { try { if (/aweme|post/.test(this.__u)) window.__caps.push({u:this.__u, t:this.responseText}); } catch(e){} }); return os.apply(this, arguments); };
` });
await b.goto('https://www.iesdouyin.com/share/user/' + SEC);
await sleep(7000);
for (let i = 0; i < 10; i++) { await b.ev('window.scrollTo(0, document.body.scrollHeight)'); await sleep(1500); }
const caps = await b.ev('window.__caps');
writeFileSync(OUT, JSON.stringify(caps));
console.log(caps.map(c => c.u.slice(0, 120) + ' ' + c.t.length).join('\n'));
await b.close();
