// 背景音乐：五首公有领域的弦乐 / 小提琴录音（美国军乐团弦乐团的演奏，美国政府作品，可免费商用、无需署名）。
// 第一次走进室内（大厅）时开始，随机顺序循环播放；在院子里音量很小，进屋后慢慢升高。
// 文件按需流式加载，不占加载页时间。
export const TRACKS = [
  { file: 'assets/music/elgar-serenade-for-strings.mp3', title: 'Serenade for Strings', composer: 'Edward Elgar', by: 'United States Army Strings' },
  { file: 'assets/music/bach-air.mp3', title: 'Air', composer: 'J. S. Bach', by: 'United States Air Force Strings' },
  { file: 'assets/music/pachelbel-canon.mp3', title: 'Canon in D', composer: 'Johann Pachelbel', by: 'United States Air Force Strolling Strings' },
  { file: 'assets/music/handel-water-music-sarabande.mp3', title: 'Water Music · Sarabande', composer: 'G. F. Handel', by: 'United States Marine Band Chamber Orchestra' },
  { file: 'assets/music/bach-violin-concerto-a-minor-andante.mp3', title: 'Violin Concerto in A minor · Andante', composer: 'J. S. Bach', by: 'United States Marine Band Chamber Orchestra' },
];

export class Music {
  constructor(onTrack) {
    this.onTrack = onTrack; this.enabled = true; this.started = false; this.vol = 0; this.target = 0; this.order = []; this.last = -1;
    this.el = new Audio(); this.el.preload = 'none'; this.el.volume = 0;
    this.el.addEventListener('ended', () => this.next());
    this.el.addEventListener('error', () => setTimeout(() => this.next(), 1500));
  }
  shuffle() {
    const a = TRACKS.map((_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a[0] === this.last && a.length > 1) [a[0], a[1]] = [a[1], a[0]];
    this.order = a;
  }
  next() {
    if (!this.order.length) this.shuffle();
    const i = this.order.shift(); this.last = i;
    const t = TRACKS[i]; this.el.src = t.file; this.el.currentTime = 0;
    if (this.enabled) this.el.play().catch(() => {});
    this.onTrack && this.onTrack(t);
  }
  start() { if (this.started) return; this.started = true; this.next(); }
  setEnabled(on) { this.enabled = on; if (on && this.started) this.el.play().catch(() => {}); if (!on) this.el.pause(); }
  // 每帧：室内 0.42、院子 0.1，平滑过渡
  update(dt, zone) {
    if (!this.started) return;
    this.target = !this.enabled ? 0 : zone === 'ext' ? 0.1 : zone === 'b1' ? 0.3 : 0.42;
    this.vol += (this.target - this.vol) * (1 - Math.exp(-dt * 0.8));
    this.el.volume = Math.max(0, Math.min(1, this.vol));
  }
}
