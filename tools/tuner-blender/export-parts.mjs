// node export-parts.mjs <bundled export-parts.js> <output folder>
import {createRequire} from 'node:module';
import fs from 'node:fs';
const {chromium} = createRequire(import.meta.url)('playwright');
const [js, out] = process.argv.slice(2);
fs.mkdirSync(out, {recursive: true});
const b = await chromium.launch(),
  p = await b.newPage();
p.on('pageerror', (e) => console.log(e.message));
await p.setContent('<body></body>');
await p.addScriptTag({path: js});
for (const s of await p.evaluate(() => window.SETS)) {
  const d = Buffer.from(await p.evaluate((n) => window.exportSet(n), s), 'base64');
  fs.writeFileSync(`${out}/${s}.glb`, d);
  console.log(s, d.length);
}
await b.close();
