// Checks the simulator without a browser. Run: npm run check:sim
import {Sim, inspect} from './engine.js';
import * as S from './scenes.js';
import {PARTS} from './parts.js';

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
      if (id === 'sandbox' || S.SCENES[id].guide) continue;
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

// Every camera choice must wire up, power up and send pictures
for (const cam of Object.keys(S.CAMS))
  for (const id of ['vision', 'turret'])
    for (const ncam of [2, 4]) {
      const s = new Sim(),
        scene = S.load(s, id, {cam, ncam}),
        name = `${id} with ${cam} x${ncam}`;
      S.autoAll(s, scene);
      s.parts.get('main').st.lever = true;
      run(s, 12);
      const cams = [...s.parts.values()].filter((p) => p.def.cam);
      check(
        name,
        cams.length && cams.every((p) => p.st.on && (p.def.dev || p.st.gbps >= p.def.gbps)),
        'has a camera off or on a slow cable',
      );
      const issues = inspect(s).map((i) => i.title);
      check(name, !issues.length, issues.join('; '));
    }
// Cable types must change what the camera and the inspector see
{
  const s = new Sim();
  S.autoAll(s, S.load(s, 'vision', {cam: 'thrifty', ncam: 2}));
  s.parts.get('main').st.lever = true;
  const w = s.wiresAt('c1', 'usb')[0],
    cam = s.parts.get('c1').st,
    says = (t) => inspect(s).some((i) => i.title.includes(t)),
    use = (k) => {
      w.kind = k;
      s.topo = true;
      run(s, 0.1);
    };
  run(s, 12);
  check('ThriftyCam', w.kind === 'lock3' && cam.gbps === 5, 'should get its USB 3.0 cable');
  use('usb2');
  check('USB 2.0 cable', cam.usbOk && cam.gbps < 1 && says('full frame rate') && says('nothing locks'), 'should slow a USB 3.0 camera');
  use('charge');
  check('Charge-only cable', cam.on && !cam.usbOk && says('only charges'), 'should light the camera without data');
  check('USB-C port', s.kinds('usb', {p: 'c1', port: 'usb'}, {p: 'jet', port: 'typec'})[0] === 'lockc', 'should want a C to C cable');
  const e = s.wiresAt('rc', 'eth')[0];
  e.kind = 'solid';
  check('Solid-core Ethernet', says('solid-core'), 'should be flagged');
}
// Every question in the cable lesson points at real samples
for (const st of S.load(new Sim(), 'cables').steps)
  check(
    st.t,
    st.find.every((id) => PARTS[id]?.sample),
    'names a missing sample',
  );

// Every swerve module must wire up, and the sticks must send the robot the right way
for (const module of ['mk4i', 'mk4n', 'mk5i', 'mk5n'])
  for (const [dm, sm] of [
    ['x60', 'x44'],
    ['x44', 'x60'],
  ]) {
    const s = new Sim(),
      scene = S.load(s, 'swerve', {module, dm, sm, ratio: 2}),
      name = `${module} ${dm}/${sm}`;
    S.autoAll(s, scene);
    s.parts.get('main').st.lever = true;
    run(s, 8);
    s.enabled = true;
    s.links();
    const go = (stick) => {
      s.stick = stick;
      run(s, 1.2);
      s.pose = [0, 0, 0];
      run(s, 1);
      return s.pose;
    };
    let p = go({x: 0, z: -0.5, w: 0});
    check(name, p[1] < -12 && Math.abs(p[0]) < 2 && Math.abs(p[2]) < 0.05, `forward went ${p}`);
    p = go({x: 0.5, z: 0, w: 0});
    check(name, p[0] > 12 && Math.abs(p[1]) < 2 && Math.abs(p[2]) < 0.05, `right went ${p}`);
    p = go({x: 0, z: 0, w: -0.5});
    check(name, p[2] < -0.5 && Math.hypot(p[0], p[1]) < 3, `clockwise went ${p}`);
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
