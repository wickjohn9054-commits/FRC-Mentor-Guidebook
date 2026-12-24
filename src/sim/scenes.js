// Lessons, experiments and the fault lab. Each scene is a function of the chosen power hub and controller.
import {inspect} from './engine.js';
import {minGauge, MODULES, modulePlan} from './data.js';
import {CABLE_SAMPLES, CABLE_QUIZ} from './cables.js';

const R = Math.PI / 180;
const up = [-90 * R, 0, 0]; // motor shaft pointing down
const down = [90 * R, 0, 0]; // motor shaft pointing up, terminals underneath
export const DEFAULT_OPT = {pd: 'pdh', ctrl: 'systemcore', module: 'mk5n', ratio: 1, dm: 'x60', sm: 'x44', cam: 'thriftiest', ncam: 2};

// Camera choices for the vision and turret lessons
export const CAMS = {
  thriftiest: {name: 'Thriftiest Cam', port: 'any USB port', note: 'USB 2.0 camera. Needs a coprocessor such as the Jetson.'},
  thrifty: {name: 'ThriftyCam', port: 'a USB 3.0 port', note: 'USB 3.0 camera with more pixels. Needs a coprocessor such as the Jetson.'},
  limelight: {name: 'Limelight 4', note: 'Smart camera with its own processor. Needs power and Ethernet, but no Jetson.'},
  mix: {name: 'Limelight 4 + Thriftiest Cams', port: 'any USB port', note: 'A smart camera plus USB cameras on a Jetson.'},
};
const usbCam = (o) => (o.cam === 'mix' ? 'thriftiest' : o.cam);

// ── shared layout ─────────────────────────────────────────────
function core(o, at = {}) {
  const p = {battery: [-13.5, 0, -5], breaker: [-8.6, 0, 3], pd: [-2.6, 0, 0], ctrl: [5, 0, -7], radio: [12, 0, -6.6], ...at};
  return [
    ['battery', 'batt', {pos: p.battery, rot: at.batteryRot}],
    ['breaker', 'main', {pos: p.breaker, rot: at.breakerRot}],
    [o.pd, 'pd', {pos: p.pd, rot: o.pd !== 'pdh' && !at.pdRot ? [0, Math.PI, 0] : at.pdRot}],
    [o.ctrl, 'rc', {pos: p.ctrl}],
    ['radio', 'radio', {pos: p.radio}],
  ];
}
const L = (a, b, o = {}) => ({a, b, ...o});
const mainLinks = [L('batt.+', 'main.bat', {awg: 6}), L('main.aux', 'pd.in+', {awg: 6}), L('batt.-', 'pd.in-', {awg: 6})];
const ctrlLinks = [L('rc.pwr', 'PD.lo', {fuse: 10, awg: 18})];
const radioLinks = [L('radio.pwr', 'PD.lo', {fuse: 10, awg: 18}), L('rc.eth', 'radio.rio')];
const motorPwr = (ids) => ids.map((i) => L(i + '.pwr', 'PD.hi', {fuse: 40, awg: 12}));
const small = (ids, src) => ids.map((i, k) => L(i + '.pwr', `${src}.p${k + 1}`, {awg: 22}));

// CAN chains. SystemCore gives each chain its own bus; a roboRIO puts everything on one long chain.
function canPlan(o, chains, termPos) {
  const links = [],
    parts = [],
    pdCan = o.pd !== 'pdp2';
  const list = o.ctrl === 'systemcore' ? chains : [chains.flat()];
  list.forEach((ids, b) => {
    let prev = `rc.can${b}`;
    ids.forEach((id) => {
      links.push(L(prev, id + '.can1'));
      prev = id + '.can2';
    });
    if (b === 0 && pdCan) links.push(L(prev, 'pd.can1'));
    else {
      const t = 'term' + b;
      parts.push(['term', t, {pos: termPos[b] || termPos[0], name: `Terminator ${b + 1}`}]);
      links.push(L(prev, t + '.can'));
    }
  });
  return {links, parts};
}
const S = (t, why, x = {}) => ({t, why, links: [], ...x});
const start = (extra = []) => [
  S(
    'Battery, main breaker and power hub',
    'Positive goes battery → BAT stud → AUX stud → hub. Negative goes straight from the battery to the hub. These wires carry the whole robot’s current, so they are 6 AWG or thicker.',
    {links: mainLinks},
  ),
  S('Controller power', 'The controller gets its own small fuse, so a fault elsewhere never takes it down.', {links: ctrlLinks}),
  S(
    'Radio power and Ethernet',
    'The radio needs steady 12 V and an Ethernet cable from the controller to its RIO port. Without it you cannot enable.',
    {links: radioLinks},
  ),
  ...extra,
];
const finish = (move) => [
  S('Inspect before power', 'Tug every wire. Check red to + and black to −. The inspector must show nothing red.', {act: 'inspect'}),
  S(
    'Turn on the main breaker',
    'Watch the status lights wake up one by one. The controller and radio take a while to boot (sped up here).',
    {act: 'power'},
  ),
  S('Enable and move it', move, {act: 'move'}),
];

export const SCENES = {
  basics: {
    name: 'First power-up',
    group: 'Start',
    mins: 10,
    blurb: 'Battery, breaker, hub, controller, radio and one Kraken X60.',
    make: (o) => {
      const can = canPlan(o, [['m1']], [[10, 0, 7]]);
      return {
        board: [36, 22],
        parts: [...core(o), ['x60', 'm1', {pos: [7.5, 0, 3], canId: 1}], ...can.parts],
        mechs: [],
        steps: [
          ...start(),
          S('Motor power', 'A Kraken can pull its full 40 A channel, so it gets 12 AWG or thicker and a 40 A breaker.', {
            links: motorPwr(['m1']),
          }),
          S('CAN chain', 'Yellow is CANH, green is CANL. The chain runs controller → motor → hub, with a 120 Ω terminator at each end.', {
            links: can.links,
          }),
          ...finish('Press Enable, then push the drive slider.'),
        ],
      };
    },
  },
  cables: {
    name: 'Wires and cables',
    group: 'Start',
    mins: 10,
    blurb: 'Every type of wire and cable on an FRC robot, side by side. Tap one to see what it is for.',
    guide: true,
    make: () => ({
      board: [36, 29],
      parts: Object.keys(CABLE_SAMPLES).map((id, i) => [id, id, {pos: [-14.5 + (i % 6) * 5.8, 0, -11.4 + Math.floor(i / 6) * 7]}]),
      mechs: [],
      steps: CABLE_QUIZ.map((q) => S(q.t, q.why, {find: q.find, yes: q.yes})),
    }),
  },
  swerve: {
    name: 'Swerve drive',
    group: 'Mechanisms',
    mins: 25,
    blurb: 'Four modules: eight Krakens and four CANcoders on two CAN buses.',
    make: (o) => {
      const mod = MODULES[o.module] || MODULES.mk5n,
        plan = modulePlan(o.module),
        // Use a steering motor the module is made for
        sm = mod.sm.includes(o.sm) ? o.sm : mod.sm[0],
        drive = Object.values(mod.drive)[o.ratio] || Object.values(mod.drive)[1],
        at = ([a, b], y, x, z) => [x * a, y, z * b],
        nm = (t) => t.toUpperCase();
      const mods = [
          ['FL', -1, -1],
          ['FR', 1, -1],
          ['BL', -1, 1],
          ['BR', 1, 1],
        ],
        parts = [],
        mechs = [];
      mods.forEach(([n, x, z], i) => {
        // Shaft up, terminals underneath, wires towards the middle of the robot
        const rot = [down[0], 0, Math.atan2(x, -z)];
        parts.push(
          [o.dm, 'd' + n, {name: `${n} drive ${nm(o.dm)}`, pos: at(plan.drive, plan.motorY, x, z), rot, canId: i * 2 + 1, structure: true}],
          [sm, 's' + n, {name: `${n} steer ${nm(sm)}`, pos: at(plan.steer, plan.motorY, x, z), rot, canId: i * 2 + 2, structure: true}],
          [
            'cancoder',
            'c' + n,
            {
              name: `${n} CANcoder`,
              pos: at(plan.wheel, plan.encY, x, z),
              canId: i + 1,
              // Cable leaves towards the middle of the robot, clear of the wheel
              rot: [0, Math.atan2(-x, o.module === 'mk5n' ? 0 : -z), 0],
              run: o.module === 'mk5n' ? 2.4 : 3,
              structure: true,
            },
          ],
        );
        mechs.push({
          id: 'steer' + n,
          name: `${n} steering`,
          type: 'swerveSteer',
          motors: ['s' + n],
          sensor: 'c' + n,
          ratio: 360 / mod.steer,
          min: -1e9,
          max: 1e9,
          free: true,
          load: 0.03,
          kind: o.module,
          sm,
          at: [x * plan.wheel[0], z * plan.wheel[1]],
        });
        mechs.push({
          id: 'drive' + n,
          name: `${n} drive`,
          type: 'swerveDrive',
          motors: ['d' + n],
          ratio: 360 / drive,
          min: -1e9,
          max: 1e9,
          free: true,
          load: 0.08,
          at: [x * plan.wheel[0], z * plan.wheel[1]],
          steer: 'steer' + n,
        });
      });
      const front = ['dFL', 'sFL', 'cFL', 'cFR', 'sFR', 'dFR'],
        back = ['dBL', 'sBL', 'cBL', 'cBR', 'sBR', 'dBR'];
      const can = canPlan(
        o,
        [front, back],
        [
          [7, 0, -4],
          [8.5, 0, 6.5],
        ],
      );
      parts.push(['splice', 'sp', {name: 'Sensor splice', pos: [-6.5, 0, 6]}]);
      return {
        board: [19.4, 22],
        frame: 'swerve',
        parts: [
          ...core(o, {battery: [-3.8, 0, -8], breaker: [-7.9, 0, -0.8], pd: [0, 0, 2.2], ctrl: [4.9, 0, -7.4], radio: [7.6, 0, 1]}),
          ...parts,
          ...can.parts,
        ],
        mechs,
        steps: [
          ...start(),
          S('Front-left module power', 'Each module has two motors, and each motor needs its own 40 A channel. Do this pair yourself.', {
            links: motorPwr(['dFL', 'sFL']),
          }),
          S('Power the other three modules', 'Same job, three more times. Keep the runs short and out of the wheels’ path.', {
            links: motorPwr(['dFR', 'sFR', 'dBL', 'sBL', 'dBR', 'sBR']),
            repeat: true,
          }),
          S(
            'CANcoder power',
            'Each CANcoder draws about 50 mA, so all four can share one 10 A channel through a splice. All wires after it must suit that 10 A fuse.',
            {links: [L('sp.p0', 'PD.lo', {fuse: 10, awg: 18}), ...small(['cFL', 'cFR', 'cBL', 'cBR'], 'sp')]},
          ),
          S(
            'CAN chain',
            o.ctrl === 'systemcore'
              ? 'Front modules use bus S0 and back modules use S1. If one wire breaks, you lose half the drive, not all of it.'
              : 'With one CAN bus, all twelve devices sit on one chain. A single break takes out everything after it.',
            {links: can.links, repeat: true},
          ),
          ...finish(
            'Enable, then open the gamepad: left stick drives, right stick turns. Without its CANcoder a module cannot know which way its wheel points.',
          ),
        ],
      };
    },
  },
  elevator: {
    name: 'Elevator',
    group: 'Mechanisms',
    mins: 15,
    blurb: 'Two winch motors, a CANcoder, and a moving carriage with a roller and CANrange.',
    make: (o) => {
      const can = canPlan(
        o,
        [
          ['w1', 'w2', 'enc'],
          ['roll', 'rng'],
        ],
        [
          [6, 0, 8],
          [2.6, 0.2, 1.4],
        ],
      );
      if (can.parts.some((p) => p[1] === 'term1')) can.parts.find((p) => p[1] === 'term1')[2].on = 'elev';
      return {
        board: [40, 22],
        parts: [
          ...core(o),
          ['x60', 'w1', {name: 'Winch X60 left', pos: [9.6, 2.2, 7.5], rot: [0, -90 * R, 0], canId: 1, structure: true}],
          ['x60', 'w2', {name: 'Winch X60 right', pos: [17.4, 2.2, 7.5], rot: [0, 90 * R, 0], canId: 2, structure: true}],
          ['cancoder', 'enc', {name: 'Winch CANcoder', pos: [5.7, 0, 4.2], canId: 1}],
          ['x44', 'roll', {name: 'Carriage roller X44', pos: [-1.6, 1.9, 1.2], rot: [0, -90 * R, 0], canId: 3, on: 'elev'}],
          ['canrange', 'rng', {name: 'Carriage CANrange', pos: [1.8, 0.7, 0.4], canId: 1, on: 'elev'}],
          ['splice', 'sp', {name: 'Sensor splice', pos: [5.1, 0, 0.6]}],
          ...can.parts,
        ],
        mechs: [
          {
            id: 'elev',
            name: 'Elevator',
            type: 'elevator',
            motors: ['w1', 'w2'],
            sensor: 'enc',
            ratio: 0.32,
            min: 0,
            max: 22,
            load: 0.07,
            needLoop: true,
            snapAt: {tight: 1.5, normal: 9},
            carries: ['roll', 'rng', 'term1'],
            at: [13.5, 4],
            unit: 'in',
          },
        ],
        steps: [
          ...start(),
          S('Winch motors', 'Two motors share the load on one shaft. Each still gets its own channel, its own breaker and its own wire.', {
            links: motorPwr(['w1', 'w2']),
          }),
          S(
            'Carriage power',
            'These wires must follow the carriage for its full travel, so give them a service loop. On a real robot, run them through an energy chain or a retractable coil.',
            {links: [...motorPwr(['roll']), L('sp.p0', 'PD.lo', {fuse: 10, awg: 18}), ...small(['enc', 'rng'], 'sp')]},
          ),
          S(
            'CAN chain',
            'Fixed devices and carriage devices are on separate buses. The moving cable is the one most likely to break, and it cannot take the winch down with it.',
            {links: can.links},
          ),
          ...finish('Raise and lower it. The CANcoder gives the code its soft limits, so it stops before the hard stop.'),
        ],
      };
    },
  },
  turret: {
    name: 'Turret shooter',
    group: 'Mechanisms',
    mins: 20,
    blurb: 'A rotating platform with a flywheel, hood motor and camera, fed through a cable wrap.',
    make: (o) => {
      const ll = o.cam === 'limelight',
        cam = CAMS[ll ? 'limelight' : usbCam(o)].name;
      const can = canPlan(
        o,
        [
          ['rot', 'enc'],
          ['fly', 'hood'],
        ],
        [
          [6, 0, 8],
          [-3.4, 0.25, 1.4],
        ],
      );
      const t = can.parts.find((p) => p[1] === 'term1');
      if (t) t[2].on = 'tur';
      return {
        board: [40, 22],
        parts: [
          ...core(o),
          ['x44', 'rot', {name: 'Turret X44', pos: [7.6, 3.1, 7.6], rot: up, canId: 1, structure: true}],
          ['cancoder', 'enc', {name: 'Turret CANcoder', pos: [5.4, 0, 3.2], canId: 1}],
          ['x60', 'fly', {name: 'Flywheel X60', pos: [-3.3, 2.6, 0], rot: [0, -90 * R, 0], canId: 2, on: 'tur'}],
          ['x44', 'hood', {name: 'Hood X44', pos: [-1.2, 1.0, 3.3], rot: [0, 0, 0], canId: 3, on: 'tur'}],
          ...(ll
            ? [['limelight', 'll', {name: 'Limelight 4', pos: [0, 3.5, -2.4], rot: [0, Math.PI, 0], on: 'tur'}]]
            : [
                [usbCam(o), 'll', {name: `Turret ${cam}`, pos: [0, 3.5, -2.4], rot: [0, Math.PI, 0], on: 'tur'}],
                ['boost', 'bst', {name: '19 V boost', pos: [9.3, 0, -8.6]}],
                ['jetson', 'jet', {name: 'Jetson Orin Nano', pos: [17, 0, -6.4], rot: [0, Math.PI, 0]}],
              ]),
          ...can.parts,
        ],
        mechs: [
          {
            id: 'tur',
            name: 'Turret',
            type: 'turret',
            motors: ['rot'],
            sensor: 'enc',
            ratio: 1.6,
            min: -170,
            max: 170,
            load: 0.05,
            needLoop: true,
            twist: true,
            snapAt: {tight: 45, normal: 100},
            carries: ['fly', 'hood', 'll', 'term1'],
            at: [13.2, 4],
            unit: '°',
          },
          {id: 'wheel', name: 'Flywheel', type: 'spin', motors: ['fly'], ratio: 360, min: -1e9, max: 1e9, free: true, load: 0.05},
        ],
        steps: [
          ...start(),
          S('Turret motor and CANcoder', 'These sit on the fixed side, so their wires never move.', {
            links: [...motorPwr(['rot']), L('enc.pwr', 'PD.lo', {fuse: 10, awg: 22})],
          }),
          ...(ll
            ? []
            : [
                S(
                  'Jetson on the fixed side',
                  'Keep the heavy computer off the platform. It gets steady 19 V from a boost converter and talks to the robot over Ethernet.',
                  {links: [L('bst.in', 'PD.hi', {fuse: 20, awg: 16}), L('bst.out', 'jet.pwr', {awg: 18}), L('jet.eth', 'radio.aux1')]},
                ),
              ]),
          S(
            `Flywheel, hood and ${cam}`,
            `Everything on the platform twists as it turns. Bring the bundle up through the centre and set a service loop. Flexible silicone wire lasts longest here.${ll ? '' : ' Only one USB cable has to cross to the camera.'}`,
            {
              links: [
                ...motorPwr(['fly', 'hood']),
                ...(ll ? [L('ll.pwr', 'PD.lo', {fuse: 10, awg: 18}), L('ll.eth', 'radio.aux1')] : [L('ll.usb', 'jet.usb0')]),
              ],
            },
          ),
          S('CAN chain', 'Fixed side on one bus, rotating side on another.', {links: can.links}),
          ...finish('Turn it both ways. Try a cable with normal slack afterwards and see what happens past 100°.'),
        ],
      };
    },
  },
  pivot: {
    name: 'Intake pivot',
    group: 'Mechanisms',
    mins: 12,
    blurb: 'A pivoting intake: pivot X60 with CANcoder, plus a roller X44 at the far end.',
    make: (o) => {
      const can = canPlan(o, [['piv', 'enc', 'roll']], [[6, 0, 8]]);
      return {
        board: [40, 22],
        parts: [
          ...core(o),
          ['x60', 'piv', {name: 'Pivot X60', pos: [8.1, 3.4, 1], rot: [0, -90 * R, 0], canId: 1, structure: true}],
          ['cancoder', 'enc', {name: 'Pivot CANcoder', pos: [17.9, 3.4, 1], rot: [0, 0, -90 * R], canId: 1, structure: true}],
          ['x44', 'roll', {name: 'Roller X44', pos: [-4.2, 0.4, 9.2], rot: [0, -90 * R, 0], canId: 2, on: 'piv'}],
          ...can.parts,
        ],
        mechs: [
          {
            id: 'piv',
            name: 'Intake pivot',
            type: 'pivot',
            motors: ['piv'],
            sensor: 'enc',
            ratio: 0.9,
            min: 0,
            max: 95,
            load: 0.07,
            snapAt: {tight: 50},
            carries: ['roll'],
            at: [13, 1],
            h: 3.4,
            unit: '°',
          },
          {id: 'rollers', name: 'Roller', type: 'spin', motors: ['roll'], ratio: 90, min: -1e9, max: 1e9, free: true, load: 0.06},
        ],
        steps: [
          ...start(),
          S(
            'Pivot motor and roller',
            'Route the roller’s wires close to the pivot shaft. The nearer they are to the axis, the less they stretch as it swings.',
            {links: motorPwr(['piv', 'roll'])},
          ),
          S('CANcoder power', 'Mounted right on the pivot shaft, so gearbox backlash does not matter.', {
            links: [L('enc.pwr', 'PD.lo', {fuse: 10, awg: 22})],
          }),
          S('CAN chain', 'One short chain: pivot, encoder, roller, then back to the hub.', {links: can.links}),
          ...finish('Swing it down and up, and run the roller.'),
        ],
      };
    },
  },
  rack: {
    name: 'Intake rack',
    group: 'Mechanisms',
    mins: 12,
    blurb: 'A rack-and-pinion slide with a roller and a beam break on the moving part.',
    make: (o) => {
      const can = canPlan(o, [['slide', 'rng', 'roll']], [[6, 0, 8]]),
        v = o.ctrl === 'systemcore' ? 'PNP' : 'NPN';
      return {
        board: [40, 22],
        parts: [
          ...core(o),
          ['x44', 'slide', {name: 'Slide X44', pos: [8.2, 2.2, 0], rot: [0, -90 * R, 0], canId: 1, structure: true}],
          ['canrange', 'rng', {name: 'Slide CANrange', pos: [5.8, 0, 3.4], canId: 1}],
          ['x44', 'roll', {name: 'Roller X44', pos: [-4.6, 1.3, 6.3], rot: [0, -90 * R, 0], canId: 2, on: 'rack'}],
          ['beamTx', 'tx', {name: 'Beam emitter', pos: [-2.7, 0.35, 3.4], rot: [0, 90 * R, 0], on: 'rack'}],
          ['beamRx', 'rx', {name: 'Beam receiver', pos: [2.7, 0.35, 3.4], rot: [0, -90 * R, 0], variant: v, on: 'rack'}],
          ['splice', 'sp', {name: 'Sensor splice', pos: [5.4, 0, -0.6]}],
          ...can.parts,
        ],
        mechs: [
          {
            id: 'rack',
            name: 'Intake rack',
            type: 'rack',
            motors: ['slide'],
            sensor: 'rng',
            ratio: 0.16,
            min: 0,
            max: 11,
            load: 0.08,
            needLoop: true,
            snapAt: {tight: 1.5, normal: 6},
            carries: ['roll', 'tx', 'rx'],
            at: [13, -1],
            unit: 'in',
          },
          {id: 'rollers', name: 'Roller', type: 'spin', motors: ['roll'], ratio: 90, min: -1e9, max: 1e9, free: true, load: 0.06},
        ],
        steps: [
          ...start(),
          S(
            'Slide and roller motors',
            'The roller rides on the slide, so its wires need a service loop. A flat energy chain beside the rack is the usual answer.',
            {links: motorPwr(['slide', 'roll'])},
          ),
          S('Sensor power', 'The CANrange and both beam-break heads share one fused channel.', {
            links: [L('sp.p0', 'PD.lo', {fuse: 10, awg: 18}), ...small(['rng', 'tx', 'rx'], 'sp')],
          }),
          S(
            'Beam-break signal',
            `Black goes to a digital input. ${o.ctrl === 'systemcore' ? 'SystemCore pulls its inputs down, so it needs the PNP version, which drives the line high.' : 'The roboRIO pulls its inputs up, so it needs the NPN version, which pulls the line low.'}`,
            {links: [L('rx.out', 'rc.io0', {awg: 22})]},
          ),
          S('CAN chain', 'The CANrange measures how far the slide has moved.', {links: can.links}),
          ...finish('Extend and retract it, then block the beam to fake a game piece.'),
        ],
      };
    },
  },
  arm: {
    name: 'Rotating arm',
    group: 'Mechanisms',
    mins: 15,
    blurb: 'A long arm with a wrist motor, and a CANdi that reads a beam break at the tip.',
    make: (o) => {
      const can = canPlan(
        o,
        [
          ['a1', 'a2', 'enc'],
          ['grip', 'di'],
        ],
        [
          [6, 0, 8],
          [1.4, 0.7, 13.2],
        ],
      );
      const t = can.parts.find((p) => p[1] === 'term1');
      if (t) t[2].on = 'arm';
      return {
        board: [40, 22],
        parts: [
          ...core(o),
          ['x60', 'a1', {name: 'Arm X60 A', pos: [9.0, 9, 0], rot: [0, -90 * R, 0], canId: 1, structure: true}],
          ['x60', 'a2', {name: 'Arm X60 B', pos: [9.0, 5.8, 0], rot: [0, -90 * R, 0], canId: 2, structure: true}],
          ['cancoder', 'enc', {name: 'Arm CANcoder', pos: [16.9, 9, 0], rot: [0, 0, -90 * R], canId: 1, structure: true}],
          ['x44', 'grip', {name: 'Gripper X44', pos: [-2.4, 0.2, 14.4], rot: [0, -90 * R, 0], canId: 3, on: 'arm'}],
          ['candi', 'di', {name: 'Arm CANdi', pos: [0, 0.62, 9.5], canId: 1, on: 'arm'}],
          ['beamTx', 'tx', {name: 'Beam emitter', pos: [-1.5, 0.6, 16.9], rot: [0, 90 * R, 0], on: 'arm'}],
          ['beamRx', 'rx', {name: 'Beam receiver', pos: [1.5, 0.6, 16.9], rot: [0, -90 * R, 0], variant: 'NPN', on: 'arm'}],
          ['splice', 'sp', {name: 'Arm splice', pos: [0, 0.62, 5.2], on: 'arm'}],
          ...can.parts,
        ],
        mechs: [
          {
            id: 'arm',
            name: 'Rotating arm',
            type: 'arm',
            motors: ['a1', 'a2'],
            sensor: 'enc',
            ratio: 0.7,
            min: -30,
            max: 85,
            load: 0.07,
            snapAt: {tight: 40},
            carries: ['grip', 'di', 'tx', 'rx', 'sp', 'term1'],
            at: [13, 0],
            h: 9,
            unit: '°',
          },
          {id: 'rollers', name: 'Gripper', type: 'spin', motors: ['grip'], ratio: 90, min: -1e9, max: 1e9, free: true, load: 0.06},
        ],
        steps: [
          ...start(),
          S('Arm motors and CANcoder', 'Two motors drive one shaft. The encoder sits on the joint itself.', {
            links: [...motorPwr(['a1', 'a2']), L('enc.pwr', 'PD.lo', {fuse: 10, awg: 22})],
          }),
          S(
            'Power up the arm',
            'One fused pair runs out to a splice on the arm and feeds the small sensors there. That is fewer wires across the joint.',
            {links: [...motorPwr(['grip']), L('sp.p0', 'PD.lo', {fuse: 10, awg: 18}), ...small(['di', 'tx', 'rx'], 'sp')]},
          ),
          S('Beam-break signal', 'The CANdi turns this signal into CAN data, so no signal wire runs back down the arm.', {
            links: [L('rx.out', 'di.s1', {awg: 22})],
          }),
          S('CAN chain', 'Base devices on one bus, arm devices on another.', {links: can.links}),
          ...finish('Move the arm, then block the beam and watch the CANdi input change.'),
        ],
      };
    },
  },
  vision: {
    name: 'Vision: cameras and Jetson',
    group: 'Systems',
    mins: 15,
    blurb: 'Wire the cameras that find AprilTags, powered so they survive battery sag. Pick your camera below.',
    make: (o) => {
      const can = canPlan(o, [['m1']], [[1.8, 0, 8.6]]),
        ll = o.cam === 'limelight' || o.cam === 'mix',
        jet = o.cam !== 'limelight',
        C = CAMS[o.cam],
        cam = CAMS[usbCam(o)].name,
        // Two cameras sit in front of the Jetson. Any more go along the right-hand edge
        spots = [
          ['front left', [10.4, 0, 8.4]],
          ['front right', [15.2, 0, 8.4]],
          ['back left', [18.4, 0, 3.6], [0, 90 * R, 0]],
          ['back right', [18.4, 0, -0.6], [0, 90 * R, 0]],
        ].slice(0, jet ? +o.ncam || 2 : 0);
      return {
        board: [42, 22],
        parts: [
          ...core(o, {battery: [-15.5, 0, -5], breaker: [-11, 0, 3], pd: [-5.5, 0, 0], ctrl: [2, 0, -7], radio: [8, 0, -6.6]}),
          ['x60', 'm1', {name: 'Drive X60', pos: [1.8, 0, 3.6], canId: 1}],
          ...(ll ? [['limelight', 'll', {name: 'Limelight 4', pos: [16.5, 0, -6.5]}]] : []),
          ...(jet
            ? [
                ['boost', 'bst', {name: '19 V boost', pos: [6.6, 0, 2]}],
                ['jetson', 'jet', {name: 'Jetson Orin Nano', pos: [12.8, 0, 3]}],
              ]
            : []),
          ...spots.map(([n, pos, rot], i) => [usbCam(o), 'c' + (i + 1), {name: `${cam} ${n}`, pos, rot}]),
          ...can.parts,
        ],
        mechs: [],
        steps: [
          ...start(),
          ...(ll
            ? [
                S(
                  'Limelight 4',
                  'It handles sag and voltage spikes on its own, so battery power is fine. It takes no PoE. Fit a 10 A fuse, and run Ethernet to a radio AUX port.',
                  {links: [L('ll.pwr', 'PD.lo', {fuse: 10, awg: 18}), L('ll.eth', 'radio.aux1')]},
                ),
              ]
            : []),
          ...(jet
            ? [
                S(
                  'Jetson power through a boost converter',
                  'The Jetson needs 9 to 20 V. A hard launch can drag the battery below that, and a reboot costs most of a match. The converter holds 19 V steady.',
                  {links: [L('bst.in', 'PD.hi', {fuse: 20, awg: 16}), L('bst.out', 'jet.pwr', {awg: 18})]},
                ),
                S(
                  `${cam}s and network`,
                  `Give each camera its own USB cable to ${C.port} on the Jetson, and do up the thumb screws. The Jetson runs PhotonVision and sends poses to the controller over Ethernet.`,
                  {links: [...spots.map((_, i) => L(`c${i + 1}.usb`, 'jet.usb' + i)), L('jet.eth', 'radio.aux2')]},
                ),
              ]
            : []),
          S('One drive motor', 'We add this so you can load the battery and watch the vision system ride through it.', {
            links: [...motorPwr(['m1']), ...can.links],
          }),
          ...finish('Enable and push the motor hard. Every camera should stay on.'),
        ],
      };
    },
  },
  sensors: {
    name: 'Sensors and LEDs',
    group: 'Systems',
    mins: 15,
    blurb: 'CANcoder, CANrange, CANdi with beam break, and a CANdle driving an LED strip.',
    make: (o) => {
      const can = canPlan(o, [['cc', 'cr', 'di', 'cdl']], [[16, 0, 8]]);
      return {
        board: [42, 22],
        parts: [
          ...core(o, {battery: [-15.5, 0, -5], breaker: [-11, 0, 3], pd: [-5.5, 0, 0], ctrl: [2, 0, -7], radio: [8.4, 0, -6.6]}),
          ['mpm', 'mpm', {name: 'Mini Power Module', pos: [1.6, 0, 1.2]}],
          ['cancoder', 'cc', {pos: [6, 0, 4.4], canId: 1}],
          ['canrange', 'cr', {pos: [9.2, 0, 4.4], canId: 1}],
          ['candi', 'di', {pos: [12.6, 0, 4.4], canId: 1}],
          ['candle', 'cdl', {pos: [16.2, 0, 1.2], canId: 1}],
          ['strip', 'strip', {pos: [15.6, 0, -2.4]}],
          ['beamTx', 'tx', {name: 'Beam emitter', pos: [11, 0, 0.6], rot: [0, 90 * R, 0]}],
          ['beamRx', 'rx', {name: 'Beam receiver', pos: [13.4, 0, 0.6], rot: [0, -90 * R, 0], variant: 'NPN'}],
          ...can.parts,
        ],
        mechs: [],
        steps: [
          ...start(),
          S(
            'Mini Power Module',
            'One 40 A channel becomes six small fused outputs. Use 10 AWG on its input, because that wire has to survive the full 40 A.',
            {links: [L('mpm.in', 'PD.hi', {fuse: 40, awg: 10})]},
          ),
          S('Sensor power', 'Each sensor gets its own fuse here, so one short takes out one sensor. The two beam-break heads need 12 V.', {
            links: [
              L('cc.pwr', 'mpm.c0', {fuse: 5, awg: 22}),
              L('cr.pwr', 'mpm.c1', {fuse: 5, awg: 22}),
              L('di.pwr', 'mpm.c2', {fuse: 5, awg: 22}),
              L('tx.pwr', 'mpm.c3', {fuse: 5, awg: 22}),
              L('rx.pwr', 'mpm.c4', {fuse: 5, awg: 22}),
            ],
          }),
          S('CANdle and LED strip', 'The CANdle takes 12 V in and makes 5 V for the strip. Never connect a 5 V strip to battery voltage.', {
            links: [L('cdl.pwr', 'mpm.c5', {fuse: 15, awg: 18}), L('cdl.led', 'strip.in', {awg: 18})],
          }),
          S(
            'Beam-break signal',
            'An NPN receiver pulls its black wire to 0 V. The CANdi pulls it up, so the two states are easy to tell apart.',
            {links: [L('rx.out', 'di.s1', {awg: 22})]},
          ),
          S('CAN chain', 'Four small devices, one chain.', {links: can.links}),
          S('Inspect before power', 'Nothing red in the inspector.', {act: 'inspect'}),
          S('Turn on the main breaker', 'Every sensor should blink green, or orange for “no target”.', {act: 'power'}),
          S('Block the beam', 'Use “Block beam” in the controls and watch the signal change.', {act: 'beam'}),
        ],
      };
    },
  },
  canivore: {
    name: 'roboRIO with VRM and CANivore',
    group: 'Systems',
    mins: 15,
    blurb: 'The 2026-style setup: regulated power from a VRM and a second CAN FD bus over USB.',
    ctrl: 'roborio',
    make: (o) => {
      const pd = o.pd !== 'pdp2',
        extra = pd ? [] : [['term', 'term0', {name: 'Terminator 1', pos: [1, 0, 8.4]}]];
      return {
        board: [42, 22],
        parts: [
          ...core(
            {...o, ctrl: 'roborio'},
            {battery: [-15.5, 0, -5], breaker: [-11, 0, 3], pd: [-5.5, 0, 0], ctrl: [3, 0, -5], radio: [10, 0, -6.4]},
          ),
          ['vrm', 'vrm', {pos: [2.4, 0, 2.4]}],
          ['canivore', 'cv', {pos: [8, 0, 1.6], name: 'CANivore'}],
          ['x60', 'm1', {name: 'Drive X60', pos: [12.6, 0, 3.4], canId: 1}],
          ['x44', 'm2', {name: 'Steer X44', pos: [16.4, 0, 3.4], canId: 2}],
          ['cancoder', 'cc', {pos: [7.4, 0, 7.2], canId: 1}],
          ['term', 'termV', {name: 'CANivore terminator', pos: [18.6, 0, 7.6]}],
          ...extra,
        ],
        mechs: [],
        steps: [
          S('Battery, main breaker and power hub', 'Same as every robot.', {links: mainLinks}),
          S('roboRIO power', 'Straight from the hub through its own 10 A fuse (R615).', {links: ctrlLinks}),
          S('Radio', '', {links: radioLinks}),
          S('VRM', 'Feed it from a protected channel. It then gives steady 12 V and 5 V to small devices.', {
            links: [L('vrm.in', 'PD.vrm', {fuse: 10, awg: 18}), L('cv.pwr', 'vrm.a', {awg: 22}), L('cc.pwr', 'vrm.b', {awg: 22})],
          }),
          S('CANivore', 'USB to the roboRIO. It creates a second, faster CAN bus of its own.', {links: [L('cv.usb', 'rc.usb0')]}),
          S('Motors', '', {links: motorPwr(['m1', 'm2'])}),
          S(
            'Two CAN buses',
            'roboRIO bus → hub. CANivore bus → CANcoder → both motors → terminator. Each bus needs its own two terminators.',
            {
              links: [
                L('rc.can0', pd ? 'pd.can1' : 'term0.can'),
                L('cv.can0', 'cc.can1'),
                L('cc.can2', 'm1.can1'),
                L('m1.can2', 'm2.can1'),
                L('m2.can2', 'termV.can'),
              ],
            },
          ),
          ...finish('Both motors now run from the CANivore bus.'),
        ],
      };
    },
  },
  sandbox: {
    name: 'Free build',
    group: 'Start',
    blurb: 'An empty board. Add any part and wire it however you like.',
    free: true,
    make: () => ({board: [44, 26], parts: [], mechs: [], steps: []}),
  },
};

// ── loading and auto-wiring ─────────────────────────────────
export function load(sim, id, opt) {
  const sc = SCENES[id],
    o = {...DEFAULT_OPT, ...opt};
  if (sc.ctrl) o.ctrl = sc.ctrl;
  if (!CAMS[o.cam]) o.cam = DEFAULT_OPT.cam;
  const d = sc.make(o);
  sim.reset();
  for (const [type, pid, po] of d.parts) sim.addPart(type, pid, po);
  sim.mechs = d.mechs.map((m) => ({pos: 0, vel: 0, ...m}));
  return {id, opt: o, guide: !!sc.guide, ...d};
}
const ref = (s) => {
  const i = s.indexOf('.');
  return {p: s.slice(0, i), port: s.slice(i + 1)};
};
const same = (r, x) => r.p === x.p && r.port === x.port;
// Which ports satisfy a target such as PD.hi or PD.lo, best first
export function targets(sim, s) {
  if (!s.startsWith('PD.')) return [ref(s)];
  const pd = sim.pd(),
    want = s.slice(3),
    by = (c) => pd.def.ports.filter((p) => p.cls === c).map((p) => ({p: pd.id, port: p.id}));
  if (want === 'hi') return by('hi');
  if (want === 'vrm' && pd.type === 'pdp') return [...by('lo').filter((r) => r.port.startsWith('vrm')), ...by('mid')];
  if (pd.type === 'pdp') return [...by('mid'), ...by('hi')];
  return pd.type === 'pdh'
    ? [...by('lo').filter((r) => r.port !== 'c23'), ...by('lo').filter((r) => r.port === 'c23'), ...by('hi')]
    : by('hi');
}
const goalTargets = (sim, l) => {
  const t = targets(sim, l.b);
  if (sim.pd()?.type === 'pdp' && l.b === 'PD.lo' && sim.parts.get(ref(l.a).p)?.def.ctrl) t.unshift({p: 'pd', port: 'ctl'});
  return t;
};
export function findLink(sim, l) {
  const a = ref(l.a),
    t = goalTargets(sim, l);
  return [...sim.wires.values()].find(
    (w) => (same(w.a, a) && t.some((x) => same(w.b, x))) || (same(w.b, a) && t.some((x) => same(w.a, x))),
  );
}
// null when done, otherwise a short reason
export function linkState(sim, l) {
  const w = findLink(sim, l);
  if (!w) return {done: false};
  if (w.st.cut || w.st.melt) return {done: false, why: 'This wire is damaged. Replace it.', w};
  if (w.swap) return {done: false, why: w.cable === 'can' ? 'Yellow and green are swapped.' : 'Red and black are swapped.', w};
  if (w.loose) return {done: false, why: 'The connection is loose.', w, hidden: true};
  for (const r of [w.a, w.b]) {
    const p = sim.parts.get(r.p),
      q = sim.port(r);
    if (q.slot && l.fuse) {
      const f = p.st.slots[q.slot].fuse;
      if (!f) return {done: false, why: 'Fit a fuse or breaker in that channel.', w, slot: [p.id, q.slot]};
      if (minGauge(f) < w.awg) return {done: false, why: `${w.awg} AWG is too thin for a ${f.amps} A device.`, w};
      if (f.amps > l.fuse) return {done: false, why: `Use ${l.fuse} A protection here, not ${f.amps} A.`, w, slot: [p.id, q.slot]};
    }
  }
  return {done: true, w};
}
export function autoLink(sim, l) {
  const ex = findLink(sim, l);
  if (ex) {
    if (linkState(sim, l).done) return ex;
    sim.removeWire(ex.id);
  }
  const a = ref(l.a),
    t = goalTargets(sim, l);
  let awg = l.awg;
  const b = t.find((x) => sim.wiresAt(x.p, x.port).length < (sim.port(x)?.multi || 1));
  if (!b || !sim.port(a)) return null;
  sim
    .wiresAt(a.p, a.port)
    .slice(0, sim.port(a).multi ? 0 : 9)
    .forEach((w) => sim.removeWire(w.id));
  // Without mini fuses, small devices sit behind a 10 A ATO breaker, which needs 18 AWG
  if (
    awg > 18 &&
    (sim.port(b).slot
      ? sim.parts.get(b.p).def.slots.find((x) => x.id === sim.port(b).slot).type === 'ato'
      : sim.port(b).cls === 'splice' && sim.pd()?.type !== 'pdh')
  )
    awg = 18;
  const w = sim.addWire(a, b, {awg});
  if (!w) return null;
  if (sim.crosses(w).some((m) => m.needLoop)) {
    w.slack = 'loop';
    if (w.cable === 'pair') w.ins = 'sil';
  }
  if (l.fuse)
    for (const r of [a, b]) {
      const q = sim.port(r);
      if (q.slot) {
        const sl = sim.parts.get(r.p).def.slots.find((s) => s.id === q.slot);
        sim.setFuse(r.p, q.slot, {fam: sl.type === 'atm' ? 'atm-f' : 'ato-b', amps: l.fuse < 10 && sl.type === 'ato' ? 10 : l.fuse});
      }
    }
  return w;
}
export const allLinks = (scene) => scene.steps.flatMap((s) => s.links);
export const autoAll = (sim, scene) => allLinks(scene).forEach((l) => autoLink(sim, l));
export function stepDone(sim, st, flags) {
  if (st.find) return !!flags.found?.[st.t];
  if (st.act)
    return st.act === 'inspect'
      ? !!flags.inspected && !inspect(sim).some((i) => i.sev === 'bad' || i.sev === 'todo')
      : st.act === 'power'
        ? !!sim.ctrl()?.st.on
        : st.act === 'move'
          ? !!flags.moved
          : !!flags.beam;
  return st.links.every((l) => linkState(sim, l).done);
}

// ── burn lab ────────────────────────────────────────────────
const motorWire = (sim, id = 'm1') => sim.wiresAt(id, 'pwr')[0];
const chan = (sim, w) => {
  const r = sim.parts.get(w.a.p).def.pd ? w.a : w.b;
  return [r.p, sim.port(r).slot];
};
const pw = (sim) => {
  sim.parts.get('main').st.lever = true;
};
export const EXPERIMENTS = [
  {
    id: 'thin',
    name: 'Thin wire on a 40 A breaker',
    scene: 'basics',
    q: 'The motor is jammed and pulls a steady 40 A. What gives up first: the 40 A breaker or the 22 AWG wire?',
    focus: ['m1', 'pd'],
    set: (s) => {
      const w = motorWire(s);
      w.awg = 22;
      s.freshWire(w);
    },
    run: (s) => {
      pw(s);
      s.limits = true;
      s.jam.m1 = true;
      s.cmd.m1 = 1;
      s.wantEnable = true;
    },
    why: 'A 40 A breaker happily passes 40 A forever. A 22 AWG wire is good for about 7 A. The breaker protects the wire only if the wire is at least as strong as the breaker, which is why 40 A needs 12 AWG.',
  },
  {
    id: 'stall',
    name: 'Jammed motor, no current limits',
    scene: 'basics',
    q: 'A stalled X60 can draw 366 A. How long does a 40 A snap-action breaker let that through?',
    focus: ['m1', 'pd'],
    set: () => {},
    run: (s) => {
      pw(s);
      s.limits = false;
      s.jam.m1 = true;
      s.cmd.m1 = 1;
      s.wantEnable = true;
    },
    why: 'The breaker trips in a fraction of a second, cools, resets and trips again. Software current limits stop this from ever happening.',
  },
  {
    id: 'reverse',
    name: 'Red and black swapped',
    scene: 'basics',
    q: 'What happens to the Kraken the moment the main breaker closes?',
    focus: ['m1', 'pd'],
    set: (s) => {
      motorWire(s).swap = true;
      s.topo = true;
    },
    run: pw,
    why: 'Talon FX electronics are treated here as having no reverse protection, so they die in milliseconds. SystemCore, the VRM and the Autonics sensors are protected and would only refuse to start.',
  },
  {
    id: 'led12',
    name: '5 V LED strip on 12 V',
    scene: 'sensors',
    q: 'The strip’s red wire goes to a 12 V channel, not the CANdle. What do you expect?',
    focus: 'strip',
    set: (s) => {
      s.wiresAt('strip').forEach((w) => s.removeWire(w.id));
      s.addWire({p: 'strip', port: 'in'}, {p: 'mpm', port: 'c5'}, {cable: 'pair', awg: 18});
      s.wiresAt('cdl', 'pwr').forEach((w) => s.removeWire(w.id));
      s.wiresAt('mpm', 'c5').forEach((w) => s.removeWire(w.id));
      s.addWire({p: 'strip', port: 'in'}, {p: 'mpm', port: 'c5'}, {cable: 'pair', awg: 18});
      s.setFuse('mpm', 's5', {fam: 'atm-f', amps: 15});
    },
    run: pw,
    why: 'WS2812 LEDs take about 5 V. At 12 V they fail at once, and the fuse may never notice because the current is small. Fuses protect against current, not voltage.',
  },
  {
    id: 'chip',
    name: 'Metal chip across the power hub',
    scene: 'basics',
    q: 'A drill shaving bridges the hub’s main input. Which protection is upstream of it?',
    focus: 'pd',
    set: () => {},
    run: (s) => {
      pw(s);
      s.short = true;
    },
    why: 'Only the 120 A main breaker is upstream, and it needs time to trip. Hundreds of amps flow until then. Cover the hub when drilling, and vacuum before every power-up.',
  },
  {
    id: 'loose',
    name: 'Loose wire on a drive motor',
    scene: 'basics',
    q: 'The current is normal, so will any breaker trip?',
    focus: ['m1', 'pd'],
    set: (s) => {
      const w = motorWire(s);
      w.loose = true;
      s.topo = true;
    },
    run: (s) => {
      pw(s);
      s.limits = true;
      s.jam.m1 = true;
      s.cmd.m1 = 0.9;
      s.wantEnable = true;
    },
    why: 'No breaker trips. The bad joint turns power into heat at one tiny spot. Tug-test every terminal, and check for warm connectors after a match.',
  },
  {
    id: 'jetson',
    name: 'Jetson straight from the battery',
    scene: 'vision',
    q: 'The motor launches hard on a tired battery. What does the Jetson do?',
    focus: 'jet',
    set: (s) => {
      ['bst', 'jet'].forEach((p) => s.wiresAt(p, p === 'bst' ? 'in' : 'pwr').forEach((w) => s.removeWire(w.id)));
      s.removePart('bst');
      const t = targets(s, 'PD.lo').find((x) => !s.wiresAt(x.p, x.port).length);
      s.addWire({p: 'jet', port: 'pwr'}, t, {awg: 18});
      s.setFuse(t.p, s.port(t).slot, {fam: s.port(t).cls === 'lo' ? 'atm-f' : 'ato-b', amps: 10});
      s.batt.R = 0.05;
      s.batt.soc = 0.4;
    },
    run: (s) => {
      pw(s);
      s.limits = false;
      s.after = {
        t: 9,
        fn: () => {
          s.jam.m1 = true;
          s.cmd.m1 = 0.45;
          s.wantEnable = true;
        },
      };
    },
    why: 'The battery sagged below 9 V, so the Jetson lost power and must boot again. On a real robot that costs 30 seconds or more of vision. A boost converter fixes it.',
  },
  {
    id: 'twist',
    name: 'Turret cable with no service loop',
    scene: 'turret',
    q: 'The bundle has normal slack. How far can the turret turn?',
    focus: 'fly',
    set: (s) => {
      for (const w of s.wires.values()) if (w.slack === 'loop') w.slack = 'normal';
    },
    run: (s) => {
      pw(s);
      s.cmd.rot = 0.35;
      s.wantEnable = true;
    },
    why: 'The cables twisted tight and pulled out. A turret needs a planned cable wrap and soft limits that match it.',
  },
];

// ── fault lab ───────────────────────────────────────────────
const pick = (a, rnd) => a[Math.floor(rnd() * a.length)];
const FAULTS = [
  {
    k: 'swapcan',
    d: 'A CAN pair was swapped',
    f: (s, r) => {
      const w = pick(
        [...s.wires.values()].filter((x) => x.cable === 'can'),
        r,
      );
      w.swap = true;
      s.topo = true;
      return w.id;
    },
  },
  {
    k: 'fuse',
    d: 'A fuse or breaker was missing',
    f: (s, r) => {
      const o = pick(
        [...s.parts.values()].flatMap((p) =>
          Object.entries(p.st.slots)
            .filter(([k, q]) => q.fuse && s.fed(p.id, k))
            .map(([k]) => [p.id, k]),
        ),
        r,
      );
      s.setFuse(o[0], o[1], null);
      return o.join('/');
    },
  },
  {
    k: 'loose',
    d: 'A power wire was loose',
    f: (s, r) => {
      const w = pick(
        [...s.wires.values()].filter((x) => x.cable === 'pair'),
        r,
      );
      w.loose = true;
      s.topo = true;
      return w.id;
    },
  },
  {
    k: 'cut',
    d: 'A CAN cable was broken',
    f: (s, r) => {
      const w = pick(
        [...s.wires.values()].filter((x) => x.cable === 'can'),
        r,
      );
      w.st.cut = true;
      s.topo = true;
      return w.id;
    },
  },
  {
    k: 'thin',
    d: 'A motor wire was too thin',
    f: (s, r) => {
      const w = pick(
        [...s.wires.values()].filter((x) => x.cable === 'pair' && [x.a.p, x.b.p].some((i) => s.parts.get(i).def.motor)),
        r,
      );
      if (!w) return null;
      w.awg = 18;
      s.freshWire(w);
      return w.id;
    },
  },
  {
    k: 'term',
    d: 'A CAN terminator was off',
    f: (s) => {
      const t = [...s.parts.values()].find(
        (p) => p.def.term && p.st.term && !p.def.canHost && s.wiresAt(p.id).some((w) => w.cable === 'can'),
      );
      if (!t) return null;
      t.st.term = false;
      return t.id;
    },
  },
  {
    k: 'dup',
    d: 'Two motors shared a CAN ID',
    f: (s, r) => {
      const m = [...s.parts.values()].filter((p) => p.def.motor);
      if (m.length < 2) return null;
      const a = pick(m, r),
        b = m.find((x) => x !== a);
      a.st.canId = b.st.canId;
      return a.id;
    },
  },
];
export function injectFaults(sim, n, rnd = Math.random) {
  const pool = [...FAULTS],
    out = [];
  while (out.length < n && pool.length) {
    const f = pool.splice(Math.floor(rnd() * pool.length), 1)[0],
      ref = f.f(sim, rnd);
    if (ref) out.push({k: f.k, d: f.d, ref});
  }
  return out;
}
export function faultFixed(sim, f) {
  const w = sim.wires.get(f.ref),
    p = sim.parts.get(f.ref);
  if (f.k === 'fuse') {
    const [a, b] = f.ref.split('/');
    return !!sim.parts.get(a)?.st.slots[b].fuse || !sim.fed(a, b);
  }
  if (f.k === 'swapcan') return !w || !w.swap;
  if (f.k === 'loose') return !w || !w.loose;
  if (f.k === 'cut') return !w || !w.st.cut;
  if (f.k === 'thin') return !w || w.awg <= 12;
  if (f.k === 'term') return !p || p.st.term;
  if (f.k === 'dup')
    return !p || !sim.parts.size || ![...sim.parts.values()].some((x) => x !== p && x.def.motor && x.st.canId === p.st.canId);
  return true;
}
