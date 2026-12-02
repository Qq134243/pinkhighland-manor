// 自测：ME Network 链上功能（js/chain.js）在真实测试网上走一遍。node chain-test.mjs <输出目录>
// 需要：本地服务器 node serve.mjs 8090（或用环境变量 URL 指向线上地址）；chain/.env.test 里有测试访客私钥（chain/scripts/fund-tester.js 生成并打币）。
// 浏览器里没有 MetaMask，这里注入一个最小的 EIP-1193 钱包：签名用测试私钥，其余请求转给测试网 HTTPS 网关。
// 会在 ME 测试网上真实发 4 笔交易（支持 0.01 MEC、铸纪念卡、愿望存证、AI 回答存证），花的是测试币。
import { launch, sleep } from './cdp.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
const out = process.argv[2] || 'out-chain'; mkdirSync(out, { recursive: true });
// KEY_FILE=../chain/.env.demo 可以换成绑定了 ME ID 的演示账户（文件里是 DEMO_KEY=…）
const key = (readFileSync(new URL(process.env.KEY_FILE || '../chain/.env.test', import.meta.url), 'utf8').match(/(?:TEST_VISITOR_KEY|DEMO_KEY)=(\S+)/) || [])[1];
if (!key) throw new Error('没有找到测试私钥（chain/.env.test 或 KEY_FILE）');
const ok = (name, cond, extra = '') => { console.log((cond ? 'ok   ' : 'FAIL ') + name + (extra ? ' — ' + extra : '')); if (!cond) process.exitCode = 1; };

const WALLET = `(() => {
  const KEY = ${JSON.stringify(key)}, RPC = 'https://beta-hub-8545.explorer-testnet.me';
  let wallet = null, account = null;
  const rpc = async (method, params) => { const r = await fetch(RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }); const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.message), j.error); return j.result; };
  const get = async () => { if (!wallet) { const E = await import('/vendor/ethers/ethers.min.js'); wallet = new E.Wallet(KEY, new E.JsonRpcProvider(RPC, 400, { staticNetwork: true })); account = wallet.address.toLowerCase(); } return wallet; };
  window.__walletCalls = [];
  window.ethereum = {
    isTestWallet: true, on() {}, removeListener() {},
    async request({ method, params = [] }) {
      window.__walletCalls.push(method);
      const w = await get();
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [account];
      if (method === 'eth_chainId') return '0x190';
      if (method === 'wallet_switchEthereumChain' || method === 'wallet_addEthereumChain') return null;
      if (method === 'eth_sendTransaction') { const t = params[0]; const tx = await w.sendTransaction({ to: t.to, data: t.data, value: t.value ? BigInt(t.value) : 0n, gasLimit: t.gas ? BigInt(t.gas) : undefined }); return tx.hash; }
      return rpc(method, params);
    },
  };
})();`;

const b = await launch({ port: 9800 + Math.floor(Math.random() * 100), width: 1280, height: 860 });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: WALLET });
await b.goto(process.env.URL || 'http://localhost:8090/?q=low');
await b.waitFor('window.__tour && window.__tour.ready', 180000, 'ready');
await b.ev("document.querySelector('#enter').click(); document.querySelector('#begin').click(); true");
await sleep(800);
ok('页面带链上配置', await b.ev('!!(window.PH_CHAIN && window.PH_CHAIN.enabled)'));

// 0 钱包条
await b.ev("document.querySelector('[data-cp=story]').click(); true");
await b.waitFor("!!document.querySelector('.cp-chain-bar')", 20000, '钱包条');
ok('钱包条出现', true);
await b.ev("[...document.querySelectorAll('.cp-chain-bar button')].find(x=>/Connect Wallet/.test(x.textContent)).click(); true");
await b.waitFor("/0xcb8f|0x[0-9a-f]{4}/i.test(document.querySelector('.cp-chain-addr')?.textContent||'')", 20000, '地址');
await b.waitFor("!/Looking up/.test(document.querySelector('.cp-chain-bar .cp-chip')?.textContent||'Looking up')", 20000, 'ME ID 查询');
const bar = await b.ev("document.querySelector('.cp-chain-bar').innerText.replace(/\\n+/g,' | ')");
ok('钱包已连接 + me1 地址 + ME ID 状态', /me1[0-9a-z]{38}/.test(bar) && /ME ID/.test(bar), bar);

// 1 支持艺术家：手册里选宝石项链
await b.ev("document.querySelector('.cp-index-list [data-key=\"work-gem-necklace\"]').click(); true"); await sleep(1500);
await b.waitFor("/On chain so far/.test(document.querySelector('.cp-chain-slot-story')?.innerText||'')", 20000, '分账记录');
const before = await b.ev("document.querySelector('.cp-chain-slot-story').innerText.match(/On chain so far: (\\d+) supporters/)[1]");
await b.ev("{const i=document.querySelector('.cp-chain-msg'); i.value='Lovely work — from the HARBOR browser test';} [...document.querySelectorAll('.cp-chain-slot-story button')].find(x=>/Support This Work/.test(x.textContent)).click(); true");
await b.waitFor("/Thank you!|didn’t go through|cancelled|Not enough|Could not reach/.test(document.querySelector('.cp-chain-slot-story .cp-status')?.textContent||'')", 120000, '支持交易');
const sup = await b.ev("document.querySelector('.cp-chain-slot-story').innerText");
ok('支持 0.01 MEC 并当场分账', /Thank you!/.test(sup) && /0\.008/.test(sup), sup.split('\n').filter((l) => /Thank|Transaction|On chain|didn’t/.test(l)).join(' | '));
// 状态行先出来，链上统计随后按交易所在区块重新读取
await b.waitFor(`Number((document.querySelector('.cp-chain-slot-story').innerText.match(/On chain so far: (\\d+) supporters/)||[])[1]) > ${before}`, 30000, '支持次数更新').catch(() => {});
const after = await b.ev("(document.querySelector('.cp-chain-slot-story').innerText.match(/On chain so far: (\\d+) supporters/)||[])[1]");
ok('链上支持次数 +1', Number(after) === Number(before) + 1, before + ' → ' + after);
await b.ev("document.querySelector('.cp-chain-slot-story').scrollIntoView({block:'center'}); true"); await sleep(300);
await b.shot(`${out}/1-support.jpg`);

// 2 纪念卡上链
await b.ev("[...document.querySelectorAll('.cp-tab')][2].click(); true");
await b.waitFor('__tour.companion.ready === true', 30000, '纪念卡绘制');
await b.ev("[...document.querySelectorAll('.cp-card-preview button')].find(x=>/Mint on ME/.test(x.textContent)).click(); true");
await b.waitFor("/Minted|didn’t go through|cancelled|Not enough|Could not reach/.test(document.querySelector('.cp-card-preview .cp-chain-box .cp-status')?.textContent||'')", 120000, '铸造交易');
const mint = await b.ev("document.querySelector('.cp-card-preview .cp-chain-box').innerText");
ok('纪念卡铸造成功', /Minted: manor keepsake No\. \d+/.test(mint), mint.split('\n').filter((l) => /Minted|Transaction|fingerprint|didn’t/.test(l)).join(' | '));
await b.ev("document.querySelector('.cp-card-preview .cp-chain-box').scrollIntoView({block:'center'}); true"); await sleep(300);
await b.shot(`${out}/2-keepsake.jpg`);

// 3 愿望存证（愿望投递本身不真的寄出：换成假的云数据库）
await b.ev("[...document.querySelectorAll('.cp-tab')][3].click(); true"); await sleep(1200);
// 海外演示站（*.hf.space）用 chain.js 自带的本机愿望模式，不用替换；其他地址换成假的云数据库
if (!/\.hf\.space/.test(process.env.URL || '')) await b.ev("__tour.companion._cloud={database:{from:()=>({insert:async()=>({error:null}),select(){return this},eq(){return this},order(){return this},limit:async()=>({data:[]})})}}; true");
const wish = 'Browser test wish ' + new Date().toISOString() + ': to walk the long gallery at dusk with my family.';
await b.ev(`document.querySelector('.wr-invite button').click(); {const t=document.querySelector('.wr-form textarea'); t.value=${JSON.stringify(wish)}; document.querySelector('.wr-form form').requestSubmit();} true`);
await b.waitFor("!!document.querySelector('.wr-done .cp-chain-anchor button')", 20000, '愿望存证按钮');
await b.ev("document.querySelector('.wr-done .cp-chain-anchor button').click(); true");
await b.waitFor("/Anchored on ME Network|Confirmed|didn’t go through|cancelled|Not enough|Could not reach/.test(document.querySelector('.wr-done .cp-chain-anchor')?.textContent||'')", 120000, '愿望存证交易');
const wa = await b.ev("document.querySelector('.wr-done .cp-chain-anchor').innerText");
ok('愿望存证上链', /Anchored on ME Network/.test(wa), wa);
await b.ev("document.querySelector('.wr-done').scrollIntoView({block:'center'}); true"); await sleep(300);
await b.shot(`${out}/3-wish.jpg`);

// 4 AI 回答存证：本地没有大模型令牌，这里直接放一条带模型名的回答，检查按钮和上链流程
await b.ev("[...document.querySelectorAll('.cp-tab')][1].click(); true"); await sleep(800);
const ans = 'Browser test answer ' + Date.now() + ': the longcase clock follows a London design of about 1770.';
await b.ev(`{const c=__tour.companion; const m={role:'assistant',content:${JSON.stringify(ans)},model:'Qwen/Qwen3-32B'}; c.session(c.current).push(m); c.addMsg(m);} true`);
ok('AI 回答旁有存证按钮', await b.ev("!!document.querySelector('.cp-log .cp-chain-anchor button')"));
await b.ev("[...document.querySelectorAll('.cp-log .cp-chain-anchor button')].pop().click(); true");
await b.waitFor("/Anchored on ME Network|Confirmed|didn’t go through|cancelled|Not enough|Could not reach/.test([...document.querySelectorAll('.cp-log .cp-chain-anchor')].pop()?.textContent||'')", 120000, 'AI 存证交易');
const aa = await b.ev("[...document.querySelectorAll('.cp-log .cp-chain-anchor')].pop().innerText");
ok('AI 回答存证上链（记模型名）', /Anchored on ME Network/.test(aa) && /Qwen/.test(aa), aa);
await b.shot(`${out}/4-butler.jpg`);

// 5 离线讲解不出现存证按钮
await b.ev(`{const c=__tour.companion; const m={role:'assistant',content:'offline',offline:true}; c.addMsg(m);} true`);
ok('离线讲解没有存证按钮', !(await b.ev("!!document.querySelector('.cp-log .cp-msg:last-child .cp-chain-anchor')")));

// 6 手机宽度下钱包条不溢出
await b.resize(390, 844, true); await sleep(800);
const ovf = await b.ev("(()=>{const s=document.querySelector('.cp-sheet'); return s.scrollWidth - s.clientWidth;})()");
ok('手机宽度不横向溢出', ovf <= 1, 'overflow ' + ovf + 'px');
await b.ev("[...document.querySelectorAll('.cp-tab')][0].click(); true"); await sleep(800);
await b.shot(`${out}/5-mobile.jpg`);

// ME Hub 对「这个地址没有 ME ID」回 HTTP 500（正文是 DID not found），浏览器会记一条资源加载失败，这是预期的
// 纯静态版本（Hugging Face）没有 /api/butler，管家自动改用离线讲解，浏览器会记一条 404，也是预期的
const errs = b.errors.filter((e) => !/metaearth\/(kyc|did)\//.test(e) && !/\/api\/butler/.test(e));
ok('页面没有报错', !errs.length, errs.slice(-3).join(' | '));
console.log('wallet calls:', [...new Set(await b.ev('window.__walletCalls'))].join(', '));
await b.close();
