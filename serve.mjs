// 本地静态服务器（零依赖）：node serve.mjs [端口]，然后打开 http://localhost:8080
// 另带 /api/butler（AI 管家），和 app.py 的同名接口一样：令牌只在服务器（环境变量 MODELSCOPE_API_KEY），
// 规则提示词在 butler.json；没有令牌时回 offline，页面改用馆方资料回答。
// 另带 ME Network 测试网的同源中转：/api/me-rpc（EVM JSON-RPC，只放行白名单方法）和 /api/me-id?address=（查地址绑定的 ME ID）。
// ME 测试网节点只有 http 地址，https 页面直接请求会被浏览器当混合内容拦掉，所以走本站服务器。
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 8080);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary', '.webp': 'image/webp',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };

const B = (() => { try { return JSON.parse(readFileSync(join(ROOT, 'butler.json'), 'utf8')); } catch { return {}; } })();
const KEY = (process.env.MODELSCOPE_API_KEY || process.env.MODELSCOPE_TOKEN || process.env.LLM_API_KEY || '').trim();
const clip = (v, n) => String(v ?? '').slice(0, n);
function messages(req) {
  if (!['chat', 'polish'].includes(req.mode)) return null;
  const it = req.item && typeof req.item === 'object' ? req.item : {};
  const item = Object.fromEntries(['id', 'title', 'en', 'kind', 'floor', 'text', 'by', 'year', 'at', 'source'].map((k) => [k, clip(it[k], k === 'text' ? 600 : 80)]));
  let system = (B.system || []).join('\n') + '\nCurrent item: ' + JSON.stringify(item);
  if (req.mode === 'chat') {
    const q = clip(req.question, 600).trim(); if (!q) return null;
    system += '\nManor catalogue (name · floor · kind): ' + clip(req.catalogue, 4000) + '\n' + (B.chat_task || '');
    const hist = (Array.isArray(req.history) ? req.history : []).slice(-6).filter((m) => m && ['user', 'assistant'].includes(m.role)).map((m) => ({ role: m.role, content: clip(m.content, 600) }));
    return [{ role: 'system', content: system }, ...hist, { role: 'user', content: q }];
  }
  system += '\n' + (B.polish_task || '');
  return [{ role: 'system', content: system }, { role: 'user', content: 'My visitor note: ' + (clip(req.note, 200).trim() || '(not written yet — please write one line from the item name)') }];
}
let lastHit = 0;
async function butler(req, res) {
  const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  if (req.method === 'GET') return send(200, { online: !!KEY });
  let body = ''; for await (const c of req) { body += c; if (body.length > 24000) return send(413, { ok: false, error: 'too_large' }); }
  if (!KEY) return send(200, { ok: false, offline: true, error: 'no_key' });
  if (Date.now() - lastHit < 3000) return send(429, { ok: false, error: 'rate' });
  lastHit = Date.now();
  let msgs; try { msgs = messages(JSON.parse(body)); } catch { msgs = null; }
  if (!msgs) return send(400, { ok: false, error: 'bad_request' });
  const base = (process.env.LLM_BASE_URL || B.base_url || 'https://api-inference.modelscope.cn/v1').replace(/\/+$/, '');
  for (const model of (process.env.LLM_MODEL || B.models || '').split(',').map((s) => s.trim()).filter(Boolean)) {
    try {
      const r = await fetch(base + '/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
        body: JSON.stringify({ model, messages: msgs, temperature: 0.6, max_tokens: 400, stream: false, enable_thinking: false }), signal: AbortSignal.timeout(50000) });
      if (r.status === 401 || r.status === 403) return send(200, { ok: false, offline: true, error: 'auth' });
      if (!r.ok) continue;
      const text = ((await r.json()).choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      if (text) return send(200, { ok: true, text: text.slice(0, 600), model });
    } catch { /* 换下一个模型 */ }
  }
  send(200, { ok: false, offline: true, error: 'upstream' });
}

// ── ME Network 测试网中转（地址来自官方 meta-earth-js-sdk 的 TEST_NET_CONFIG）──
const ME_RPC = process.env.ME_EVM_RPC || 'http://118.175.0.249:8545';
const ME_REST = process.env.ME_HUB_REST || 'http://118.175.0.249:1317';
const RPC_METHODS = new Set(['eth_chainId', 'net_version', 'eth_blockNumber', 'eth_getBlockByNumber', 'eth_gasPrice', 'eth_feeHistory',
  'eth_maxPriorityFeePerGas', 'eth_getBalance', 'eth_getCode', 'eth_getTransactionCount', 'eth_call', 'eth_estimateGas', 'eth_getLogs',
  'eth_getTransactionByHash', 'eth_getTransactionReceipt', 'eth_sendRawTransaction']);
async function meRpc(req, res) {
  const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  if (req.method !== 'POST') return send(405, { error: 'POST only' });
  let body = ''; for await (const c of req) { body += c; if (body.length > 131072) return send(413, { error: 'too_large' }); }
  let calls; try { calls = JSON.parse(body); } catch { return send(400, { error: 'bad_json' }); }
  const list = Array.isArray(calls) ? calls : [calls];
  if (!list.length || list.length > 20 || list.some((c) => !c || !RPC_METHODS.has(c.method))) return send(400, { error: 'method_not_allowed' });
  try {
    const r = await fetch(ME_RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(30000) });
    res.writeHead(r.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(await r.text());
  } catch { send(502, { error: 'me_rpc_unreachable' }); }
}
async function meId(req, res) {
  const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  const addr = new URL(req.url, 'http://x').searchParams.get('address') || '';
  if (!/^me1[02-9ac-hj-np-z]{38}$/.test(addr)) return send(400, { error: 'expected an me1… address' });
  try {
    const r = await fetch(`${ME_REST}/metaearth/kyc/QuerySubAccountDidResponse?sub_account=${addr}`, { signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) return send(200, { hasMeId: true, address: addr, info: j });
    if (/DID not found|failed to get DID by sub-account/.test(j.message || '')) return send(200, { hasMeId: false, address: addr });
    send(502, { error: 'me_hub_error', status: r.status });
  } catch { send(502, { error: 'me_hub_unreachable' }); }
}

createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/api/butler') return await butler(req, res);
    if (p === '/api/me-rpc') return await meRpc(req, res);
    if (p === '/api/me-id') return await meId(req, res);
    let f = normalize(join(ROOT, p));
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    if ((await stat(f)).isDirectory()) f = join(f, 'index.html');
    const body = await readFile(f);
    res.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(PORT, () => console.log(`PinkHighland Manor: http://localhost:${PORT}${KEY ? ' (AI butler: token configured)' : ''}`));
