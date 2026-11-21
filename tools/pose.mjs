// 开发用：按给定机位截图。node pose.mjs <输出目录> <质量> 'name:x,y,z,yaw,pitch;name2:...'
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
const [out, q = 'high', spec = ''] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await launch({ port: 9500 + Math.floor(Math.random() * 300), width: 1280, height: 720 });
await b.goto(`http://localhost:8090/?q=${q}`);
await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready');
await b.ev("document.querySelector('#enter').click(); document.querySelector('#begin').click(); document.querySelector('#loader').style.display='none'; true");
await sleep(800);
for (const item of spec.split(';').filter(Boolean)) {
  const [n, v] = item.split(':'); const [x, y, z, yaw, pitch] = v.split(',').map(Number);
  await b.ev(`__tour.setTime('dusk')`); await b.ev(`__tour.teleport(${x},${y},${z},${yaw},${pitch})`);
  await sleep(900); await b.shot(`${out}/${n}.jpg`);
  console.log(n, JSON.stringify(await b.ev(`({zone: __tour.zone, y: __tour.player.pos.y.toFixed(2), calls: __tour.stats.calls})`)));
}
if (b.errors.length) console.log('页面报错:\n' + [...new Set(b.errors)].slice(0, 15).join('\n'));
await b.close();
