import { launch, sleep } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const SEC = process.argv[2]; const OUT = process.argv[3];
const b = await launch({ port: 9472, width: 390, height: 844 });
await b.send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
await b.resize(390, 844, true);
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__caps = [];
  const of = window.fetch; window.fetch = async (...a) => { const r = await of(...a); try { const u = String(a[0] && a[0].url || a[0]); r.clone().text().then(t => window.__caps.push({u, n:t.length, t: /aweme_list|aweme/.test(t) ? t : ''})); } catch(e){} return r; };
  const oo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function(m,u){ this.__u=u; return oo.apply(this, arguments); };
  const os = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function(){ this.addEventListener('load', () => { try { window.__caps.push({u:String(this.__u), n:(this.responseText||'').length, t: /aweme_list/.test(this.responseText) ? this.responseText : ''}); } catch(e){} }); return os.apply(this, arguments); };
` });
await b.goto('https://www.iesdouyin.com/share/user/' + SEC + '?from_ssr=1');
await sleep(12000);
for (let i = 0; i < 6; i++) { await b.ev('window.scrollTo(0, document.body.scrollHeight)'); await sleep(2000); }
const caps = await b.ev('window.__caps');
const imgs = await b.ev('[...document.querySelectorAll("img")].map(i=>i.src).filter(s=>!/avatar|static/.test(s))');
const hrefs = await b.ev('[...document.querySelectorAll("[href],[data-id]")].map(e=>e.getAttribute("href")||e.dataset.id).slice(0,200)');
writeFileSync(OUT, JSON.stringify({ caps, imgs, hrefs }));
console.log(caps.map(c => c.u.slice(0, 140) + ' ' + c.n).join('\n')); console.log('imgs', imgs.length, 'hrefs', hrefs.length);
await b.close();
