// Clicks through every step of the AdvantageScope walkthrough in a real browser and
// checks that each task is open before it is done, and done after "Show me".
//
//   npm run check:ascope                      every chapter, fast
//   npm run check:ascope -- xr swerve         only these chapters
//   npm run check:ascope -- --slow tour       at the speed a student sees
//   npm run check:ascope -- --through         a third of the course in each page, one chapter after another
//
// Needs Playwright (npm i -g playwright, or set PLAYWRIGHT_DIR to a folder that has it).
import fs from 'node:fs';
import http from 'node:http';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../static/ascope');
const names = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const slow = process.argv.includes('--slow');
const through = process.argv.includes('--through');
const {chromium} = createRequire(path.join(process.env.PLAYWRIGHT_DIR ?? root, 'x.js'))('playwright');

const TYPES = {html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', json: 'application/json', wasm: 'application/wasm', mp4: 'video/mp4'};
const server = http.createServer((q, r) => {
  let file = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!path.resolve(file).startsWith(path.resolve(root))) return void r.writeHead(403).end();
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) return void r.writeHead(404).end();
  const size = fs.statSync(file).size;
  const [, from, to] = /bytes=(\d+)-(\d*)/.exec(q.headers.range ?? '') ?? [];
  const head = {'content-type': TYPES[file.split('.').pop()] ?? 'application/octet-stream', 'accept-ranges': 'bytes'};
  if (from === undefined) return void (r.writeHead(200, {...head, 'content-length': size}), fs.createReadStream(file).pipe(r));
  const end = to ? Number(to) : size - 1;
  r.writeHead(206, {...head, 'content-range': `bytes ${from}-${end}/${size}`, 'content-length': end - from + 1});
  fs.createReadStream(file, {start: Number(from), end}).pipe(r);
});
await new Promise((r) => server.listen(0, r));
const address = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});

const QUIET = /GL Driver|GPU stall|NT4\]|THREE\.|using deprecated/;
let failed = 0;
let steps = 0;

async function open(id) {
  const page = await browser.newPage({viewport: {width: 1560, height: 860}});
  const notes = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !QUIET.test(m.text()) && notes.push(m.text().slice(0, 240)));
  page.on('pageerror', (e) => notes.push('ERROR ' + e.message));
  page.on('response', (r) => r.status() >= 400 && notes.push(`${r.status()} ${r.url()}`));
  await page.goto(`${address}#${id}/1`);
  await page.waitForFunction(() => window.walkthrough && !walkthrough.state.busy && document.querySelector('.loading').hidden, null, {timeout: 60000});
  return {page, notes};
}

async function chapter(id, opened) {
  const {page, notes} = opened ?? (await open(id));
  if (opened) await page.evaluate((id) => walkthrough.go(walkthrough.chapters.findIndex((c) => c.id === id), 0), id);
  const lines = [];
  const count = await page.evaluate(() => walkthrough.chapters[walkthrough.state.c].steps.length);
  for (let i = 0; i < count; i++) {
    const r = await page.evaluate(
      async ([i, quick]) => {
        const w = walkthrough;
        const step = w.chapters[w.state.c].steps[i];
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        if (i) await w.go(w.state.c, i);
        await sleep(250);
        const before = step.done ? w.isDone(step) : false;
        const error = step.do ? (await w.play(step.do(), {quick}))?.message : undefined;
        let after = true;
        if (step.done) for (let k = 0; k < 40 && !(after = w.isDone(step)); k++) await sleep(100);
        return {title: step.title, before, after, error};
      },
      [i, !slow]
    );
    steps++;
    if (r.before || !r.after || r.error || notes.length) {
      failed++;
      lines.push(`  ✗ ${id}/${i + 1} ${r.title}: ${[r.before && 'was already done', !r.after && 'not done after the demonstration', r.error, ...notes.splice(0)].filter(Boolean).join('; ')}`);
    }
  }
  if (!opened) await page.close();
  console.log(`${lines.length ? '✗' : '✓'} ${id} (${count})`, ...lines.map((l) => '\n' + l));
}

const first = await open('tour');
const all = await first.page.evaluate(() => walkthrough.chapters.map((c) => c.id));
await first.page.close();
const queue = (names.length ? names : all).slice();
const third = Math.ceil(queue.length / 3);
await Promise.all(
  Array.from({length: 3}, async (_, worker) => {
    const mine = through ? queue.slice(worker * third, (worker + 1) * third) : queue;
    const opened = through && mine.length ? await open(mine[0]) : undefined;
    while (mine.length) {
      const id = mine.shift();
      await chapter(id, opened).catch((e) => ((failed += 1), console.log(`✗ ${id}: ${e.message.split('\n')[0]}`)));
    }
  })
);
await browser.close();
server.close();
console.log(failed ? `${failed} of ${steps} steps failed` : `All ${steps} steps pass`);
process.exitCode = failed ? 1 : 0;
