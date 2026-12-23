// Checks the simulator without a browser. Run: npm run check:sim
import {Sim, inspect} from './engine.js';
import * as S from './scenes.js';

const run = (s, seconds) => {
  for (let i = 0; i < seconds / 0.02; i++) {
    s.step(0.02);
    if (s.after && s.t > s.after.t) {
      const a = s.after;
      s.after = null;
      a.fn();
    }
    if (s.wantEnable && !s.enableBlock()) {
      s.links();
      if (s.comms) {
        s.enabled = true;
        s.wantEnable = false;
      }
    }
  }
};
const failed = [];
const check = (name, ok, detail = '') => {
  if (!ok) failed.push(`${name} ${detail}`);
};

// Every lesson, wired as taught, must pass inspection, power up and run without a warning
for (const pd of ['pdh', 'pdp', 'pdp2'])
  for (const ctrl of ['systemcore', 'roborio'])
    for (const id of Object.keys(S.SCENES)) {
      if (id === 'sandbox') continue;
      const s = new Sim(),
        scene = S.load(s, id, {pd, ctrl}),
        name = `${id} (${pd}, ${ctrl})`;
      S.autoAll(s, scene);
      check(
        name,
        S.allLinks(scene).every((l) => S.linkState(s, l).done),
        'has wires left to do',
      );
      s.parts.get('main').st.lever = true;
      run(s, 8);
      s.enabled = true;
      s.links();
      const motors = [...s.parts.values()].filter((p) => p.def.motor);
      motors.forEach((p) => {
        s.cmd[p.id] = 0.5;
      });
      run(s, 3);
      check(
        name,
        motors.every((p) => p.st.canOk),
        'has a motor off the CAN bus',
      );
      const issues = inspect(s)
        .filter((i) => i.sev !== 'hidden')
        .map((i) => i.title);
      check(name, !issues.length, issues.join('; '));
      check(name, !s.events.length, s.events.map((e) => e.title).join('; '));
    }

// Every burn lab must show the failure it is about
const EXPECT = {
  thin: /melted/,
  stall: /40 A breaker tripped/,
  reverse: /power reversed/,
  led12: /too much voltage/,
  chip: /Main breaker tripped/,
  loose: /Hot connector/,
  jetson: /Jetson.*browned out/,
  twist: /pulled apart/,
};
for (const e of S.EXPERIMENTS) {
  const s = new Sim();
  S.autoAll(s, S.load(s, e.scene, {}));
  e.set(s);
  e.run(s);
  run(s, 25);
  check(`lab ${e.id}`, EXPECT[e.id] && s.events.some((x) => EXPECT[e.id].test(x.title)), s.events.map((x) => x.title).join('; '));
}

// Every injected fault must be fixable state the lab can detect
for (const id of ['basics', 'swerve', 'arm', 'canivore'])
  for (let i = 0; i < 20; i++) {
    const s = new Sim();
    S.autoAll(s, S.load(s, id, {}));
    const faults = S.injectFaults(s, 2);
    check(`faults ${id}`, faults.length === 2 && faults.every((f) => !S.faultFixed(s, f)), JSON.stringify(faults));
  }

if (failed.length) {
  console.error(failed.join('\n'));
  process.exit(1);
}
console.log('Simulator checks passed.');
