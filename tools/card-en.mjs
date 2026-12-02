// 生成英文纪念卡版式 assets/brand/card-v2-en.jpg（需要：在项目根目录起一个静态服务器 python3 -m http.server 8091）
import { launch } from './cdp.mjs';
import { writeFileSync } from 'node:fs';
const PATCHES = [
  [146, 246, 528, 302],   // 粉红高地事务所
  [146, 306, 432, 340],   // 梦想走向现实的地方
  [512, 383, 676, 420],   // 观展手记（标题栏）
  [70, 705, 142, 722],    // 由核心向外
  [965, 821, 996, 838],   // 回响
  [292, 1196, 410, 1228], // 观展手记（下方）
  [986, 1202, 1130, 1228],// 每个愿望的房间
];
const GOLD = '#e8c791', PALE = '#f0dfc4', DIM = 'rgba(214,190,150,.85)';
const TEXTS = [
  { text: 'THE OFFICE OF WISHES', x: 150, y: 288, font: '600 29px "Cinzel"', color: PALE, spacing: '2px', shadow: 'rgba(0,0,0,.6)' },
  { text: 'where dreams step into the real world', x: 152, y: 333, font: 'italic 400 27px "Cormorant Garamond"', color: PALE, spacing: '1px', shadow: 'rgba(0,0,0,.6)' },
  { text: 'FIELD NOTES', x: 594, y: 411, font: '600 26px "Cinzel"', color: GOLD, align: 'center', spacing: '4px' },
  { text: 'from the core out', x: 74, y: 718, font: '400 11px "Cinzel"', color: DIM, spacing: '1px' },
  { text: 'ripples', x: 968, y: 834, font: '400 11px "Cinzel"', color: DIM, spacing: '1px' },
  { text: 'Field Notes', x: 296, y: 1221, font: '600 23px "Cormorant Garamond"', color: GOLD, spacing: '0.5px' },
  { text: 'A Room for Every Wish', x: 1056, y: 1220, font: '600 17px "Cormorant Garamond"', color: '#3a2412', align: 'center', max: 140 },
];
const b = await launch({ port: 9970, width: 1200, height: 1600 });
await b.goto('http://localhost:8091/tools/card-en.html');
await b.waitFor('typeof window.build === "function"', 20000);
const url = await b.ev(`window.build(${JSON.stringify(PATCHES)}, ${JSON.stringify(TEXTS)})`);
writeFileSync(new URL('../assets/brand/card-v2-en.jpg', import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
console.log('wrote assets/brand/card-v2-en.jpg', b.errors.length ? b.errors : '');
await b.close();
