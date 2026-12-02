// MiMo V2.5 TTS（小米，OpenAI 兼容接口）。key 在 video/.env（MIMO_API_KEY=…，不进 git）。
//   node tts.mjs design "<voice description>" "<text>" out.wav      音色设计
//   node tts.mjs clone  ref.wav "<style context>" "<text>" out.wav   用参考音频克隆同一副嗓子
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const env = readFileSync(new URL('./.env', import.meta.url), 'utf8');
const KEY = (env.match(/^MIMO_API_KEY=(.+)$/m) || [])[1]?.trim();
if (!KEY) throw new Error('MIMO_API_KEY missing in video/.env');
const BASE = 'https://api.xiaomimimo.com/v1';

export async function tts({ model, messages, audio }) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    const r = await fetch(BASE + '/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + KEY },
      body: JSON.stringify({ model, messages, audio }), signal: AbortSignal.timeout(180000),
    });
    const j = await r.json().catch(() => ({}));
    const data = j?.choices?.[0]?.message?.audio?.data;
    if (r.ok && data) return Buffer.from(data, 'base64');
    console.error(`tts attempt ${attempt} failed: HTTP ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
    await new Promise((s) => setTimeout(s, (r.status === 429 ? 8000 : 3000) * attempt));
  }
  throw new Error('MiMo TTS failed');
}
export const design = (voice, text) => tts({ model: 'mimo-v2.5-tts-voicedesign', messages: [{ role: 'user', content: voice }, { role: 'assistant', content: text }], audio: { format: 'wav' } });
export function clone(refWav, context, text) {
  const ref = 'data:audio/wav;base64,' + readFileSync(refWav).toString('base64');
  const messages = [];
  if (context) messages.push({ role: 'user', content: context });
  messages.push({ role: 'assistant', content: text });
  return tts({ model: 'mimo-v2.5-tts-voiceclone', messages, audio: { format: 'wav', voice: ref } });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, a, b, c, d] = process.argv.slice(2);
  if (cmd === 'design') writeFileSync(c, await design(a, b));
  else if (cmd === 'clone') writeFileSync(d, await clone(a, b, c));
  else { console.log('usage: node tts.mjs design|clone …'); process.exit(1); }
  console.log('ok');
}
