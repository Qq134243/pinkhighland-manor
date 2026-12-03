// Build the HARBOR project-summary PDF from summary.html (Chrome headless print).
//   needs a static server at the repo root (default port 8097): python3 -m http.server 8097
//   node build.mjs <output.pdf>
import { launch, sleep } from '../../tools/cdp.mjs';
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const out = process.argv[2] || 'PinkHighland-Manor-HARBOR-summary.pdf';
const full = execFileSync('git', ['rev-parse', 'HEAD']).toString().trim();
const b = await launch({ port: 9987, width: 1000, height: 1400 });
await b.goto(`http://localhost:${process.env.PORT || 8097}/docs/submission/summary.html`);
await b.waitFor('document.readyState === "complete"', 30000);
await b.ev(`(() => { for (const n of document.querySelectorAll('*')) for (const c of n.childNodes) if (c.nodeType === 3) c.nodeValue = c.nodeValue.replaceAll('{{COMMIT_FULL}}', '${full}').replaceAll('{{COMMIT}}', '${full.slice(0, 7)}'); return 1; })()`);
await b.ev('document.fonts.ready.then(() => 1)'); await sleep(800);
const left = await b.ev("document.body.innerText.includes('{{')");
if (left) throw new Error('placeholder left in the page');
const r = await b.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
writeFileSync(out, Buffer.from(r.data, 'base64'));
console.log('wrote', out, 'commit', full.slice(0, 7), b.errors.filter((e) => !/favicon/.test(e)));
await b.close();
