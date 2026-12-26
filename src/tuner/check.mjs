// Checks the Tuner walkthrough. Run: npm run check:tuner
// It tests the physics and files without a browser. To also click through every step, serve the built site
// and give its address: npm run check:tuner -- http://localhost:3000/<repo>/tuner-sim (needs Playwright)
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {CHAPTERS} from './lessons.js';
import {ELEV, SWERVE, World} from './sim.js';

const failed = [];
const check = (name, ok, got = '') => ok || failed.push(`${name} ${got}`);
const near = (name, got, want, by) => check(name, Math.abs(got - want) <= by, `${got.toFixed(3)}, wanted ${want} ± ${by}`);

const w = new World();
const run = (sec, each) => {
  for (let i = 0; i < sec * 100; i++) {
    w.step(0.01);
    each?.();
  }
};
w.net.link = true;
w.server = 'temp';

// Flywheel: open loop, brake and velocity control
const f = w.motor('fly');
f.enable(true);
f.control('DutyCycleOut', 0.5);
run(1);
near('A disabled robot stays still', f.mvel, 0, 0.01);
w.enable(true);
run(6);
near('Half duty cycle is about half speed', f.mvel, 47, 4);
f.cfg['Motor Output'].NeutralMode = 'Brake';
f.control('NeutralOut', 0);
run(3);
near('Brake stops the wheel', f.mvel, 0, 0.5);
Object.assign(f.cfg['Slot 0'], {kS: 0.29, kV: 0.126, kP: 0.5});
f.control('VelocityVoltage', 50);
run(5);
near('Tuned velocity control reaches 50 rps', f.mvel, 50, 0.5);
f.control('TorqueCurrentFOC', 30);
run(0.2);
check('Torque control without a Pro license faults', f.faults.UnlicensedFeatureInUse);
f.enable(false);

// Elevator: leader and follower, Motion Magic, and gravity
const L = w.motor('elevL'),
  R = w.motor('elevR');
R.id = 21;
for (const m of [L, R]) m.cfg.Feedback.SensorToMechanismRatio = ELEV.ratio;
R.control('Follower', 20);
R.enable(true);
L.enable(true);
Object.assign(L.cfg['Motion Magic'], {MotionMagicCruiseVelocity: 8.5, MotionMagicAcceleration: 40});
Object.assign(L.cfg['Slot 0'], {kP: 20, kD: 0.3, kS: 0.15, kV: 1.08, kG: 0.17});
L.control('MotionMagicVoltage', 5);
let peak = 0;
run(3, () => (peak = Math.max(peak, L.mpos)));
near('Motion Magic reaches its target', L.mpos, 5, 0.03);
check('Motion Magic does not overshoot', peak < 5.1, peak.toFixed(3));
L.enable(false);
R.enable(false);
run(3);
near('The elevator sinks when nothing holds it', w.elev.y, 0, 0.5);

// Swerve: gear ratios
const s = w.motor('sFL'),
  d = w.motor('dFL');
for (const m of [s, d]) {
  m.enable(true);
  m.control('DutyCycleOut', 0.2);
}
const a0 = w.swerve.angle('FL'),
  p0 = s.pos;
run(2);
near('Steer ratio', Math.abs((s.pos - p0) / (w.swerve.angle('FL') - a0)), SWERVE.steer, 0.2);

// Module placement chosen by the person stays through a reset, and the wheels start where they were left
const p = new World();
check('Wheels start straight, bevel gears to the centre', ['FL', 'FR', 'BL', 'BR'].every((m) => p.swerve.aligned(m)));
p.place.way.FL = 'front';
p.place.angle.FL = 0.2;
p.reset();
check('Placement survives a reset', p.place.way.FL === 'front' && Math.abs(p.swerve.angle('FL') - 0.2) < 1e-6);

// Lessons and files
const ids = new Set();
for (const c of CHAPTERS) {
  check('Chapter ids are unique', !ids.has(c.id), c.id);
  ids.add(c.id);
  c.steps.forEach((q, i) => {
    check(`${c.id} ${i + 1} has text`, q.say?.length > 10);
    check(`${c.id} ${i + 1} can be finished`, !q.do.length || typeof q.done === 'function');
  });
}
const dir = new URL('../../static/tuner/', import.meta.url);
for (const n of ['shop.hdr', 'shop-floor.webp', 'module.glb', 'elevator.glb', 'flywheel.glb', 'chassis.glb', 'pic-x60.webp', 'pic-module.webp', 'pic-elevator.webp']) check('File is there:', fs.existsSync(new URL(n, dir)), n);

const url = process.argv[2];
if (url) await clickThrough(url);
if (failed.length) {
  console.error(failed.join('\n'));
  process.exit(1);
}
console.log(`Tuner checks passed. ${CHAPTERS.length} chapters, ${CHAPTERS.flatMap((c) => c.steps).length} steps${url ? ', every step clicked in a browser' : ''}.`);

// Does every step of every chapter in Chromium and asks the page whether it worked
async function clickThrough(at) {
  const {chromium} = createRequire(process.env.PLAYWRIGHT_DIR ? process.env.PLAYWRIGHT_DIR + '/' : import.meta.url)('playwright');
  const b = await chromium.launch({args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  try {
    const p = await b.newPage({viewport: {width: 1440, height: 820}});
    p.on('pageerror', (e) => failed.push('Page error: ' + e.message));
    await p.goto(at);
    await p.waitForSelector('.txa', {timeout: 30000});
    const bad = await p.evaluate(async () => {
      const {T, G, CHAPTERS: all, open, enter, perform} = document.querySelector('.txa').tuner,
        out = [];
      T.o.fast = true;
      for (let i = 0; i < all.length; i++) {
        open(i);
        for (let k = 0; k < all[i].steps.length; k++) {
          if (k) enter(k);
          const q = all[i].steps[k];
          await perform(q.do, true);
          if (q.done && !q.done(T)) out.push(`${all[i].id} ${k + 1} did not finish`);
        }
      }
      return [...out, ...(G.misses || []).map((m) => 'Nothing to press: ' + m)];
    });
    failed.push(...bad);
  } finally {
    await b.close();
  }
}
