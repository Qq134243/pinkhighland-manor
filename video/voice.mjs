// 按 script.json 逐段生成旁白：用选定的参考嗓音（ref）克隆，保证全片是同一副嗓子。
//   node voice.mjs            → out/seg-<id>.wav 和 out/durations.json（已有的段落跳过；加 --force 重做）
//   node voice.mjs 07-support → 只重做这一段
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { clone } from './tts.mjs';
const S = JSON.parse(readFileSync(new URL('./script.json', import.meta.url), 'utf8'));
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const force = process.argv.includes('--force') || only.length > 0;
const dur = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
const out = {};
for (const s of S.segments) await (async () => {
  const f = `out/seg-${s.id}.wav`;
  if ((only.length && !only.includes(s.id)) || (!force && existsSync(f))) { if (existsSync(f)) out[s.id] = dur(f); return; }
  const wav = await clone(S.ref, S.base_context + ' ' + s.context, s.text);
  writeFileSync(f, wav); out[s.id] = dur(f);
  console.log(s.id, out[s.id].toFixed(2) + 's');
})(); // 一段一段来：MiMo 有并发限制（429）
const all = Object.fromEntries(S.segments.map((s) => [s.id, out[s.id] ?? (existsSync(`out/seg-${s.id}.wav`) ? dur(`out/seg-${s.id}.wav`) : null)]));
writeFileSync('out/durations.json', JSON.stringify(all, null, 2));
console.log('total', Object.values(all).reduce((a, b) => a + (b || 0), 0).toFixed(1) + 's');
