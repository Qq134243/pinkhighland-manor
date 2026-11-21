// 手机强制横屏：竖着拿手机时，把整个页面转 90°，内容按横屏排版（手机向左横过来看就是正的）；
// 手机系统锁了方向也能横着看。安卓浏览器进全屏后还会再试一次系统级横屏锁定。
// 页面转了以后，触摸点的屏幕坐标要换算回页面坐标：pt()；画面尺寸用 viewW() / viewH()。
export const orient = { rotated: false, touch: false };
const root = document.documentElement;

export function viewW() { return orient.rotated ? window.innerHeight : window.innerWidth; }
export function viewH() { return orient.rotated ? window.innerWidth : window.innerHeight; }
// 屏幕坐标 → 页面坐标（页面绕左上角顺时针转了 90° 再下移一整屏宽）
export function pt(e) { return orient.rotated ? [e.clientY, window.innerWidth - e.clientX] : [e.clientX, e.clientY]; }

export function checkOrientation() {
  const want = orient.touch && window.innerHeight > window.innerWidth && window.innerWidth < 600; // 只管手机（平板竖屏不转）
  orient.rotated = want;
  root.classList.toggle('rot', want);
  root.style.setProperty('--rw', window.innerHeight + 'px');
  root.style.setProperty('--rh', window.innerWidth + 'px');
  return want;
}
export function initOrientation(isTouch) {
  orient.touch = isTouch;
  checkOrientation();
}
// 进入参观时（用户手势里）调用：安卓 Chrome 等支持的浏览器进全屏并锁横屏；不支持的（iPhone Safari）静默跳过，仍用旋转页面
export function tryLockLandscape() {
  if (!orient.touch) return;
  try {
    const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen;
    const p = req ? req.call(el, { navigationUI: 'hide' }) : null;
    const lock = () => screen.orientation && screen.orientation.lock ? screen.orientation.lock('landscape').catch(() => {}) : null;
    if (p && p.then) p.then(lock).catch(() => {}); else lock();
  } catch { /* 不支持 */ }
}
