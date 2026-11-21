// 手机端自测：竖屏（390×844，触屏）→ 页面应转成横屏；用真实触摸事件推摇杆、拖视角、点按查看；再转成横屏 844×390。
// node mobile.mjs <输出目录>
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
const [out = 'out-mobile'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await launch({ port: 9500 + Math.floor(Math.random() * 300), width: 390, height: 844 });
await b.resize(390, 844, true);
await b.goto('http://localhost:8090/?q=low');
await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready');
const fails = [];
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) fails.push(msg); };
let st = await b.ev(`({ rot: document.documentElement.classList.contains('rot'), w: innerWidth, h: innerHeight, cw: document.querySelector('#view').width, ch: document.querySelector('#view').height, touch: document.body.classList.contains('touch') })`);
console.log(JSON.stringify(st));
check(st.touch, '识别为触屏');
check(st.rot, '竖屏时页面转成横屏');
check(st.cw > st.ch, `画布按横屏渲染 (${st.cw}×${st.ch})`);
await b.shot(`${out}/1-cover-portrait.jpg`);
await b.ev("document.querySelector('#enter').click(); true"); await sleep(600);
await b.shot(`${out}/2-intro-portrait.jpg`);
await b.ev("document.querySelector('#begin').click(); true"); await sleep(1200);
await b.shot(`${out}/3-game-portrait.jpg`);
// 屏幕坐标 ← 页面坐标：sx = innerWidth - ly, sy = lx
const S = (lx, ly) => ({ x: 390 - ly, y: lx });
const touch = async (type, pts) => b.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i })) });
const p0 = await b.ev('({x: __tour.player.pos.x, z: __tour.player.pos.z, yaw: __tour.player.yaw})');
// 摇杆：页面左下 (110, 300) 往“上”推 70px，按住 1.5 秒
const a = S(110, 300), a2 = S(110, 230);
await touch('touchStart', [{ ...a, id: 1 }]); await sleep(100);
for (let k = 1; k <= 5; k++) { await touch('touchMove', [{ x: a.x + (a2.x - a.x) * k / 5, y: a.y + (a2.y - a.y) * k / 5, id: 1 }]); await sleep(30); }
const stickOn = await b.ev(`(() => { const s = document.querySelector('#stick'); const r = s.getBoundingClientRect(); return { on: s.classList.contains('on'), left: s.style.left, top: s.style.top }; })()`);
await sleep(1500);
await b.shot(`${out}/4-joystick.jpg`);
await touch('touchEnd', []); await sleep(300);
const p1 = await b.ev('({x: __tour.player.pos.x, z: __tour.player.pos.z, yaw: __tour.player.yaw})');
const moved = Math.hypot(p1.x - p0.x, p1.z - p0.z);
const fwd = -(Math.sin(p0.yaw) * (p1.x - p0.x) + Math.cos(p0.yaw) * (p1.z - p0.z)); // 朝向方向上的位移
console.log('摇杆', JSON.stringify(stickOn), 'moved', moved.toFixed(2), 'forward', fwd.toFixed(2));
check(stickOn.on && stickOn.left === '110px' && stickOn.top === '300px', '摇杆出现在手指按下的页面位置');
check(moved > 0.8 && fwd > 0.7, '往上推摇杆 = 向前走');
// 视角：页面右半边往左拖 120px → yaw 变化
const yaw0 = await b.ev('__tour.player.yaw');
const c = S(600, 200), c2 = S(480, 200);
await touch('touchStart', [{ ...c, id: 2 }]);
for (let k = 1; k <= 6; k++) { await touch('touchMove', [{ x: c.x + (c2.x - c.x) * k / 6, y: c.y + (c2.y - c.y) * k / 6, id: 2 }]); await sleep(30); }
await touch('touchEnd', []); await sleep(200);
const yaw1 = await b.ev('__tour.player.yaw');
const pitch1 = await b.ev('__tour.player.pitch');
console.log('yaw', yaw0.toFixed(3), '→', yaw1.toFixed(3), 'pitch', pitch1.toFixed(3));
check(Math.abs(yaw1 - yaw0) > 0.3 && Math.abs(pitch1) < 0.15, '横向拖动只转水平视角（坐标没转错）');
// 点按查看：站到画架前，点屏幕中心
await b.ev('__tour.teleport(2.85, 0.9, -13.0, 0, 0.1)'); await sleep(800);
const mid = S(844 / 2, 390 / 2);
await touch('touchStart', [{ ...mid, id: 3 }]); await sleep(60); await touch('touchEnd', []); await sleep(800);
const panel = await b.ev(`document.querySelector('#panel').classList.contains('open')`);
await b.shot(`${out}/5-tap-panel.jpg`);
check(panel, '点按画面中间的银器柜能打开介绍');
await b.ev(`document.querySelector('#panel-close')?.click(); true`); await sleep(400);
// 参观随身册：用手指点右上角第二排“愿望来信”（页面坐标换成屏幕坐标）
const tapEl = async (sel, id) => {
  const r = await b.ev(`(() => { const e = document.querySelector('${sel}'); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await touch('touchStart', [{ ...r, id }]); await sleep(60); await touch('touchEnd', []); await sleep(80);
  return r;
};
await tapEl('[data-cp=wish]', 4); await sleep(3500);
check(await b.ev('__tour.companion.isOpen && __tour.companion.tab === "wish"'), '触屏点“愿望来信”打开随身册');
check(await b.ev('!__tour.player.enabled'), '随身册打开时参观暂停');
await b.ev("document.querySelector('.wr-river').scrollIntoView({block:'center'}); true"); await sleep(1500);
// 手指按住一只纸船的标签：船应停下
const tag = await b.ev(`(() => { const t = [...document.querySelectorAll('.wr-tag')].filter(x => !x.hidden).map(x => x.getBoundingClientRect()).filter(r => r.width && r.top > 40 && r.bottom < innerHeight - 40 && r.left > 40 && r.right < innerWidth - 40)[0]; return t ? { x: t.left + t.width / 2, y: t.top + t.height / 2 } : null; })()`);
if (tag) {
  await touch('touchStart', [{ ...tag, id: 5 }]); await sleep(1800);
  check(await b.ev('__tour.companion.river.boats.some(x => x.held && x.speed < 0.1)'), '手指按住纸船，它会停下');
  await b.shot(`${out}/7-wish-river.jpg`);
  await touch('touchEnd', []); await sleep(300);
} else console.log('     （画面里没有完整的纸船标签，跳过按住测试）');
await tapEl('.cp-tab:nth-child(1)', 6); await sleep(1500);
await b.shot(`${out}/8-handbook.jpg`);
await tapEl('.cp-close', 7); await sleep(600);
check(await b.ev('!__tour.companion.isOpen && __tour.player.enabled'), '点“关闭”回到参观');
// 横过来
await b.resize(844, 390, true); await sleep(1200);
st = await b.ev(`({ rot: document.documentElement.classList.contains('rot'), cw: document.querySelector('#view').width, ch: document.querySelector('#view').height })`);
console.log(JSON.stringify(st));
check(!st.rot && st.cw > st.ch, '真横屏时不再转页面');
await b.shot(`${out}/6-landscape.jpg`);
if (b.errors.length) console.log('页面报错:\n' + [...new Set(b.errors)].slice(0, 15).join('\n'));
console.log(fails.length ? `\n${fails.length} 项没过` : '\n手机端全部通过');
await b.close();
process.exit(fails.length ? 1 : 0);
