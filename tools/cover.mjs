// 开发用：渲染封面背景图 assets/cover.jpg（从场景里拍一张黄昏 / 夜色下的庄园全景）。
// node cover.mjs [x y z yaw pitch time]
import { launch, sleep } from './cdp.mjs';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
const [x = -3, y = 0, z = 27, yaw = 0.06, pitch = 0.16, time = 'dusk', out = '../assets/cover.jpg'] = process.argv.slice(2);
const b = await launch({ port: 9970, width: 1920, height: 1080 });
await b.goto('http://localhost:8090/?q=high');
await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready');
await b.ev("document.querySelector('#loader').style.display='none'; document.querySelector('#hud').style.display='none'; true");
await b.ev(`__tour.setTime('${time}'); __tour.teleport(${x},${y},${z},${yaw},${pitch}); __tour.player.eye = 1.9; __tour.player.apply(); true`);
await sleep(2500);
const tmp = fileURLToPath(new URL('./_cover.png', import.meta.url));
await b.shot(tmp);
await sharp(tmp).jpeg({ quality: 82, progressive: true, mozjpeg: true }).toFile(fileURLToPath(new URL(out, import.meta.url)));
(await import('node:fs')).unlinkSync(tmp);
console.log('done', b.errors.slice(0, 3));
await b.close();
