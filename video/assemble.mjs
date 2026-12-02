// Put the HARBOR demo video together from record.mjs output.
//   node assemble.mjs  → out/PinkHighland-Manor-HARBOR-demo.mp4 (+ .srt)
// Video: the scene clips in order. Audio: each narration segment placed at its scene's voice start, over
// Elgar's Serenade for Strings (the site's own background music, US Army Strings, public domain), which is
// faded in/out and ducked under the voice. Subtitles: burned into the frames by record.mjs, and also
// written as .srt and embedded as an English mov_text track.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const T = JSON.parse(readFileSync('out/timeline.json', 'utf8'));
const total = T.reduce((a, s) => a + s.seconds, 0);
const MUSIC = '../assets/music/elgar-serenade-for-strings.mp3';
const OUT = 'out/PinkHighland-Manor-HARBOR-demo.mp4';

for (const s of T) if (!existsSync(`out/clips/${s.id}.mp4`)) throw new Error('missing clip ' + s.id);

// 1. video: concat the clips (same codec settings, so stream copy works)
writeFileSync('out/clips.txt', T.map((s) => `file 'clips/${s.id}.mp4'`).join('\n') + '\n');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'out/clips.txt', '-c', 'copy', 'out/video-only.mp4']);

// 2. subtitles (.srt) from the same cues record.mjs drew into the frames
const ts = (x) => { const ms = Math.round(x * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const cues = T.flatMap((s) => s.cues);
writeFileSync(OUT.replace('.mp4', '.srt'), cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text}\n`).join('\n'));

// 3. audio: narration (delayed per scene) → voice bus; music ducked by the voice bus; then mix
const inputs = [], parts = [];
T.forEach((s, i) => { inputs.push('-i', `out/seg-${s.id}.wav`); parts.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round((s.start + s.lead) * 1000)}:all=1[v${i}]`); });
const n = T.length;
inputs.push('-stream_loop', '-1', '-i', MUSIC);
const voices = T.map((_, i) => `[v${i}]`).join('');
const filter = [
  ...parts,
  `${voices}amix=inputs=${n}:normalize=0:dropout_transition=0,apad,atrim=0:${total.toFixed(3)},asplit=2[voice][key]`,
  `[${n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total.toFixed(3)},volume=0.30,afade=t=in:st=0:d=2.5,afade=t=out:st=${(total - 5).toFixed(2)}:d=5[mus]`,
  `[mus][key]sidechaincompress=threshold=0.02:ratio=6:attack=30:release=600[duck]`,
  `[voice][duck]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[aout]`,
].join(';');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', filter, '-map', '[aout]', '-c:a', 'aac', '-b:a', '192k', '-t', total.toFixed(3), 'out/audio.m4a']);

// 4. mux video + audio + English subtitle track
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', 'out/video-only.mp4', '-i', 'out/audio.m4a', '-i', OUT.replace('.mp4', '.srt'),
  '-map', '0:v', '-map', '1:a', '-map', '2:s', '-c:v', 'copy', '-c:a', 'copy', '-c:s', 'mov_text',
  '-metadata:s:s:0', 'language=eng', '-metadata:s:a:0', 'language=eng', '-metadata', 'title=PinkHighland Manor · MetaEarth HARBOR demo',
  '-movflags', '+faststart', '-shortest', OUT]);
const d = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration,size', '-of', 'default=nw=1', OUT]).toString().trim().replace(/\n/g, ' ');
console.log('wrote', OUT, d, `| ${cues.length} subtitle cues | timeline ${total.toFixed(1)}s`);
