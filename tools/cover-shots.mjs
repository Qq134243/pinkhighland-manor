// 开发用：封面与参观指南截图（电脑 1280×720、手机横屏 844×390、手机竖拿 390×844 触屏）。node cover-shots.mjs <目录>
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
const [out = 'out-cover'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
for (const [name, w, h, touch] of [['desk', 1280, 720, false], ['desk-small', 1024, 640, false], ['phone-land', 844, 390, true], ['phone-port', 390, 844, true]]) {
  const b = await launch({ port: 9500 + Math.floor(Math.random() * 300), width: w, height: h });
  if (touch) await b.resize(w, h, true);
  await b.goto('http://localhost:8090/?q=low');
  await sleep(1500); await b.shot(`${out}/${name}-1-loading.jpg`);
  await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready'); await sleep(2500);
  await b.shot(`${out}/${name}-2-cover.jpg`);
  await b.ev("document.querySelector('#enter').click(); true"); await sleep(1600);
  await b.shot(`${out}/${name}-3-guide.jpg`);
  const ov = await b.ev(`(() => { const s = document.querySelector('#intro .sheet-intro, #intro > *'); return s ? { sh: s.scrollHeight, ch: s.clientHeight } : null; })()`);
  console.log(name, 'guide overflow', JSON.stringify(ov));
  if (b.errors.length) console.log('页面报错:\n' + [...new Set(b.errors)].slice(0, 10).join('\n'));
  await b.close();
}
