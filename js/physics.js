// 碰撞与行走：不用物理引擎，按“可走地面 + 平面阻挡体”做。
//   地面 surfaces：给定 (x,z) 返回可站立的高度（可能多个，比如螺旋楼梯上下两圈）。
//   阻挡 colliders：俯视平面上的圆 / 旋转矩形 / 线段（带厚度），每个都有高度范围 [y0,y1]，
//                   只挡与玩家身体高度重叠的那些（所以人能从楼梯下面走过，桌子挡人但吊灯不挡）。
// 规则：脚下必须有地面，且高度差在“可迈上 0.5m / 可走下 0.75m”内，否则这一步不走——
//       所以不会掉下楼梯井，也不会穿墙、穿家具。
import * as THREE from 'three';

export const STEP_UP = 0.5, STEP_DOWN = 0.75;

export class Physics {
  constructor() { this.surfaces = []; this.colliders = []; this.grid = new Map(); this.cell = 4; }

  // ── 地面
  addFlat(x0, z0, x1, z1, h, opts = {}) {
    const s = { kind: 'flat', x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h, holes: opts.holes || [], name: opts.name };
    s.heights = (x, z, out) => {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) return;
      for (const hole of s.holes) if (hole(x, z)) return;
      out.push(s.h);
    };
    this.surfaces.push(s); return s;
  }
  // 斜面（台阶的碰撞做成平滑坡面）：沿 axis ('x'|'z') 从 a 处高度 ha 线性变到 b 处 hb
  addRamp(x0, z0, x1, z1, axis, a, ha, b, hb) {
    const s = { kind: 'ramp', x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1) };
    s.heights = (x, z, out) => {
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) return;
      const v = axis === 'x' ? x : z;
      const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
      out.push(ha + (hb - ha) * t);
    };
    this.surfaces.push(s); return s;
  }
  // 螺旋楼梯：圆心 (cx,cz)，可走环带 [r0,r1]，起始角 a0（弧度，按 atan2(dz,dx)），
  // 角度增加方向上升，每圈升 rise，从 y0 开始，共 turns 圈。
  addHelix(cx, cz, r0, r1, a0, y0, rise, turns) {
    const s = { kind: 'helix', cx, cz, r0, r1 };
    const TAU = Math.PI * 2, uMax = turns * TAU;
    s.heights = (x, z, out) => {
      const dx = x - cx, dz = z - cz, r = Math.hypot(dx, dz);
      if (r < r0 || r > r1) return;
      let th = Math.atan2(dz, dx) - a0; th = ((th % TAU) + TAU) % TAU;
      for (let k = 0; k <= turns; k++) {
        const u = th + k * TAU;
        if (u <= uMax + 1e-6) out.push(y0 + u * rise / TAU);
      }
      // 正好在起点 / 终点那条线上
      if (th > TAU - 0.02) out.push(y0);
    };
    s.heightAtU = (u) => y0 + u * rise / TAU;
    this.surfaces.push(s); return s;
  }

  _hs = [];
  groundAt(x, z, y, up = STEP_UP, down = STEP_DOWN) {
    const hs = this._hs; hs.length = 0;
    for (const s of this.surfaces) s.heights(x, z, hs);
    let best = null;
    for (const h of hs) if (h <= y + up && h >= y - down && (best === null || h > best)) best = h;
    return best;
  }
  // 不限高度差，取最接近 y 的地面（传送落点用）
  nearestGround(x, z, y) {
    const hs = this._hs; hs.length = 0;
    for (const s of this.surfaces) s.heights(x, z, hs);
    let best = null;
    for (const h of hs) if (best === null || Math.abs(h - y) < Math.abs(best - y)) best = h;
    return best;
  }

  // ── 阻挡体
  _add(c) {
    const b = c.bounds;
    for (let gx = Math.floor(b[0] / this.cell); gx <= Math.floor(b[2] / this.cell); gx++)
      for (let gz = Math.floor(b[1] / this.cell); gz <= Math.floor(b[3] / this.cell); gz++) {
        const k = gx * 10007 + gz; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(c);
      }
    this.colliders.push(c); return c;
  }
  circle(x, z, r, y0, y1, tag) { return this._add({ type: 'c', x, z, r, y0, y1, tag, bounds: [x - r, z - r, x + r, z + r] }); }
  // 旋转矩形：中心、半宽 hx（沿自身 x）、半深 hz、绕 y 旋转 rot
  box(x, z, hx, hz, rot, y0, y1, tag) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const ex = Math.abs(c * hx) + Math.abs(s * hz), ez = Math.abs(s * hx) + Math.abs(c * hz);
    return this._add({ type: 'b', x, z, hx, hz, c, s, y0, y1, tag, bounds: [x - ex, z - ez, x + ex, z + ez] });
  }
  // 线段墙（厚度 t 的一半作为半径）
  seg(ax, az, bx, bz, t, y0, y1, tag) {
    const r = t / 2;
    return this._add({ type: 's', ax, az, bx, bz, r, y0, y1, tag, bounds: [Math.min(ax, bx) - r, Math.min(az, bz) - r, Math.max(ax, bx) + r, Math.max(az, bz) + r] });
  }
  // 轴对齐墙体（矩形）
  aabb(x0, z0, x1, z1, y0, y1, tag) {
    return this.box((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(z1 - z0) / 2, 0, y0, y1, tag);
  }

  _near = [];
  nearby(x, z, r) {
    const out = this._near; out.length = 0;
    const seen = this._seen || (this._seen = new Set()); seen.clear();
    for (let gx = Math.floor((x - r) / this.cell); gx <= Math.floor((x + r) / this.cell); gx++)
      for (let gz = Math.floor((z - r) / this.cell); gz <= Math.floor((z + r) / this.cell); gz++) {
        const l = this.grid.get(gx * 10007 + gz); if (!l) continue;
        for (const c of l) if (!seen.has(c)) { seen.add(c); out.push(c); }
      }
    return out;
  }

  // 把半径 R、身体高度 [y+0.25, y+1.75] 的圆柱推出所有阻挡体。返回修正后的 [x,z]
  pushOut(x, z, y, R) {
    const yb = y + 0.25, yt = y + 1.75;
    for (let iter = 0; iter < 4; iter++) {
      let moved = false;
      for (const c of this.nearby(x, z, R + 0.5)) {
        if (c.y1 <= yb || c.y0 >= yt) continue;
        let px, pz, dist, nx, nz, rad;
        if (c.type === 'c') {
          nx = x - c.x; nz = z - c.z; dist = Math.hypot(nx, nz); rad = R + c.r;
          if (dist >= rad) continue;
          if (dist < 1e-6) { nx = 1; nz = 0; dist = 1e-6; }
          x += nx / dist * (rad - dist); z += nz / dist * (rad - dist); moved = true;
        } else if (c.type === 'b') {
          const dx = x - c.x, dz = z - c.z;
          const lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz; // 转到盒子局部（rot 是绕 y 的角，three.js 约定）
          const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
          let ox = lx - qx, oz = lz - qz; dist = Math.hypot(ox, oz);
          if (dist >= R) continue;
          if (dist < 1e-6) { // 圆心在盒子里：从最近的边推出去
            const px2 = c.hx - Math.abs(lx), pz2 = c.hz - Math.abs(lz);
            if (px2 < pz2) { ox = Math.sign(lx) || 1; oz = 0; dist = -px2; } else { ox = 0; oz = Math.sign(lz) || 1; dist = -pz2; }
            const push = R - dist;
            const wx = c.c * ox + c.s * oz, wz = -c.s * ox + c.c * oz;
            x += wx * push; z += wz * push; moved = true; continue;
          }
          const push = R - dist; ox /= dist; oz /= dist;
          const wx = c.c * ox + c.s * oz, wz = -c.s * ox + c.c * oz;
          x += wx * push; z += wz * push; moved = true;
        } else {
          const ex = c.bx - c.ax, ez = c.bz - c.az, L2 = ex * ex + ez * ez;
          let t = L2 > 0 ? ((x - c.ax) * ex + (z - c.az) * ez) / L2 : 0; t = Math.max(0, Math.min(1, t));
          px = c.ax + ex * t; pz = c.az + ez * t;
          nx = x - px; nz = z - pz; dist = Math.hypot(nx, nz); rad = R + c.r;
          if (dist >= rad) continue;
          if (dist < 1e-6) { nx = -ez; nz = ex; dist = Math.hypot(nx, nz) || 1; nx /= dist; nz /= dist; dist = 1e-6; x += nx * rad; z += nz * rad; moved = true; continue; }
          x += nx / dist * (rad - dist); z += nz / dist * (rad - dist); moved = true;
        }
      }
      if (!moved) break;
    }
    return [x, z];
  }

  // 视线 / 点击是否被墙挡住（只看墙类阻挡体）
  blocked(x, z, y) {
    for (const c of this.nearby(x, z, 0.1)) {
      if (c.y1 <= y || c.y0 >= y || c.tag !== 'wall') continue;
      if (c.type === 'b') {
        const dx = x - c.x, dz = z - c.z, lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz;
        if (Math.abs(lx) < c.hx && Math.abs(lz) < c.hz) return true;
      }
    }
    return false;
  }
}

// 第一人称控制器：平滑加减速、步高平滑、轻微头部晃动、鼠标视角平滑
export class Player {
  constructor(physics, camera) {
    this.p = physics; this.cam = camera;
    this.pos = new THREE.Vector3(0, 0, 20); this.yv = 0; // yv = 视觉上平滑过的脚底高度
    this.vel = new THREE.Vector2();
    this.yaw = 0; this.pitch = 0; this.tyaw = 0; this.tpitch = 0;
    this.R = 0.3; this.eye = 1.62; this.walk = 2.4; this.run = 4.6;
    this.input = { f: 0, s: 0, run: false };
    this.bob = 0; this.bobAmt = 0; this.enabled = false;
  }
  place(x, y, z, yaw = this.yaw, pitch = 0) {
    const g = this.p.nearestGround(x, z, y);
    this.pos.set(x, g ?? y, z); this.yv = this.pos.y; this.vel.set(0, 0);
    this.yaw = this.tyaw = yaw; this.pitch = this.tpitch = pitch; this.apply(0);
  }
  look(dx, dy) {
    this.tyaw -= dx; this.tpitch = Math.max(-1.35, Math.min(1.35, this.tpitch - dy));
  }
  update(dt) {
    // 视角平滑（很轻，保持跟手）
    const k = 1 - Math.exp(-dt * 28);
    this.yaw += (this.tyaw - this.yaw) * k; this.pitch += (this.tpitch - this.pitch) * k;
    // 目标速度
    const { f, s, run } = this.input;
    let ix = 0, iz = 0;
    if (this.enabled) {
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      ix = -sy * f + cy * s; iz = -cy * f - sy * s;
      const L = Math.hypot(ix, iz); if (L > 1) { ix /= L; iz /= L; }
    }
    const sp = run ? this.run : this.walk;
    const acc = 1 - Math.exp(-dt * (ix || iz ? 9 : 12));
    this.vel.x += (ix * sp - this.vel.x) * acc; this.vel.y += (iz * sp - this.vel.y) * acc;
    // 分步移动
    const dist = Math.hypot(this.vel.x, this.vel.y) * dt;
    const n = Math.max(1, Math.ceil(dist / 0.08));
    for (let i = 0; i < n; i++) this.step(this.vel.x * dt / n, this.vel.y * dt / n);
    // 高度平滑：上台阶快、下台阶略慢
    const dy = this.pos.y - this.yv;
    this.yv += dy * (1 - Math.exp(-dt * (dy > 0 ? 16 : 12)));
    if (Math.abs(dy) > 2) this.yv = this.pos.y;
    // 头部晃动
    const speed = Math.hypot(this.vel.x, this.vel.y);
    this.bob += speed * dt * 2.1;
    this.bobAmt += ((speed > 0.4 ? Math.min(1, speed / this.run) : 0) - this.bobAmt) * (1 - Math.exp(-dt * 6));
    this.apply(dt);
  }
  step(dx, dz) {
    const P = this.p, y = this.pos.y;
    const tryMove = (nx, nz) => {
      const [px, pz] = P.pushOut(nx, nz, y, this.R);
      const g = P.groundAt(px, pz, y);
      if (g === null) return false;
      // 推出之后再检查一次：新高度下是否还会撞（例如上台阶后碰到更高的东西）
      const [qx, qz] = P.pushOut(px, pz, g, this.R);
      const g2 = P.groundAt(qx, qz, g);
      if (g2 === null) return false;
      this.pos.x = qx; this.pos.z = qz; this.pos.y = g2; return true;
    };
    const x = this.pos.x, z = this.pos.z;
    if (tryMove(x + dx, z + dz)) return;
    if (Math.abs(dx) > 1e-5 && tryMove(x + dx, z)) { this.vel.y *= 0.6; return; }
    if (Math.abs(dz) > 1e-5 && tryMove(x, z + dz)) { this.vel.x *= 0.6; return; }
    this.vel.multiplyScalar(0.5);
  }
  apply() {
    const b = Math.sin(this.bob * 2) * 0.022 * this.bobAmt, sw = Math.cos(this.bob) * 0.012 * this.bobAmt;
    this.cam.position.set(this.pos.x + Math.cos(this.yaw) * sw, this.yv + this.eye + b, this.pos.z - Math.sin(this.yaw) * sw);
    this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
