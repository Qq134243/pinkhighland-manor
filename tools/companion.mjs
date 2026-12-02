// 自测：参观随身册（藏馆手册 / AI 管家 / 纪念卡 / 愿望来信）。node companion.mjs <输出目录> [w h]
// 愿望投递不会真的寄出：测试里把云数据库的 insert 换成假的，只检查页面流程。
import { launch, sleep } from './cdp.mjs';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] || 'out'; mkdirSync(out, { recursive: true });
const W = Number(process.argv[3] || 1280), H = Number(process.argv[4] || 800);
const b = await launch({ port: 9700 + Math.floor(Math.random() * 100), width: W, height: H });
await b.goto('http://localhost:8090/?q=high');
await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready');
await b.ev("document.querySelector('#enter').click(); document.querySelector('#begin').click(); true");
await sleep(800);
const ok = (name, cond, extra = '') => console.log((cond ? 'ok   ' : 'FAIL ') + name + (extra ? ' — ' + extra : ''));
// 1 手册
await b.ev("document.querySelector('[data-cp=story]').click(); true"); await sleep(1500);
ok('随身册打开', await b.ev("document.querySelector('#companion').classList.contains('open')"));
ok('参观已暂停', await b.ev('!__tour.player.enabled'));
const n = await b.ev("document.querySelectorAll('.cp-index-list [data-key]').length");
ok('手册藏品数', n > 30, n + ' 件');
const book = await b.ev("__tour.companion.collection().map(e=>({k:e.key,t:e.type,z:e.zone,kind:e.kind,img:!!e.img,s:!!e.scene}))");
console.log('     手册：', book.length, '件 —', book.filter(x=>x.t==='work').length, '件作品照片,', book.filter(x=>x.t==='art').length, '幅藏画,', book.filter(x=>x.t==='object').length, '件 3D：', book.filter(x=>x.t==='object').map(x=>x.k).join(' '));
ok('手册里没有工坊 / 工具 / 说明牌 / 家徽', !book.some(x => x.z==='b1' || x.t==='intro' || /^crest/.test(x.k)));
ok('3D 只留古董和藏品', book.filter(x=>x.t==='object').every(x=>/antique|mechanical/i.test(x.kind)));
ok('每件都有影像', book.every(x=>x.img||x.s));
const all = await b.ev("__tour.companion.entries().filter(e=>e.type==='work'||e.type==='art').filter(e=>!/^crest/.test(e.key)).length");
ok('有图片的作品与藏画全部保留', book.filter(x=>x.t!=='object').length === all, all + ' 件');
// 每张图：能加载，并且整张显示在框里
const bad = [];
for (const x of book.filter(x=>x.img)) {
  await b.ev(`document.querySelector('.cp-index-list [data-key="${x.k}"]').click(); true`); await sleep(350);
  const r = await b.ev(`new Promise(res=>{const i=document.querySelector('.cp-media img'); const f=()=>{const a=i.getBoundingClientRect(),m=document.querySelector('.cp-media').getBoundingClientRect(),v=document.querySelector('.cp-stage').getBoundingClientRect(); res({w:i.naturalWidth,h:i.naturalHeight,rw:a.width,rh:a.height,inside:a.left>=m.left-1&&a.right<=m.right+1&&a.top>=m.top-1&&a.bottom<=m.bottom+1&&a.top>=v.top-1&&a.bottom<=v.bottom+1})}; i.complete?f():(i.onload=f,i.onerror=()=>res({w:0}))})`);
  if (!r.w || !r.inside || Math.abs(r.rw / r.rh - r.w / r.h) > 0.02) bad.push(x.k + JSON.stringify(r));
}
ok('图片都能加载、按原比例完整显示（不用滚动就能看全）', !bad.length, bad.slice(0, 3).join(' '));
await b.ev("[...document.querySelectorAll('.cp-index-list [data-key]')].find(x=>x.dataset.key.startsWith('X-'))?.click(); true"); await sleep(1500);
ok('3D 观看画布', await b.ev("!!document.querySelector('.cp-media .cp-gl')"));
await b.shot(`${out}/1-handbook.jpg`);
await b.ev("[...document.querySelectorAll('.cp-index-list [data-key]')].find(x=>x.dataset.key==='obj-dream').click(); true"); await sleep(900);
await b.shot(`${out}/1b-handbook-work.jpg`);
// 2 管家（本地没有令牌 → 离线讲解）
await b.ev("[...document.querySelectorAll('.cp-tab')][1].click(); true"); await sleep(800);
await b.ev("{const s=document.querySelector('.cp-v-chat select'); s.value='X-A03'; s.dispatchEvent(new Event('change'));} true");
await b.ev("{const t=document.querySelector('.cp-v-chat textarea'); t.value='Is it an antique?'; document.querySelector('.cp-v-chat form').requestSubmit();} true"); await sleep(1500);
const a1 = await b.ev("[...document.querySelectorAll('.cp-log .cp-butler p')].pop().textContent");
ok('管家回答（古董）', /chalice|gilt|curator/i.test(a1), a1.slice(0, 60));
await sleep(2800);
await b.ev("{const t=document.querySelector('.cp-v-chat textarea'); t.value='Which floor is the billiard table on?'; document.querySelector('.cp-v-chat form').requestSubmit();} true"); await sleep(1500);
const a2 = await b.ev("[...document.querySelectorAll('.cp-log .cp-butler p')].pop().textContent");
ok('管家回答（位置）', /second floor|Library/i.test(a2), a2.slice(0, 60));
await sleep(2800);
await b.ev("{const t=document.querySelector('.cp-v-chat textarea'); t.value='What is the weather like tomorrow?'; document.querySelector('.cp-v-chat form').requestSubmit();} true"); await sleep(1200);
const a3 = await b.ev("[...document.querySelectorAll('.cp-log .cp-butler p')].pop().textContent");
ok('管家拒答无关问题', /beyond what I can/i.test(a3));
await b.shot(`${out}/2-butler.jpg`);
// 3 纪念卡
await b.ev("[...document.querySelectorAll('.cp-tab')][2].click(); true"); await sleep(2500);
await b.ev("{const i=document.querySelector('.cp-v-keepsake input'); i.value='Test Visitor'; i.dispatchEvent(new Event('input'));} true"); await sleep(800);
ok('纪念卡已绘制', await b.ev('__tour.companion.ready === true'));
await b.shot(`${out}/3-card.jpg`);
await b.ev("{const c=document.querySelector('.cp-canvas'); window.__card=c.toDataURL('image/jpeg',.85);} true");
const png = await b.ev('window.__card'); const fs = await import('node:fs');
fs.writeFileSync(`${out}/3-card-full.jpg`, Buffer.from(png.split(',')[1], 'base64'));
// 3D 藏品的卡
await b.ev("{const s=document.querySelector('.cp-v-keepsake select'); s.value=[...s.options].find(o=>o.value.startsWith('X-'))?.value||s.value; s.dispatchEvent(new Event('change'));} true"); await sleep(2000);
await b.ev("window.__card=document.querySelector('.cp-canvas').toDataURL('image/jpeg',.85); true");
fs.writeFileSync(`${out}/3-card-3d.jpg`, Buffer.from((await b.ev('window.__card')).split(',')[1], 'base64'));
// 4 愿望来信
await b.ev("[...document.querySelectorAll('.cp-tab')][3].click(); true"); await sleep(4000);
await b.ev("document.querySelector('.wr-river').scrollIntoView({block:'center'}); true"); await sleep(1500);
await b.shot(`${out}/4-river.jpg`);
const st = await b.ev("document.querySelector('.wr-pub').textContent"); console.log('     公开愿望：', st);
// 停住一只船
const pos = await b.ev("(()=>{const t=[...document.querySelectorAll('.wr-tag')].filter(x=>!x.hidden).map(x=>x.getBoundingClientRect()).filter(r=>r.left>100&&r.right<innerWidth-100)[0]; return t?[t.left+t.width/2,t.top+t.height/2]:null})()");
if (pos) {
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos[0], y: pos[1] }); await sleep(2500);
  ok('悬停后纸船停下', await b.ev("__tour.companion.river.boats.some(x=>x.held && x.speed<0.05)"));
  await b.shot(`${out}/4b-river-hold.jpg`);
  await b.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 5, y: 5 });
}
// 假投递
await b.ev("__tour.companion._cloud={database:{from:()=>({insert:async()=>({error:null}),select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[]})})}}; true");
await b.ev("document.querySelector('.wr-invite button').click(); true"); await sleep(600);
await b.ev("{const t=document.querySelector('.wr-form textarea'); t.value='(test) I wish to float a paper boat on the manor river.'; document.querySelector('.wr-form form').requestSubmit();} true"); await sleep(1500);
ok('愿望寄出后上船', await b.ev("__tour.companion.river.boats.some(x=>x.letter && /\(test\)/.test(x.letter.content))"));
ok('寄出成功提示', await b.ev("!document.querySelector('.wr-done').hidden"));
// 关闭
await b.ev("document.querySelector('.cp-close').click(); true"); await sleep(500);
ok('关闭后恢复参观', await b.ev("!document.querySelector('#companion').classList.contains('open') && __tour.player.enabled"));
// 介绍面板里的按钮
await b.ev('__tour.teleport(7.35, 0.9, -2.6, 0, -0.25)'); await sleep(800); // 三角钢琴：陈设，不在手册里
await b.ev("document.querySelector('#panel').classList.contains('open') || __tour.inspect(); true"); await sleep(800);
const pk = await b.ev("document.querySelector('#panel').classList.contains('open')");
if (pk) { ok('陈设的面板不显示“藏馆手册 / 写纪念卡”', await b.ev("document.querySelector('[data-pa=story]').hidden && document.querySelector('[data-pa=keepsake]').hidden && !document.querySelector('[data-pa=chat]').hidden")); await b.ev("document.querySelector('[data-pa=chat]').click(); true"); await sleep(800); ok('面板 → 问管家', await b.ev("__tour.companion.isOpen && __tour.companion.tab==='chat'")); await b.ev("__tour.companion.close(); true"); }
else console.log('     （没对准藏品，跳过面板按钮测试）');
if (b.errors.length) console.log('页面报错:\n' + [...new Set(b.errors)].slice(0, 12).join('\n'));
else console.log('页面无报错');
await b.close();
