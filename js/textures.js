// 程序生成的材质贴图（Canvas 画出来，不需要下载）：石墙、卵石、地毯、拼花地板、壁纸、护墙板、
// 大理石、铅条玻璃、楼梯红毯、屋顶石板、树篱等。全部按“米”换算 repeat，墙地面不会拉伸。
import * as THREE from 'three';

let RNG = 1234567;
export const rand = () => ((RNG = (RNG * 16807) % 2147483647) / 2147483647);
const rr = (a, b) => a + (b - a) * rand();
const PI = Math.PI;
let MAX_ANISO = 4;
export function setAniso(n) { MAX_ANISO = n; }

function canvas(w, h = w) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, { repeat = [1, 1], srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = MAX_ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// 细颗粒噪点（轻微），让平面不那么“塑料”
function grain(g, w, h, amt = 14, seed = 0) {
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const n = (rand() - 0.5) * amt;
    p[i] += n; p[i + 1] += n; p[i + 2] += n;
  }
  g.putImageData(d, 0, 0);
}
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

const cache = new Map();
const once = (key, fn) => { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); };

// 外墙石材（英国乔治时代大宅常用的巴斯石 / 波特兰石）：返回 { map, bump }。一张图 = 4m × 4m
//   tone 0 = 蜂蜜色巴斯石琢石（细灰缝、整齐砌层）；1 = 深一号（勒脚、烟囱）；2 = 一楼“带状粗面石”（只有横向深槽，摄政时期典型做法）
export function stoneAshlar(tone = 0) {
  return once('ashlar3_' + tone, () => {
    RNG = 4242 + tone * 977;
    const S = 1024, [c, g] = canvas(S), [cb, gb] = canvas(S);
    const rows = 9, rh = S / rows, rustic = tone === 2;
    const baseL = tone === 1 ? 50 : 66;
    g.fillStyle = hsl(40, 24, baseL - 8); g.fillRect(0, 0, S, S);
    gb.fillStyle = '#383838'; gb.fillRect(0, 0, S, S);
    for (let r = 0; r < rows; r++) {
      // 这一排石块的分界（首尾相接、可无缝平铺）
      const cuts = []; let x = rand() * 200;
      while (x < S + 260) { cuts.push(x); x += rustic ? rr(300, 520) : rr(230, 400); }
      const y0 = r * rh;
      for (let i = 0; i < cuts.length - 1; i++) {
        const a = cuts[i], b = Math.min(cuts[i + 1], a + S);
        for (const off of [0, -S]) {
          const xa = a + off, xb = b + off; if (xb < 0 || xa > S) continue;
          const L = baseL + rr(-3.5, 3), hue = rr(36, 44), sat = rr(22, 32);
          const jv = rustic ? 1 : 1.5, jh = rustic ? 9 : 1.5;
          g.fillStyle = hsl(hue, sat, L); g.fillRect(xa + jv, y0 + jh, xb - xa - jv * 2, rh - jh * 2);
          // 石面：细小的气孔、贝壳碎屑、淡淡的色斑
          for (let k = 0; k < 40; k++) { g.fillStyle = hsl(hue + rr(-5, 5), sat, L + rr(-7, 6), 0.16); g.beginPath(); g.ellipse(rr(xa, xb), y0 + rr(0, rh), rr(4, 30), rr(2, 10), rr(0, 3), 0, 6.3); g.fill(); }
          for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(60,45,30,${rr(0.08, 0.2)})`; g.fillRect(rr(xa, xb), y0 + rr(2, rh - 2), rr(1, 2.5), rr(1, 2)); }
          const bv = rr(196, 222) | 0; gb.fillStyle = `rgb(${bv},${bv},${bv})`; gb.fillRect(xa + jv + 1, y0 + jh + 1, xb - xa - jv * 2 - 2, rh - jh * 2 - 2);
          if (rustic) {
            // 横槽的斜面：上沿受光、下沿背光
            const gt = g.createLinearGradient(0, y0, 0, y0 + 14); gt.addColorStop(0, 'rgba(40,28,16,0.55)'); gt.addColorStop(1, 'rgba(40,28,16,0)'); g.fillStyle = gt; g.fillRect(xa, y0, xb - xa, 14);
            const gl = g.createLinearGradient(0, y0 + rh - 16, 0, y0 + rh); gl.addColorStop(0, 'rgba(255,240,215,0)'); gl.addColorStop(1, 'rgba(255,240,215,0.28)'); g.fillStyle = gl; g.fillRect(xa, y0 + rh - 16, xb - xa, 16);
            const bt = gb.createLinearGradient(0, y0, 0, y0 + 12); bt.addColorStop(0, '#202020'); bt.addColorStop(1, `rgb(${bv},${bv},${bv})`); gb.fillStyle = bt; gb.fillRect(xa, y0, xb - xa, 12);
            const bl = gb.createLinearGradient(0, y0 + rh - 12, 0, y0 + rh); bl.addColorStop(0, `rgb(${bv},${bv},${bv})`); bl.addColorStop(1, '#202020'); gb.fillStyle = bl; gb.fillRect(xa, y0 + rh - 12, xb - xa, 12);
          }
        }
      }
    }
    // 雨水沿墙留下的竖向淡痕（很淡，让墙面不像新砌的）
    for (let k = 0; k < 26; k++) { const x = rr(0, S), w = rr(8, 40), gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, 'rgba(70,58,44,0)'); gr.addColorStop(rr(0.3, 0.7), `rgba(70,58,44,${rr(0.03, 0.07)})`); gr.addColorStop(1, 'rgba(70,58,44,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, S); }
    grain(g, S, S, 9); grain(gb, S, S, 24);
    const map = tex(c), bump = tex(cb, { srgb: false });
    return { map, bump, metersPerTile: 4 };
  });
}

// 庭院卵石（扇形排列感的圆角小石）一张 = 3m
export function cobbles() {
  return once('cobbles', () => {
    const S = 1024, [c, g] = canvas(S), [cb, gb] = canvas(S);
    g.fillStyle = '#2b2622'; g.fillRect(0, 0, S, S); gb.fillStyle = '#000'; gb.fillRect(0, 0, S, S);
    const n = 22, cs = S / n;
    for (let j = 0; j < n + 1; j++) for (let i = 0; i < n + 1; i++) {
      const off = (j % 2) * cs * 0.5;
      const x = i * cs + off + rr(-4, 4), y = j * cs + rr(-4, 4);
      const w = cs * rr(0.78, 0.92), h = cs * rr(0.74, 0.9);
      const L = rr(26, 44);
      for (const [gg, col] of [[g, hsl(rr(20, 40), rr(6, 14), L)], [gb, `hsl(0,0%,${rr(55, 85)}%)`]]) {
        gg.fillStyle = col; gg.beginPath();
        if (gg.roundRect) gg.roundRect(x - w / 2, y - h / 2, w, h, w * 0.35); else gg.rect(x - w / 2, y - h / 2, w, h);
        gg.fill();
      }
      g.fillStyle = 'rgba(255,235,200,0.08)'; g.beginPath(); g.ellipse(x - w * 0.12, y - h * 0.15, w * 0.3, h * 0.2, 0, 0, 6.3); g.fill();
      // 也画到对侧边缘，保证无缝
      if (i === 0 || j === 0) { /* 交错已覆盖 */ }
    }
    grain(g, S, S, 16);
    return { map: tex(c), bump: tex(cb, { srgb: false }), metersPerTile: 3 };
  });
}

// 大厅地毯：灰褐底 + 浅色花卉暗纹。一张 = 2.4m
export function carpetDamask(base = '#6e5d52', motif = 'rgba(214,196,178,0.32)') {
  return once('damask' + base, () => {
    const S = 512, [c, g] = canvas(S);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    const flower = (cx, cy, s) => {
      g.save(); g.translate(cx, cy); g.fillStyle = motif; g.strokeStyle = motif; g.lineWidth = 3;
      for (let k = 0; k < 8; k++) {
        g.rotate(Math.PI / 4); g.beginPath(); g.ellipse(0, s * 0.42, s * 0.14, s * 0.32, 0, 0, 6.3); g.fill();
      }
      g.beginPath(); g.arc(0, 0, s * 0.16, 0, 6.3); g.fillStyle = 'rgba(120,96,84,0.6)'; g.fill();
      for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, s * 0.8); g.quadraticCurveTo(s * 0.5, s * 1.0, s * 0.3, s * 1.3); g.stroke(); }
      g.restore();
    };
    for (const [x, y] of [[0, 0], [S, 0], [0, S], [S, S], [S / 2, S / 2]]) flower(x, y, 90);
    for (const [x, y] of [[S / 2, 0], [0, S / 2], [S, S / 2], [S / 2, S]]) flower(x, y, 44);
    grain(g, S, S, 22);
    return { map: tex(c), metersPerTile: 2.4 };
  });
}

// 波斯地毯（整张贴一块地毯，不平铺）：多重边框 + 满地小花纹 + 中央花瓣徽章 + 四角
export function persianRug(seed = 0, pal = 0, aspect = 1.5) {
  return once('rug3_' + seed + '_' + pal + '_' + aspect.toFixed(1), () => {
    RNG = 1000 + seed * 7919;
    const W = 1024, H = Math.round(Math.max(300, Math.min(1024, W / aspect))), [c, g] = canvas(W, H);
    // 古董色（茜草红、靛蓝、象牙、驼色），饱和度比新地毯低，才像传世旧毯
    const P = [
      { field: '#7a2a22', border: '#1f2a3d', line: '#d6c49c', a: '#b07a40', b: '#40595b', dark: '#2a1512', light: '#e4d4ae' },
      { field: '#1e2940', border: '#6e2c24', line: '#d6c6a0', a: '#a8743e', b: '#7a3428', dark: '#10161f', light: '#e2d4b2' },
      { field: '#8a3a26', border: '#283a30', line: '#dccaa0', a: '#4a6670', b: '#c0904a', dark: '#3a1a10', light: '#ecdcba' },
    ][pal % 3];
    const rect = (m, col) => { g.fillStyle = col; g.fillRect(m, m, W - 2 * m, H - 2 * m); };
    const flower = (x, y, r, c1, c2, n = 8) => { g.fillStyle = c1; for (let k = 0; k < n; k++) { const a = k / n * PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.42, r * 0.22, a, 0, 6.3); g.fill(); } g.fillStyle = c2; g.beginPath(); g.arc(x, y, r * 0.3, 0, 6.3); g.fill(); };
    const leafA = (x, y, l, w, a, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, l * 0.5, w, a, 0, 6.3); g.fill(); };
    // ── 边框：多道细护边 + 主边（连续花卉藤）
    g.fillStyle = P.dark; g.fillRect(0, 0, W, H);
    const F0 = 18; // 两端留给流苏和织边
    const stripes = [[F0 + 2, P.border], [F0 + 6, P.line], [F0 + 9, P.dark], [F0 + 12, P.b]];
    for (const [m, col] of stripes) rect(m, col);
    // 小护边：交互的小三角（reciprocal）
    const gm = F0 + 12, gw = 12;
    g.fillStyle = P.a;
    for (let x = gm; x < W - gm; x += 10) { g.beginPath(); g.moveTo(x, gm); g.lineTo(x + 5, gm + gw); g.lineTo(x + 10, gm); g.fill(); g.beginPath(); g.moveTo(x, H - gm); g.lineTo(x + 5, H - gm - gw); g.lineTo(x + 10, H - gm); g.fill(); }
    for (let y = gm; y < H - gm; y += 10) { g.beginPath(); g.moveTo(gm, y); g.lineTo(gm + gw, y + 5); g.lineTo(gm, y + 10); g.fill(); g.beginPath(); g.moveTo(W - gm, y); g.lineTo(W - gm - gw, y + 5); g.lineTo(W - gm, y + 10); g.fill(); }
    const bm = gm + gw, bw = 54;
    rect(bm, P.line); rect(bm + 2, P.border);
    // 主边：波浪藤 + 交替的大小花头 + 叶
    const mid = bm + 2 + bw / 2;
    const vine = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.floor(L / 36), nx = -(y1 - y0) / L, ny = (x1 - x0) / L; g.strokeStyle = P.light; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= n * 6; i++) { const t = i / (n * 6), o = Math.sin(t * n * PI) * 10; const x = x0 + (x1 - x0) * t + nx * o, y = y0 + (y1 - y0) * t + ny * o; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, side = i % 2 ? 1 : -1; const fx = x + nx * side * 10, fy = y + ny * side * 10; if (i % 2) flower(fx, fy, 12, P.a, P.light, 8); else flower(fx, fy, 9, P.field, P.line, 6); leafA(fx, fy, 14, 3, Math.atan2(ny, nx) * side + 0.6, P.b); leafA(fx, fy, 14, 3, Math.atan2(ny, nx) * side - 0.6 + PI, P.b); } };
    vine(mid, mid, W - mid, mid); vine(mid, H - mid, W - mid, H - mid); vine(mid, mid, mid, H - mid); vine(W - mid, mid, W - mid, H - mid);
    for (const [x, y] of [[mid, mid], [W - mid, mid], [mid, H - mid], [W - mid, H - mid]]) flower(x, y, 16, P.a, P.light, 10);
    const fm = bm + 2 + bw;
    rect(fm, P.line); rect(fm + 2, P.dark); rect(fm + 5, P.b); rect(fm + 7, P.field);
    const f0 = fm + 7;
    // ── 满地赫拉特纹（herati）：小菱形 + 四片弯叶 + 小花，密而低对比
    g.save(); g.beginPath(); g.rect(f0, f0, W - 2 * f0, H - 2 * f0); g.clip();
    const sp = 26;
    g.globalAlpha = 0.78;
    for (let j = 0, y = f0 + sp / 2; y < H; y += sp, j++) for (let x = f0 + (j % 2 ? sp : sp / 2); x < W; x += sp) {
      g.fillStyle = P.b; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.fill();
      for (let k = 0; k < 4; k++) leafA(x, y, 11, 2.2, PI / 4 + k * PI / 2, P.a);
      g.fillStyle = P.light; g.beginPath(); g.arc(x, y, 1.6, 0, 6.3); g.fill();
      if ((j + Math.round(x / sp)) % 3 === 0) flower(x + sp / 2, y, 4.5, P.line, P.dark, 6);
    }
    g.globalAlpha = 1;
    g.restore();
    // ── 中央徽章：多层花瓣轮廓，内部填细花
    const cx = W / 2, cy = H / 2, ms = Math.min(1, (H - 2 * f0) / 420), sx = H < 500 ? 1.45 : 1;
    const lobed = (rx, ry, lobes, amp, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * PI * 2; const k = 1 + amp * Math.cos(a * lobes); const x = cx + Math.cos(a) * rx * ms * sx * k, y = cy + Math.sin(a) * ry * ms * k; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.fill(); };
    lobed(210, 136, 14, 0.06, P.line); lobed(204, 131, 14, 0.06, P.dark); lobed(198, 126, 14, 0.06, P.border);
    // 徽章内的细花环
    for (let ring = 0; ring < 2; ring++) { const n = 22 - ring * 6, rx = (168 - ring * 40) * ms * sx, ry = (106 - ring * 26) * ms; for (let k = 0; k < n; k++) { const a = k / n * PI * 2; flower(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, (7 - ring) * ms, ring ? P.a : P.light, P.dark, 6); } }
    lobed(110, 70, 8, 0.12, P.line); lobed(104, 66, 8, 0.12, P.field);
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; leafA(cx, cy, 70 * ms * (Math.abs(Math.cos(a)) * (sx - 1) + 1), 6 * ms, a, P.a); }
    lobed(40, 26, 6, 0.15, P.light); flower(cx, cy, 20 * ms, P.b, P.a, 8);
    // 两端吊坠
    if (H >= 500) for (const sy of [-1, 1]) { g.fillStyle = P.line; g.beginPath(); g.moveTo(cx - 22, cy + sy * 126 * ms); g.lineTo(cx, cy + sy * 180 * ms); g.lineTo(cx + 22, cy + sy * 126 * ms); g.fill(); flower(cx, cy + sy * 152 * ms, 9, P.border, P.light, 6); }
    // ── 四角：四分之一徽章
    g.save(); g.beginPath(); g.rect(f0, f0, W - 2 * f0, H - 2 * f0); g.clip();
    for (const [x, y] of [[f0, f0], [W - f0, f0], [f0, H - f0], [W - f0, H - f0]]) {
      const cs = ms;
      for (const [rx, ry, col] of [[126, 88, P.line], [121, 84, P.border], [80, 56, P.dark]]) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx * cs * sx, ry * cs, 0, 0, 6.3); g.fill(); }
      for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2; flower(x + Math.cos(a) * 100 * cs * sx, y + Math.sin(a) * 70 * cs, 6 * cs, P.light, P.a, 6); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; flower(x + Math.cos(a) * 45 * cs * sx, y + Math.sin(a) * 32 * cs, 6 * cs, P.a, P.light, 6); }
    }
    g.restore();
    // 手工染色的“色带”（abrash）：沿织造方向一段段深浅不一
    for (let x = 0; x < W;) { const w = rr(20, 90); g.fillStyle = rand() < 0.5 ? `rgba(0,0,0,${rr(0.03, 0.09)})` : `rgba(255,235,205,${rr(0.02, 0.06)})`; g.fillRect(x, 0, w, H); x += w; }
    // 绒面颗粒 + 走得多的地方略磨旧
    grain(g, W, H, 26);
    for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(255,240,220,${rr(0.02, 0.05)})`; g.beginPath(); g.ellipse(rr(0, W), rr(0, H), rr(30, 120), rr(20, 70), rr(0, 3), 0, 6.3); g.fill(); }
    // 两端：一条素色织边 + 流苏（透明缝隙，材质用 alphaTest）
    const FR = 18;
    for (const x0 of [0, W - FR]) {
      g.clearRect(x0, 0, FR, H);
      g.fillStyle = '#e6dcc6';
      for (let y = 2; y < H; y += 5) { const L = FR - rr(0, 6); g.fillRect(x0 === 0 ? FR - L : x0, y, L, 2.4); }
    }
    for (const x0 of [FR, W - FR - 8]) { g.fillStyle = P.light; g.fillRect(x0, 0, 8, H); g.fillStyle = 'rgba(0,0,0,0.15)'; for (let y = 0; y < H; y += 4) g.fillRect(x0, y, 8, 1); }
    const [cb, gb] = canvas(W, H); gb.fillStyle = '#808080'; gb.fillRect(0, 0, W, H); grain(gb, W, H, 70);
    const t = tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    const bump = tex(cb, { srgb: false }); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(3, 3);
    return { map: t, bump };
  });
}

// 人字拼木地板（胡桃 / 橡木，打蜡）。一张 = 2m。返回 { map, bump }
export function parquet() {
  return once('parquet2', () => {
    RNG = 777;
    const S = 1024, [c, g] = canvas(S), [cb, gb] = canvas(S);
    g.fillStyle = '#3e2618'; g.fillRect(0, 0, S, S); gb.fillStyle = '#222'; gb.fillRect(0, 0, S, S);
    const pw = 64, pl = 256;
    for (let k = -8; k < 24; k++) for (let j = -8; j < 24; j++) {
      for (const dir of [0, 1]) {
        const ox = k * pw * 2 + j * pw, oy = j * pw + (dir ? pw : 0);
        if (ox < -300 || ox > S + 300 || oy < -300 || oy > S + 300) continue;
        const L = rr(29, 33), hue = rr(24, 29), sat = rr(36, 44), bw = pl * 0.7, bh = pw * 0.7;
        for (const [gg, isB] of [[g, false], [gb, true]]) {
          gg.save(); gg.translate(ox, oy); gg.rotate(dir ? -Math.PI / 4 : Math.PI / 4);
          if (isB) { gg.fillStyle = '#d6d6d6'; gg.fillRect(0, 0, bw, bh); gg.strokeStyle = '#303030'; gg.lineWidth = 2.5; gg.strokeRect(0, 0, bw, bh); gg.restore(); continue; }
          const gr = gg.createLinearGradient(0, 0, bw, 0); gr.addColorStop(0, hsl(hue, sat, L - 2)); gr.addColorStop(0.5, hsl(hue + 2, sat, L + 2)); gr.addColorStop(1, hsl(hue, sat, L - 1));
          gg.fillStyle = gr; gg.fillRect(0, 0, bw, bh);
          // 木纹：细长的弦切纹 + 偶尔的“火焰纹”
          for (let q = 0; q < 9; q++) { gg.strokeStyle = hsl(hue, sat - 5, L - rr(4, 10), rr(0.25, 0.5)); gg.lineWidth = rr(0.6, 1.8); gg.beginPath(); const yy = rr(2, bh - 2); gg.moveTo(0, yy); gg.bezierCurveTo(bw * 0.3, yy + rr(-5, 5), bw * 0.6, yy + rr(-5, 5), bw, yy + rr(-4, 4)); gg.stroke(); }
          if (rand() < 0.3) { gg.strokeStyle = hsl(hue, sat, L - 8, 0.35); gg.lineWidth = 1; for (let q = 0; q < 4; q++) { gg.beginPath(); gg.ellipse(rr(30, bw - 30), bh / 2, rr(20, 40) + q * 5, 6 + q * 3, 0, 0, 6.3); gg.stroke(); } }
          gg.strokeStyle = 'rgba(20,10,4,0.4)'; gg.lineWidth = 1.2; gg.strokeRect(0, 0, bw, bh);
          gg.restore();
        }
      }
    }
    grain(g, S, S, 8);
    return { map: tex(c), bump: tex(cb, { srgb: false }), metersPerTile: 2 };
  });
}

// 深色壁纸（深褐底暗纹）。一张 = 1.2m
export function wallpaper(base = '#3e2e26', motif = 'rgba(120,92,70,0.22)') {
  return once('wp' + base, () => {
    const S = 512, [c, g] = canvas(S);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    g.fillStyle = motif;
    const lily = (x, y, s) => { g.save(); g.translate(x, y);
      g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.5, -s * 0.2, 0, s * 0.6); g.quadraticCurveTo(-s * 0.5, -s * 0.2, 0, -s); g.fill();
      g.beginPath(); g.ellipse(-s * 0.5, s * 0.2, s * 0.35, s * 0.15, 0.6, 0, 6.3); g.fill();
      g.beginPath(); g.ellipse(s * 0.5, s * 0.2, s * 0.35, s * 0.15, -0.6, 0, 6.3); g.fill(); g.restore(); };
    for (const [x, y] of [[S / 4, S / 4], [S * 3 / 4, S * 3 / 4]]) lily(x, y, 80);
    for (const [x, y] of [[S * 3 / 4, S / 4], [S / 4, S * 3 / 4]]) lily(x, y, 34);
    grain(g, S, S, 10);
    return { map: tex(c), metersPerTile: 1.2 };
  });
}

// 墙裙 / 护墙板：胡桃木框格。一张 = 宽 1.5m × 高 1.2m（护墙板专用，不在竖向平铺）
export function wainscot(tone = 0) {
  return once('wain' + tone, () => {
    const W = 512, H = 410, [c, g] = canvas(W, H);
    const base = tone ? '#4a2d1b' : '#3b2418';
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 140; k++) { g.strokeStyle = `rgba(${rr(60, 90)},${rr(36, 50)},${rr(20, 30)},0.25)`; g.beginPath(); const x = rr(0, W); g.moveTo(x, 0); g.bezierCurveTo(x + rr(-8, 8), H / 3, x + rr(-8, 8), H * 2 / 3, x + rr(-6, 6), H); g.stroke(); }
    const m = 40;
    g.strokeStyle = 'rgba(20,10,4,0.7)'; g.lineWidth = 6; g.strokeRect(m, m, W - 2 * m, H - 2 * m);
    g.strokeStyle = 'rgba(190,140,90,0.35)'; g.lineWidth = 3; g.strokeRect(m + 6, m + 6, W - 2 * m - 12, H - 2 * m - 12);
    g.fillStyle = 'rgba(255,220,170,0.06)'; g.fillRect(m + 10, m + 10, W - 2 * m - 20, H - 2 * m - 20);
    grain(g, W, H, 10);
    return { map: tex(c), w: 1.5, h: 1.2 };
  });
}

// 整面胡桃木墙板（三楼书房），一张 = 1.6m × 2.4m
export function woodPanels() {
  return once('woodpanels', () => {
    const W = 512, H = 768, [c, g] = canvas(W, H);
    g.fillStyle = '#3a2216'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 220; k++) { g.strokeStyle = `rgba(${rr(70, 100)},${rr(40, 56)},${rr(22, 32)},0.22)`; g.beginPath(); const x = rr(0, W); g.moveTo(x, 0); g.bezierCurveTo(x + rr(-10, 10), H / 3, x + rr(-10, 10), H * 2 / 3, x + rr(-6, 6), H); g.stroke(); }
    const panel = (x, y, w, h) => {
      g.strokeStyle = 'rgba(15,8,3,0.75)'; g.lineWidth = 7; g.strokeRect(x, y, w, h);
      g.strokeStyle = 'rgba(200,150,100,0.25)'; g.lineWidth = 3; g.strokeRect(x + 8, y + 8, w - 16, h - 16);
      g.fillStyle = 'rgba(255,215,160,0.05)'; g.fillRect(x + 12, y + 12, w - 24, h - 24);
    };
    panel(40, 50, W - 80, H * 0.55); panel(40, H * 0.55 + 90, W - 80, H * 0.45 - 140);
    grain(g, W, H, 10);
    return { map: tex(c), w: 1.6, h: 2.4 };
  });
}

// 石膏 / 天花（暖白带轻微斑驳）。一张 = 3m
export function plaster(base = '#e9dcc4') {
  return once('plaster' + base, () => {
    const S = 256, [c, g] = canvas(S);
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(150,120,80,${rr(0.02, 0.05)})`; g.beginPath(); g.arc(rr(0, S), rr(0, S), rr(6, 30), 0, 6.3); g.fill(); }
    grain(g, S, S, 8);
    return { map: tex(c), metersPerTile: 3 };
  });
}

// 大理石：dark=黑金纹（展台）/ 否则白色雕像级大理石（拱门套、壁炉、柱子）。一张 = 1.5m
export function marble(dark = false) {
  return once('marble2' + dark, () => {
    RNG = dark ? 515 : 313;
    const S = 512, [c, g] = canvas(S);
    g.fillStyle = dark ? '#1a1714' : '#e6dfd2'; g.fillRect(0, 0, S, S);
    g.filter = 'blur(16px)';
    for (let k = 0; k < 30; k++) { g.fillStyle = dark ? `rgba(70,60,50,${rr(0.08, 0.2)})` : `rgba(160,150,138,${rr(0.05, 0.14)})`; g.beginPath(); g.ellipse(rr(0, S), rr(0, S), rr(30, 120), rr(10, 50), rr(0, 3), 0, 6.3); g.fill(); }
    const vein = (lw, a, blur) => {
      g.filter = `blur(${blur}px)`;
      g.strokeStyle = dark ? `rgba(220,200,170,${a})` : `rgba(96,90,84,${a})`; g.lineWidth = lw; g.beginPath();
      let x = rr(-60, S), y = rr(-60, 0), ang = rr(0.6, 1.2); g.moveTo(x, y);
      for (let s2 = 0; s2 < 40; s2++) { ang += rr(-0.35, 0.35); x += Math.cos(ang) * 18; y += Math.sin(ang) * 18; g.lineTo(x, y); }
      g.stroke();
    };
    for (let k = 0; k < 5; k++) vein(rr(2, 4), rr(0.18, 0.32), 2.5);
    for (let k = 0; k < 12; k++) vein(rr(0.6, 1.4), rr(0.2, 0.45), 0.6);
    g.filter = 'none';
    grain(g, S, S, 5);
    return { map: tex(c), metersPerTile: 1.5 };
  });
}

// 黑白大理石棋盘地面（楼梯厅）。一张 = 2m（4×4 格）
export function checker() {
  return once('checker', () => {
    const S = 512, [c, g] = canvas(S), n = 4, cs = S / n;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      g.fillStyle = (i + j) % 2 ? '#1c1a18' : '#e1d8c8'; g.fillRect(i * cs, j * cs, cs, cs);
      for (let k = 0; k < 4; k++) { g.strokeStyle = (i + j) % 2 ? 'rgba(220,210,190,0.18)' : 'rgba(130,115,95,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(i * cs + rr(0, cs), j * cs); g.lineTo(i * cs + rr(0, cs), j * cs + cs); g.stroke(); }
    }
    g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2;
    for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * cs, 0); g.lineTo(i * cs, S); g.stroke(); g.beginPath(); g.moveTo(0, i * cs); g.lineTo(S, i * cs); g.stroke(); }
    grain(g, S, S, 6);
    return { map: tex(c), metersPerTile: 2 };
  });
}

// 楼梯踏面：两侧白石、中间红毯带金边（u 方向 = 从内圈到外圈）
export function stairTread() {
  return once('tread', () => {
    const W = 512, H = 64, [c, g] = canvas(W, H);
    g.fillStyle = '#d8cfbf'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#6e1418'; g.fillRect(W * 0.12, 0, W * 0.76, H);
    g.fillStyle = '#c9a25a'; g.fillRect(W * 0.12, 0, 6, H); g.fillRect(W * 0.88 - 6, 0, 6, H);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(W * 0.12 + 12, 0, 3, H); g.fillRect(W * 0.88 - 15, 0, 3, H);
    grain(g, W, H, 20);
    const t = tex(c); t.wrapT = THREE.RepeatWrapping;
    return { map: t };
  });
}

// 屋顶石板瓦。一张 = 3m
export function slate() {
  return once('slate', () => {
    const S = 512, [c, g] = canvas(S);
    g.fillStyle = '#1f2328'; g.fillRect(0, 0, S, S);
    const rows = 16, rh = S / rows;
    for (let r = 0; r < rows; r++) for (let x = -(r % 2) * 16; x < S; x += 32) {
      g.fillStyle = hsl(rr(205, 220), rr(6, 14), rr(16, 26)); g.fillRect(x + 1, r * rh, 30, rh - 2);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 1, r * rh + rh - 4, 30, 3);
    }
    grain(g, S, S, 10);
    return { map: tex(c), metersPerTile: 3 };
  });
}

// 树篱 / 常春藤叶面（alpha=true 时边缘透明，用于贴墙的常春藤片）
export function foliage(alpha = false) {
  return once('foliage' + alpha, () => {
    const S = 512, [c, g] = canvas(S);
    if (!alpha) { g.fillStyle = '#1d2a14'; g.fillRect(0, 0, S, S); }
    const n = alpha ? 900 : 1600;
    for (let k = 0; k < n; k++) {
      const x = rr(0, S), y = alpha ? S - Math.pow(rand(), 0.7) * S : rr(0, S);
      if (alpha) { const dx = (x - S / 2) / (S / 2), dy = (y - S) / S; if (dx * dx * 1.3 + dy * dy > 0.95 + rand() * 0.1) continue; }
      g.fillStyle = hsl(rr(80, 110), rr(30, 50), rr(12, 32));
      g.beginPath(); g.ellipse(x, y, rr(5, 12), rr(3, 7), rr(0, 3.14), 0, 6.3); g.fill();
    }
    if (!alpha) grain(g, S, S, 10);
    const t = tex(c);
    return { map: t, metersPerTile: 1.5 };
  });
}

// 乔治时代推拉窗的小方格玻璃：细窗格条 + 手工吹制玻璃的轻微波纹。一张 = 一格玻璃
export function leadedGlass(fill = 'rgba(190,210,220,0.10)') {
  return once('sash' + fill, () => {
    RNG = 202;
    const S = 256, [c, g] = canvas(S);
    g.clearRect(0, 0, S, S); g.fillStyle = fill; g.fillRect(0, 0, S, S);
    for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(255,255,255,${rr(0.02, 0.05)})`; g.beginPath(); g.ellipse(rr(30, S - 30), rr(30, S - 30), rr(30, 80), rr(10, 30), rr(0, 3), 0, 6.3); g.fill(); }
    g.fillStyle = 'rgba(22,18,15,0.96)'; g.fillRect(0, 0, S, 9); g.fillRect(0, 0, 9, S);
    g.fillStyle = 'rgba(120,100,80,0.5)'; g.fillRect(0, 9, S, 2); g.fillRect(9, 0, 2, S);
    const t = tex(c);
    return { map: t, metersPerTile: 0.5 };
  });
}

// 暖色发光的圆形渐变（光晕、地面光池、软阴影都用它）
export function radial(kind = 'glow') {
  return once('radial' + kind, () => {
    const S = 128, [c, g] = canvas(S);
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    if (kind === 'shadow') { gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// 竖向渐变（光束）
export function shaftTex() {
  return once('shaft', () => {
    const W = 64, H = 256, [c, g] = canvas(W, H);
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const gx = g.createLinearGradient(0, 0, W, 0);
    gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.3, 'rgba(0,0,0,0)'); gx.addColorStop(0.7, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, W, H);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// 远景树林剪影（一圈，横向平铺）
export function treeline() {
  return once('treeline', () => {
    const W = 2048, H = 256, [c, g] = canvas(W, H);
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#05080a';
    for (let x = -40; x < W + 40; x += rr(18, 40)) {
      const h = rr(90, 230), w = rr(40, 110);
      g.beginPath(); g.ellipse(x, H - h * 0.55, w * 0.5, h * 0.55, 0, 0, 6.3); g.fill();
      if (rand() < 0.2) { g.beginPath(); g.moveTo(x - 18, H); g.lineTo(x, H - h - 40); g.lineTo(x + 18, H); g.fill(); }
    }
    g.fillRect(0, H - 40, W, 40);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    return t;
  });
}

// 钟面（罗马数字）
export function clockFace() {
  return once('clock', () => {
    const S = 512, [c, g] = canvas(S);
    g.fillStyle = '#efe6d2'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, 6.3); g.fill();
    g.strokeStyle = '#2a2018'; g.lineWidth = 6; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 30, 0, 6.3); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 90, 0, 6.3); g.stroke();
    g.fillStyle = '#2a2018'; g.font = 'bold 46px "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const R = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; g.fillText(R[k], S / 2 + Math.sin(a) * (S / 2 - 62), S / 2 - Math.cos(a) * (S / 2 - 62)); }
    for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2, r1 = S / 2 - 30, r2 = r1 - (k % 5 ? 8 : 16); g.lineWidth = k % 5 ? 2 : 4; g.beginPath(); g.moveTo(S / 2 + Math.sin(a) * r1, S / 2 - Math.cos(a) * r1); g.lineTo(S / 2 + Math.sin(a) * r2, S / 2 - Math.cos(a) * r2); g.stroke(); }
    g.font = 'italic 22px "Times New Roman", serif'; g.fillText('PinkHighland', S / 2, S / 2 + 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAX_ANISO;
    return t;
  });
}

// 书脊（书堆、书架补充用）
export function bookSpines() {
  return once('spines', () => {
    const W = 512, H = 128, [c, g] = canvas(W, H);
    let x = 0;
    while (x < W) {
      const w = rr(10, 26);
      g.fillStyle = hsl([0, 20, 30, 140, 210, 350][Math.floor(rand() * 6)], rr(25, 50), rr(16, 34)); g.fillRect(x, 0, w, H);
      g.fillStyle = 'rgba(210,170,90,0.6)'; g.fillRect(x + 2, 14, w - 4, 3); g.fillRect(x + 2, H - 20, w - 4, 3);
      x += w + 1;
    }
    return { map: tex(c) };
  });
}

// 地下室石板地面（大块不规则石板）。一张 = 4m
export function flagstones() {
  return once('flag', () => {
    const S = 1024, [c, g] = canvas(S), [cb, gb] = canvas(S);
    g.fillStyle = '#3a3530'; g.fillRect(0, 0, S, S); gb.fillStyle = '#000'; gb.fillRect(0, 0, S, S);
    const rows = 4, rh = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -120;
      while (x < S) {
        const w = rr(180, 320), L = rr(44, 60);
        for (const [gg, col] of [[g, hsl(rr(28, 40), rr(5, 12), L)], [gb, `hsl(0,0%,${rr(60, 85)}%)`]]) { gg.fillStyle = col; gg.fillRect(x + 4, r * rh + 4, w - 8, rh - 8); }
        for (let k = 0; k < 30; k++) { g.fillStyle = hsl(rr(25, 40), 8, L + rr(-8, 6), 0.25); g.beginPath(); g.ellipse(x + rr(0, w), r * rh + rr(0, rh), rr(6, 40), rr(4, 20), rr(0, 3), 0, 6.3); g.fill(); }
        g.fillStyle = 'rgba(255,240,220,0.06)'; g.fillRect(x + 4, r * rh + 4, w - 8, 6);
        x += w;
      }
    }
    grain(g, S, S, 16);
    return { map: tex(c), bump: tex(cb, { srgb: false }), metersPerTile: 4 };
  });
}
// 树皮（木墩）
export function bark() {
  return once('bark', () => {
    const W = 256, H = 256, [c, g] = canvas(W, H);
    g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 160; k++) { g.strokeStyle = `rgba(${rr(20, 70)},${rr(14, 46)},${rr(8, 28)},0.7)`; g.lineWidth = rr(1, 4); const x = rr(0, W); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rr(-8, 8), H / 3, x + rr(-8, 8), H * 2 / 3, x + rr(-6, 6), H); g.stroke(); }
    return { map: tex(c) };
  });
}

// 丝绸锦缎墙布（英国乔治 / 摄政时期大宅的同色暗花锦缎）：
//   底子是哑光的“反面缎”，花纹是有光泽的“正面缎”——颜色只差一点，主要靠光泽区分，所以另给一张粗糙度贴图。
//   纹样：中轴对称的石榴 / 棕榈叶 + 茛苕卷草，半错位排列，外加细藤卵形格。一张 = 宽 0.53m × 高 0.8m（真实锦缎的花回尺寸）
export function damask(ground = '#1f3326', satin = '#355440') {
  return once('damask3' + ground + satin, () => {
    RNG = 909;
    const W = 512, H = 768;
    const [cm, m] = canvas(W, H);
    m.fillStyle = '#fff'; m.strokeStyle = '#fff'; m.lineCap = 'round';
    const leaf = (x, y, len, wid, ang) => { m.save(); m.translate(x, y); m.rotate(ang); m.beginPath(); m.moveTo(0, 0); m.bezierCurveTo(wid, len * 0.3, wid * 0.55, len * 0.78, 0, len); m.bezierCurveTo(-wid * 0.55, len * 0.78, -wid, len * 0.3, 0, 0); m.fill(); m.restore(); };
    const arc = (x, y, r, a0, a1, lw, ccw = false) => { m.lineWidth = lw; m.beginPath(); m.arc(x, y, r, a0, a1, ccw); m.stroke(); };
    const main = (cx, cy, s) => {
      for (const sx of [1, -1]) {
        m.save(); m.translate(cx, cy); m.scale(sx, 1);
        // 顶部扇形棕榈叶
        for (let i = 0; i < 5; i++) leaf(0, -s * 0.28, -s * (0.62 - i * 0.07), s * (0.07 + 0.012 * i), 0.12 + i * 0.3);
        // 茛苕卷草（C 形卷 + 内卷 + 沿卷的叶片）
        arc(s * 0.36, s * 0.05, s * 0.24, -PI * 0.95, PI * 0.55, s * 0.055);
        arc(s * 0.43, s * 0.14, s * 0.09, PI * 0.55, -PI * 1.1, s * 0.035, true);
        leaf(s * 0.58, -s * 0.12, s * 0.42, s * 0.11, -2.4);
        leaf(s * 0.6, s * 0.22, s * 0.46, s * 0.1, -0.5);
        leaf(s * 0.3, s * 0.32, s * 0.4, s * 0.09, 0.35);
        leaf(s * 0.16, -s * 0.5, s * 0.3, s * 0.06, -2.7);
        m.beginPath(); m.arc(s * 0.27, -s * 0.92, s * 0.05, 0, 6.3); m.fill();
        m.beginPath(); m.arc(s * 0.74, -s * 0.36, s * 0.04, 0, 6.3); m.fill();
        m.restore();
      }
      // 中央石榴（实心椭圆，镂出籽粒）+ 底部垂叶
      m.beginPath(); m.ellipse(cx, cy - s * 0.02, s * 0.17, s * 0.26, 0, 0, 6.3); m.fill();
      leaf(cx, cy + s * 0.2, s * 0.5, s * 0.1, 0);
      m.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 14; k++) { const a = k / 14 * PI * 2; m.beginPath(); m.ellipse(cx + Math.cos(a) * s * 0.09, cy - s * 0.02 + Math.sin(a) * s * 0.15, s * 0.022, s * 0.03, a, 0, 6.3); m.fill(); }
      m.lineWidth = s * 0.018; m.beginPath(); m.ellipse(cx, cy - s * 0.02, s * 0.14, s * 0.22, 0, 0, 6.3); m.stroke();
      m.globalCompositeOperation = 'source-over';
    };
    const sprig = (cx, cy, s) => {
      for (const sx of [1, -1]) { m.save(); m.translate(cx, cy); m.scale(sx, 1); leaf(0, 0, -s, s * 0.22, 0.5); leaf(0, 0, s * 0.8, s * 0.2, -0.6); leaf(0, 0, -s * 0.7, s * 0.16, 1.5); m.restore(); }
      leaf(cx, cy, -s * 1.1, s * 0.2, 0); m.beginPath(); m.arc(cx, cy, s * 0.14, 0, 6.3); m.fill();
    };
    // 细藤卵形格
    const ogee = (ox, oy, sx) => { m.save(); m.translate(ox, oy); m.scale(sx, 1); m.lineWidth = 5; m.beginPath(); m.moveTo(0, 0); m.bezierCurveTo(W * 0.3, H * 0.1, W * 0.12, H * 0.4, W * 0.5, H * 0.5); m.bezierCurveTo(W * 0.88, H * 0.6, W * 0.7, H * 0.9, W, H); m.stroke(); m.restore(); };
    for (const oy of [-H, 0, H]) { ogee(0, oy, 1); ogee(W, oy, -1); }
    main(W / 2, H * 0.27, 175);
    for (const [x, y] of [[0, H * 0.77], [W, H * 0.77], [0, -H * 0.23], [W, -H * 0.23], [0, H * 1.77], [W, H * 1.77]]) sprig(x, y, 70);
    // 上色：底子 + 织纹，花纹用缎面色
    const [c, g] = canvas(W, H);
    g.fillStyle = ground; g.fillRect(0, 0, W, H);
    for (let x = 0; x < W; x += 2) { g.fillStyle = `rgba(0,0,0,${0.03 + 0.03 * ((x / 2) % 2)})`; g.fillRect(x, 0, 1, H); }
    const [cc, gc] = canvas(W, H);
    gc.fillStyle = satin; gc.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 2) { gc.fillStyle = 'rgba(255,255,255,0.035)'; gc.fillRect(0, y, W, 1); }
    gc.globalCompositeOperation = 'destination-in'; gc.drawImage(cm, 0, 0);
    g.drawImage(cc, 0, 0);
    grain(g, W, H, 6);
    // 粗糙度：底子 0.8，缎面花纹 0.36
    const [cr, gr] = canvas(W, H);
    gr.fillStyle = 'rgb(205,205,205)'; gr.fillRect(0, 0, W, H);
    const [ck, gk] = canvas(W, H); gk.fillStyle = 'rgb(92,92,92)'; gk.fillRect(0, 0, W, H); gk.globalCompositeOperation = 'destination-in'; gk.drawImage(cm, 0, 0);
    gr.drawImage(ck, 0, 0);
    return { map: tex(c), rough: tex(cr, { srgb: false }), w: 0.53, h: 0.8 };
  });
}
// 凹槽柱身（壁柱）：白色雕像级大理石 + 竖向凹槽阴影。一张 = 宽 0.42m × 高 1m
export function fluted() {
  return once('fluted2', () => {
    const W = 128, H = 256, [c, g] = canvas(W, H);
    g.drawImage(marble(false).map.image, 0, 0, 512, 512, 0, 0, W, H);
    const n = 7, fw = W / n;
    for (let i = 0; i < n; i++) { const gr = g.createLinearGradient(i * fw, 0, (i + 1) * fw, 0); gr.addColorStop(0, 'rgba(40,30,20,0.26)'); gr.addColorStop(0.35, 'rgba(40,30,20,0.05)'); gr.addColorStop(0.7, 'rgba(255,250,240,0.16)'); gr.addColorStop(1, 'rgba(40,30,20,0.2)'); g.fillStyle = gr; g.fillRect(i * fw + 2, 0, fw - 4, H); }
    grain(g, W, H, 4);
    return { map: tex(c) };
  });
}

// 大厅地面：波特兰石大方砖（0.9m）+ 四角黑色比利时大理石小菱块（cabochon）——乔治时代门厅的经典铺法。
// 一张 = 1.8m（2×2 块）。返回 { map, bump }
export function marbleFloor(dark = false) {
  return once('mfloor' + (dark ? 'D' : ''), () => {
    RNG = 99;
    const S = 1024, [c, g] = canvas(S), [cb, gb] = canvas(S), h = S / 2;
    gb.fillStyle = '#d0d0d0'; gb.fillRect(0, 0, S, S);
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const L = dark ? rr(7, 10) : rr(80, 85), x0 = i * h, y0 = j * h;
      g.save(); g.beginPath(); g.rect(x0, y0, h, h); g.clip();
      g.fillStyle = dark ? hsl(30, 8, L) : hsl(40, 16, L); g.fillRect(x0, y0, h, h);
      g.filter = 'blur(18px)';
      for (let k = 0; k < 16; k++) { g.fillStyle = dark ? hsl(rr(20, 40), 10, L + rr(-3, 5), 0.35) : hsl(rr(32, 42), 14, L + rr(-10, 4), 0.3); g.beginPath(); g.ellipse(x0 + rr(0, h), y0 + rr(0, h), rr(40, 160), rr(20, 60), rr(0, 3), 0, 6.3); g.fill(); }
      g.filter = 'blur(0.7px)';
      // 黑色大理石（内罗玛奎纳式）：细白筋络更多、更亮
      const nv = dark ? 7 : 3;
      for (let v = 0; v < nv; v++) { g.strokeStyle = dark ? `rgba(222,214,200,${rr(0.18, 0.5)})` : `rgba(110,100,88,${rr(0.15, 0.3)})`; g.lineWidth = rr(0.6, dark ? 2.2 : 1.6); g.beginPath(); let x = x0 + rr(0, h), y = y0, a = rr(1.2, 1.9); g.moveTo(x, y); for (let q = 0; q < 30; q++) { a += rr(-0.4, 0.4); x += Math.cos(a) * 20; y += Math.sin(a) * 20; g.lineTo(x, y); if (dark && rand() < 0.08) { g.moveTo(x, y); } } g.stroke(); }
      g.filter = 'none';
      for (let k = 0; k < 260; k++) { g.fillStyle = dark ? `rgba(160,150,140,${rr(0.04, 0.14)})` : `rgba(90,80,70,${rr(0.1, 0.3)})`; g.beginPath(); g.ellipse(x0 + rr(0, h), y0 + rr(0, h), rr(0.6, 2.4), rr(0.5, 1.4), rr(0, 3), 0, 6.3); g.fill(); }
      g.restore();
    }
    // 灰缝（深色版是一道细铜条）
    for (const [gg, col, lw] of [[g, dark ? 'rgba(150,112,60,0.75)' : 'rgba(70,60,50,0.6)', dark ? 2.2 : 1.6], [gb, '#404040', 3]]) { gg.strokeStyle = col; gg.lineWidth = lw; for (const t of [0, h, S]) { gg.beginPath(); gg.moveTo(t, 0); gg.lineTo(t, S); gg.stroke(); gg.beginPath(); gg.moveTo(0, t); gg.lineTo(S, t); gg.stroke(); } }
    // 小菱块：浅色版黑菱；深色版是暗红锡耶纳大理石菱块 + 铜边
    const d = 62;
    for (const x of [0, h, S]) for (const y of [0, h, S]) {
      for (const [gg, isB] of [[g, false], [gb, true]]) {
        gg.beginPath(); gg.moveTo(x, y - d); gg.lineTo(x + d, y); gg.lineTo(x, y + d); gg.lineTo(x - d, y); gg.closePath();
        gg.fillStyle = isB ? '#c4c4c4' : dark ? '#4a1c16' : '#171513'; gg.fill(); gg.strokeStyle = isB ? '#404040' : dark ? 'rgba(176,132,70,0.9)' : 'rgba(0,0,0,0.6)'; gg.lineWidth = dark ? 3 : 2; gg.stroke();
      }
      g.save(); g.beginPath(); g.moveTo(x, y - d); g.lineTo(x + d, y); g.lineTo(x, y + d); g.lineTo(x - d, y); g.clip();
      g.strokeStyle = dark ? 'rgba(200,150,110,0.3)' : 'rgba(210,200,185,0.3)'; g.lineWidth = 0.8; for (let v = 0; v < 2; v++) { g.beginPath(); g.moveTo(x - d + rr(0, 20), y + rr(-30, 30)); g.bezierCurveTo(x - 10, y + rr(-30, 30), x + 10, y + rr(-30, 30), x + d, y + rr(-30, 30)); g.stroke(); }
      g.restore();
    }
    grain(g, S, S, dark ? 2 : 4);
    return { map: tex(c), bump: tex(cb, { srgb: false }), metersPerTile: 1.8 };
  });
}

// 凡尔赛拼花橡木地板（英国大宅长廊常用）：方框 + 斜向交织格。一张 = 2m（2×2 块，每块 1m）。返回 { map, bump }
export function parquetVersailles() {
  return once('versailles', () => {
    RNG = 31;
    const S = 1024, P = 512, [c, g] = canvas(S), [cb, gb] = canvas(S);
    const oak = (gg, isB, x, y, w, h, ang, dk = 0) => {
      gg.save(); gg.translate(x, y); gg.rotate(ang);
      if (isB) { gg.fillStyle = '#d4d4d4'; gg.fillRect(-w / 2, -h / 2, w, h); gg.strokeStyle = '#383838'; gg.lineWidth = 2; gg.strokeRect(-w / 2, -h / 2, w, h); gg.restore(); return; }
      const L = rr(35, 42) - dk, hue = rr(27, 33), sat = rr(40, 50);
      const gr = gg.createLinearGradient(-w / 2, 0, w / 2, 0); gr.addColorStop(0, hsl(hue, sat, L - 2)); gr.addColorStop(0.5, hsl(hue + 1, sat, L + 2)); gr.addColorStop(1, hsl(hue, sat, L - 1));
      gg.fillStyle = gr; gg.fillRect(-w / 2, -h / 2, w, h);
      const n = Math.max(3, Math.round(h / 4));
      for (let q = 0; q < n; q++) { gg.strokeStyle = hsl(hue, sat - 6, L - rr(5, 11), rr(0.2, 0.45)); gg.lineWidth = rr(0.5, 1.4); gg.beginPath(); const yy = -h / 2 + rr(1, h - 1); gg.moveTo(-w / 2, yy); gg.bezierCurveTo(-w / 6, yy + rr(-3, 3), w / 6, yy + rr(-3, 3), w / 2, yy + rr(-2, 2)); gg.stroke(); }
      // 橡木的“银光纹”（径切面的小亮斑）
      for (let q = 0; q < w * h / 900; q++) { gg.fillStyle = `rgba(255,236,200,${rr(0.05, 0.12)})`; gg.fillRect(-w / 2 + rr(0, w), -h / 2 + rr(0, h), rr(3, 9), rr(0.8, 1.6)); }
      gg.strokeStyle = 'rgba(28,14,5,0.6)'; gg.lineWidth = 1.3; gg.strokeRect(-w / 2, -h / 2, w, h);
      gg.restore();
    };
    for (const [gg, isB] of [[g, false], [gb, true]]) {
      for (let pj = 0; pj < 2; pj++) for (let pi = 0; pi < 2; pi++) {
        const px = pi * P, py = pj * P, fw = 44, inner = P - 2 * fw;
        oak(gg, isB, px + P / 2, py + fw / 2, P, fw, 0); oak(gg, isB, px + P / 2, py + P - fw / 2, P, fw, 0);
        oak(gg, isB, px + fw / 2, py + P / 2, inner, fw, PI / 2); oak(gg, isB, px + P - fw / 2, py + P / 2, inner, fw, PI / 2);
        gg.save(); gg.beginPath(); gg.rect(px + fw, py + fw, inner, inner); gg.clip();
        gg.translate(px + P / 2, py + P / 2); gg.rotate(PI / 4);
        const p = 106, sw = 20, n = 4;
        for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
          const cx = i * p + p / 2, cy = j * p + p / 2, q = p - sw;
          const rot = (i + j) % 2 ? PI / 2 : 0;
          for (let t = 0; t < 3; t++) { const off = -q / 3 + t * q / 3; oak(gg, isB, cx + (rot ? off : 0), cy + (rot ? 0 : off), q, q / 3, rot); }
          oak(gg, isB, cx, j * p, q, sw, 0, 4); oak(gg, isB, i * p, cy, q, sw, PI / 2, 4);
          oak(gg, isB, i * p, j * p, sw, sw, 0, 9);
        }
        gg.restore();
      }
    }
    grain(g, S, S, 6);
    return { map: tex(c), bump: tex(cb, { srgb: false }), metersPerTile: 2 };
  });
}

// 罗伯特·亚当（Robert Adam）式天花格心：淡彩底 + 白色石膏浮雕（珠串边框、中心放射花饰、四向垂穗花环、四角扇饰）。
// 一张 = 一个藻井格（UV 0..1）。返回 { map, bump }
export function adamPanel(ground = '#cdd5c3', orn = '#f6f1e6') {
  return once('adam' + ground, () => {
    const S = 512, [c, g] = canvas(S), [cb, gb] = canvas(S), C2 = S / 2;
    g.fillStyle = ground; g.fillRect(0, 0, S, S);
    const vg = g.createRadialGradient(C2, C2, S * 0.2, C2, C2, S * 0.75); vg.addColorStop(0, 'rgba(255,255,255,0.06)'); vg.addColorStop(1, 'rgba(60,50,40,0.16)'); g.fillStyle = vg; g.fillRect(0, 0, S, S);
    gb.fillStyle = '#3a3a3a'; gb.fillRect(0, 0, S, S);
    const tear = (x, cx, cy, a, r0, r1, w) => { x.save(); x.translate(cx, cy); x.rotate(a); x.beginPath(); x.moveTo(0, -r0); x.bezierCurveTo(w, -r0 - (r1 - r0) * 0.3, w * 0.8, -r1 + 6, 0, -r1); x.bezierCurveTo(-w * 0.8, -r1 + 6, -w, -r0 - (r1 - r0) * 0.3, 0, -r0); x.fill(); x.restore(); };
    const draw = (x, col) => {
      x.fillStyle = col; x.strokeStyle = col;
      // 边框：粗线脚 + 细线 + 珠串
      x.lineWidth = 7; x.strokeRect(18, 18, S - 36, S - 36); x.lineWidth = 2; x.strokeRect(36, 36, S - 72, S - 72);
      for (let t = 44; t < S - 40; t += 13) for (const [px, py] of [[t, 27], [t, S - 27], [27, t], [S - 27, t]]) { x.beginPath(); x.arc(px, py, 3.6, 0, 6.3); x.fill(); }
      // 中心放射花饰（patera）
      x.lineWidth = 6; x.beginPath(); x.arc(C2, C2, 124, 0, 6.3); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(C2, C2, 110, 0, 6.3); x.stroke();
      for (let k = 0; k < 24; k++) { const a = k / 24 * PI * 2; x.beginPath(); x.arc(C2 + Math.cos(a) * 117, C2 + Math.sin(a) * 117, 3, 0, 6.3); x.fill(); }
      for (let k = 0; k < 16; k++) tear(x, C2, C2, k / 16 * PI * 2, 30, 98, 13);
      for (let k = 0; k < 8; k++) tear(x, C2, C2, (k + 0.5) / 8 * PI * 2, 24, 60, 7);
      x.beginPath(); x.arc(C2, C2, 20, 0, 6.3); x.fill();
      // 四向垂穗花环（越往角越小）
      for (let q = 0; q < 4; q++) { const a = PI / 4 + q * PI / 2; for (let t = 0; t < 6; t++) { const r = 140 + t * 21, s2 = 10 - t; tear(x, C2 + Math.cos(a) * r, C2 + Math.sin(a) * r, a + PI / 2, 0, s2 * 2.2, s2 * 0.9); } }
      // 四角扇饰
      for (const [cx, cy, a0] of [[40, 40, 0], [S - 40, 40, PI / 2], [S - 40, S - 40, PI], [40, S - 40, PI * 1.5]]) {
        for (let k = 0; k <= 6; k++) tear(x, cx, cy, a0 + PI / 2 + k / 6 * PI / 2, 8, 46, 6);
        x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, 52, a0, a0 + PI / 2); x.stroke();
      }
    };
    draw(g, orn); draw(gb, '#e8e8e8');
    grain(g, S, S, 4);
    return { map: tex(c), bump: tex(cb, { srgb: false }) };
  });
}

// 波特兰石（外立面线脚、柱子、窗套）：比墙面巴斯石更白更细，只有很淡的云斑和贝壳碎点。一张 = 1.5m
export function portland() {
  return once('portland', () => {
    RNG = 717;
    const S = 512, [c, g] = canvas(S);
    g.fillStyle = '#e2d9c6'; g.fillRect(0, 0, S, S);
    g.filter = 'blur(14px)';
    for (let k = 0; k < 24; k++) { g.fillStyle = `rgba(${rr(150, 190) | 0},${rr(140, 175) | 0},${rr(120, 150) | 0},${rr(0.06, 0.14)})`; g.beginPath(); g.ellipse(rr(0, S), rr(0, S), rr(30, 110), rr(15, 50), rr(0, 3), 0, 6.3); g.fill(); }
    g.filter = 'none';
    for (let k = 0; k < 500; k++) { g.fillStyle = `rgba(90,78,62,${rr(0.08, 0.22)})`; g.fillRect(rr(0, S), rr(0, S), rr(0.8, 2), rr(0.6, 1.6)); }
    grain(g, S, S, 7);
    return { map: tex(c), metersPerTile: 1.5 };
  });
}

// 桃花心木（抛光、带火焰纹），一张 = 1m。返回 { map }
export function mahogany(tone = 0) {
  return once('mahog' + tone, () => {
    RNG = 57 + tone;
    const S = 512, [c, g] = canvas(S);
    const base = tone === 1 ? [16, 50, 13] : tone === 2 ? [22, 30, 9] : [14, 56, 20];
    g.fillStyle = hsl(base[0], base[1], base[2]); g.fillRect(0, 0, S, S);
    // 直纹
    for (let k = 0; k < 260; k++) { g.strokeStyle = hsl(base[0] + rr(-4, 4), base[1], base[2] + rr(-6, 9), rr(0.1, 0.35)); g.lineWidth = rr(0.5, 2.5); g.beginPath(); const x = rr(0, S); g.moveTo(x, 0); g.bezierCurveTo(x + rr(-14, 14), S / 3, x + rr(-14, 14), S * 2 / 3, x + rr(-8, 8), S); g.stroke(); }
    // 火焰纹（亮暗相间的人字形光泽）
    g.globalCompositeOperation = 'soft-light';
    for (let k = 0; k < 18; k++) { const y = rr(0, S), x = rr(0, S), w = rr(80, 200); const gr = g.createLinearGradient(x - w, y, x + w, y); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, `rgba(255,190,140,${rr(0.15, 0.35)})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w, y + 40); g.quadraticCurveTo(x, y - 60, x + w, y + 40); g.lineTo(x + w, y + 70); g.quadraticCurveTo(x, y - 30, x - w, y + 70); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    grain(g, S, S, 6);
    return { map: tex(c) };
  });
}

// 佛兰德式“绿叶挂毯”：深蓝绿底、大卷叶、远树与鸟，四周花果边框；横向细织纹。返回 { map, bump }
export function tapestry() {
  return once('tapestry', () => {
    RNG = 811;
    const W = 1024, H = 768, [c, g] = canvas(W, H), [cb, gb] = canvas(W, H);
    const B = 70;
    // 远景：天空、远山、树
    const sky = g.createLinearGradient(0, B, 0, H * 0.55); sky.addColorStop(0, '#8a9a86'); sky.addColorStop(1, '#5f7258'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#4c6046'; g.beginPath(); g.moveTo(B, H * 0.5); for (let x = B; x <= W - B; x += 30) g.lineTo(x, H * 0.46 + Math.sin(x * 0.012) * 18 + rr(-6, 6)); g.lineTo(W - B, H); g.lineTo(B, H); g.fill();
    for (let k = 0; k < 9; k++) { const x = rr(B + 40, W - B - 40), y = H * 0.44 + rr(-20, 20), r = rr(30, 60); g.fillStyle = hsl(rr(90, 110), 22, rr(24, 32)); g.beginPath(); g.ellipse(x, y - r * 0.6, r * 0.75, r, 0, 0, 6.3); g.fill(); g.fillStyle = '#3a2c20'; g.fillRect(x - 3, y, 6, r * 0.6); }
    // 城堡剪影
    g.fillStyle = '#6c7a68'; g.fillRect(W * 0.62, H * 0.33, 70, 60); g.fillRect(W * 0.62 - 12, H * 0.29, 20, 80); g.fillRect(W * 0.62 + 64, H * 0.27, 20, 90);
    // 前景大卷叶（茛苕叶）
    const leaf = (x, y, s, a, hue) => {
      g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s);
      g.fillStyle = hsl(hue, 30, 26); g.beginPath(); g.moveTo(0, 0);
      g.bezierCurveTo(40, -30, 90, -50, 150, -20); g.bezierCurveTo(120, -10, 135, 10, 110, 20); g.bezierCurveTo(100, 5, 80, 30, 60, 20); g.bezierCurveTo(50, 35, 30, 20, 0, 0); g.fill();
      g.strokeStyle = hsl(hue, 30, 44, 0.8); g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(70, -22, 140, -18); g.stroke();
      g.strokeStyle = hsl(hue + 10, 40, 52, 0.5); g.lineWidth = 1.5; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * 24, -i * 4); g.lineTo(i * 24 + 14, -i * 4 - 14); g.stroke(); }
      g.restore();
    };
    for (let k = 0; k < 26; k++) leaf(rr(B, W - B), rr(H * 0.5, H - B), rr(0.8, 1.6), rr(-2.6, 0.3), rr(80, 120));
    // 鸟
    const bird = (x, y, s, col) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 18, 9, -0.2, 0, 6.3); g.fill(); g.beginPath(); g.arc(16, -8, 6, 0, 6.3); g.fill(); g.fillStyle = '#c99a40'; g.beginPath(); g.moveTo(21, -8); g.lineTo(29, -6); g.lineTo(21, -5); g.fill(); g.fillStyle = col; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-34, -6); g.lineTo(-32, 6); g.fill(); g.restore(); };
    bird(W * 0.32, H * 0.58, 1.8, '#8a3a2a'); bird(W * 0.7, H * 0.66, 1.5, '#d8c9a0'); bird(W * 0.5, H * 0.22, 0.8, '#3a3a40');
    // 边框：深红底 + 花果垂饰
    g.fillStyle = '#5a1c18'; g.fillRect(0, 0, W, B); g.fillRect(0, H - B, W, B); g.fillRect(0, 0, B, H); g.fillRect(W - B, 0, B, H);
    g.strokeStyle = '#c4a060'; g.lineWidth = 4; g.strokeRect(B - 6, B - 6, W - 2 * B + 12, H - 2 * B + 12); g.strokeRect(8, 8, W - 16, H - 16);
    const fruit = (x, y) => { for (const [dx, dy, r, col] of [[0, 0, 11, '#c88a3a'], [14, 4, 9, '#8a2a2a'], [-12, 6, 8, '#d8b060'], [3, 14, 7, '#6a7a3a'], [-4, -12, 6, '#e0c8a0']]) { g.fillStyle = col; g.beginPath(); g.arc(x + dx, y + dy, r, 0, 6.3); g.fill(); } };
    for (let x = B / 2 + 40; x < W - 40; x += 72) { fruit(x, B / 2); fruit(x, H - B / 2); }
    for (let y = B / 2 + 60; y < H - 60; y += 72) { fruit(B / 2, y); fruit(W - B / 2, y); }
    // 织纹：横向纬线 + 竖向经线的细明暗；褪色
    g.globalCompositeOperation = 'multiply';
    for (let y = 0; y < H; y += 3) { g.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.06})`; g.fillRect(0, y, W, 1); }
    g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(70,60,40,0.18)'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    gb.fillStyle = '#808080'; gb.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 3) { gb.fillStyle = '#b0b0b0'; gb.fillRect(0, y, W, 1.4); }
    for (let x = 0; x < W; x += 6) { gb.fillStyle = 'rgba(0,0,0,0.12)'; gb.fillRect(x, 0, 1, H); }
    grain(g, W, H, 6);
    return { map: tex(c), bump: tex(cb, { srgb: false }) };
  });
}

// 国际象棋盘（嵌木：枫木 + 胡桃木，外框桃花心木）
export function chessboard() {
  return once('chessb', () => {
    const S = 512, [c, g] = canvas(S), m = 40, q = (S - 2 * m) / 8;
    g.fillStyle = '#3a160c'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { g.fillStyle = (i + j) % 2 ? '#3b2416' : '#d9bf8f'; g.fillRect(m + i * q, m + j * q, q, q); }
    g.strokeStyle = '#c4a060'; g.lineWidth = 3; g.strokeRect(m - 4, m - 4, S - 2 * m + 8, S - 2 * m + 8);
    grain(g, S, S, 8);
    return { map: tex(c) };
  });
}
