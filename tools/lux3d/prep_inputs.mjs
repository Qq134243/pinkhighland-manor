// Prepare one clean Lux3D image-to-3D input per work. Originals are only read, never written.
// Long objects (letter openers, dagger pendants) are rotated so their axis is vertical (tip up),
// then cropped tightly around that axis; very narrow crops get a flat margin in the sampled
// background colour. No object content is painted, generated or retouched.
// Run from tools/: node lux3d/prep_inputs.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = '/Users/Helbroncedner/haochen/evolove/261115-xxx/pinkhighland-official/site/assets/img';
const OUT = path.join(HERE, 'inputs');
fs.mkdirSync(OUT, { recursive: true });

// axis: [top/tip point, bottom point] in original pixel coordinates; half: half-width (px) across the axis;
// pad: extra length beyond both ends. box: plain crop [x0, y0, x1, y1] for objects that are not long and thin.
const WORKS = [
  { id: 'gem-necklace', box: [0, 40, 1138, 1480] },
  { id: 'amethyst-opener', axis: [[252, 388], [718, 1272]], half: 58, pad: 22 },
  { id: 'dagger-pendant-gold', axis: [[345, 318], [958, 1374]], half: 100, pad: 22 },
  { id: 'earstud-opener', axis: [[810, 510], [388, 1252]], half: 58, pad: 40 },
  { id: 'mop-pendant', box: [328, 508, 772, 978] },
  { id: 'opener-65', axis: [[715, 360], [712, 1178]], half: 50, pad: 22 },
  { id: 'dagger-necklace', axis: [[503, 606], [410, 1200]], half: 58, pad: 18 },
  { id: 'braided-opener', axis: [[455, 412], [437, 1164]], half: 46, pad: 20 },
  { id: 'jewelled-opener', axis: [[-30, 522], [708, 1338]], half: 80, pad: 18 },
];
const MIN_ASPECT = 0.5; // width >= height * 0.5 after padding

async function dominant(buf) {
  const { dominant: d } = await sharp(buf).stats();
  return { r: d.r, g: d.g, b: d.b, alpha: 1 };
}

const report = [];
for (const w of WORKS) {
  const file = path.join(SRC, `work-${w.id}.jpg`);
  const meta = await sharp(file).metadata();
  let img, box, angle = 0, bg;
  if (w.box) {
    const [x0, y0, x1, y1] = w.box;
    img = await sharp(file).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).toBuffer();
    bg = await dominant(img);
  } else {
    const [[tx, ty], [bx, by]] = w.axis;
    const vx = tx - bx, vy = ty - by; // bottom -> tip
    const phi = Math.atan2(vy, vx) * 180 / Math.PI;
    angle = -90 - phi; // clockwise rotation that points the tip straight up
    while (angle <= -180) angle += 360; while (angle > 180) angle -= 360;
    // background colour sampled around the object's centre region
    const cx = Math.round((tx + bx) / 2), cy = Math.round((ty + by) / 2);
    const sw = Math.min(400, meta.width), sh = Math.min(400, meta.height);
    const sample = await sharp(file).extract({
      left: Math.max(0, Math.min(meta.width - sw, cx - sw / 2)) | 0,
      top: Math.max(0, Math.min(meta.height - sh, cy - sh / 2)) | 0, width: sw, height: sh,
    }).toBuffer();
    bg = await dominant(sample);
    const rot = await sharp(file).rotate(angle, { background: bg }).toBuffer();
    const rm = await sharp(rot).metadata();
    const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const map = ([x, y]) => {
      const dx = x - meta.width / 2, dy = y - meta.height / 2;
      return [dx * c - dy * s + rm.width / 2, dx * s + dy * c + rm.height / 2];
    };
    const T = map([tx, ty]), B = map([bx, by]);
    const xc = (T[0] + B[0]) / 2;
    let x0 = Math.round(xc - w.half), x1 = Math.round(xc + w.half);
    let y0 = Math.round(Math.min(T[1], B[1]) - w.pad), y1 = Math.round(Math.max(T[1], B[1]) + w.pad);
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(rm.width, x1); y1 = Math.min(rm.height, y1);
    img = await sharp(rot).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }).toBuffer();
    box = [x0, y0, x1, y1];
  }
  let m = await sharp(img).metadata();
  let padded = 0;
  if (m.width < m.height * MIN_ASPECT) {
    const target = Math.ceil(m.height * MIN_ASPECT);
    const left = Math.floor((target - m.width) / 2);
    padded = target - m.width;
    img = await sharp(img).extend({ left, right: padded - left, top: 0, bottom: 0, background: bg }).toBuffer();
  }
  const out = path.join(OUT, `${w.id}.jpg`);
  await sharp(img).jpeg({ quality: 95 }).toFile(out);
  m = await sharp(out).metadata();
  report.push({ id: w.id, source: file, output: out, rotateDeg: +angle.toFixed(2), cropInRotated: box || w.box,
    padPx: padded, background: [bg.r, bg.g, bg.b], size: [m.width, m.height] });
}
fs.writeFileSync(path.join(HERE, 'logs', 'prep_inputs.json'), JSON.stringify(report, null, 2) + '\n');
console.log(report.map(r => `${r.id}\t${r.size.join('x')}\trot ${r.rotateDeg}\tpad ${r.padPx}`).join('\n'));
