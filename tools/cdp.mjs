// 极简 Chrome DevTools 协议驱动（零依赖）：用本机 Chrome 无头模式打开页面、执行脚本、截图。
// 只给开发时自测用，游戏运行不需要它。
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ port = 9444, width = 1280, height = 720, gpu = true } = {}) {
  // 端口上已经有别的 Chrome（别的项目的测试）就换一个端口，绝不连上去操控它
  for (let k = 0; k < 60; k++) {
    try { await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(400) }); port = 9400 + Math.floor(Math.random() * 500); }
    catch { break; }
  }
  const dir = mkdtempSync(join(tmpdir(), 'phd-chrome-'));
  const flags = [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required', `--window-size=${width},${height}`,
    '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
    ...(gpu ? ['--use-angle=metal', '--enable-gpu'] : ['--enable-unsafe-swiftshader']),
    ...(process.env.UNCAPPED ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []),
    'about:blank',
  ];
  const proc = spawn(CHROME, flags, { stdio: 'ignore' });
  let target = null;
  for (let i = 0; i < 80 && !target; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === 'page');
    } catch (e) { /* 还没起来 */ }
  }
  if (!target) { proc.kill(); throw new Error('Chrome 没有启动'); }
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const logs = [], errors = [];
  const listeners = new Map(); // 事件订阅（如 Page.screencastFrame），录屏用
  const on = (method, fn) => { if (!listeners.has(method)) listeners.set(method, new Set()); listeners.get(method).add(fn); return () => listeners.get(method).delete(fn); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.method && listeners.has(m.method)) for (const fn of listeners.get(m.method)) { try { fn(m.params); } catch (e) { /* 订阅者自己的错 */ } }
    if (m.id && pending.has(m.id)) {
      const { res, rej } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) rej(new Error(m.error.message)); else res(m.result);
      return;
    }
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map((a) => (a.value !== undefined ? String(a.value) : (a.description || a.type))).join(' ');
      logs.push({ type: m.params.type, text });
      if (m.params.type === 'error') errors.push('console.error: ' + text);
    } else if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails;
      errors.push('EXCEPTION: ' + ((d.exception && d.exception.description) || d.text) + ' @' + (d.url || '') + ':' + d.lineNumber);
    } else if (m.method === 'Log.entryAdded') {
      const e = m.params.entry;
      if (e.level === 'error') errors.push('LOG: ' + e.text + ' ' + (e.url || ''));
    }
  };
  const send = (method, params = {}) => new Promise((res, rej) => {
    const i = ++id;
    pending.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });

  async function ev(expr, awaitPromise = true) {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) {
      throw new Error('eval 失败: ' + ((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text) + '\n  in: ' + expr.slice(0, 200));
    }
    return r.result.value;
  }
  async function goto(url) { await send('Page.navigate', { url }); await sleep(300); }
  async function waitFor(expr, timeout = 30000, label = expr) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      try { if (await ev(expr)) return true; } catch (e) { /* 页面还在跳转 */ }
      await sleep(150);
    }
    throw new Error('等待超时: ' + label + (errors.length ? '\n页面报错:\n' + errors.slice(-5).join('\n') : ''));
  }
  async function shot(file, { quality = 80 } = {}) {
    const r = await send('Page.captureScreenshot', { format: file.endsWith('.png') ? 'png' : 'jpeg', quality });
    writeFileSync(file, Buffer.from(r.data, 'base64'));
    return file;
  }
  async function key(type, key, code, keyCode) {
    await send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
  }
  async function resize(w, h, mobile = false) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });
  }
  async function close() { try { ws.close(); } catch (e) { /* 已关 */ } proc.kill(); }
  return { send, ev, goto, waitFor, shot, key, resize, close, logs, errors, sleep, on };
}
