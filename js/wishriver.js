// 愿望来信里的河：three.js 实时渲染的写实河面 + 信纸折的小纸船。
// 河面：平面镜实时倒影（对岸石堤、路灯、树影、纸船都会倒映）+ 多层顺流法线波纹 + 菲涅尔 + 月光高光，
//       每只船周围有一圈圈涟漪和船尾的细碎尾迹。
// 纸船：按真实折纸船的结构建模（船底、两侧船帮、翻折的船沿、中间双层三角帆），
//       用带横线、手写字迹的信纸贴图，吃水线一圈是被水洇湿的深色。
// 交互：鼠标停在纸船上（或手指按住）它就停下，展开那一封愿望；松开后继续漂。
import * as THREE from 'three';
import { buildWall, buildTrees, buildManor } from './riverbank.js';

const TAU = Math.PI * 2;
const rnd = (a, b) => a + Math.random() * (b - a);

// ── 程序贴图 ───────────────────────────────────────────────
// 可平铺的水面法线：一组整数波数的方向波叠加（保证首尾相接），解析求导得到法线
function waterNormals(N = 256) {
  const waves = [];
  for (let i = 0; i < 48; i++) {
    const kx = Math.round(rnd(-9, 9)) || 1, ky = Math.round(rnd(-5, 5));
    const k = Math.hypot(kx, ky);
    waves.push({ kx, ky, a: 0.9 / Math.pow(k, 1.35), p: rnd(0, TAU) });
  }
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let dx = 0, dy = 0;
    for (const w of waves) {
      const ph = TAU * (w.kx * x + w.ky * y) / N + w.p, c = Math.cos(ph);
      dx += w.a * w.kx * c; dy += w.a * w.ky * c;
    }
    const nx = -dx * 0.16, ny = -dy * 0.16, l = Math.hypot(nx, ny, 1), i = (y * N + x) * 4;
    data[i] = (nx / l * 0.5 + 0.5) * 255; data[i + 1] = (ny / l * 0.5 + 0.5) * 255; data[i + 2] = (1 / l * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// 信纸：米白纸纤维、淡蓝横线、褐色手写字迹、零星水渍
function letterPaper(tint) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = tint; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { // 纸纤维
    g.strokeStyle = `rgba(${Math.random() < 0.5 ? '120,100,70' : '255,255,255'},${rnd(0.03, 0.09)})`; g.lineWidth = rnd(0.4, 1);
    const x = rnd(0, S), y = rnd(0, S), a = rnd(0, TAU), l = rnd(2, 9);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  g.strokeStyle = 'rgba(96,128,170,.28)'; g.lineWidth = 1.2; // 横线
  for (let y = 30; y < S; y += 21) { g.beginPath(); g.moveTo(0, y); g.lineTo(S, y); g.stroke(); }
  g.strokeStyle = 'rgba(190,90,90,.22)'; g.beginPath(); g.moveTo(58, 0); g.lineTo(58, S); g.stroke(); // 页边红线
  g.strokeStyle = 'rgba(64,40,26,.5)'; g.lineCap = 'round'; // 手写字迹：一行行细细的连笔
  for (let y = 27; y < S; y += 21) {
    let x = 66 + rnd(0, 16); const end = S - rnd(16, 120);
    g.lineWidth = rnd(0.8, 1.15); g.beginPath(); g.moveTo(x, y);
    while (x < end) {
      const w = rnd(8, 22);
      for (let k = 0; k < w; k += 2) { x += 2; g.lineTo(x, y - Math.abs(Math.sin(k * 1.3 + x * 0.7)) * rnd(2.5, 6.5) + rnd(-0.6, 0.6)); }
      x += rnd(4, 8); g.moveTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 4; i++) { // 水渍
    const x = rnd(0, S), y = rnd(0, S), r = rnd(20, 70), gr = g.createRadialGradient(x, y, r * 0.6, x, y, r);
    gr.addColorStop(0, 'rgba(150,120,80,0)'); gr.addColorStop(0.85, 'rgba(150,120,80,.07)'); gr.addColorStop(1, 'rgba(150,120,80,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function glowSprite(color, size, opacity = 1) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,.55)'); gr.addColorStop(0.45, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const m = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const s = new THREE.Sprite(m); s.scale.set(size, size, 1);
  return s;
}

// ── 折纸船几何（长 1，沿 x；高约 0.66）──────────────────────
function paperBoatGeometry() {
  const P = [], UV = [], C = [];
  const tri = (a, b, c) => {
    for (const v of [a, b, c]) {
      P.push(v[0], v[1], v[2]);
      UV.push(v[0] + 0.5 + (v[2] > 0 ? 0 : 0.03), v[1] * 1.3 + (v[2] < 0 ? 0.37 : 0));
      const wet = v[1] < 0.09 ? 0.6 + v[1] * 4.4 : 1; // 吃水线以下被水洇湿
      C.push(wet, wet * 0.99, wet * 0.97);
    }
  };
  const B1 = [-0.27, 0, 0.06], B2 = [0.27, 0, 0.06], B3 = [0.27, 0, -0.06], B4 = [-0.27, 0, -0.06];
  const P1 = [-0.5, 0.35, 0], P2 = [0.5, 0.35, 0];
  for (const s of [1, -1]) {
    const M = [0, 0.32, 0.19 * s], QL = [-0.26, 0.336, 0.15 * s], QR = [0.26, 0.336, 0.15 * s];
    const b1 = s > 0 ? B1 : B4, b2 = s > 0 ? B2 : B3;
    const f = s > 0 ? tri : (a, b, c) => tri(a, c, b);
    f(b1, b2, M); f(b2, QR, M); f(b2, P2, QR); f(b1, M, QL); f(b1, QL, P1);
    // 翻折的船沿：贴在船帮外侧的一条窄带，比船帮稍微鼓出来一点
    const out = (v, k) => [v[0], v[1], v[2] + 0.006 * s * k];
    const down = (v, b, t) => [v[0] + (b[0] - v[0]) * t, v[1] + (b[1] - v[1]) * t, v[2] + (b[2] - v[2]) * t];
    const rim = [P1, QL, M, QR, P2], base = [b1, b1, s > 0 ? [0, 0, 0.055] : [0, 0, -0.055], b2, b2];
    for (let i = 0; i < 4; i++) {
      const a = out(rim[i], 1), b = out(rim[i + 1], 1);
      const c = out(down(rim[i + 1], base[i + 1], i === 3 ? 0.12 : 0.27), 1.6), d = out(down(rim[i], base[i], i === 0 ? 0.12 : 0.27), 1.6);
      f(d, c, b); f(d, b, a);
    }
  }
  tri(B1, P1, B4); tri(B2, B3, P2); // 两头
  tri(B1, B4, B3); tri(B1, B3, B2); // 船底
  // 中间的帆：两层，各自中线有一道折痕
  for (const s of [1, -1]) {
    const S1 = [-0.27, 0.08, 0.012 * s], S2 = [0.27, 0.08, 0.012 * s], A = [0, 0.64, 0.002 * s], Mid = [0, 0.08, 0.03 * s];
    const f = s > 0 ? tri : (a, b, c) => tri(a, c, b);
    f(S1, Mid, A); f(Mid, S2, A);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals(); // 非索引几何 → 每个面各自的法线，折痕清楚
  return g;
}

// 芦苇丛：一片片细长、带弯度的叶子
function reedClump(n, h) {
  const P = [];
  for (let i = 0; i < n; i++) {
    const a = rnd(0, TAU), r = rnd(0, 0.25), x0 = Math.cos(a) * r, z0 = Math.sin(a) * r;
    const H = h * rnd(0.55, 1.15), lean = rnd(-0.35, 0.35), dir = rnd(0, TAU), w = rnd(0.012, 0.022);
    const px = Math.cos(dir + Math.PI / 2) * w, pz = Math.sin(dir + Math.PI / 2) * w;
    let prev = null;
    for (let k = 0; k <= 6; k++) {
      const t = k / 6, bend = lean * t * t * H, cx = x0 + Math.cos(dir) * bend, cz = z0 + Math.sin(dir) * bend, cy = t * H, ww = 1 - t * 0.95;
      const L = [cx - px * ww, cy, cz - pz * ww], R = [cx + px * ww, cy, cz + pz * ww];
      if (prev) P.push(...prev[0], ...prev[1], ...R, ...prev[0], ...R, ...L);
      prev = [L, R];
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  return g;
}

// ── 河面材质（平面镜倒影 + 流动法线）────────────────────────
const MAXB = 6;
function waterMaterial(normalMap, mirrorTex) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tMirror: { value: mirrorTex }, tNormal: { value: normalMap }, uMirror: { value: new THREE.Matrix4() },
      uTime: { value: 0 }, uEye: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(-0.44, 0.2, -0.88).normalize() },
      uSunColor: { value: new THREE.Color(0xdfe6ff) }, uWarm: { value: new THREE.Vector3(0.9, 0.08, -0.4).normalize() },
      uDeep: { value: new THREE.Color(0x07100f) }, uShallow: { value: new THREE.Color(0x1d2a2a) },
      uFog: { value: new THREE.Color(0x3a2d42) }, uBoats: { value: Array.from({ length: MAXB }, () => new THREE.Vector4()) },
    },
    vertexShader: /* glsl */`
      uniform mat4 uMirror; varying vec4 vMirror; varying vec3 vWorld;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; vMirror = uMirror * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tMirror, tNormal; uniform float uTime; uniform vec3 uEye, uSun, uSunColor, uWarm, uDeep, uShallow, uFog;
      uniform vec4 uBoats[${MAXB}]; varying vec4 vMirror; varying vec3 vWorld;
      vec3 nrm(vec2 uv){ return texture2D(tNormal, uv).xyz * 2.0 - 1.0; }
      void main(){
        vec2 p = vWorld.xz; float t = uTime;
        // 顺流（+x）的多层波纹：大波慢、小波快，方向略有不同
        vec3 n = nrm(p * 0.11 + vec2(t * 0.020, t * 0.003)) * 1.0
               + nrm(p * 0.27 + vec2(t * 0.045, -t * 0.008)) * 0.7
               + nrm(p * 0.71 + vec2(t * 0.085, t * 0.015)) * 0.45
               + nrm(p * 1.9 + vec2(t * 0.16, -t * 0.03)) * 0.25;
        vec2 slope = n.xy;
        // 纸船周围的涟漪与船尾尾迹
        for (int i = 0; i < ${MAXB}; i++) {
          vec4 b = uBoats[i]; if (b.w <= 0.0) continue;
          vec2 d = p - b.xy; float r = length(d);
          float ring = sin(r * 46.0 - t * 4.2 + float(i)) * exp(-r * 5.5) * smoothstep(0.08, 0.2, r);
          slope += normalize(d + 1e-4) * ring * 0.55 * b.w;
          float behind = clamp(-d.x, 0.0, 3.0);
          float wake = exp(-abs(d.y) * (14.0 / (0.25 + behind))) * exp(-behind * 1.1) * step(0.0, -d.x) * b.z;
          slope += vec2(0.0, sin(d.y * 90.0 + behind * 30.0 - t * 6.0)) * wake * 0.5;
        }
        float dist = length(uEye - vWorld);
        slope *= 0.16 * mix(1.0, 0.35, smoothstep(6.0, 40.0, dist)); // 远处波纹收细，避免闪烁
        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
        vec3 V = normalize(uEye - vWorld);
        float cosT = max(dot(V, N), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
        vec2 uv = vMirror.xy / vMirror.w + N.xz * 0.05 / (1.0 + dist * 0.04);
        vec3 refl = texture2D(tMirror, uv).rgb;
        vec3 body = mix(uShallow, uDeep, smoothstep(0.0, 1.0, cosT)) ;
        vec3 col = mix(body, refl, clamp(fres * 1.15 + 0.12, 0.0, 0.94));
        vec3 H = normalize(uSun + V); col += uSunColor * pow(max(dot(N, H), 0.0), 900.0) * 0.55;
        vec3 Hw = normalize(uWarm + V); col += vec3(1.0, 0.62, 0.42) * pow(max(dot(N, Hw), 0.0), 300.0) * 0.25;
        col = mix(col, uFog, smoothstep(14.0, 90.0, dist) * 0.8);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uMoon: { value: new THREE.Vector3(-0.44, 0.2, -0.88).normalize() }, uWarm: { value: new THREE.Vector3(0.88, 0.0, -0.47).normalize() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime; uniform vec3 uMoon, uWarm; varying vec3 vDir;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir); float e = d.y;
        vec3 zen = vec3(0.04, 0.05, 0.13), mid = vec3(0.22, 0.15, 0.30), hor = vec3(0.66, 0.38, 0.42);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.18, e)); c = mix(c, zen, smoothstep(0.15, 0.7, e));
        float w = max(dot(normalize(vec3(d.x, 0.0, d.z)), uWarm), 0.0);
        c += vec3(1.0, 0.55, 0.32) * pow(w, 6.0) * exp(-max(e, 0.0) * 9.0) * 0.55; // 太阳刚落下去的那一侧还亮着
        float m = dot(d, uMoon);
        float disc = smoothstep(0.999935, 0.99996, m);                              // 月亮（视直径约 0.6°）
        vec3 md = normalize(d - uMoon * m); float shade = 0.82 + 0.18 * dot(md, normalize(vec3(0.5, 0.6, 0.0)));
        c = mix(c, vec3(1.0, 0.96, 0.86) * 2.6 * shade, disc);
        c += vec3(0.75, 0.75, 0.9) * pow(max(m, 0.0), 2200.0) * 0.6 + vec3(0.5, 0.48, 0.62) * pow(max(m, 0.0), 260.0) * 0.28 + vec3(0.3, 0.28, 0.42) * pow(max(m, 0.0), 24.0) * 0.12;
        vec3 q = floor(d * 380.0); float s = hash(q);
        if (s > 0.9975 && e > 0.12) c += vec3(0.9, 0.9, 1.0) * (0.5 + 0.5 * sin(uTime * (1.0 + s * 3.0) + s * 40.0)) * smoothstep(0.08, 0.4, e) * 0.8;
        if (e < 0.0) c = mix(hor * 0.5, vec3(0.03, 0.03, 0.05), smoothstep(0.0, -0.2, e));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export class WishRiver {
  constructor() {
    this.boats = []; this.letters = []; this.next = 0; this.time = 0; this.paused = false; this.reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.ndc = new THREE.Vector2(9, 9); this.ray = new THREE.Raycaster();
    const scene = this.scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x3a2d42, 0.0095);
    // 蹲在河岸边、略高于水面看过去：上面是暮色与月亮，中间是对岸石堤和路灯，下面一大片河面和纸船
    this.camera = new THREE.PerspectiveCamera(40, 2, 0.05, 400);
    this.camera.position.set(0, 0.95, 3.2); this.camera.lookAt(0, 0.62, -6);
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), this.skyMat = skyMaterial()));
    scene.add(new THREE.HemisphereLight(0x9a8cc0, 0x1a1410, 0.8));
    const moon = new THREE.DirectionalLight(0xc8d2ff, 0.9); moon.position.set(-3, 2.2, -10); scene.add(moon);
    const warm = new THREE.DirectionalLight(0xffb48a, 1.5); warm.position.set(9, 1.6, -2); scene.add(warm);
    const fill = new THREE.DirectionalLight(0xffe6cc, 0.55); fill.position.set(-1, 3, 6); scene.add(fill);

    // 河面与倒影（倒影贴图带多重采样，避免锯齿）
    this.rt = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, samples: 4 });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(220, 90).rotateX(-Math.PI / 2).translate(0, 0, -20), this.waterMat = waterMaterial(waterNormals(), this.rt.texture));
    scene.add(this.water);
    this.mirrorCam = new THREE.PerspectiveCamera();

    // 对岸：真 3D 的石砖河堤（压顶石、步道、草地）
    buildWall(scene, { z: -7.5, top: 1.04, x0: -26, x1: 30 });
    // 树：真 3D（树干、枝杈、叶团），给月亮留出一片天，也不挡住远处的庄园正面
    const spots = [];
    for (let i = 0; i < 26; i++) {
      const z = -12 - rnd(0, 18), x = -34 + i * 2.7 + rnd(-1, 1);
      const xm = -(0.44 / 0.88) * (3.2 - z);
      if (Math.abs(x - xm) < 3.5 + (-z) * 0.12) continue;
      if (x > 7 && x < 25 && Math.random() < 0.85) continue;
      const kind = ['cypress', 'round', 'poplar', 'round', 'cypress'][i % 5];
      spots.push({ kind, x, y: 1.16, z, h: (kind === 'round' ? rnd(5, 6.5) : kind === 'poplar' ? rnd(8, 10) : rnd(6.5, 8.5)) });
    }
    buildTrees(scene, spots);
    // 远处台地上的庄园：主楼 + 两翼，石墙、石板瓦屋顶、门廊、亮灯的窗
    buildManor(scene, { x: 16, y: 1.16, z: -86, rot: -0.1 });
    // 维多利亚式路灯：灯柱 + 灯笼 + 光晕 + 一点真实照明（照在石堤上）
    const iron = new THREE.MeshStandardMaterial({ color: 0x1a1712, roughness: 0.5, metalness: 0.6 });
    const glass = new THREE.MeshBasicMaterial({ color: 0xffd9a8 });
    for (const x of [-9.5, -3.2, 3.2, 9.5, 15.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 2.3, 8), iron); post.position.set(x, 1.17 + 1.15, -8.3); scene.add(post);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.3, 8), iron); base.position.set(x, 1.31, -8.3); scene.add(base);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.09, 0.32, 6), glass); lamp.position.set(x, 3.62, -8.3); scene.add(lamp);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 6), iron); cap.position.set(x, 3.86, -8.3); scene.add(cap);
      const halo = glowSprite(0xffc58a, 1.5, 0.8); halo.position.set(x, 3.62, -8.2); scene.add(halo);
      const pl = new THREE.PointLight(0xffb066, 4, 7.5, 1.6); pl.position.set(x, 3.3, -7.4); scene.add(pl);
    }
    // 近岸：画面两侧下沿的芦苇和石头
    const rock = new THREE.MeshStandardMaterial({ color: 0x3b362f, roughness: 0.95, flatShading: true });
    for (const [x, z, s] of [[-1.35, 1.6, 0.3], [-1.75, 1.2, 0.22], [1.5, 1.5, 0.34], [1.95, 1.1, 0.24], [-2.5, 0.55, 0.4], [2.7, 0.3, 0.38]]) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 1), rock); r.scale.set(1.3, 0.55, 1); r.position.set(x, 0.03, z); r.rotation.y = rnd(0, 3); scene.add(r);
    }
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x2c3a24, roughness: 0.9, side: THREE.DoubleSide });
    this.reeds = [];
    for (const [x, z, n, h] of [[-1.5, 1.45, 34, 0.95], [-2.4, 0.6, 30, 1.15], [1.65, 1.35, 30, 0.85], [2.6, 0.35, 34, 1.1], [-7, -7.2, 40, 0.9], [6, -7.3, 40, 0.8], [12, -7.25, 30, 0.8]]) {
      const r = new THREE.Mesh(reedClump(n, h), reedMat); r.position.set(x, 0, z); scene.add(r); this.reeds.push(r);
    }
    // 贴水面的一层薄雾
    this.mist = [];
    for (let i = 0; i < 8; i++) {
      const s = glowSprite(0xb3a2c2, rnd(6, 11), 0.08); s.material.blending = THREE.NormalBlending; s.position.set(rnd(-14, 14), 0.35, rnd(-7, -1.5)); s.scale.y *= 0.22; scene.add(s); this.mist.push(s);
    }

    // 纸船
    const geo = paperBoatGeometry();
    const tints = ['#f6f0e4', '#f4e2df', '#eeede6', '#f6ead6', '#f1dde2', '#f0ede6'];
    const lanes = [0.55, -0.25, -1.05, -1.85, -2.7, -3.55];
    for (let i = 0; i < MAXB; i++) {
      const mat = new THREE.MeshStandardMaterial({ map: letterPaper(tints[i]), vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat), holder = new THREE.Group(); holder.add(mesh);
      const s = 0.32 + (i % 3) * 0.025; mesh.scale.setScalar(s); mesh.position.y = -0.014;
      scene.add(holder);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.22), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.1; holder.add(hit);
      this.boats.push({ i, holder, mesh, hit, z: lanes[i], phase: (i * 0.37 + 0.11) % 1, speed: 1, held: false, yaw0: rnd(-0.35, 0.35), letter: null, tag: null });
    }
    this.tmp = new THREE.Vector3();
  }

  // 把画布和标签层挂到页面上
  mount(host, renderer) {
    if (this.mounted) this.unmount();
    this.mounted = true; this.host = host; this.renderer = renderer;
    if (!this.layer) {
      this.layer = document.createElement('div'); this.layer.className = 'wr-tags';
      for (const b of this.boats) {
        const t = document.createElement('button'); t.type = 'button'; t.className = 'wr-tag';
        t.innerHTML = '<small></small><span></span>';
        t.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') this.hold(b, 'tag', true); });
        t.addEventListener('pointerleave', () => this.hold(b, 'tag', false));
        t.addEventListener('focus', () => this.hold(b, 'focus', true));
        t.addEventListener('blur', () => this.hold(b, 'focus', false));
        t.addEventListener('pointerdown', (e) => { e.preventDefault(); this.hold(b, 'press', true); t.setPointerCapture?.(e.pointerId); });
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) t.addEventListener(ev, () => this.hold(b, 'press', false));
        b.tag = t; this.layer.append(t);
      }
      this.onMove = (e) => { const r = renderer.domElement.getBoundingClientRect(); const [x, y] = this.localPt(e, r); this.ndc.set(x / r.width * 2 - 1, -(y / r.height) * 2 + 1); };
      this.onLeave = () => this.ndc.set(9, 9);
      this.onDown = (e) => { this.onMove(e); const b = this.pick(); if (b) { this.hold(b, 'press', true); this.pressed = b; } };
      this.onUp = () => { if (this.pressed) { this.hold(this.pressed, 'press', false); this.pressed = null; } };
    }
    host.append(renderer.domElement, this.layer);
    const cv = renderer.domElement;
    cv.addEventListener('pointermove', this.onMove); cv.addEventListener('pointerleave', this.onLeave);
    cv.addEventListener('pointerdown', this.onDown); window.addEventListener('pointerup', this.onUp);
    this.refreshTags();
  }
  unmount() {
    const cv = this.renderer?.domElement; if (!cv || !this.mounted) return;
    this.mounted = false;
    cv.removeEventListener('pointermove', this.onMove); cv.removeEventListener('pointerleave', this.onLeave);
    cv.removeEventListener('pointerdown', this.onDown); window.removeEventListener('pointerup', this.onUp);
    this.layer?.remove();
  }
  // 页面被转了 90°（手机竖拿）时，把屏幕坐标换回画布坐标
  localPt(e, r) {
    if (document.documentElement.classList.contains('rot')) return [e.clientY - r.top, r.right - e.clientX];
    return [e.clientX - r.left, e.clientY - r.top];
  }
  hold(b, why, on) { b.why = b.why || {}; b.why[why] = on; b.held = Object.values(b.why).some(Boolean); b.tag?.classList.toggle('open', b.held); }
  pick() {
    this.ray.setFromCamera(this.ndc, this.camera);
    const hits = this.ray.intersectObjects(this.boats.map((b) => b.hit), false);
    return hits.length ? this.boats.find((b) => b.hit === hits[0].object) : null;
  }

  // 愿望列表：船按顺序轮流载上，漂出画面后换下一封
  setLetters(list) {
    this.letters = list.slice(); this.next = 0;
    for (const b of this.boats) b.letter = this.take();
    this.refreshTags();
  }
  // 新寄出的愿望：立刻放上最靠近画面中间的那只船
  launch(letter) {
    this.letters.unshift(letter);
    const b = this.boats.reduce((best, x) => (Math.abs(x.phase - 0.4) < Math.abs(best.phase - 0.4) ? x : best), this.boats[0]);
    b.letter = letter; b.phase = 0.32; this.refreshTags(); return b;
  }
  take() { if (!this.letters.length) return null; const l = this.letters[this.next % this.letters.length]; this.next++; return l; }
  refreshTags() {
    for (const b of this.boats) {
      if (!b.tag) continue; const l = b.letter;
      b.tag.hidden = !l; if (!l) continue;
      b.tag.querySelector('small').textContent = l.label; b.tag.querySelector('span').textContent = l.content;
      b.tag.setAttribute('aria-label', l.label + '：' + l.content); b.tag.title = l.content;
    }
  }
  boatTag(i) { return this.boats[i]?.tag; }

  span(z) { // 某条航道在画面里的左右边界（再各留一截，船从画外漂进来）
    const d = this.camera.position.z - z, half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect * d;
    return half + 0.6;
  }

  render(dt) {
    const R = this.renderer, cv = R.domElement, host = this.host;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w) return;
    const pr = Math.min(window.devicePixelRatio || 1, 1.75);
    if (cv.width !== Math.round(w * pr) || cv.height !== Math.round(h * pr)) {
      R.setPixelRatio(pr); R.setSize(w, h, true);
      this.camera.aspect = w / h; this.camera.fov = w / h < 1.6 ? 50 : 40; this.camera.updateProjectionMatrix();
      this.rt.setSize(Math.round(w * pr * 0.7), Math.round(h * pr * 0.7));
    }
    const still = this.paused || this.reduce;
    const t = (this.time += still ? 0 : dt);
    this.skyMat.uniforms.uTime.value = t; this.waterMat.uniforms.uTime.value = t;
    // 鼠标指着的船停下
    const hov = this.ndc.x < 2 ? this.pick() : null;
    for (const b of this.boats) { const want = b === hov; if (!!(b.why && b.why.hover) !== want) this.hold(b, 'hover', want); }
    cv.style.cursor = hov ? 'pointer' : '';
    const ub = this.waterMat.uniforms.uBoats.value;
    for (const b of this.boats) {
      b.speed += ((b.held ? 0 : 1) - b.speed) * (1 - Math.exp(-dt * (b.held ? 5 : 1.4)));
      const half = this.span(b.z);
      if (!still) b.phase += dt * b.speed * 0.15 / (2 * half);
      if (b.phase > 1) { b.phase -= 1; b.letter = this.take(); b.yaw0 = rnd(-0.35, 0.35); this.refreshTags(); }
      const x = -half + b.phase * 2 * half;
      const k = t * 1.0 + b.i * 1.7;
      b.holder.position.set(x, Math.sin(k * 1.3) * 0.006 + Math.sin(k * 2.9) * 0.003, b.z + Math.sin(t * 0.21 + b.i) * 0.08);
      b.holder.rotation.set(Math.sin(k * 1.1) * 0.045, b.yaw0 + Math.sin(t * 0.13 + b.i * 2) * 0.22, Math.sin(k * 0.9 + 1) * 0.06);
      ub[b.i].set(x, b.holder.position.z, b.speed, b.letter ? 1 : 0);
      b.holder.visible = !!b.letter;
    }
    for (const [i, r] of this.reeds.entries()) r.rotation.z = Math.sin(t * 0.8 + i) * 0.025;
    for (const [i, s] of this.mist.entries()) { s.position.x += dt * 0.12; if (s.position.x > 14) s.position.x = -14; s.material.opacity = 0.07 + 0.03 * Math.sin(t * 0.3 + i); }

    // 平面镜：把相机关于水面（y=0）翻转，渲染倒影到贴图
    const cam = this.camera, mc = this.mirrorCam;
    mc.copy(cam); mc.position.set(cam.position.x, -cam.position.y, cam.position.z);
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion); look.y *= -1;
    mc.up.set(0, -1, 0); mc.lookAt(mc.position.clone().add(look)); mc.up.set(0, 1, 0);
    mc.updateMatrixWorld(); mc.projectionMatrix.copy(cam.projectionMatrix);
    // 斜裁剪面：只渲染水面以上的东西
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(mc.matrixWorldInverse);
    const cp = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant), P = mc.projectionMatrix, q = new THREE.Vector4();
    q.x = (Math.sign(cp.x) + P.elements[8]) / P.elements[0]; q.y = (Math.sign(cp.y) + P.elements[9]) / P.elements[5]; q.z = -1; q.w = (1 + P.elements[10]) / P.elements[14];
    cp.multiplyScalar(2 / cp.dot(q));
    P.elements[2] = cp.x; P.elements[6] = cp.y; P.elements[10] = cp.z + 1; P.elements[14] = cp.w;
    const tm = this.waterMat.uniforms.uMirror.value;
    tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    this.water.visible = false;
    R.setRenderTarget(this.rt); R.clear(); R.render(this.scene, mc); R.setRenderTarget(null);
    this.water.visible = true;
    this.waterMat.uniforms.uEye.value.copy(cam.position);
    R.render(this.scene, cam);

    // 标签跟着船：挂在帆尖上方
    for (const b of this.boats) {
      const tg = b.tag; if (!tg || !b.letter) continue;
      this.tmp.set(0, 0.3, 0).applyMatrix4(b.holder.matrixWorld).project(cam);
      const sx = (this.tmp.x * 0.5 + 0.5) * w, sy = (-this.tmp.y * 0.5 + 0.5) * h;
      const edge = Math.min(1, Math.max(0, Math.min(sx + 40, w + 40 - sx) / 120));
      tg.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0) translate(-50%,-100%)`;
      tg.style.opacity = (edge * (b.held ? 1 : 0.92)).toFixed(3);
      tg.style.zIndex = b.held ? 10 : String(Math.round(10 - b.z));
    }
  }
  dispose() { this.unmount(); this.rt.dispose(); }
}
