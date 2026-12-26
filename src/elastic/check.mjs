// Checks the Elastic walkthrough. Run: npm run check:elastic
// It tests the practice robot, the lessons and the files without a browser. To also do every step in Elastic itself, serve the
// built site and give its address: npm run check:elastic -- http://localhost:3000/<repo>/elastic-sim (needs Playwright, about 8 minutes)
// A second argument picks chapters, for example: connect,camera
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {HALF_L, HALF_W, IN, SOLID} from './arena.js';
import {CHAPTERS} from './lessons.js';
import {AUTOS, Robot} from './robot.js';

const failed = [];
const check = (name, ok, got = '') => ok || failed.push(`${name} ${got}`);
const run = (r, sec, each) => {
  for (let i = 0; i < sec * 50; i++) {
    r.step(0.02);
    each?.();
  }
};

// The robot stays still while disabled, and never drives through a wall or a hub
{
  const r = new Robot();
  run(r, 2);
  check('A disabled robot stays still:', Math.hypot(r.vx, r.vy) < 0.01);
}
const inside = (r) => Math.abs(r.x) * IN < HALF_L && Math.abs(r.y) * IN < HALF_W;
for (const name of Object.keys(AUTOS))
  for (const alliance of ['blue', 'red']) {
    const r = new Robot();
    r.tune.auto = name;
    r.setAlliance(alliance);
    r.setMode('auto');
    r.enable(true);
    let far = 0,
      out = false;
    const x = r.x,
      y = r.y;
    run(r, 20, () => {
      far = Math.max(far, Math.hypot(r.x - x, r.y - y));
      out ||= !inside(r);
    });
    check(`${name}, ${alliance}:`, !out, 'left the field');
    check(`${name}, ${alliance}:`, name === 'Do Nothing' ? far < 0.05 : far > 1.5, `moved ${far.toFixed(2)} m`);
  }
{
  const r = new Robot(),
    seen = [];
  r.enable(true);
  run(r, 60, () => seen.push([r.x, r.y]));
  const xs = seen.map((p) => p[0]);
  check('The Teleop lap crosses the field:', Math.max(...xs) - Math.min(...xs) > 4, `${Math.min(...xs).toFixed(1)} to ${Math.max(...xs).toFixed(1)} m`);
  check('There are things to bump into:', SOLID.length > 4);
  // The shooter reaches its speed, and the elevator its height
  const s = new Robot();
  s.enable(true);
  s.nt.set('/Tunables/Spin Up Shooter', 'boolean', true);
  s.tune.spin = true;
  s.tune.shoot = {p: 0.004, i: 0.002, d: 0, setpoint: 3000};
  run(s, 6);
  check('The shooter speeds up:', s.shoot.rpm > 2000, s.shoot.rpm.toFixed(0));
  s.schedule('Raise Elevator');
  run(s, 4);
  check('The elevator rises:', s.elev.h > 0.8, s.elev.h.toFixed(2));
}

// Every widget in a lesson's layout shows something the robot sends. Two are wrong on purpose, in the last chapter
const r = new Robot();
run(r, 1);
const names = [...r.nt.topics.keys(), ...r.sys.topics.keys()],
  sent = (t) => names.some((n) => n === t || n.startsWith(t + '/')),
  wrong = new Set(['/Telemetry/Shoter/Speed']),
  ids = new Set();
for (const c of CHAPTERS) {
  check('Chapter used twice:', !ids.has(c.id), c.id);
  ids.add(c.id);
  check('Chapter has a goal and steps:', c.goal && c.steps.length > 5, c.id);
  for (const l of [c.layout, c.free?.layout])
    for (const t of l?.tabs || []) {
      const all = [...t.grid_layout.containers, ...t.grid_layout.layouts.flatMap((g) => g.children)];
      for (const w of all) check(`${c.id}, ${t.name}: nobody sends`, wrong.has(w.properties.topic) || sent(w.properties.topic), w.properties.topic);
      const cells = t.grid_layout.containers;
      cells.forEach((a, i) => cells.slice(i + 1).forEach((b) => check(`${c.id}, ${t.name}: widgets overlap:`, a.x >= b.x + b.width || b.x >= a.x + a.width || a.y >= b.y + b.height || b.y >= a.y + a.height, `${a.title}, ${b.title}`)));
    }
  c.steps.forEach((s, i) => {
    check('Step without words:', s.say?.length > 10, `${c.id} ${i + 1}`);
    check('Step with clicks but no test:', !s.do.length || s.done, `${c.id} ${i + 1}`);
  });
}

const at = new URL('../../static/', import.meta.url);
for (const n of ['elastic/index.html', 'elastic/main.dart.js', 'elastic/flutter_bootstrap.js', 'elastic/LICENSE.txt', 'elastic-scene/chassis.glb', 'elastic-scene/module.glb', 'elastic-scene/systemcore.glb', 'elastic-scene/pdh.glb', 'elastic-scene/radio.glb']) check('File is missing:', fs.existsSync(new URL(n, at)), n);

const [url, only] = process.argv.slice(2);
if (url) await clickThrough(url, only?.split(','));
if (failed.length) {
  console.error(failed.join('\n'));
  process.exit(1);
}
console.log(`Elastic checks passed. ${CHAPTERS.length} chapters, ${CHAPTERS.flatMap((c) => c.steps).length} steps${url ? `, ${only || 'every step'} done in a browser` : ''}.`);

// Performs each step in Chromium and asks Elastic whether it worked
async function clickThrough(page, want) {
  const {chromium} = createRequire(process.env.PLAYWRIGHT_DIR ? process.env.PLAYWRIGHT_DIR + '/' : import.meta.url)('playwright');
  const b = await chromium.launch(); // no 3D here: without a graphics card it would only slow the clicks down
  try {
    const p = await b.newPage({viewport: {width: 1440, height: 900}});
    p.on('pageerror', (e) => failed.push('Page error: ' + e.message));
    await p.goto(page + '?nostage');
    await p.waitForFunction(() => {
      const a = document.querySelector('.exa')?.elastic;
      return a?.app && !a.G.busy;
    }, null, {timeout: 90000});
    for (const c of CHAPTERS.filter((x) => !want || want.includes(x.id))) {
      const bad = await p.evaluate(async (id) => {
        const A = document.querySelector('.exa').elastic,
          i = A.CHAPTERS.findIndex((x) => x.id === id),
          rest = (ms) => new Promise((ok) => setTimeout(ok, ms)),
          out = [];
        A.G.misses = [];
        await A.open(i);
        for (let k = 0; k < A.CHAPTERS[i].steps.length; k++) {
          A.enter(k);
          const s = A.step();
          await rest(160);
          A.refresh();
          A.check();
          if (s.done && A.G.ok) out.push(`${id} ${k + 1} was done before it began`);
          A.G.busy = true;
          await A.perform(s.do, true);
          A.G.busy = false;
          for (let t = 0; s.done && !A.G.ok && t < 30; t++) {
            await rest(80);
            A.refresh();
            A.check();
          }
          if (s.done && !A.G.ok) out.push(`${id} ${k + 1} did not finish`);
        }
        return [...out, ...A.G.misses.map((m) => `${id}: nothing to press: ${m}`)];
      }, c.id);
      console.log(bad.length ? 'FAIL' : 'ok  ', c.id);
      failed.push(...bad);
    }
  } finally {
    await b.close();
  }
}
