// 氛围特效：天空（黄昏 / 夜）、星星与月亮、远景树林、壁炉火焰、烛火与灯晕（一次绘制全部）、
// 喷泉水体、室内浮尘、夜里的萤火虫、灯串、窗口光束与地面光斑、灯光池（就近分配有限个点光源）。
import * as THREE from 'three';
import { radial, shaftTex, treeline } from './textures.js';

export const uniforms = { uTime: { value: 0 } };

// ── 天空
export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(-0.6, 0.12, -0.4).normalize() }, uGlowAmt: { value: 1 },
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 uZenith,uHorizon,uGlow,uSunDir; uniform float uGlowAmt; varying vec3 vDir;
      void main(){ float h = clamp(vDir.y,-.2,1.); float t = pow(clamp(h,0.,1.),.55);
        vec3 c = mix(uHorizon,uZenith,t);
        float s = max(dot(normalize(vDir),uSunDir),0.); c += uGlow*(pow(s,6.)*.55+pow(s,48.)*.6)*uGlowAmt*(1.-t*.6);
        c = mix(c, uHorizon*.35, smoothstep(0.,-.2,vDir.y));
        gl_FragColor = vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), mat);
  sky.renderOrder = -10; sky.frustumCulled = false;
  // 星星
  const N = 900, pos = new Float32Array(N * 3), sz = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = Math.random(), v = Math.random() * 0.9 + 0.08, th = u * Math.PI * 2, ph = Math.asin(v);
    pos.set([Math.cos(th) * Math.cos(ph) * 380, Math.sin(ph) * 380, Math.sin(th) * Math.cos(ph) * 380], i * 3); sz[i] = Math.random() * 1.6 + 0.6;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  const starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: uniforms.uTime, uAmt: { value: 1 } },
    vertexShader: `attribute float size; uniform float uTime; varying float vA; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w*.9999; gl_PointSize = size*(1.5+.5*sin(uTime*1.7+position.x)); vA = size/2.2; }`,
    fragmentShader: `uniform float uAmt; varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.,.95,.85), smoothstep(.5,0.,d)*vA*uAmt); }`,
  });
  const stars = new THREE.Points(sg, starMat); stars.frustumCulled = false;
  // 月亮
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: radial(), color: 0xfff2d6, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  moon.scale.set(30, 30, 1); moon.position.set(160, 190, -260);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(6.5, 32), new THREE.MeshBasicMaterial({ color: 0xfff4dc, fog: false }));
  moonDisc.position.copy(moon.position); moonDisc.lookAt(0, 0, 0);
  // 远景树林一圈
  const tl = treeline(); tl.repeat.set(5, 1);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(120, 120, 34, 48, 1, true), new THREE.MeshBasicMaterial({ map: tl, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false, color: 0x8a96a8 }));
  ring.position.y = 13; ring.renderOrder = -9;
  const g = new THREE.Group(); g.add(sky, stars, moon, moonDisc, ring);
  return { group: g, mat, starMat, moon, moonDisc, ring };
}

// ── 火焰着色器（壁炉）：几片交叉的面，噪声勾出火舌
const FLAME_FS = `uniform float uTime; uniform float uSeed; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 uv = vUv; float t = uTime*1.6+uSeed*7.;
    float q = n(vec2(uv.x*5.+uSeed*3., uv.y*3.-t*2.2))*.6 + n(vec2(uv.x*11., uv.y*7.-t*3.5))*.4;
    float shape = 1.-smoothstep(0., .5, abs(uv.x-.5)*(1.2+uv.y*1.6));
    float f = shape*(1.-uv.y) * (q*1.35) - uv.y*.25;
    f = clamp(f*2.2, 0., 1.);
    vec3 col = mix(vec3(.9,.18,.02), vec3(1.,.62,.18), f); col = mix(col, vec3(1.,.93,.7), smoothstep(.75,1.,f));
    gl_FragColor = vec4(col*2.2, f); }`;
export function makeFire(pos, scale = 1, seed = 0) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: uniforms.uTime, uSeed: { value: seed + i * 1.3 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: FLAME_FS,
    });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.9 * scale, 0.75 * scale), m);
    p.position.y = 0.36 * scale; p.rotation.y = i * Math.PI / 3; p.position.x = (i - 1) * 0.12 * scale;
    g.add(p);
  }
  // 木柴
  const logMat = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 1, emissive: 0x401000, emissiveIntensity: 0.6 });
  for (const [x, r] of [[-0.18, 0.4], [0.16, -0.5], [0, 1.57]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.08 * scale, 0.8 * scale, 7), logMat); l.rotation.z = Math.PI / 2; l.rotation.y = r; l.position.set(x * scale, 0.06 * scale, 0); g.add(l); }
  // 炭火光
  const ember = new THREE.Mesh(new THREE.PlaneGeometry(1.0 * scale, 0.5 * scale), new THREE.MeshBasicMaterial({ map: radial(), color: 0xff5a10, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ember.rotation.x = -Math.PI / 2; ember.position.y = 0.02; g.add(ember);
  g.position.copy(pos);
  return g;
}

// ── 烛火 + 灯晕：所有点一次画完。kind: 0 = 烛火（小、跳动），1 = 灯罩柔光，2 = 大光晕
export class Glows {
  constructor() { this.items = []; }
  add(pos, size, color, kind = 0) { this.items.push({ p: pos.clone(), size, color: new THREE.Color(color), kind }); }
  build() {
    const N = this.items.length, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), kd = new Float32Array(N);
    this.items.forEach((it, i) => { pos.set([it.p.x, it.p.y, it.p.z], i * 3); col.set([it.color.r, it.color.g, it.color.b], i * 3); sz[i] = it.size; kd[i] = it.kind + Math.random() * 0.9; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sz, 1)); g.setAttribute('kind', new THREE.BufferAttribute(kd, 1));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
      uniforms: { uTime: uniforms.uTime, uScale: { value: 600 }, uNight: { value: 1 } },
      vertexShader: `attribute float size; attribute float kind; uniform float uTime, uScale, uNight; varying vec3 vC; varying float vK; varying float vF;
        void main(){ vC = color; vK = floor(kind); float ph = fract(kind)*40.;
          float fl = vK < .5 ? .82+.18*sin(uTime*13.+ph)*sin(uTime*7.3+ph*1.7) : .95+.05*sin(uTime*3.+ph);
          vF = fl * (vK > 1.5 ? (.55+.45*uNight) : 1.);
          vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
          gl_PointSize = size*uScale*fl/max(.3,-mv.z); }`,
      fragmentShader: `varying vec3 vC; varying float vK; varying float vF;
        void main(){ vec2 p = gl_PointCoord-.5; p.y = -p.y;
          float a;
          if (vK < .5) { // 烛火：上尖下圆的水滴
            vec2 q = vec2(p.x*(2.2+p.y*3.), p.y*1.3+.12); float d = length(q); a = smoothstep(.36,.05,d);
            float halo = smoothstep(.5,0.,length(p))*.35; a = max(a, halo);
            gl_FragColor = vec4(mix(vC, vec3(1.,.97,.85), smoothstep(.2,.0,d))*vF*1.6, a*vF);
          } else { float d = length(p); a = pow(smoothstep(.5,0.,d), vK > 1.5 ? 2.2 : 1.6);
            gl_FragColor = vec4(vC*vF, a*vF*(vK > 1.5 ? .45 : .8)); }
        }`,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    return this.points;
  }
}

// ── 喷泉：水面（各层水盘）、落水帘（各层边缘）、顶部喷水与溅落粒子
export function makeFountain(base, tiers) {
  // tiers: [{ y, r, pool: 水面半径, fall: 落水半径（边缘）, drop: 落差 }]
  const g = new THREE.Group();
  const waterMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: uniforms.uTime, uDeep: { value: new THREE.Color(0x0b2a33) }, uLight: { value: new THREE.Color(0xa8d8e0) }, uGlow: { value: new THREE.Color(0xffc070) } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uDeep,uLight,uGlow; varying vec2 vUv; varying vec3 vW;
      void main(){ vec2 c = vUv-.5; float r = length(c)*2.;
        float w = sin(r*28.-uTime*3.2)*.5+.5; w *= sin(atan(c.y,c.x)*9.+uTime*.7)*.25+.75;
        float spark = pow(max(0., sin(vW.x*9.+uTime*2.)*sin(vW.z*8.-uTime*1.7)), 14.);
        vec3 col = mix(uDeep, uLight, w*.22+.08) + uGlow*(spark*.8 + (1.-r)*.12);
        gl_FragColor = vec4(col, .82); }`,
  });
  const curtainMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: uniforms.uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv;
      float h(float x){ return fract(sin(x*91.7)*4375.5); }
      void main(){ float x = vUv.x*120.; float id = floor(x); float s = h(id);
        float streak = smoothstep(.5,.0,abs(fract(x)-.5)) ;
        float flow = fract(vUv.y*2.5 + uTime*(1.3+s) + s*10.);
        float a = streak*(.35+.65*smoothstep(.2,.9,flow))*(.35+.65*vUv.y)*(.6+.4*s);
        gl_FragColor = vec4(vec3(.75,.9,1.)*a*.55 + vec3(1.,.8,.5)*a*.15, a*.6); }`,
  });
  for (const t of tiers) {
    if (t.pool) {
      const w = new THREE.Mesh(new THREE.CircleGeometry(t.pool, 48), waterMat);
      w.rotation.x = -Math.PI / 2; w.position.set(0, t.y, 0); g.add(w);
    }
    if (t.fall) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(t.fall, t.fall * 1.06, t.drop, 48, 1, true), curtainMat);
      c.position.y = t.y - t.drop / 2 + 0.02; g.add(c);
    }
  }
  // 顶部喷水 + 落到最上层水盘的粒子；每个粒子按自己的相位沿抛物线循环
  const top = tiers[tiers.length - 1];
  const N = 420, a = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) a.set([Math.random() * Math.PI * 2, Math.random(), Math.random() * 0.4 + 0.8, Math.random()], i * 4);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute('seed', new THREE.BufferAttribute(a, 4));
  const pm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: uniforms.uTime, uTop: { value: top.spout }, uR: { value: top.r * 0.9 }, uY: { value: top.y } },
    vertexShader: `attribute vec4 seed; uniform float uTime, uTop, uR, uY; varying float vA;
      void main(){ float T = 1.1*seed.z; float t = fract(uTime/T + seed.y);
        float ang = seed.x; float rad = uR*(.35+.65*seed.w)*t;
        float y = uTop + 1.6*t*seed.z - 2.6*t*t*seed.z; y = max(y, uY);
        vec3 p = vec3(cos(ang)*rad, y, sin(ang)*rad);
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = (1.2+1.4*seed.w)*90./max(1.,-mv.z); vA = (1.-t)*.6+.15; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(.8,.9,1.)*.55, smoothstep(.5,0.,d)*vA*.4); }`,
  });
  const spray = new THREE.Points(pg, pm); spray.frustumCulled = false; g.add(spray);
  g.position.copy(base);
  return g;
}

// ── 浮尘 / 萤火虫：在一个盒子范围内缓慢漂浮的点
export function makeMotes(box, count, { color = 0xffe2b0, size = 0.025, speed = 0.08, firefly = false } = {}) {
  const N = count, p = new Float32Array(N * 3), s = new Float32Array(N);
  for (let i = 0; i < N; i++) { p.set([THREE.MathUtils.lerp(box.min.x, box.max.x, Math.random()), THREE.MathUtils.lerp(box.min.y, box.max.y, Math.random()), THREE.MathUtils.lerp(box.min.z, box.max.z, Math.random())], i * 3); s[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: uniforms.uTime, uCol: { value: new THREE.Color(color) }, uSize: { value: size }, uSpeed: { value: speed }, uFire: { value: firefly ? 1 : 0 }, uAmt: { value: 1 } },
    vertexShader: `attribute float seed; uniform float uTime, uSize, uSpeed, uFire; varying float vA;
      void main(){ vec3 p = position; float t = uTime*uSpeed + seed*40.;
        p += vec3(sin(t*1.3+seed*9.), sin(t*.9+seed*5.)*.6, cos(t*1.1+seed*7.))*(.35 + uFire*1.2);
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
        gl_PointSize = uSize*700./max(.5,-mv.z);
        vA = uFire > .5 ? pow(max(0., sin(uTime*1.8+seed*30.)), 3.) : (.4+.6*sin(t*2.+seed*20.)*.5+.3) * smoothstep(12.,2.,-mv.z); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(uCol, smoothstep(.5,0.,d)*vA*uAmt); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return pts;
}

// ── 灯串：在两点之间画下垂的悬链，挂小灯泡（发光点交给 Glows）
export function stringLights(group, glows, pairs, { sag = 0.6, spacing = 0.45, color = 0xffc77a } = {}) {
  const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1612 });
  for (const [a, b] of pairs) {
    const pts = [], n = Math.max(6, Math.floor(a.distanceTo(b) / spacing));
    for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
    for (let i = 1; i < n; i++) glows.add(pts[i].clone().setY(pts[i].y - 0.05), 0.09, color, 1);
  }
}

// ── 窗口光束：从窗口沿光线方向伸进室内的一束半透明体（两片交叉面）
export function lightShaft(group, origin, dir, { width = 1.6, length = 7, color = 0xffd9a0, opacity = 0.16 } = {}) {
  const m = new THREE.MeshBasicMaterial({ map: shaftTex(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const g = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(width, length), m);
    p.position.y = -length / 2; p.rotation.y = i * Math.PI / 2; g.add(p);
  }
  g.position.copy(origin);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.clone().normalize());
  group.add(g); return m;
}

// ── 地面光池（吊灯、壁炉下的暖光斑）与接触软阴影
export function floorDecal(group, x, y, z, w, d, kind, color = 0xffd9a0, opacity = 0.5, rot = 0) {
  const shadow = kind === 'shadow';
  const m = new THREE.MeshBasicMaterial({
    map: radial(shadow ? 'shadow' : 'glow'), color: shadow ? 0x000000 : color, transparent: true, opacity, depthWrite: false,
    blending: shadow ? THREE.NormalBlending : THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  p.rotation.x = -Math.PI / 2; p.rotation.z = rot; p.position.set(x, y + 0.012, z); p.renderOrder = 1;
  group.add(p); return p;
}

// ── 灯光池：场景里有几十盏灯，但只给离相机最近、最亮的几盏分配真正的点光源，切换时淡入淡出
export class LightPool {
  constructor(scene, count) {
    this.anchors = []; this.lights = [];
    for (let i = 0; i < count; i++) {
      const l = new THREE.PointLight(0xffc88a, 0, 10, 2); l.userData = { anchor: null, next: null, k: 0 };
      scene.add(l); this.lights.push(l);
    }
    this.t = 0;
  }
  add(pos, { color = 0xffc88a, intensity = 6, distance = 9, zone, flicker = 0 } = {}) {
    this.anchors.push({ pos: pos.clone(), color: new THREE.Color(color), intensity, distance, zone, flicker, seed: Math.random() * 100 });
  }
  update(dt, camPos, zones, time) {
    this.t -= dt;
    if (this.t <= 0) {
      this.t = 0.25;
      // 只用“启用”的灯（画质档决定个数；灯的个数固定不变，避免着色器重新编译）
      const lights = this.lights.filter((l) => l.visible);
      const cands = this.anchors.filter((a) => zones.has(a.zone))
        .map((a) => ({ a, s: a.intensity / (1 + a.pos.distanceToSquared(camPos)) }))
        .sort((x, y) => y.s - x.s).slice(0, lights.length).map((c) => c.a);
      const keep = new Set();
      for (const l of lights) if (l.userData.anchor && cands.includes(l.userData.anchor)) { keep.add(l.userData.anchor); l.userData.next = null; }
      const free = lights.filter((l) => !l.userData.anchor || !keep.has(l.userData.anchor));
      const want = cands.filter((a) => !keep.has(a));
      free.forEach((l, i) => { l.userData.next = want[i] || null; });
    }
    for (const l of this.lights) {
      const u = l.userData;
      if (u.next !== null && u.next !== u.anchor) { u.k -= dt * 4; if (u.k <= 0) { u.k = 0; u.anchor = u.next; u.next = null; if (u.anchor) { l.position.copy(u.anchor.pos); l.color.copy(u.anchor.color); l.distance = u.anchor.distance; } } }
      else if (u.anchor) u.k = Math.min(1, u.k + dt * 3);
      const a = u.anchor;
      let I = a ? a.intensity * u.k : 0;
      if (a && a.flicker) I *= 1 - a.flicker * (0.5 + 0.5 * Math.sin(time * 11 + a.seed) * Math.sin(time * 6.3 + a.seed * 2));
      l.intensity = I;
    }
  }
}
