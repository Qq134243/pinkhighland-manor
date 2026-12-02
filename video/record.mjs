// Frame-by-frame recorder for the HARBOR demo video.
// The page's animation clock (performance.now + requestAnimationFrame) is taken over, so each video frame is
// exactly 1/30 s of manor time no matter how slowly headless Chrome renders it: camera moves stay smooth.
// Network, wallet and chain calls still run in real time (they simply finish "faster" in video time).
//   needs: node ../serve.mjs 8090 running; chain/.env.demo (ME ID demo account); out/durations.json (voice.mjs)
//   node record.mjs [sceneId ...]     → out/frames/<scene>/00001.jpg … and out/clips/<scene>.mp4
import { launch, sleep } from '../tools/cdp.mjs';
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const FPS = 30, W = 1920, H = 1080, PAD = 0.7, LEAD = 0.35, LEAD_FIRST = 0.9;
const SCRIPT = JSON.parse(readFileSync(new URL('./script.json', import.meta.url), 'utf8'));
// Subtitle cues: split each segment into sentence-sized chunks (≤ 90 chars) and share the narration time by length.
function cuesFor(id, text, start, dur) {
  const parts = [];
  for (const sent of text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g).map((x) => x.trim()).filter(Boolean)) {
    if (sent.length <= 90) { parts.push(sent); continue; }
    let cur = '';
    for (const w of sent.split(/(?<=[,:;])\s+/)) { if (cur && (cur + ' ' + w).length > 90) { parts.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
    if (cur) parts.push(cur);
  }
  // merge runs of very short sentences ("No invoices. No waiting.") into one line
  for (let i = 0; i < parts.length - 1; i++) {
    if (parts[i].length < 30 && parts[i + 1].length < 30 && (parts[i] + ' ' + parts[i + 1]).length <= 64) { parts.splice(i, 2, parts[i] + ' ' + parts[i + 1]); i--; }
  }
  // Align to the real audio: find the spoken stretches between pauses, then give each subtitle chunk the
  // stretches whose position (in speaking time) falls inside the chunk's share of the text.
  const speech = speechIntervals(id, dur);
  const total = speech.reduce((a, x) => a + (x[1] - x[0]), 0);
  const weight = parts.map((x) => x.length), wsum = weight.reduce((a, b) => a + b, 0);
  const bounds = []; let acc = 0; for (const w of weight) { bounds.push([acc / wsum, (acc + w) / wsum]); acc += w; }
  const groups = parts.map(() => []); let st = 0;
  for (const iv of speech) {
    const mid = (st + (iv[1] - iv[0]) / 2) / total; st += iv[1] - iv[0];
    let k = bounds.findIndex(([a, b]) => mid >= a && mid < b); if (k < 0) k = parts.length - 1;
    groups[k].push(iv);
  }
  const cues = [];
  parts.forEach((x, i) => {
    const g = groups[i];
    if (g.length) cues.push({ text: x, start: g[0][0], end: g[g.length - 1][1] });
    else { const prev = cues[cues.length - 1]; cues.push({ text: x, start: prev ? prev.end : 0, end: (prev ? prev.end : 0) + 1.5 }); }
  });
  // linger a little after speech, but never overlap the next line
  for (let i = 0; i < cues.length; i++) cues[i].end = Math.min(cues[i].end + 0.35, i + 1 < cues.length ? cues[i + 1].start - 0.05 : dur + 0.4);
  for (let i = 0; i < cues.length; i++) if (cues[i].end < cues[i].start + 0.8) { // safety net: never shorter than 0.8 s or reversed
    cues[i].end = cues[i].start + 0.8; if (i + 1 < cues.length && cues[i + 1].start < cues[i].end) cues[i + 1].start = cues[i].end; }
  return cues.map((c) => ({ text: c.text, start: start + c.start, end: start + c.end }));
}
function speechIntervals(id, dur) {
  const txt = execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "out/seg-${id}.wav" -af silencedetect=noise=-38dB:d=0.35 -f null - 2>&1 || true`]).toString();
  const sil = []; let s0 = null;
  for (const m of txt.matchAll(/silence_(start|end): ([\d.]+)/g)) { if (m[1] === 'start') s0 = +m[2]; else { sil.push([s0 ?? 0, +m[2]]); s0 = null; } }
  if (s0 !== null) sil.push([s0, dur]);
  const out = []; let t = 0;
  for (const [a, b] of sil) { if (a - t > 0.05) out.push([t, a]); t = b; }
  if (dur - t > 0.05) out.push([t, dur]);
  return out.length ? out : [[0, dur]];
}
const DUR = JSON.parse(readFileSync(new URL('./out/durations.json', import.meta.url), 'utf8'));
const KEY = readFileSync(new URL('../chain/.env.demo', import.meta.url), 'utf8').match(/DEMO_KEY=(\S+)/)[1];
const only = process.argv.slice(2);

// ── virtual clock + demo wallet, injected before the page's own scripts ──
const SHIM = `(() => {
  const nativeRAF = window.requestAnimationFrame.bind(window), nativeNow = performance.now.bind(performance);
  let virtual = false, vt = 0, q = [], id = 0;
  performance.now = () => (virtual ? vt : nativeNow());
  window.requestAnimationFrame = (cb) => { if (!virtual) return nativeRAF(cb); const i = ++id; q.push([i, cb]); return i; };
  window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); };
  window.__virtual = () => { if (!virtual) { vt = nativeNow(); virtual = true; } };
  window.__advance = (ms) => { vt += ms; const run = q; q = []; for (const [, cb] of run) { try { cb(vt); } catch (e) { console.error(e); } } return run.length; };
})();
(() => {
  const KEY = ${JSON.stringify(KEY)}, RPC = 'https://beta-hub-8545.explorer-testnet.me';
  let wallet = null, account = null;
  const rpc = async (method, params) => { const r = await fetch(RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }); const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.message), j.error); return j.result; };
  const get = async () => { if (!wallet) { const E = await import('/vendor/ethers/ethers.min.js'); wallet = new E.Wallet(KEY, new E.JsonRpcProvider(RPC, 400, { staticNetwork: true })); account = wallet.address.toLowerCase(); } return wallet; };
  window.ethereum = { on() {}, removeListener() {}, async request({ method, params = [] }) {
    const w = await get();
    if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [account];
    if (method === 'eth_chainId') return '0x190';
    if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain' || method === 'wallet_requestPermissions') return null;
    if (method === 'eth_sendTransaction') { const t = params[0]; const tx = await w.sendTransaction({ to: t.to, data: t.data, value: t.value ? BigInt(t.value) : 0n, gasLimit: t.gas ? BigInt(t.gas) : undefined }); return tx.hash; }
    return rpc(method, params);
  } };
})();`;

// ── camera helpers (x, y, z, yaw, pitch); smoothstep between key poses ──
const ease = (t) => t * t * (3 - 2 * t);
const lerpPose = (a, b, t) => a.map((v, i) => v + (b[i] - v) * ease(t));
// shot = { from, to, share } : share of the scene's length
function cameraAt(shots, u) {
  let acc = 0;
  for (const s of shots) { if (u <= acc + s.share || s === shots[shots.length - 1]) return lerpPose(s.from, s.to, Math.min(1, Math.max(0, (u - acc) / s.share))); acc += s.share; }
}
const P = {
  sky: [-3, 0, 36, 0.08, 0.30], yard: [-1.5, 0, 21, 0.05, 0.06], door: [0, 0, 8, 0, 0.08],
  hallA: [1.5, 0.9, -1.5, 0.75, 0.04], hallB: [-1.5, 0.9, -3.5, -0.35, 0.02], fire: [-5, 0.9, -7.6, 0, -0.04],
  galA: [9.6, 7.5, -4.2, 1.45, 0.02], galB: [4.0, 7.5, -5.4, 0.9, -0.05], case1: [7.6, 7.5, -6.7, 0, -0.40], case2: [2.6, 7.5, -6.7, 0.15, -0.40],
  libA: [9.8, 14.1, -4.6, 1.75, 0.02], libB: [5.0, 14.1, -6.0, 1.2, -0.02], astro: [9.9, 14.1, -9.8, 0.05, -0.30], study: [-8, 14.1, -9, 2.2, 0],
  night: [-12, 0, 23, 0.75, 0.04], night2: [-6, 0, 30, 0.25, 0.12],
};

// ── scenes: camera shots and/or timed actions (t in seconds from scene start) ──
const type = (sel, text) => `(async()=>{const el=document.querySelector(${JSON.stringify(sel)});el.focus();for(let i=1;i<=${text.length};i++){el.value=${JSON.stringify(text)}.slice(0,i);el.dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,28));}return 1})()`;
const click = (sel, re) => re
  ? `(()=>{const b=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>${re}.test(x.textContent));b&&b.click();return !!b})()`
  : `(()=>{const b=document.querySelector(${JSON.stringify(sel)});b&&b.click();return !!b})()`;
const scroll = (sel, block = 'center') => `(()=>{const e=document.querySelector(${JSON.stringify(sel)});e&&e.scrollIntoView({block:'${block}',behavior:'smooth'});return 1})()`;
const SCENES = {
  '01-cover': { setup: [], actions: [[0.72, "document.querySelector('#enter').click()"]] },
  '02-forecourt': { setup: ["document.querySelector('#begin').click()", "__tour.setTime('dusk')"], shots: [{ from: P.sky, to: P.yard, share: 0.55 }, { from: P.yard, to: P.door, share: 0.45 }] },
  '03-hall': { shots: [{ from: P.hallA, to: P.hallB, share: 0.6 }, { from: P.hallB, to: P.fire, share: 0.4 }] },
  '04-gallery': { shots: [{ from: P.galA, to: P.galB, share: 0.5 }, { from: P.case1, to: P.case2, share: 0.5 }] },
  '05-library': { shots: [{ from: P.libA, to: P.libB, share: 0.55 }, { from: P.astro, to: [9.6, 14.1, -9.4, -0.25, -0.22], share: 0.45 }] },
  '06-wallet': { setup: ["__tour.teleport(...[0, 0.9, -2.2, 0.15, 0])"], actions: [
    [0.05, "document.querySelector('[data-cp=story]').click()"],
    [0.12, "(()=>{const b=document.querySelector('.cp-index-list [data-key=\"work-gem-necklace\"]');b&&b.click();return 1})()"],
    [0.42, click('.cp-chain-bar button', '/Connect Wallet/')]] },
  '07-support': { actions: [
    [0.02, scroll('.cp-chain-slot-story')],
    [0.10, type('.cp-chain-msg', 'Beautiful work. Thank you.')],
    [0.30, click('.cp-chain-slot-story button', '/Support This Work/')],
    [0.55, scroll('.cp-chain-slot-story .cp-status')]] },
  '08-keepsake': { actions: [
    [0.02, "[...document.querySelectorAll('.cp-tab')][2].click()"],
    [0.06, "(()=>{const s=document.querySelector('.cp-v-keepsake select');s.value='work-gem-necklace';s.dispatchEvent(new Event('change'));return 1})()"],
    [0.10, type('.cp-v-keepsake input', 'A Night Visitor')],
    [0.18, "(()=>{const t=document.querySelector('.cp-v-keepsake textarea');t.value='';return 1})()"],
    [0.19, type('.cp-v-keepsake textarea', 'Three hundred and thirty-three stones, and every one of them caught the lamplight.')],
    [0.36, scroll('.cp-card-preview .cp-canvas')],
    [0.55, scroll('.cp-card-preview .cp-chain-box')],
    [0.60, click('.cp-card-preview .cp-chain-box button', '/Mint on ME/')]] },
  '09-wishes': { setup: ["__tour.companion._cloud={database:{from:()=>({insert:async()=>({error:null}),select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[]})})}}"], actions: [
    [0.01, "[...document.querySelectorAll('.cp-tab')][3].click()"],
    [0.03, scroll('.wr-river')],
    [0.32, "document.querySelector('.wr-invite button').click()"],
    [0.36, type('.wr-form textarea', 'To walk the long gallery at dusk, with my grandmother, one more time.')],
    [0.58, "document.querySelector('.wr-form form').requestSubmit()"],
    [0.62, scroll('.wr-done')],
    [0.66, "(()=>{const b=document.querySelector('.wr-done .cp-chain-anchor button');b&&b.click();return 1})()"]] },
  '10-butler': { actions: [
    [0.02, "[...document.querySelectorAll('.cp-tab')][1].click()"],
    [0.06, "(()=>{const s=document.querySelector('.cp-v-chat select');s.value='X-A03';s.dispatchEvent(new Event('change'));return 1})()"],
    [0.12, type('.cp-v-chat textarea', 'Is it an antique?')],
    [0.30, "document.querySelector('.cp-v-chat form').requestSubmit()"]] },
  '11-closing': { setup: ["__tour.companion.close()", "__tour.setTime('night')"], shots: [{ from: P.night, to: P.night2, share: 1 }], actions: [[0.42, 'window.__titleCard()']] },
};

const TITLE_CARD = `window.__titleCard = () => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-items:center;background:radial-gradient(ellipse at center,rgba(10,6,4,.55),rgba(10,6,4,.85));opacity:0;transition:opacity 1.2s;color:#f3e8d6;text-align:center;font-family:"Cormorant Garamond",Georgia,serif';
  d.innerHTML = '<div><div style="font:400 11px Cinzel,serif;letter-spacing:.5em;color:#c9a45a">METAEARTH HACKATHON 2026 · HARBOR</div>'
    + '<div style="font:400 54px Cinzel,serif;letter-spacing:.08em;margin:14px 0 4px">PinkHighland Manor</div>'
    + '<div style="font:italic 400 22px \\'Cormorant Garamond\\',serif;color:#e8d3b0">Keepsakes, wishes and patronage, recorded on ME Network</div>'
    + '<div style="margin:28px auto 0;font:400 13px/1.9 system-ui,sans-serif;color:#d9c7aa;max-width:900px">'
    + 'ME Network testnet · EVM chain ID 400<br>ManorKeepsake 0x974f…0007 · PatronageSplitter 0xbe77…8A2f · ProvenanceRegistry 0x4182…6C8A<br>'
    + '<span style="color:#e8c791">huggingface.co/spaces/haocheno/pinkhighland-manor</span> · github.com/Qq134243/pinkhighland-manor</div></div>';
  document.body.append(d); requestAnimationFrame(() => { d.style.opacity = '1'; }); setTimeout(() => { d.style.opacity = '1'; }, 50);
};`;

const SUB_CSS = `window.__sub = (t) => { let d = document.getElementById('__sub'); if (!d) { d = document.createElement('div'); d.id = '__sub';
  d.style.cssText = 'position:fixed;left:50%;bottom:30px;transform:translateX(-50%);z-index:200;max-width:1060px;padding:6px 18px 8px;text-align:center;font:500 25px/1.32 "Cormorant Garamond",Georgia,serif;color:#fbf3e4;background:rgba(12,8,6,.58);border-radius:4px;text-shadow:0 2px 6px rgba(0,0,0,.8);letter-spacing:.01em;pointer-events:none';
  document.body.append(d); } d.textContent = t || ''; d.style.display = t ? 'block' : 'none'; };`;
mkdirSync('out/frames', { recursive: true }); mkdirSync('out/clips', { recursive: true });
const b = await launch({ port: 9990, width: W / 1.5, height: H / 1.5 });
// 1280×720 CSS pixels at 1.5× density → 1920×1080 frames with the interface 1.5× larger (readable in a video)
await b.send('Emulation.setDeviceMetricsOverride', { width: W / 1.5, height: H / 1.5, deviceScaleFactor: 1.5, mobile: false });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: SHIM });
await b.goto('http://localhost:8090/?q=high');
await b.waitFor('window.__tour && window.__tour.ready', 240000, 'ready');
await b.ev(TITLE_CARD + '; 1'); await b.ev(SUB_CSS + '; 1');
await sleep(1500);
await b.ev('window.__virtual(); 1');
const adv = (ms) => b.ev(`window.__advance(${ms})`);
for (let i = 0; i < 20; i++) await adv(1000 / FPS); // settle

let first = true, clock = 0; const timeline = [];
for (const [id, sc] of Object.entries(SCENES)) {
  const want = !only.length || only.includes(id);
  const lead = first ? LEAD_FIRST : LEAD; first = false;
  const n = Math.round(((DUR[id] || 6) + lead + PAD) * FPS), seconds = n / FPS;
  const text = SCRIPT.segments.find((x) => x.id === id).text;
  const cues = cuesFor(id, text, lead, DUR[id] || 6);
  timeline.push({ id, start: clock, seconds, lead, voice: DUR[id] || 6, cues: cues.map((c) => ({ ...c, start: c.start + clock, end: c.end + clock })) });
  clock += seconds;
  for (const s of sc.setup || []) await b.ev(s + '; 1');
  if (sc.shots) { const p = cameraAt(sc.shots, 0); await b.ev(`__tour.teleport(${p.join(',')})`); }
  for (let i = 0; i < 8; i++) { await adv(1000 / FPS); await sleep(20); }
  const dir = `out/frames/${id}`; if (want) { rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true }); }
  const acts = (sc.actions || []).map(([u, js]) => ({ at: Math.round(u * n), js })), t0 = Date.now();
  for (let f = 0; f < n; f++) {
    for (const a of acts) if (a.at === f) b.ev(a.js).catch((e) => console.warn(id, 'action failed:', e.message.slice(0, 120)));
    const tt = f / FPS, cue = cues.find((c) => tt >= c.start && tt < c.end);
    if ((cue?.text || '') !== (sc._sub || '')) { sc._sub = cue?.text || ''; await b.ev(`window.__sub(${JSON.stringify(sc._sub)}); 1`); }
    if (sc.shots) { const p = cameraAt(sc.shots, f / (n - 1)); await b.ev(`__tour.teleport(${p.map((v) => v.toFixed(4)).join(',')})`); }
    await adv(1000 / FPS);
    if (want) { const r = await b.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 }); writeFileSync(`${dir}/${String(f + 1).padStart(5, '0')}.jpg`, Buffer.from(r.data, 'base64')); }
    else await sleep(8);
  }
  if (want) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%05d.jpg`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', `out/clips/${id}.mp4`]);
    console.log(id, `${n} frames (${seconds.toFixed(1)}s) in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
}
await b.ev('window.__sub(""); 1');
if (!only.length) writeFileSync('out/timeline.json', JSON.stringify(timeline, null, 2));
const errs = b.errors.filter((e) => !/metaearth\/(kyc|did)\/|\/api\/butler|favicon/.test(e));
if (errs.length) console.log('page errors:', [...new Set(errs)].slice(0, 8));
await b.close();
