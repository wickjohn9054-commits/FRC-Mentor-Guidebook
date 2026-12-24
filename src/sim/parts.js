// Component catalogue: size (inches), ports, fuse slots, electrical limits and teaching notes.
import {SAMPLE_PARTS} from './cables.js';
// Local axes: x right, y up, z towards the viewer. Flat parts sit on y = 0.
const v = (x, y, z) => [x, y, z];
const port = (id, label, kind, pos, dir, conn, o = {}) => ({id, label, kind, pos, dir, conn, ...o});
// kinds → pins
export const PINS = {
  pair: ['+', '-'],
  pos: ['+'],
  neg: ['-'],
  can: ['H', 'L'],
  sig: ['S'],
  io: ['S', '3V', 'G'],
  led: ['5V', 'G', 'D'],
  eth: ['E'],
  usbh: ['U'],
  usbd: ['U'],
};
export const CAN_DEV = (def) => def.can;

const canPorts = (z, x = 0.35, y = 0.2, conn = 'lead') => [
  port('can1', 'CAN in', 'can', v(-x, y, z), v(0, 0, 1), conn, {nm: {H: 'H', L: 'L'}}),
  port('can2', 'CAN out', 'can', v(x, y, z), v(0, 0, 1), conn, {nm: {H: 'H', L: 'L'}}),
];

function pdh() {
  const ports = [],
    slots = [];
  for (let i = 0; i < 20; i++) {
    const right = i < 10,
      z = -3.67 + (right ? 9 - i : i - 10) * 0.615,
      s = right ? 1 : -1;
    ports.push(
      port('c' + i, `Channel ${i}`, 'pair', v(2.18 * s, 0.73, z), v(s, 0.1, 0), 'wagoH', {
        nm: {'+': 'c' + i, '-': 'gnd'},
        cls: 'hi',
        slot: 's' + i,
        sp: 0.29,
        ax: v(0, 0, s),
      }),
    );
    slots.push({id: 's' + i, type: 'ato', pos: v(0.58 * s, 1.24, z), max: 40, to: 'c' + i, label: `Slot ${i}`});
  }
  for (let i = 20; i < 24; i++) {
    const z = 2.45 + (i - 20) * 0.29;
    ports.push(
      port('c' + i, `Channel ${i}${i === 23 ? ' (switchable)' : ''}`, 'pair', v(-2.17, 0.58, z), v(-1, 0.1, 0), 'wagoL', {
        nm: {'+': 'c' + i, '-': 'gnd'},
        cls: 'lo',
        slot: 's' + i,
        sp: 0.145,
        ax: v(0, 0, 1),
      }),
    );
    slots.push({id: 's' + i, type: 'atm', pos: v(-0.96, 0.78, z), max: 15, to: 'c' + i, label: `Slot ${i}`});
  }
  ports.push(port('in+', 'Battery input +', 'pos', v(0.75, 0.8, 4.36), v(0, 0.1, 1), 'wagoM', {nm: {'+': 'bus'}}));
  ports.push(port('in-', 'Battery input −', 'neg', v(1.38, 0.8, 4.36), v(0, 0.1, 1), 'wagoM', {nm: {'-': 'gnd'}}));
  ports.push(port('can1', 'CAN A', 'can', v(-1.04, 0.82, 4.34), v(0, 0.1, 1), 'wagoL', {nm: {H: 'H', L: 'L'}, sp: 0.16}));
  ports.push(port('can2', 'CAN B', 'can', v(-0.72, 0.82, 4.34), v(0, 0.1, 1), 'wagoL', {nm: {H: 'H', L: 'L'}, sp: 0.16}));
  return {ports, slots};
}
// Channels 0-7 run down the left side from the battery end, 8-15 come back up the right
function pdp() {
  const ports = [],
    slots = [],
    big = [-2.06, -1.26, -0.46, 0.35],
    small = [1.09, 1.69, 2.28, 2.88],
    at = [...big, ...small],
    sz = [-2.03, -1.25, -0.47, 0.31, 1.07, 1.64, 2.23, 2.82];
  for (let i = 0; i < 16; i++) {
    const left = i < 8,
      k = left ? i : 15 - i,
      s = left ? -1 : 1,
      hi = k < 4;
    ports.push(
      port('c' + i, `Channel ${i}${hi ? ' (40 A)' : ' (30 A)'}`, 'pair', v((hi ? 2.3 : 2.18) * s, 0.86, at[k]), v(s, 0.45, 0), 'wagoP', {
        nm: {'+': 'c' + i, '-': 'gnd'},
        cls: hi ? 'hi' : 'mid',
        slot: 's' + i,
        sp: hi ? 0.4 : 0.3,
        ax: v(0, 0, s),
        awg: hi ? [24, 6] : [24, 10],
      }),
    );
    slots.push({
      id: 's' + i,
      type: 'ato',
      pos: v((hi ? 0.38 : 0.63) * s, 0.75, sz[k]),
      max: hi ? 40 : 30,
      to: 'c' + i,
      label: `Slot ${i}`,
      ...(hi ? {big: true, ang: 0.61} : {}),
    });
  }
  const front = (id, label, x, net, slot) =>
    ports.push(
      port(id, label, 'pair', v(x, 0.74, 3.74), v(0, 0.45, 1), 'weid', {
        nm: {'+': net, '-': 'gnd'},
        cls: 'lo',
        slot,
        sp: 0.138,
        ax: v(-1, 0, 0),
        mk: v(x * 0.6, 0.05, 0.12),
      }),
    );
  front('ctl', 'Vbat Controller PWR', 0.276, 'cC', 'sC');
  front('vrm1', 'Vbat VRM PCM PWR 1', 0, 'cV', 'sV');
  front('vrm2', 'Vbat VRM PCM PWR 2', -0.276, 'cV', 'sV');
  slots.push(
    {id: 'sC', type: 'atm', pos: v(1.4, 0.86, 3.44), max: 10, to: 'cC', label: 'Controller fuse'},
    {id: 'sV', type: 'atm', pos: v(-1.4, 0.86, 3.44), max: 20, to: 'cV', label: 'VRM/PCM fuse'},
  );
  const can = (id, label, z, o) =>
    ports.push(
      port(id, label, 'can', v(-1.86, 0.74, z), v(-1, 0.45, 0), 'weid', {
        nm: {H: 'H', L: 'L'},
        sp: 0.138,
        ax: v(0, 0, 1),
        mk: v(-0.1, 0.05, o),
      }),
    );
  can('can1', 'CAN A', -3.27, -0.12);
  can('can2', 'CAN B', -2.994, 0.12);
  ports.push(port('in+', 'Battery stud +', 'pos', v(0.45, 0.78, -3.82), v(0, 0.1, -1), 'stud', {nm: {'+': 'bus'}}));
  ports.push(port('in-', 'Battery stud −', 'neg', v(1.35, 0.78, -3.82), v(0, 0.1, -1), 'stud', {nm: {'-': 'gnd'}}));
  return {ports, slots};
}
function pdp2() {
  const ports = [],
    slots = [];
  for (let i = 0; i < 24; i++) {
    const left = i < 12,
      k = left ? i : 23 - i,
      s = left ? -1 : 1;
    ports.push(
      port('c' + i, `Channel ${i}`, 'pair', v(2.03 * s, 0.82, -2.98 + k * 0.6 + (k > 5 ? 0.06 : 0)), v(s, 0.45, 0), 'wagoH', {
        nm: {'+': 'c' + i, '-': 'gnd'},
        cls: 'hi',
        slot: 's' + i,
        sp: 0.3,
        ax: v(0, 0, s),
      }),
    );
    slots.push({
      id: 's' + i,
      type: 'ato',
      pos: v(0.46 * s, 0.81, -2.94 + k * 0.585 + (k > 5 ? 0.07 : 0)),
      max: 40,
      to: 'c' + i,
      label: `Slot ${i}`,
    });
  }
  ports.push(port('in+', 'Battery stud +', 'pos', v(-0.08, 1.09, -4.26), v(1, 0.05, 0), 'stud', {nm: {'+': 'bus'}}));
  ports.push(port('in-', 'Battery stud −', 'neg', v(2.02, 1.09, -3.76), v(1, 0.05, 0), 'stud', {nm: {'-': 'gnd'}}));
  return {ports, slots};
}
// Two studs and two CAN screws. CAN in and CAN out share the screws, which is how a daisy chain is made
const kraken = ([px, py, pz], [cx, cy, cz]) => [
  port('pwr', 'Power', 'pair', v(0, py, pz - 1.26), v(0, -0.5, 1), 'ringP', {sp: px * 2, ax: v(-1, 0, 0)}),
  port('can1', 'CAN in', 'can', v(0, cy, cz - 1.27), v(-0.4, -0.5, 1), 'ringC', {
    nm: {H: 'H', L: 'L'},
    sp: cx * 2,
    mk: v(-0.62, -0.2, 0.3),
  }),
  port('can2', 'CAN out', 'can', v(0, cy, cz - 1.24), v(0.4, -0.5, 1), 'ringC', {nm: {H: 'H', L: 'L'}, sp: cx * 2, mk: v(0.62, -0.2, 0.3)}),
];

const ctreSense = (I) => ({p: 'pwr.+', n: 'pwr.-', vmin: 6, vabs: 30, I, rev: 'burn', boot: 0.6});

export const PARTS = {
  battery: {
    name: '12 V battery',
    cat: 'Power',
    size: [7.1, 6.6, 3.0],
    can: false,
    ports: [
      port('+', 'SB50 +', 'pos', v(-0.33, 0.45, 3.86), v(0, 0, 1), 'sb50', {nm: {'+': 'b+'}}),
      port('-', 'SB50 −', 'neg', v(0.33, 0.45, 3.86), v(0, 0, 1), 'sb50', {nm: {'-': 'b-'}}),
    ],
    about:
      'Sealed lead-acid, 12 V and 17 to 18.2 Ah. It can push hundreds of amps into a short, which is why everything after it needs protection.',
    tips: ['Leads must be 6 AWG or thicker.', 'Internal resistance decides how far the voltage sags. Test it and retire weak batteries.'],
  },
  breaker: {
    name: '120 A main breaker',
    cat: 'Power',
    size: [2.0, 1.62, 3.0],
    ports: [
      port('bat', 'BAT stud', 'pos', v(0.42, 0.6, -1.12), v(0, 0.25, -1), 'stud', {nm: {'+': 'in'}, multi: 2}),
      port('aux', 'AUX stud', 'pos', v(-0.42, 0.6, 1.12), v(0, 0.25, 1), 'stud', {nm: {'+': 'out'}, multi: 2}),
    ],
    about:
      'The robot’s on/off switch and its last line of protection. Push the red button to cut power. Swing the yellow lever back in to reset.',
    tips: ['Must be reachable quickly and safely (R612).', 'It takes seconds to trip on an overload, so it does not protect thin wires.'],
  },
  pdh: {
    name: 'REV Power Distribution Hub',
    short: 'PDH',
    cat: 'Power',
    pd: true,
    can: true,
    term: true,
    size: [4.375, 1.56, 8.875],
    ...pdh(),
    dev: {p: 'in+.+', n: 'in-.-', vmin: 4.7, vabs: 20, I: 0.12, rev: 'ok', boot: 0.3},
    about:
      '20 high-current channels (ATO breakers up to 40 A), 3 low-current channels and 1 switchable channel (ATM fuses up to 15 A). Reports current over CAN and has a termination switch.',
    tips: ['A red channel light means no voltage: the breaker or fuse is missing, tripped or blown.', 'One wire per WAGO terminal (R618).'],
  },
  pdp: {
    name: 'CTRE Power Distribution Panel',
    short: 'PDP',
    cat: 'Power',
    pd: true,
    can: true,
    term: true,
    size: [4.76, 1.42, 7.58],
    ...pdp(),
    dev: {p: 'in+.+', n: 'in-.-', vmin: 6, vabs: 20, I: 0.1, rev: 'ok', boot: 0.3},
    about: '16 breaker channels: eight 40 A and eight 30 A. Two mini fuses feed the controller (10 A) and the VRM/PCM terminals (20 A).',
    tips: ['Battery leads bolt to studs, so use crimped lugs and refit the cover.', 'A termination jumper sits next to the CAN terminals.'],
  },
  pdp2: {
    name: 'CTRE PDP 2.0',
    short: 'PDP 2.0',
    cat: 'Power',
    pd: true,
    can: false,
    size: [4.2, 1.24, 9.27],
    ...pdp2(),
    about:
      '24 identical ATO slots, each able to carry 40 A. It has no mini-fuse slots, so controllers and sensors use 10 A ATO protection.',
    tips: [
      'The product page lists no CAN port, so this model has none. Terminate the CAN chain somewhere else.',
      'Any slot can take a 40 A breaker, so check the wire gauge on every channel.',
    ],
  },
  mpm: {
    name: 'REV Mini Power Module',
    short: 'MPM',
    cat: 'Power',
    size: [2.03, 1.18, 3.375],
    ports: [
      port('in', 'Input', 'pair', v(0.005, 0.52, 1.68), v(0, 0.1, 1), 'wagoH', {nm: {'+': 'bus', '-': 'gnd'}, sp: 0.35, ax: v(1, 0, 0)}),
      ...[0, 1, 2, 3, 4, 5].map((i) =>
        port('c' + i, `Channel ${i}`, 'pair', v(1.02, 0.61, 0.318 - i * 0.28), v(1, 0.1, 0), 'wagoL', {
          ax: v(0, 0, 1),
          nm: {'+': 'c' + i, '-': 'gnd'},
          cls: 'mpm',
          slot: 's' + i,
          sp: 0.14,
        }),
      ),
    ],
    slots: [0, 1, 2, 3, 4, 5].map((i) => ({
      id: 's' + i,
      type: 'atm',
      pos: v(i % 2 ? -0.15 : -0.36, 0.87, 0.318 - i * 0.28),
      max: 15,
      to: 'c' + i,
      label: `Slot ${i}`,
    })),
    about: 'Turns one 40 A PDH channel into six fused outputs for sensors and small devices. 15 A per channel, 40 A in total.',
    tips: ['Feed it from a high-current channel, not a low-current one.', 'Its light shows a missing or blown fuse.'],
  },
  vrm: {
    name: 'CTRE Voltage Regulator Module',
    short: 'VRM',
    cat: 'Power',
    size: [2.22, 0.78, 2.03],
    dev: {p: 'in.+', n: 'in.-', vmin: 5, vabs: 20, I: 0.03, rev: 'ok', boot: 0.1},
    ports: [
      port('in', '12 V input', 'pair', v(0, 0.8, 0.78), v(0, 0.8, 1), 'weid', {nm: {'+': 'in', '-': 'gnd'}, sp: 0.138}),
      ...[
        ['a', '12 V / 500 mA', 1, -0.291],
        ['b', '12 V / 2 A', 1, 0.261],
        ['c', '5 V / 500 mA', -1, -0.291],
        ['d', '5 V / 2 A', -1, 0.261],
      ].map(([k, l, s, z]) =>
        port(k, l, 'pair', v(s * 0.95, 0.8, z), v(s, 0.8, 0), 'weid', {
          nm: {'+': 'o' + k, '-': 'gnd'},
          sp: 0.138,
          ax: v(0, 0, -s),
          cls: 'vrm' + k,
        }),
      ),
    ],
    regs: [
      {o: 'oa', V: 12, lim: 0.5},
      {o: 'ob', V: 12, lim: 1.5},
      {o: 'oc', V: 5, lim: 0.5},
      {o: 'od', V: 5, lim: 1.5},
    ],
    about: 'Makes steady 12 V and 5 V even when the battery sags. Each rail has a 500 mA output and a 2 A output (1.5 A continuous).',
    tips: ['Never power a motor from it.', 'Its polyfuses go high-resistance on overload and recover when cool.'],
  },
  boost: {
    name: '19 V boost converter',
    short: 'Boost',
    cat: 'Vision',
    size: [2.6, 1.0, 1.8],
    dev: {p: 'in.+', n: 'in.-', vmin: 5.5, vabs: 32, I: 0.03, rev: 'burn', boot: 0.1},
    ports: [
      port('in', '12 V input', 'pair', v(-1.3, 0.4, 0), v(-1, 0.1, 0), 'screw', {nm: {'+': 'in', '-': 'gnd'}, ax: v(0, 0, 1)}),
      port('out', '19 V output', 'pair', v(1.3, 0.4, 0), v(1, 0.1, 0), 'screw', {nm: {'+': 'o', '-': 'gnd'}, ax: v(0, 0, 1)}),
    ],
    regs: [{o: 'o', V: 19, lim: 5}],
    about:
      'A generic DC-DC converter that holds 19 V for the Jetson while the battery sags. Pick one rated for at least 60 W with a wide input range.',
    tips: ['Set and check the output with a multimeter before you plug anything in.'],
  },
  splice: {
    name: 'Lever splice pair (5-way)',
    short: 'Splice',
    cat: 'Power',
    size: [1.9, 0.5, 0.8],
    ports: [0, 1, 2, 3, 4].map((i) =>
      port('p' + i, `Way ${i + 1}`, 'pair', v(-0.72 + i * 0.36, 0.25, 0.42), v(0, 0, 1), 'lever', {
        nm: {'+': '+', '-': '-'},
        sp: 0.16,
        cls: 'splice',
      }),
    ),
    about: 'Two lever connectors, one red and one black, that share a fused channel between several small sensors.',
    tips: ['Every wire after the splice must suit the fuse feeding it.'],
  },
  systemcore: {
    name: 'SystemCore',
    short: 'SystemCore',
    cat: 'Control',
    ctrl: true,
    size: [5.33, 1.1, 2.82],
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 5, vabs: 35, I: 1.0, rev: 'ok', boot: 4},
    brown: 6.3,
    ports: [
      port('pwr', 'PWR/BRIDGE', 'pair', v(-1.46, 0.95, -1.06), v(0, 1, -0.3), 'microfit', {sp: 0.16}),
      ...[0, 1, 2, 3, 4].map((i) =>
        port('can' + i, `CAN S${i}`, 'can', v(-0.21 + i * 0.54, 0.95, -1.1), v(0, 1, -0.3), 'sl', {bus: true, sp: 0.1}),
      ),
      ...[0, 1, 2, 3, 4, 5].map((i) =>
        port('io' + i, `Smart I/O ${i}`, 'io', v(-1.86 + i * 0.29, 0.95, 1.08), v(0, 1, 0.3), 'sl', {
          sp: 0.1,
          ax: v(0, 0, 1),
          nm: {S: 'io' + i, '3V': '3v3', G: 'g'},
        }),
      ),
      ...[0, 1, 2, 3].map((i) => port('usb' + i, `USB ${i}`, 'usbh', v(0.4 + i * 0.4, 1.08, 0.86), v(0, 1, 0.2), 'usba')),
      port('eth', 'Ethernet', 'eth', v(2.12, 1.1, -0.27), v(0.4, 1, 0), 'rj45'),
    ],
    about:
      'The 2027 robot controller. Five separate CAN FD buses, each with a 120 Ω terminator built in. Input range 5 to 26 V, with reverse-polarity protection.',
    tips: [
      'Give each mechanism its own bus so one bad wire stops one mechanism.',
      'Smart I/O pins have a 4.7 kΩ pull-down, so they need a sensor that drives the line high.',
      'A 2027 fuse size was not published when this was built. The simulator uses 10 A.',
    ],
  },
  roborio: {
    name: 'NI roboRIO 2.0',
    short: 'roboRIO',
    cat: 'Control',
    ctrl: true,
    size: [5.75, 1.45, 5.63],
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 6.3, vabs: 30, I: 1.2, rev: 'ok', boot: 5},
    brown: 6.75,
    pullup: true,
    ports: [
      port('pwr', 'Power input', 'pair', v(-1.33, 1.26, -2.44), v(0.1, 1, -0.4), 'screw', {sp: 0.18, ax: v(0, 0, 1)}),
      port('can0', 'CAN', 'can', v(-2.88, 1.06, -2.14), v(-1, 0.1, 0), 'weid', {bus: true, sp: 0.18, ax: v(0, 0, 1)}),
      ...[0, 1, 2, 3].map((i) =>
        port('io' + i, `DIO ${i}`, 'io', v(-2.54, 1.18, -0.7 + i * 0.285), v(-0.5, 1, 0), 'sl', {
          sp: 0.1,
          ax: v(1, 0, 0),
          nm: {S: 'io' + i, '3V': '5v', G: 'g'},
          awg: [28, 20],
        }),
      ),
      ...[0, 1].map((i) => port('usb' + i, `USB ${i}`, 'usbh', v(0.02, 1.3, -2.6 + i * 0.28), v(0, 1, -0.3), 'usba', {gbps: 0.48})),
      port('eth', 'Ethernet', 'eth', v(0.68, 1.3, -2.46), v(0, 1, -0.4), 'rj45'),
    ],
    about:
      'The controller used up to 2026. One CAN bus with a built-in terminator. Its digital inputs have pull-ups, so NPN sensors suit it.',
    tips: ['Needs its own 10 A fuse straight from the power hub (R615).', 'Below about 6.8 V it browns out and disables motors.'],
  },
  radio: {
    name: 'VH-109 robot radio',
    short: 'Radio',
    cat: 'Control',
    size: [2.126, 1.181, 4.525],
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 6, vabs: 30, I: 0.8, rev: 'burn', boot: 5},
    ports: [
      port('pwr', '12 V input', 'pair', v(0.56, 0.4, 2.33), v(0, 0, 1), 'weid', {sp: 0.14}),
      port('rio', 'RIO port', 'eth', v(0.04, 0.5, 2.3), v(0, 0, 1), 'rj45'),
      port('ds', 'DS port', 'eth', v(0.28, 0.5, -2.3), v(0, 0, -1), 'rj45'),
      port('aux1', 'AUX 1', 'eth', v(-0.28, 0.5, -2.3), v(0, 0, -1), 'rj45'),
      port('aux2', 'AUX 2', 'eth', v(-0.54, 0.5, 2.3), v(0, 0, 1), 'rj45'),
    ],
    about:
      'Links the robot to the field on 6 GHz. Power it from a 10 A channel on the 12 V terminals, from passive PoE on the RIO port, or both.',
    tips: [
      'The DIP switches are on the underside, so set them before you mount it. Leave them all off unless you want PoE on an AUX port.',
      'Mount it high, away from motors, with its lights visible (R707).',
    ],
  },
  canivore: {
    name: 'CTRE CANivore',
    short: 'CANivore',
    cat: 'Control',
    size: [1.56, 0.76, 2.2],
    usbPowered: true,
    term: true,
    canHost: true,
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 5.2, vabs: 30, I: 0.1, rev: 'burn', boot: 0.8},
    ports: [
      port('usb', 'USB-C to controller', 'usbd', v(0, 0.35, -1.1), v(0, 0, -1), 'usbc'),
      port('pwr', 'V+ / V− (optional)', 'pair', v(-0.138, 0.28, 1.11), v(0, 0, 1), 'weid', {sp: 0.138, mk: v(-0.16, 0.05, 0.14)}),
      port('can0', 'CAN FD', 'can', v(0.138, 0.28, 1.11), v(0, 0, 1), 'weid', {bus: true, sp: 0.138, mk: v(0.16, 0.05, 0.14)}),
    ],
    about:
      'Adds a CAN FD bus over USB. Teams used it for swerve on the roboRIO. SystemCore already has five buses, so you rarely need it in 2027.',
    tips: ['Its 120 Ω terminator is switched on in Phoenix Tuner.', 'A red double-blink means it has power but no USB.'],
  },
  x60: {
    name: 'Kraken X60 (Talon FX)',
    short: 'Kraken X60',
    cat: 'Motion',
    can: true,
    motor: {rpm: 6000, stallI: 366, stallT: 7.09, free: 2},
    size: [2.36, 2.5, 2.96],
    r: 1.18,
    keel: 1.3,
    axis: true,
    ports: kraken([0.561, -0.5, 2.6], [0.256, -0.709, 2.49]),
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 4.5, vabs: 30, I: 0.25, rev: 'burn', boot: 0.6},
    about: 'Brushless motor with a Talon FX controller inside. 6,000 rpm free, 7.09 N·m and 366 A at stall.',
    tips: ['Use 10 or 12 AWG and a 40 A breaker.', 'Set stator and supply current limits in code. The breaker is a backup, not a limiter.'],
  },
  x44: {
    name: 'Kraken X44 (Talon FX)',
    short: 'Kraken X44',
    cat: 'Motion',
    can: true,
    motor: {rpm: 7758, stallI: 279, stallT: 4.11, free: 3},
    size: [1.73, 1.87, 2.96],
    r: 0.865,
    keel: 1.0,
    axis: true,
    ports: kraken([0.468, -0.401, 2.63], [0.248, -0.639, 2.51]),
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 4.5, vabs: 30, I: 0.25, rev: 'burn', boot: 0.6},
    about: 'The smaller, lighter Kraken. 7,758 rpm free, 4.11 N·m and 279 A at stall. Common for steering, rollers and hoods.',
    tips: ['Same terminals and wire rules as the X60.', 'Less thermal mass, so it overheats sooner when stalled.'],
  },
  cancoder: {
    name: 'CTRE CANcoder',
    short: 'CANcoder',
    cat: 'Sensors',
    can: true,
    size: [0.86, 0.54, 1.06],
    dev: ctreSense(0.05),
    ports: [
      port('pwr', 'Power leads', 'pair', v(0, 0.2, 0.6), v(0, 0, 1), 'lead', {sp: 0.1, ax: v(-1, 0, 0), mk: v(0, 0.12, 0.1)}),
      port('can1', 'CAN in', 'can', v(-0.195, 0.2, 0.6), v(-0.15, 0, 1), 'lead', {nm: {H: 'H', L: 'L'}, sp: 0.09, mk: v(-0.2, 0, 0.1)}),
      port('can2', 'CAN out', 'can', v(0.195, 0.2, 0.6), v(0.15, 0, 1), 'lead', {nm: {H: 'H', L: 'L'}, sp: 0.09, mk: v(0.2, 0, 0.1)}),
    ],
    about: 'Absolute magnetic encoder. It reads a magnet on the shaft, so the robot knows a wheel or arm angle the moment it powers up.',
    tips: ['Rapid bright green: CAN good and magnet in range.', 'Uses about 50 mA, so several can share one fused channel.'],
  },
  canrange: {
    name: 'CTRE CANrange',
    short: 'CANrange',
    cat: 'Sensors',
    can: true,
    size: [1.36, 0.71, 1.45],
    dev: ctreSense(0.06),
    ports: [
      port('pwr', 'V+ / V−', 'pair', v(-0.138, 0.375, 0.71), v(0, 0, 1), 'weid', {sp: 0.138, mk: v(-0.2, 0.05, 0.14)}),
      port('can1', 'CAN in', 'can', v(0.138, 0.375, 0.71), v(0, 0, 1), 'weid', {nm: {H: 'H', L: 'L'}, sp: 0.138, mk: v(0.02, 0.3, 0.1)}),
      port('can2', 'CAN out (Y-lead)', 'can', v(0.5, 0.2, 1.08), v(0, 0, 1), 'lead', {nm: {H: 'H', L: 'L'}, sp: 0.1, mk: v(0.1, 0, 0.16)}),
    ],
    about: 'Time-of-flight distance sensor on CAN. Good for spotting a game piece or measuring how far a slide has moved.',
    tips: [
      'Alternating green: something is inside the detection threshold. Alternating orange: nothing is.',
      'It has one pair of CAN terminals. To carry on to the next device use a soldered Y-lead, never two wires in one terminal.',
    ],
  },
  candi: {
    name: 'CTRE CANdi',
    short: 'CANdi',
    cat: 'Sensors',
    can: true,
    size: [2.43, 0.74, 1.06],
    dev: ctreSense(0.06),
    pullup: true,
    ports: [
      port('pwr', 'V+ / V−', 'pair', v(-1.16, 0.29, 0), v(-1, 0, 0), 'weid', {sp: 0.69, ax: v(0, 0, 1), mk: v(-0.42, 0.16, 0)}),
      port('can1', 'CAN in', 'can', v(-1.16, 0.29, -0.138), v(-1, 0, 0), 'weid', {
        nm: {H: 'H', L: 'L'},
        sp: 0.138,
        ax: v(0, 0, -1),
        mk: v(-0.1, 0.08, -0.16),
      }),
      port('can2', 'CAN out', 'can', v(-1.16, 0.29, 0.138), v(-1, 0, 0), 'weid', {
        nm: {H: 'H', L: 'L'},
        sp: 0.138,
        ax: v(0, 0, -1),
        mk: v(-0.1, 0.08, 0.16),
      }),
      port('s1', 'S1 input', 'sig', v(1.16, 0.29, -0.069), v(1, 0, 0), 'weid', {nm: {S: 's1'}, mk: v(0.12, 0.08, -0.16)}),
      port('s2', 'S2 input', 'sig', v(1.16, 0.29, 0.069), v(1, 0, 0), 'weid', {nm: {S: 's2'}, mk: v(0.12, 0.08, 0.16)}),
    ],
    about: 'Puts two digital signals, or one PWM or quadrature encoder, onto the CAN bus. Handy for beam breaks far from the controller.',
    tips: ['Set the input pull direction in Tuner X. The simulator assumes pull-up, which suits NPN sensors.'],
  },
  candle: {
    name: 'CTRE CANdle',
    short: 'CANdle',
    cat: 'Sensors',
    can: true,
    size: [2.7, 0.66, 1.0],
    dev: {...ctreSense(0.1), vabs: 30},
    regs: [{o: 'o', V: 5, lim: 6}],
    ports: [
      port('pwr', 'Power leads', 'pair', v(-1.52, 0.1, -0.3), v(-1, 0, 0), 'lead', {sp: 0.14, ax: v(0, 0, 1), nm: {'+': 'in', '-': 'gnd'}}),
      port('can1', 'CAN in', 'can', v(-1.52, 0.1, 0.3), v(-1, 0, 0), 'lead', {nm: {H: 'H', L: 'L'}, sp: 0.14, ax: v(0, 0, 1)}),
      port('can2', 'CAN out (Y-lead)', 'can', v(-0.95, 0.1, 0.83), v(0, 0, 1), 'lead', {nm: {H: 'H', L: 'L'}, sp: 0.1}),
      port('led', '5 V LED output', 'led', v(1.52, 0.1, 0), v(1, 0, 0), 'lead', {
        sp: 0.13,
        ax: v(0, 0, 1),
        nm: {'5V': 'o', G: 'gnd', D: 'd'},
      }),
    ],
    about: 'Eight on-board LEDs plus a 5 V output for an addressable strip. 6 to 28 V input and up to 6 A out.',
    tips: ['Blinking orange: powered and on CAN, but no code is controlling it.'],
  },
  strip: {
    name: 'Addressable LED strip (5 V)',
    short: 'LED strip',
    cat: 'Sensors',
    size: [6.4, 0.12, 0.45],
    dev: {p: 'in.5V', n: 'in.G', vmin: 3.8, vabs: 6.5, I: 1.4, rev: 'burn', boot: 0},
    ports: [port('in', 'LED input', 'led', v(-3.25, 0.1, 0), v(-1, 0.1, 0), 'lead', {sp: 0.13, ax: v(0, 0, 1)})],
    about: 'WS2812-style strip. Each LED can draw about 60 mA at full white, so 30 LEDs need close to 2 A at 5 V.',
    tips: ['It is a 5 V part. 12 V destroys it at once.'],
  },
  beamTx: {
    name: 'Autonics beam break: emitter',
    short: 'Beam emitter',
    cat: 'Sensors',
    size: [0.35, 0.9, 0.55],
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 9, vabs: 30, I: 0.02, rev: 'ok', boot: 0},
    ports: [port('pwr', 'Brown + / Blue −', 'pair', v(0, 0.12, -0.3), v(0, 0, -1), 'lead', {sp: 0.1})],
    about:
      'Through-beam emitter, modelled on the flat Autonics BTF1M type (15.8 × 13 × 3.7 mm). It only sends light. 12 to 24 V DC, about 20 mA.',
    tips: ['Brown is +, blue is 0 V. It has no signal wire.'],
  },
  beamRx: {
    name: 'Autonics beam break: receiver',
    short: 'Beam receiver',
    cat: 'Sensors',
    beam: true,
    size: [0.35, 0.9, 0.55],
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 9, vabs: 30, I: 0.02, rev: 'ok', boot: 0},
    ports: [
      port('pwr', 'Brown + / Blue −', 'pair', v(-0.08, 0.12, -0.3), v(0, 0, -1), 'lead', {sp: 0.1}),
      port('out', 'Black signal', 'sig', v(0.16, 0.12, -0.3), v(0, 0, -1), 'lead', {nm: {S: 'out'}}),
    ],
    about: 'Sees the emitter’s light and switches its black wire. NPN types pull the wire to 0 V. PNP types push it up to supply voltage.',
    tips: [
      'SystemCore Smart I/O pulls down, so it needs PNP.',
      'A roboRIO or a pulled-up CANdi needs NPN.',
      'Its 28 AWG leads are fragile, so give them strain relief.',
    ],
  },
  limelight: {
    name: 'Limelight 4',
    short: 'Limelight 4',
    cat: 'Vision',
    cam: true,
    size: [3.15, 3.4, 1.3],
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 5, vabs: 35, I: 1.0, rev: 'burn', boot: 5},
    ports: [
      port('pwr', 'Power', 'pair', v(1.61, 2.88, 0), v(1, 0, 0), 'weid', {sp: 0.15, ax: v(0, -1, 0)}),
      port('eth', 'Ethernet', 'eth', v(0.846, 1.48, 0.146), v(0, -1, 0), 'rj45'),
    ],
    about: 'Smart camera with its own processor. 5 to 26 V input, 12 W at most.',
    tips: ['Use a 5 A or 10 A fuse and 18 to 20 AWG wire.', 'It does not take PoE, so it always needs power wires as well as Ethernet.'],
  },
  thriftiest: {
    name: 'Thriftiest Cam',
    short: 'Thriftiest Cam',
    cat: 'Vision',
    cam: true,
    usbPowered: true,
    usbKind: 'lock2',
    gbps: 0.48,
    size: [2.5, 3.36, 1.7],
    ports: [port('usb', 'USB-C (2.0)', 'usbd', v(0, 1.64, 0.175), v(0, -1, 0), 'usbc', {gbps: 0.48})],
    about:
      'ThriftyBot’s low-cost black-and-white global-shutter camera for AprilTags. 1280 × 800 at up to 120 frames per second over USB 2.0, with a 95° lens. It has no processor, so a coprocessor must run PhotonVision.',
    tips: [
      'Any USB port on the coprocessor is fast enough, because the camera is USB 2.0.',
      'Use the locking USB-C cable that comes in the box and do up both thumb screws.',
      'Bolt it down with all four 10-32 holes, 1.75 × 1 in apart. A camera that moves gives wrong poses.',
    ],
  },
  thrifty: {
    name: 'ThriftyCam',
    short: 'ThriftyCam',
    cat: 'Vision',
    cam: true,
    usbPowered: true,
    usbKind: 'lock3',
    gbps: 5,
    size: [2.4, 1.7, 1.5],
    ports: [port('usb', 'USB-C', 'usbd', v(0, 0.374, -0.42), v(0, 0, -1), 'usbc')],
    about:
      'ThriftyBot’s bigger black-and-white global-shutter camera. 1600 × 1304 at 60 frames per second over USB 3.0 (70 with newer firmware), with an 80° lens. It has no processor, so a Jetson or Orange Pi must run PhotonVision.',
    tips: [
      'Plug it into a USB 3.0 port on the coprocessor.',
      'Use the locking USB-C cable. Vibration unplugs ordinary ones.',
      'It mounts by two tapped 10-32 holes, 2 in apart.',
    ],
  },
  jetson: {
    name: 'Jetson Orin Nano dev kit',
    short: 'Jetson',
    cat: 'Vision',
    size: [3.94, 1.38, 3.11],
    dev: {p: 'pwr.+', n: 'pwr.-', vmin: 9, vabs: 21, I: 0, P: 20, rev: 'burn', boot: 7},
    ports: [
      port('pwr', 'DC jack', 'pair', v(1.58, 0.58, -1.6), v(0, 0, -1), 'barrel', {sp: 0.12}),
      port('eth', 'Ethernet', 'eth', v(-1.14, 0.61, -1.55), v(0, 0, -1), 'rj45'),
      ...[0, 1, 2, 3].map((i) =>
        port('usb' + i, `USB ${i}`, 'usbh', v(i % 2 ? -0.48 : 0.18, i < 2 ? 0.53 : 0.84, -1.55), v(0, 0, -1), 'usba'),
      ),
      port('typec', 'USB-C (data only)', 'usbh', v(-1.68, 0.43, -1.55), v(0, 0, -1), 'usbc'),
    ],
    about: 'Coprocessor for multi-camera AprilTag tracking and neural networks. The DC jack accepts 9 to 20 V.',
    tips: [
      'A battery sags below 9 V under heavy driving, so a direct connection reboots it mid-match.',
      'Feed it from a boost converter and tie the barrel plug down.',
      'The USB-C port carries data only. It cannot power the board.',
    ],
  },
  term: {
    name: '120 Ω CAN terminator',
    short: 'Terminator',
    cat: 'Control',
    term: true,
    passive: true,
    size: [0.5, 0.25, 0.3],
    ports: [port('can', 'CAN', 'can', v(0, 0.12, 0.2), v(0, 0, 1), 'lead', {nm: {H: 'H', L: 'L'}, sp: 0.14})],
    about: 'A 120 Ω resistor across CANH and CANL. A bus needs one at each end and none in the middle.',
    tips: ['Two good terminators read about 60 Ω with power off. One reads 120 Ω, three read 40 Ω.'],
  },
};
Object.assign(PARTS, SAMPLE_PARTS);
for (const [k, d] of Object.entries(PARTS)) {
  d.type = k;
  d.short ||= d.name;
  d.slots ||= [];
  d.ports.forEach((p) => {
    p.pins = PINS[p.kind];
    p.sp ??= 0.2;
    p.ax ||= [1, 0, 0];
  });
}
export const CATS = ['Power', 'Control', 'Motion', 'Sensors', 'Vision'];
