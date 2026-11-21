// 开发用：无头 Chrome 打开游戏，传送到若干机位截图（检查画面、穿模、报错）。
// node views.mjs <输出目录> [质量 high|medium|low] [机位名,...]
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
const [out = 'out', q = 'high', only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
export const VIEWS = {
  yard: [-1.5, 0, 21, 0.05, 0.02], yardL: [-9, 0, 24, 0.75, 0.0], tent: [-13, 0, 19, 1.0, -0.1], facade: [3, 0, 12, -0.2, 0.22],
  door: [0, 0, 6, 0, 0.05], hall: [0, 0.9, -2.2, 0.15, 0.0], hallFire: [-5, 0.9, -8.5, 0, -0.05], hallW: [-12, 0.9, -8, 1.57, 0], hallE: [-2, 0.9, -8, -1.4, 0.05],
  stair: [16, 0.9, -1.8, 0.2, 0.25], stairUp: [14.6, 0.9, -5.2, -0.5, 0.75], onStair: [21.5, 4.6, -8, 0.2, 0.1], well: [18, 0.9, -8, 0, 1.2],
  f2: [9.6, 7.5, -4.2, 1.57, 0], f2b: [3, 7.5, -6, 0.6, 0], f2case: [7.6, 7.5, -6.6, 0, -0.45], f2w: [-10, 7.5, -8, 1.3, 0],
  f3: [9.8, 14.1, -4.6, 1.57, 0], f3glass: [3, 14.1, -7, 0.3, -0.05], f3study: [-8, 14.1, -9, 2.0, 0], astro: [9.9, 14.1, -10.2, 0, -0.35],
  balc: [13.4, 14.1, -2.2, -2.4, -0.45],
  case1: [7.6, 7.5, -6.9, 0, -0.42], case2: [2.6, 7.5, -6.9, 0.2, -0.42], case3: [-2.9, 7.5, -6.9, 0, -0.42], case4: [-13.2, 7.5, -6.9, 0, -0.42],
  bsm1: [11.0, -5.1, -14.4, 1.45, 0.08], bsm2: [10, -5.1, -4.2, 1.2, 0.12], bsm3: [-20, -5.1, -8, -1.57, 0.05], bsm4: [-9.4, -5.1, -5.6, 0, -0.35], bsmN: [-10, -5.1, -11, 0.2, 0.1], shaftTop: [23.0, 0.9, -12.6, 1.9, -0.35], shaftDn: [16, -2.0, -14.45, 1.57, -0.2],
  bsmS: [-9.5, -5.1, -6.2, 3.14, 0.05], bsmS2: [2, -5.1, -6.2, 2.7, 0.05],
  wallW: [-21.05, -5.1, -6.6, 1.2, 0.5], wallS: [-6.8, -5.1, -1.95, 3.0, 0.6], shaftUp: [17, -2.0, -14.45, 1.57, 0.9], cornerNE: [11.8, -5.1, -1.0, -0.8, 0.3],
  helm: [-18.0, 14.1, -11.05, 0, -0.75],
  bigdesk: [-12.5, 14.1, -6.6, 0, -0.12], deskCase: [-17.4, 14.1, -10.4, 0, -0.45], easel: [0, 0.9, -1.2, -0.5, -0.1], wbench: [5.0, 14.1, -12.6, 0, -0.3],
  roof: [-4, 0, 34, 0.1, 0.32], pediment: [0, 0, 16, 0, 0.62], cornerSW: [-28, 0, 14, -0.55, 0.32], rugF1: [-4.8, 0.9, -3.6, 0, -0.5], chimney: [-5, 0.9, -11.2, 0, -0.08], ceilF1: [-8, 0.9, -8, 0, 1.2], desk: [-13.2, 0.9, -5.6, 2.6, -0.2], sofa: [5.5, 0.9, -7.4, 0, -0.1], f2rug: [-1, 7.5, -3, 1.1, -0.25], f3desk: [-16.5, 14.1, -9.4, 1.57, -0.15], night1: [-12, 0, 21, 0.9, 0.02],
};
const b = await launch({ port: 9500 + Math.floor(Math.random() * 300), width: 1280, height: 720 });
await b.goto(`http://localhost:8090/?q=${q}`);
await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready');
await b.ev("document.querySelector('#enter').click(); document.querySelector('#begin').click(); document.querySelector('#loader').style.display='none'; true");
await sleep(800);
const names = only ? only.split(',') : Object.keys(VIEWS);
for (const n of names) {
  const [x, y, z, yaw, pitch] = VIEWS[n];
  await b.ev(`__tour.setTime('${n.startsWith('night') ? 'night' : 'dusk'}')`);
  await b.ev(`__tour.teleport(${x},${y},${z},${yaw},${pitch})`);
  await sleep(900);
  await b.shot(`${out}/${n}.jpg`);
  const info = await b.ev(`({zone: __tour.zone, fps: __tour.fps.toFixed(0), y: __tour.player.pos.y.toFixed(2), calls: __tour.stats.calls, tris: __tour.stats.tris})`);
  console.log(n, JSON.stringify(info));
}
if (b.errors.length) console.log('页面报错:\n' + [...new Set(b.errors)].slice(0, 15).join('\n'));
await b.close();
