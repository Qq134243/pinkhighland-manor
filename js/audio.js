// 环境声（WebAudio 现场合成，不需要音频文件）：喷泉水声、壁炉噼啪、夜里的虫鸣、脚步声（石地 / 地毯 / 木地板 / 大理石不同）。
// 浏览器要求用户点击后才能出声，所以在“进入庄园”时启动。
export class Ambience {
  constructor() { this.on = false; this.muted = false; }
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : 0.8; this.master.connect(c.destination);
    // 噪声源
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; d[i] = w; }
    const brown = c.createBuffer(1, len, c.sampleRate), bd = brown.getChannelData(0);
    for (let i = 0; i < len; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) / 1.02; bd[i] = b * 3.5; }
    const loop = (bf) => { const s = c.createBufferSource(); s.buffer = bf; s.loop = true; s.start(); return s; };
    this.noise = buf;
    // 水声：白噪声 → 带通 → 慢速起伏
    const wsrc = loop(buf), wbp = c.createBiquadFilter(); wbp.type = 'bandpass'; wbp.frequency.value = 1400; wbp.Q.value = 0.6;
    const whp = c.createBiquadFilter(); whp.type = 'highpass'; whp.frequency.value = 500;
    this.water = c.createGain(); this.water.gain.value = 0; wsrc.connect(wbp); wbp.connect(whp); whp.connect(this.water); this.water.connect(this.master);
    // 火：低沉的棕噪声 + 随机噼啪
    const fsrc = loop(brown), flp = c.createBiquadFilter(); flp.type = 'lowpass'; flp.frequency.value = 500;
    this.fire = c.createGain(); this.fire.gain.value = 0; fsrc.connect(flp); flp.connect(this.fire); this.fire.connect(this.master);
    // 室外风声（很轻）
    const asrc = loop(brown), alp = c.createBiquadFilter(); alp.type = 'lowpass'; alp.frequency.value = 300;
    this.air = c.createGain(); this.air.gain.value = 0; asrc.connect(alp); alp.connect(this.air); this.air.connect(this.master);
    this.crickT = 0; this.crackT = 0; this.on = true;
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.1); }
  burst({ freq = 800, q = 1, dur = 0.06, gain = 0.3, type = 'bandpass' } = {}) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(), t = c.currentTime;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  chirp() {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.value = 4200 + Math.random() * 600; o.type = 'sine';
    g.gain.value = 0; o.connect(g); g.connect(this.master);
    for (let i = 0; i < 3; i++) { g.gain.setValueAtTime(0, t + i * 0.06); g.gain.linearRampToValueAtTime(0.012, t + i * 0.06 + 0.01); g.gain.linearRampToValueAtTime(0, t + i * 0.06 + 0.04); }
    o.start(t); o.stop(t + 0.25);
  }
  step(surface) {
    if (!this.on) return;
    const S = { stone: { freq: 900, q: 0.8, dur: 0.07, gain: 0.22 }, carpet: { freq: 350, q: 0.6, dur: 0.05, gain: 0.12, type: 'lowpass' }, wood: { freq: 1300, q: 2.5, dur: 0.05, gain: 0.16 }, marble: { freq: 2400, q: 3, dur: 0.05, gain: 0.14 } }[surface] || {};
    this.burst({ ...S, freq: S.freq * (0.9 + Math.random() * 0.2) });
  }
  // 每帧：按距离调各声源音量
  update(dt, cam, { fountain, fire, outside, night }) {
    if (!this.on) return;
    const t = this.ctx.currentTime;
    const dW = Math.hypot(cam.x - fountain.x, cam.z - fountain.z) + Math.abs(cam.y - 1) * 2;
    this.water.gain.setTargetAtTime(outside ? Math.min(0.5, 2.2 / (1 + dW * 0.5)) : Math.min(0.06, 1 / (1 + dW)), t, 0.3);
    const dF = Math.hypot(cam.x - fire.x, cam.z - fire.z) + Math.abs(cam.y - fire.y) * 3;
    const fv = outside ? 0 : Math.min(0.35, 1.4 / (1 + dF * 0.6));
    this.fire.gain.setTargetAtTime(fv, t, 0.3);
    this.air.gain.setTargetAtTime(outside ? 0.05 : 0.008, t, 0.5);
    this.crackT -= dt;
    if (fv > 0.03 && this.crackT <= 0) { this.crackT = 0.08 + Math.random() * 0.5; this.burst({ freq: 2000 + Math.random() * 3000, q: 4, dur: 0.02 + Math.random() * 0.03, gain: fv * (0.4 + Math.random()) }); }
    this.crickT -= dt;
    if (outside && night && this.crickT <= 0) { this.crickT = 0.4 + Math.random() * 1.6; this.chirp(); }
  }
}
