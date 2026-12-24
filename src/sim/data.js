// Wire, fuse, breaker and connector data. No three.js in here so the engine can run in Node.

// ohm per foot (20 °C, stranded copper), free-air amps for a ~60 °C rise, conductor and insulated diameters (inches)
export const AWG = {
  4: {r: 0.000249, amp: 135, d: 0.204, od: 0.33},
  6: {r: 0.000395, amp: 101, d: 0.162, od: 0.27},
  8: {r: 0.000628, amp: 73, d: 0.128, od: 0.22},
  10: {r: 0.000999, amp: 55, d: 0.102, od: 0.18},
  12: {r: 0.00159, amp: 41, d: 0.081, od: 0.15},
  14: {r: 0.00253, amp: 32, d: 0.064, od: 0.125},
  16: {r: 0.00402, amp: 22, d: 0.051, od: 0.105},
  18: {r: 0.00639, amp: 16, d: 0.04, od: 0.09},
  20: {r: 0.01015, amp: 11, d: 0.032, od: 0.078},
  22: {r: 0.01614, amp: 7, d: 0.025, od: 0.066},
  24: {r: 0.02567, amp: 3.5, d: 0.02, od: 0.056},
  26: {r: 0.0408, amp: 2.2, d: 0.0159, od: 0.05},
  28: {r: 0.0649, amp: 1.4, d: 0.0126, od: 0.045},
};
export const GAUGES = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28];

// Insulation and conductor types. Temperatures in °C.
export const WIRE_TYPES = {
  pvc: {name: 'PVC, copper', soft: 105, smoke: 160, fail: 210, k: 1, note: 'Common hook-up wire. Insulation is rated to 105 °C at best.'},
  sil: {
    name: 'Silicone, copper',
    soft: 200,
    smoke: 260,
    fail: 330,
    k: 1,
    note: 'Very flexible, so it suits moving joints. Survives far more heat than PVC.',
  },
  etfe: {
    name: 'ETFE, tinned copper',
    soft: 150,
    smoke: 230,
    fail: 265,
    k: 1,
    note: 'Thin, tough, slippery jacket rated to 150 °C. Lighter than PVC and hard to nick, but stiffer than silicone.',
  },
  xlpe: {
    name: 'Cross-linked (XLPE), copper',
    soft: 125,
    smoke: 200,
    fail: 280,
    k: 1,
    note: 'The usual car wire (GXL, TXL). Rated to 125 °C, and it chars instead of melting.',
  },
  cca: {
    name: 'PVC, copper-clad aluminium',
    soft: 105,
    smoke: 160,
    fail: 210,
    k: 1.6,
    note: 'Cheaper and lighter, but about 60% more resistance than copper of the same gauge.',
  },
};

// DIN-style ferrule sleeve colours used in the 3D view
export const FERRULE = {
  24: '#e8e8e8',
  22: '#e8e8e8',
  20: '#ff8a1f',
  18: '#d9342b',
  16: '#2b2b2b',
  14: '#8a8f98',
  12: '#8a8f98',
  10: '#f2c21a',
};

// Protection devices. K is the overload integral that trips it: sum of ((I/In)^2 - 1.21) dt.
// Snap-action K is fitted to the MX5 datasheet band (200% trips in 1.5 to 3.9 s).
export const FAMILIES = {
  'ato-b': {
    name: 'Snap-action breaker (ATO)',
    short: 'breaker',
    slot: 'ato',
    K: 7.5,
    reset: true,
    note: 'Trips on heat, then resets itself when it cools. The normal choice for motors.',
  },
  'ato-f': {name: 'Blade fuse (ATO/ATC)', short: 'fuse', slot: 'ato', K: 1.4, reset: false, note: 'Melts once and must be replaced.'},
  'atm-f': {
    name: 'Mini blade fuse (ATM)',
    short: 'mini fuse',
    slot: 'atm',
    K: 1.2,
    reset: false,
    note: 'Small fuse for controllers, radios and sensors.',
  },
};
const C = {
  2: '#8f96a3',
  3: '#8a56b5',
  5: '#c98a4b',
  7.5: '#8a5a33',
  10: '#d6302b',
  15: '#2f7fd6',
  20: '#f0cf24',
  25: '#e9eef2',
  30: '#35a853',
  40: '#e8862a',
};
export const FUSES = [
  ...[10, 20, 30, 40].map((a) => ({fam: 'ato-b', amps: a, color: C[a]})),
  ...[5, 10, 15, 20, 30, 40].map((a) => ({fam: 'ato-f', amps: a, color: C[a]})),
  ...[2, 5, 10, 15, 20, 30].map((a) => ({fam: 'atm-f', amps: a, color: C[a]})),
];
export const fuseKey = (f) => (f ? `${f.fam}:${f.amps}` : '');
export const parseFuse = (k) => {
  const [fam, a] = k.split(':');
  return {fam, amps: +a};
};
export const fuseColor = (f) => C[f.amps] || '#888';
export const fuseName = (f) => (f ? `${f.amps} A ${FAMILIES[f.fam].short}` : 'empty');

// Smallest wire allowed behind a given breaker or fuse. 40/30/20 A rows: 2026 R621-R622.
// The small-fuse row follows the "below 20 A" table and should be checked against the current manual.
export function minGauge(f) {
  if (f.amps > 30) return 12;
  if (f.amps > 20) return 14;
  if (f.fam === 'ato-b' ? f.amps > 5 : f.amps > 10) return 18;
  return 22;
}

// Connector types. awg = [thinnest, thickest] that physically fits.
export const CONN = {
  wagoH: {
    name: 'Lever WAGO (high current)',
    awg: [24, 8],
    strip: '0.5 in',
    how: 'Lift the lever, push the stripped wire fully in, close the lever, then tug it.',
  },
  wagoL: {
    name: 'Lever WAGO (low current)',
    awg: [24, 14],
    strip: '0.33 in',
    how: 'Lift the lever, insert bare or ferruled wire, close it and tug.',
  },
  wagoM: {
    name: 'Main input WAGO',
    awg: [18, 4],
    strip: '0.75 in',
    how: 'Open the big lever, insert 3/4 in of bare 6 AWG or 4 AWG, close it fully.',
  },
  wagoP: {
    name: 'Cage-clamp WAGO',
    awg: [24, 6],
    strip: '0.45 in',
    how: 'Push a flat screwdriver into the slot to open the clamp, insert the wire and release.',
  },
  weid: {
    name: 'Weidmuller push-in',
    awg: [24, 16],
    strip: '0.33 in',
    how: 'Press the button, insert a ferruled wire, release and tug. Watch for stray strands.',
  },
  stud: {
    name: 'Bolted stud',
    awg: [10, 2],
    strip: 'crimped lug',
    how: 'Crimp a ring lug on the wire, bolt it down tightly and insulate it. A loose lug gets hot.',
  },
  ringP: {
    name: '#6-32 ring terminal',
    awg: [12, 8],
    strip: 'crimped ring',
    how: 'Use a #6-32 x 1/4 in screw at 0.9 N·m. A longer screw can damage the controller.',
  },
  ringC: {name: '#4-40 ring terminal (CAN)', awg: [24, 20], strip: 'crimped ring', how: 'Use a #4-40 x 1/4 in screw at 0.6 N·m.'},
  sb50: {
    name: 'Anderson SB50',
    awg: [10, 6],
    strip: 'crimped contact',
    how: 'Crimp the contact, push it in until it clicks, then pull-test it.',
  },
  lead: {
    name: 'Wire lead (inline connector)',
    awg: [28, 16],
    strip: 'crimp or solder',
    how: 'Join with a latching inline connector, or solder and heat-shrink. Never twist and tape.',
  },
  lever: {name: 'Lever splice (WAGO 221)', awg: [24, 12], strip: '0.43 in', how: 'One wire per lever. Lift, insert, close, tug.'},
  microfit: {
    name: 'Molex Micro-Fit+ (latching)',
    awg: [22, 18],
    strip: 'crimped pin',
    how: 'Use the power cable supplied with the controller. It clicks when latched.',
  },
  sl: {
    name: 'Molex SL (latching, gold)',
    awg: [28, 22],
    strip: 'crimped pin',
    how: 'Gold contacts only. Mixing gold and tin contacts corrodes the joint.',
  },
  screw: {
    name: 'Pluggable screw terminal',
    awg: [24, 16],
    strip: '0.3 in',
    how: 'Insert the wire, tighten the screw and push the plug fully home.',
  },
  barrel: {
    name: 'DC barrel jack',
    awg: [22, 16],
    strip: 'moulded plug',
    how: 'Centre pin is positive. It has no latch, so tie or tape it down.',
  },
  rj45: {name: 'RJ45 Ethernet', how: 'Push until the clip clicks.'},
  usba: {name: 'USB-A', how: 'Has no latch. Add strain relief on a robot.'},
  usbc: {name: 'USB-C', how: 'Use a locking cable where the camera supports one.'},
};

export const CABLES = {
  pair: {name: 'Red/black pair', colors: ['#c8201c', '#17181b'], kind: 'power'},
  red: {name: 'Single red wire', colors: ['#c8201c'], kind: 'power'},
  black: {name: 'Single black wire', colors: ['#17181b'], kind: 'power'},
  can: {name: 'CAN twisted pair', colors: ['#f2cf1d', '#1e9e46'], kind: 'data', awg: 22},
  sig: {name: 'Signal wire', colors: ['#f4f5f7'], kind: 'data', awg: 22},
  led: {name: '3-wire LED lead', colors: ['#c8201c', '#17181b', '#2f9e55'], kind: 'power', awg: 18},
  eth: {name: 'Ethernet cable', colors: ['#2673d9'], kind: 'data'},
  usb: {name: 'USB cable', colors: ['#24272e'], kind: 'data'},
};

// Choices inside one cable family. ends = [controller end, device end]; gbps 0 means it carries power only.
export const CABLE_KINDS = {
  usb: {
    lock2: {
      name: 'Locking USB 2.0, A to C',
      ends: ['usba', 'usbc'],
      gbps: 0.48,
      lock: true,
      od: 0.15,
      color: '#17191c',
      note: 'Comes with the Thriftiest Cam. Two small thumb screws hold the USB-C plug in, and 480 Mbps is all that camera needs.',
    },
    lock3: {
      name: 'Locking USB 3.0, A to C',
      ends: ['usba', 'usbc'],
      gbps: 5,
      lock: true,
      od: 0.19,
      color: '#141517',
      note: 'Comes with the ThriftyCam. 5 Gbps, shielded, with two M2 thumb screws. The USB-A plug has a blue tongue.',
    },
    usb3: {
      name: 'USB 3.0, A to C, no lock',
      ends: ['usba', 'usbc'],
      gbps: 5,
      od: 0.18,
      color: '#24272e',
      note: 'Fast enough for any camera, but nothing holds the USB-C plug in. Add strain relief.',
    },
    usb2: {
      name: 'USB 2.0, A to C, braided',
      ends: ['usba', 'usbc'],
      gbps: 0.48,
      od: 0.16,
      color: '#3a3f47',
      note: 'Fine for setting up motor controllers and a CANivore. Too slow for a USB 3.0 camera at full frame rate.',
    },
    charge: {
      name: 'Charge-only, A to C',
      ends: ['usba', 'usbc'],
      gbps: 0,
      od: 0.12,
      color: '#e9ebee',
      note: 'Only the two power wires are inside. The device lights up but the computer never sees it.',
    },
    lockc: {
      name: 'Locking USB 3.1, C to C',
      ends: ['usbc', 'usbc'],
      gbps: 10,
      lock: true,
      od: 0.19,
      color: '#141517',
      note: '10 Gbps with thumb screws. Made for a coprocessor with a USB-C data port.',
    },
    c2c: {
      name: 'USB 2.0, C to C',
      ends: ['usbc', 'usbc'],
      gbps: 0.48,
      od: 0.15,
      color: '#3a3f47',
      note: 'Looks the same as a fast USB-C cable. Check the speed printed on the packet.',
    },
  },
  eth: {
    cat5e: {
      name: 'Cat5e patch cable',
      gbps: 1,
      od: 0.2,
      color: '#2673d9',
      note: 'Stranded and flexible. Carries 1 Gbps, which is all a robot needs.',
    },
    cat6: {
      name: 'Cat6 patch cable',
      gbps: 1,
      od: 0.23,
      color: '#7d858f',
      note: 'Tighter twists than Cat5e. No faster on a robot, just a little thicker and stiffer.',
    },
    cat6a: {
      name: 'Cat6A shielded cable',
      gbps: 10,
      od: 0.28,
      color: '#1b1d21',
      stiff: true,
      metal: true,
      note: 'Foil shield and metal plugs. Thick and stiff, so it pulls on small sockets and does not suit moving joints.',
    },
    slim: {
      name: 'Slim Cat6 patch cable (28 AWG)',
      gbps: 1,
      od: 0.15,
      color: '#e4e6e8',
      note: 'Thin wires bend easily through a cable chain. Keep it short.',
    },
    solid: {
      name: 'Solid-core cable (house wiring)',
      gbps: 1,
      od: 0.21,
      color: '#cfc8b4',
      stiff: true,
      note: 'Made to sit still inside a wall. The single solid strands crack when a robot shakes or a joint moves.',
    },
    pair2: {
      name: 'Old 2-pair cable',
      gbps: 0.1,
      od: 0.16,
      color: '#3f9e5f',
      note: 'Only four of the eight wires are inside, so it drops to 100 Mbps.',
    },
  },
  can: {
    pvc: {
      name: 'Twisted pair, PVC, 22 AWG',
      od: 0.066,
      note: 'The usual CAN wire. Twisting the pair cancels electrical noise from the motors.',
    },
    etfe: {
      name: 'Twisted pair, ETFE, 22 AWG',
      od: 0.043,
      colors: ['#e5c21a', '#0d6b53'],
      note: 'Thin tough jacket with a twist made for CAN FD, such as Thrifty CAN Wire 2.0.',
    },
    flat: {
      name: 'Untwisted pair',
      od: 0.066,
      flat: true,
      note: 'Two loose wires pick up motor noise. It can work on the bench and then drop devices on the field.',
    },
  },
};
export const speed = (g) => (g ? (g < 1 ? `${Math.round(g * 1000)} Mbps` : `${g} Gbps`) : 'no data');
// Outside diameter and colours of a wire as drawn
export const wireLook = (w) => {
  const k = CABLE_KINDS[w.cable]?.[w.kind];
  return {od: k?.od || AWG[w.awg].od, colors: k?.colors || (k?.color ? [k.color] : CABLES[w.cable].colors), flat: k?.flat};
};

// Distance from the robot centre to the outer face of its frame rails
export const CORNER = 14.75;
// Swerve modules by Swerve Drive Specialties. Ratios from the YAGSL reference table, sizes in inches.
// inside: footprint inside the frame rails. tread: wheel width. sm: steering motors the maker supports.
export const MODULES = {
  mk4i: {
    name: 'MK4i',
    steer: 150 / 7,
    drive: {L1: 8.1429, L2: 6.746, L3: 6.1224},
    inside: [6.47, 6.47],
    tread: 1.5,
    blue: true,
    belt: true,
    sm: ['x60'],
    note: 'Square module. Its motors hang low beside the wheel, and a 15 mm belt turns the big aluminium steering pulley.',
  },
  mk4n: {
    name: 'MK4n',
    steer: 18.75,
    drive: {'L1+': 7.125, 'L2+': 5.9028, 'L3+': 5.3571},
    inside: [4, 8],
    tread: 1.5,
    belt: true,
    narrow: true,
    sm: ['x60'],
    note: 'Only 4 in wide inside the frame, which leaves room for a wide intake. Belt steering like the MK4i. Left and right modules are mirrored.',
  },
  mk5i: {
    name: 'MK5i',
    steer: 26,
    drive: {R1: 7.03, R2: 6.03, R3: 5.27},
    inside: [6.45, 6.45],
    tread: 2.25,
    sm: ['x44', 'x60'],
    note: 'Square module with a wider wheel for more grip. All its gears sit inside a sealed nylon housing.',
  },
  mk5n: {
    name: 'MK5n',
    steer: 287 / 11,
    drive: {R1: 7.03, R2: 6.03, R3: 5.27},
    inside: [4, 6.5],
    tread: 2.25,
    narrow: true,
    sm: ['x44'],
    note: 'The narrow MK5: 4 in wide inside the frame, with the wide wheel and sealed gear housing. It steers with an X44.',
  },
};
// Shaft centres measured on the maker's drawings, as inches in from the outer corner of the frame
const SHAFTS = {
  mk4i: {wheel: [2.62, 2.62], drive: [6.25, 2.23], steer: [2.23, 6.25]},
  mk4n: {wheel: [2.62, 2.62], drive: [3.8, 6.02], steer: [2.18, 7.78]},
  mk5i: {wheel: [2.63, 2.63], drive: [2.21, 6.25], steer: [6.25, 2.23]},
  mk5n: {wheel: [2.62, 2.62], drive: [2.17, 6.32], steer: [4.12, 5.68]},
};
// Where each piece sits, as distance right and back from the robot centre, plus motor and encoder heights
export function modulePlan(kind) {
  const five = MODULES[kind].tread > 2,
    at = Object.fromEntries(Object.entries(SHAFTS[kind]).map(([k, v]) => [k, v.map((d) => CORNER - d)]));
  return {...at, motorY: five ? 2.24 : 1.66, encY: five ? 3.62 : 4.31};
}
