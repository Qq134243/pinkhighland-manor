// 自测：模拟真人走路（逐帧调用玩家更新，朝着路点转向前进），检查能否从院子走进大厅、
// 走上螺旋楼梯到二楼和三楼，以及墙、栏杆、楼梯井、喷泉是否挡得住（不穿模、不掉落）。
import { launch, sleep } from './cdp.mjs';
const b = await launch({ port: 9800 + Math.floor(Math.random() * 100), width: 640, height: 360 });
await b.goto('http://localhost:8090/?q=low');
await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready');
await b.ev(`(() => {
  const T = window.__tour, P = T.player;
  P.enabled = true;
  window.walkTo = (x, z, maxSteps = 2400, run = false) => {
    let stuck = 0, last = null;
    for (let i = 0; i < maxSteps; i++) {
      const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.25) return { ok: true, x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2), steps: i };
      P.tyaw = P.yaw = Math.atan2(-dx, -dz); P.input.f = 1; P.input.s = 0; P.input.run = run;
      P.update(1 / 60);
      if (last && Math.hypot(P.pos.x - last[0], P.pos.z - last[1]) < 0.002) stuck++; else stuck = 0;
      last = [P.pos.x, P.pos.z];
      if (stuck > 90) break;
    }
    P.input.f = 0;
    return { ok: false, x: +P.pos.x.toFixed(2), y: +P.pos.y.toFixed(2), z: +P.pos.z.toFixed(2) };
  };
  window.helix = (u0, u1, r = 2.55) => { // 沿螺旋楼梯走：u 为相对起点的角度
    const out = []; const H = { cx: 18, cz: -8, a0: Math.PI };
    for (let u = u0; u <= u1 + 1e-6; u += 0.25) out.push(walkTo(H.cx + r * Math.cos(H.a0 + u), H.cz + r * Math.sin(H.a0 + u), 600));
    return out[out.length - 1];
  };
  return true;
})()`);
const run = async (label, js) => { const r = await b.ev(js); console.log(label.padEnd(34), JSON.stringify(r)); return r; };
await run('起点', `__tour.teleport(-1.5,0,21,0,0), ({y: __tour.player.pos.y})`);
await run('走到台阶前', `walkTo(0, 6)`);
await run('上台阶到门口', `walkTo(0, 0.6)`);
await run('穿过大门进大厅', `walkTo(0, -3)`);
await run('大厅里绕开圆桌走到拱门', `(walkTo(3, -6), walkTo(9, -8))`);
await run('穿过拱门进楼梯厅', `walkTo(13.2, -8)`);
await run('走到楼梯起步（北侧）', `walkTo(15.6, -8.4)`);
await run('沿螺旋楼梯上到二楼', `helix(0.3, 6.25)`);
await run('从二楼出口走出', `(walkTo(14.0, -8.0), walkTo(13.0, -8))`);
await run('进二楼画廊', `walkTo(8, -6)`);
await run('二楼：回到楼梯', `(walkTo(13.2, -8), walkTo(15.6, -8.3))`);
await run('沿第二圈上到三楼', `helix(6.55, 12.55)`);
await run('从三楼出口走出', `(walkTo(14.0, -7.9), walkTo(13.0, -7.9))`);
await run('进三楼书房', `walkTo(8, -5)`);
await run('三楼：走进玻璃制表室', `(walkTo(1.1, -8.5), walkTo(1.1, -12.0), walkTo(8.6, -12.6))`);
await run('楼梯厅：走到地下室楼梯口', `(__tour.teleport(16,0.9,-1.8,0,0), walkTo(22.9, -3), walkTo(22.9, -12.8), walkTo(22.9, -14.45))`);
await run('沿石阶下到地下室', `walkTo(13.4, -14.45)`);
await run('穿过拱门进工坊', `(walkTo(12.4, -14.45), walkTo(10, -13.6))`);
await run('工坊里走到主工作台前', `(walkTo(9.8, -8), walkTo(9.6, -3.5), walkTo(-9.3, -3.5), walkTo(-9.3, -6.1))`);
await run('从工坊走回一楼', `(walkTo(10, -13.6), walkTo(12.4, -14.45), walkTo(22.6, -14.45), walkTo(22.9, -12.6))`);
console.log('— 阻挡测试（ok 应为 false，并停在障碍前）');
await run('一楼：往西墙撞', `(__tour.teleport(-18,0.9,-8,0,0), walkTo(-25, -8))`);
await run('一楼：往壁炉撞', `(__tour.teleport(-5,0.9,-10,0,0), walkTo(-5, -16))`);
await run('一楼：撞书柜', `(__tour.teleport(9,0.9,-13,0,0), walkTo(13, -13))`);
await run('一楼：撞窗（南墙）', `(__tour.teleport(-9,0.9,-3,0,0), walkTo(-9, 2))`);
await run('二楼：从平台往楼梯井里走', `(__tour.teleport(18,7.5,-2.6,0,0), walkTo(18, -8))`);
await run('三楼：从平台往楼梯井里走', `(__tour.teleport(18,14.1,-13.5,0,0), walkTo(18, -8))`);
await run('一楼：从中井往楼梯底下钻', `(__tour.teleport(18,0.9,-8.0,0,0), walkTo(18, -13))`);
await run('楼梯上：往外翻栏杆', `(__tour.teleport(18,0.9,-8,0,0), __tour.teleport(15.6,0.9,-8.4,0,0), helix(0.3, 3.0), walkTo(26, -8))`);
await run('院子：撞喷泉', `(__tour.teleport(-7,0,22,0,0), walkTo(-7, 14))`);
await run('院子：撞女神像', `(__tour.teleport(8.6,0,9,0,0), walkTo(8.6, 4.6))`);
await run('院子：往外墙走', `(__tour.teleport(10,0,6,0,0), walkTo(10, -3))`);
await run('二楼：穿玻璃展柜', `(__tour.teleport(7.6,7.5,-5.5,0,0), walkTo(7.6, -10))`);
await run('三楼：穿玻璃隔断', `(__tour.teleport(5,14.1,-8,0,0), walkTo(5, -13))`);
await run('一楼：从侧面掉进地下室楼梯口', `(__tour.teleport(14,0.9,-12.0,0,0), walkTo(14, -15))`);
await run('地下室：撞石墩', `(__tour.teleport(-4.6,-5.1,-8,0,0), walkTo(-7.0, -10.47))`);
await run('地下室：撞主工作台', `(__tour.teleport(-9.4,-5.1,-5.8,0,0), walkTo(-9.4, -10))`);
await run('地下室：撞南墙机器', `(__tour.teleport(-11,-5.1,-4,0,0), walkTo(-11, 0))`);
// 第八轮添置的陈设
await run('一楼：撞三角钢琴', `(__tour.teleport(9,0.9,-1.6,0,0), walkTo(9, -8))`);
await run('一楼：撞瓷器柜', `(__tour.teleport(-12.55,0.9,-12.5,0,0), walkTo(-12.55, -15.4))`);
await run('一楼：撞国际象棋桌', `(__tour.teleport(-10.6,0.9,-7,0,0), walkTo(-10.6, -2))`);
await run('二楼：撞帆船模型桌', `(__tour.teleport(-9.7,7.5,-5.5,0,0), walkTo(-9.7, -10))`);
await run('三楼：撞台球桌', `(__tour.teleport(5.6,14.1,-2.4,0,0), walkTo(5.6, -8))`);
await run('三楼：撞珍奇柜', `(__tour.teleport(-1,14.1,-7.5,0,0), walkTo(-1, -10.2))`);
await run('楼梯厅：撞落地钟', `(__tour.teleport(14,0.9,-11.6,0,0), walkTo(12, -11.6))`);
if (b.errors.length) console.log('页面报错:\n' + [...new Set(b.errors)].slice(0, 10).join('\n'));
await b.close();
