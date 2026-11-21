// 开发用：把几张截图拼成一张对比图。node grid.mjs out.jpg a.jpg b.jpg ...
import sharp from 'sharp';
const [out, ...files] = process.argv.slice(2);
const W = 640, H = 360, cols = 2, rows = Math.ceil(files.length / cols);
const parts = await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).resize(W, H, { fit: 'contain', background: '#000' }).toBuffer(), left: (i % cols) * W, top: Math.floor(i / cols) * H })));
await sharp({ create: { width: W * cols, height: H * rows, channels: 3, background: '#000' } }).composite(parts).jpeg({ quality: 80 }).toFile(out);
