// Part bodies matched to product photos and drawings (inches). Shapes, colours and connector positions follow the
// real parts. Names are printed as plain text; maker logos are left out.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {M, Kit, rr, print, flat, led, weid, rj45} from './kit.js';
import {CTRE} from './ctre.js';

const HALF = Math.PI / 2;
const decal = (k, w, d, y, draw, x = 0, z = 0) => k.g.add(flat(print(w, d, draw), x, y, z));
const ico = '#d9dcdf';

// Lever clamp: coloured housing with an orange lever. s = side the wire enters (+1 or -1 along x)
function clamp(k, x, y, z, s, L, H, W, body) {
  k.box(L, H, W, body, x, y + H / 2, z, 0.02);
  k.box(L * 0.2, 0.05, W * 0.62, M.hole, x - s * L * 0.3, y + H + 0.002, z, 0);
  k.slab(rr(L * 0.74, W * 0.84, 0.05), H * 0.12, M.lever, x + s * L * 0.18, y + H + 0.01, z, {b: 0.012, seg: 4});
  k.box(L * 0.1, H * 0.2, W * 0.8, M.lever, x + s * L * 0.5, y + H * 0.98, z, 0.02);
  k.cyl(W * 0.13, 0.012, M.hole, x + s * L * 0.38, y + H * 1.13 + 0.012, z, 'y', W * 0.13, 10);
  k.cyl(Math.min(W * 0.32, H * 0.3), 0.02, M.hole, x + s * (L * 0.5 + 0.004), y + H * 0.42, z, 'x', Math.min(W * 0.32, H * 0.3), 14);
}

function pdh(k, out, d) {
  const W = 4.375,
    D = 8.875,
    top = 1.2;
  // Lower tray with the four corner holes
  k.slab(rr(W, D, 0.12), 0.42, M.abs, 0, 0, 0, {
    holes: [
      [-1.98, -4.23, 0.11],
      [1.98, -4.23, 0.11],
      [-1.98, 4.23, 0.11],
      [1.98, 4.23, 0.11],
    ],
  });
  const deck = [
    [-2.0, -3.98],
    [-1.78, -4.4],
    [1.78, -4.4],
    [2.0, -3.98],
    [1.24, -3.98],
    [1.24, 2.22],
    [-1.24, 2.22],
    [-1.24, -3.98],
  ];
  k.slab(deck, top - 0.3, M.deck, 0, 0.3, 0, {b: 0.03});
  // Lower shelf for the fuses and CAN, and the raised battery end
  k.slab(rr(W - 0.06, 2.0, 0.1), 0.34, M.deck, 0, 0.4, 3.2, {b: 0.03});
  k.slab(
    [
      [-0.42, 2.2],
      [2.1, 2.2],
      [2.16, 3.1],
      [2.1, 4.2],
      [1.72, 4.2],
      [1.72, 3.18],
      [0.4, 3.18],
      [0.4, 4.2],
      [0.3, 4.2],
      [0.24, 3.4],
      [-0.42, 3.4],
    ],
    top - 0.36,
    M.deck,
    0,
    0.5,
    0,
    {b: 0.05},
  );
  k.slab(rr(1.3, 0.78, 0.08), 0.12, M.deck, 0.19, top + 0.1, 2.72, {b: 0.05});
  k.slab(rr(1.06, 0.56, 0.05), 0.02, M.glass, 0.19, top + 0.215, 2.72, {b: 0.005});
  out.disp = {w: 0.98, h: 0.46, pos: [0.19, top + 0.24, 2.72]};
  for (const p of d.ports) {
    const [x, , z] = p.pos,
      s = Math.sign(x);
    if (p.cls === 'hi')
      for (const [o, m] of [
        [-0.145, s < 0 ? M.wred : M.abs2],
        [0.145, s < 0 ? M.abs2 : M.wred],
      ])
        clamp(k, s * 1.72, 0.4, z + o, s, 0.92, 0.78, 0.284, m);
    if (p.cls === 'lo')
      for (const [o, m] of [
        [-0.072, M.wred],
        [0.072, M.abs2],
      ])
        clamp(k, -1.86, 0.4, z + o, -1, 0.6, 0.42, 0.14, m);
    if (p.kind === 'can')
      for (const [o, m] of [
        [-0.08, M.lime],
        [0.08, M.green],
      ]) {
        k.box(0.15, 0.3, 0.62, m, x + o, 0.86, 4.02, 0.015);
        k.slab(rr(0.115, 0.44, 0.03), 0.05, M.lever, x + o, 1.0, 4.14, {b: 0.01, seg: 4});
        k.cyl(0.045, 0.02, M.hole, x + o, 0.82, 4.335, 'z', 0.045, 10);
      }
  }
  // Battery clamps
  for (const [x, m] of [
    [0.75, M.wred],
    [1.38, M.abs2],
  ]) {
    k.box(0.6, 0.86, 1.16, m, x, 0.83, 3.78, 0.04);
    k.box(0.46, 0.02, 0.2, M.hole, x, 1.265, 3.32, 0);
    k.slab(rr(0.44, 0.98, 0.09), 0.13, M.lever, x, 1.25, 3.86, {b: 0.03, rx: 0.05});
    k.cyl(0.05, 0.02, M.hole, x, 1.385, 4.02, 'y', 0.05, 12);
    k.cyl(0.2, 0.03, M.hole, x, 0.8, 4.36, 'z', 0.2, 20);
  }
  // USB-C, termination switch and RS-485 sockets
  k.slab(rr(0.16, 0.36, 0.075), 0.03, M.steel, -1.52, 0.735, 4.0, {b: 0.008});
  k.slab(rr(0.09, 0.28, 0.04), 0.012, M.hole, -1.52, 0.762, 4.0, {b: 0});
  k.slab(rr(0.16, 0.34, 0.02), 0.03, M.hole, -0.36, 0.735, 3.9, {b: 0.005});
  k.box(0.1, 0.09, 0.12, M.abs2, -0.36, 0.77, 3.84, 0.01);
  for (const x of [-0.02, 0.17]) {
    k.box(0.17, 0.2, 0.34, M.sock, x, 0.82, 4.02, 0.01);
    k.box(0.1, 0.02, 0.24, M.hole, x, 0.925, 4.02, 0);
  }
  for (const s of d.slots) {
    const [x, , z] = s.pos,
      hi = s.type === 'ato';
    k.slab(rr(hi ? 0.72 : 0.5, hi ? 0.12 : 0.13, 0.04), 0.012, M.hole, x, hi ? top + 0.001 : 0.742, z, {b: 0});
    for (const o of hi ? [-0.24, -0.12, 0, 0.12, 0.24] : [-0.14, 0.14])
      k.box(0.05, 0.02, 0.05, M.steel, x + o, hi ? top + 0.012 : 0.752, z, 0);
    const l = led(hi ? Math.sign(x) * 1.13 : -1.4, hi ? top + 0.012 : 0.752, z + (hi ? 0.13 : 0.05), true);
    l.scale.set(0.55, 0.7, 0.9);
    out.slotLed[s.id] = l;
    k.g.add(l);
  }
  decal(k, W, D, top + 0.004, (g, T) => {
    T('POWER DISTRIBUTION HUB', 0, -4.18, 0.16, {w: 700});
    for (const s of d.slots)
      if (s.type === 'ato') {
        const [x, , z] = s.pos,
          q = Math.sign(x);
        g.fillStyle = '#eceef0';
        g.beginPath();
        g.roundRect(x - 0.44, z - 0.12, 0.88, 0.24, 0.08);
        g.roundRect(q > 0 ? x + 0.2 : x - 0.7, z - 0.17 + (q > 0 ? 0 : 0.0), 0.5, 0.32, 0.05);
        g.fill();
        g.fillStyle = '#0a0b0d';
        g.beginPath();
        g.roundRect(x - 0.37, z - 0.06, 0.74, 0.12, 0.05);
        g.fill();
        T(s.id.slice(1), q * 1.14, z - 0.04, 0.17, {c: '#15171a', w: 700, r: HALF});
      }
  });
  decal(k, W, D, 0.746, (g, T) => {
    for (const s of d.slots)
      if (s.type === 'atm') {
        const [x, , z] = s.pos;
        if (s.id === 's23') {
          g.fillStyle = '#ee5a35';
          g.beginPath();
          g.roundRect(-1.52, z - 0.14, 1.12, 0.36, 0.06);
          g.fill();
          T('SWITCHABLE', x + 0.04, z + 0.15, 0.09, {c: '#fff', w: 700});
        }
        g.fillStyle = '#eceef0';
        g.fillRect(-1.5, z - 0.1, 0.26, 0.2);
        T(s.id.slice(1), -1.32, z, 0.13, {c: '#15171a', w: 700, r: HALF});
      }
    T('H   L   H   L', -0.88, 3.63, 0.09);
    T('CAN', -1.3, 4.05, 0.1, {r: HALF});
    T('USB-C', -1.52, 4.27, 0.09);
    T('ON', -0.36, 3.66, 0.09);
    T('OFF', -0.36, 4.13, 0.09);
    T('TERM.', -0.36, 4.25, 0.1, {w: 800});
    T('RS485', 0.08, 4.27, 0.09);
    T('STATUS', -0.18, 3.56, 0.09);
  });
  decal(
    k,
    1.3,
    0.8,
    top - 0.015 + 0.04 - 0.02,
    (g, T) => {
      T('BATTERY INPUT', 0, 0.3, 0.12, {w: 700});
      T('PDH', 0, -0.06, 0.34, {w: 900});
    },
    1.48,
    2.76,
  );
  decal(k, 1.3, 0.2, 1.346, (g, T) => T('BATTERY VOLTAGE', 0, 0, 0.09), 0.19, 3.21);
  out.leds.push(led(0.12, 0.76, 3.56));
  out.leds[0].scale.setScalar(0.7);
  k.g.add(out.leds[0]);
}

// Oblong ridge, ears, rivets and yellow print follow the 185-series surface-mount breaker
function breaker(k, out) {
  k.slab(rr(2.0, 3.1, 0.24), 0.36, M.abs, 0, 0, 0, {
    b: 0.06,
    holes: [
      [-0.62, -1.2, 0.15],
      [0.62, 1.2, 0.15],
    ],
  });
  for (const s of [-1, 1]) {
    k.slab(rr(0.86, 0.72, 0.16), 0.2, M.abs, s * 0.5, 0.33, s * 1.16, {b: 0.05, holes: [[s * 0.12, s * 0.04, 0.17]]});
    k.slab(rr(0.94, 0.8, 0.3), 0.14, M.abs, -s * 0.46, 0.33, s * 1.12, {b: 0.05});
    k.box(0.08, 0.34, 0.66, M.abs, s * 0.02, 0.5, s * 1.08, 0.03);
    // Stud, nut and the rubber boot sitting on top
    k.cyl(0.3, 0.05, M.steel, -s * 0.42, 0.5, s * 1.2);
    k.cyl(0.23, 0.16, M.steel, -s * 0.42, 0.64, s * 1.2, 'y', 0.23, 6);
    k.cyl(0.32, 0.3, M.rubber, -s * 0.42, 0.88, s * 1.2, 'y', 0.29, 28);
    k.cyl(0.29, 0.14, M.rubber, -s * 0.42, 1.1, s * 1.2, 'y', 0.17, 28);
    k.tube(
      [
        [-s * 0.72, 0.78, s * 1.2],
        [-s * 0.98, 0.98, s * 1.0],
        [-s * 1.02, 1.0, s * 0.6],
        [-s * 0.94, 0.86, s * 0.3],
      ],
      0.035,
      M.rubber,
    );
  }
  k.slab(rr(1.9, 1.72, 0.2), 0.62, M.abs, 0, 0.3, 0, {b: 0.08});
  k.slab(rr(1.84, 1.66, 0.26), 0.22, M.abs, 0, 0.88, 0, {b: 0.05});
  for (const x of [-0.72, 0.72])
    for (const z of [-0.63, 0.63]) {
      k.cyl(0.14, 0.02, M.hole, x, 1.095, z, 'y', 0.14, 24);
      k.add(new THREE.SphereGeometry(0.115, 16, 8, 0, Math.PI * 2, 0, HALF).scale(1, 0.45, 1), M.satin, x, 1.1, z);
    }
  k.slab(rr(1.86, 0.42, 0.21), 0.24, M.abs, 0, 1.08, 0, {b: 0.05});
  decal(k, 1.84, 1.6, 1.106, (g, T) => {
    const y = '#c9d24a';
    T('185120F', 0, -0.68, 0.115, {c: y});
    T('120 AMPERE', 0, -0.52, 0.125, {c: y});
    T('THERMAL CIRCUIT BREAKER', 0, -0.35, 0.1, {c: y});
    T('42 VOLTS DC MAXIMUM', 0, 0.36, 0.1, {c: y});
    T('IGNITION PROTECTED', 0, 0.5, 0.1, {c: y});
    T('WATERPROOF', 0, 0.64, 0.1, {c: y});
  });
  const btn = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.34, 0.2, 3, 0.09), M.wred);
  btn.position.set(0.6, 1.45, 0);
  btn.castShadow = true;
  k.g.add(btn);
  const pv = new THREE.Group();
  pv.position.set(0.24, 1.2, 0.18);
  const k2 = new Kit();
  k2.cyl(0.1, 0.1, M.satin, 0, 0, 0);
  k2.box(0.96, 0.09, 0.1, M.satin, -0.46, 0, 0.03, 0.03);
  k2.box(0.16, 0.13, 0.13, M.satin, -0.92, 0, 0.04, 0.03);
  pv.add(k2.done());
  k.g.add(pv);
  out.lever = pv;
  out.btn = btn;
  for (const [t, x, z] of [
    ['BAT', 0.05, -1.42],
    ['AUX', -0.05, 1.42],
  ])
    decal(k, 0.6, 0.2, 0.475, (g, T) => T(t, 0, 0, 0.13, {w: 800, c: '#8d9197'}), x, z);
}

function sb50(k, z0, mat) {
  // Flat genderless housing: ribbed sides, two test holes and a stepped mouth
  k.slab(
    [
      [-0.62, -0.95],
      [0.62, -0.95],
      [0.71, -0.55],
      [0.71, 0.92],
      [-0.71, 0.92],
      [-0.71, -0.55],
    ],
    0.62,
    mat,
    0,
    0.14,
    z0,
    {b: 0.04},
  );
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) k.box(0.05, 0.56, 0.07, mat, s * 0.72, 0.45, z0 - 0.5 + i * 0.15, 0.02);
  for (const z of [-0.2, 0.32]) k.cyl(0.085, 0.02, M.hole, 0, 0.762, z0 + z, 'y', 0.085, 16);
  k.slab(rr(0.1, 0.3, 0.05), 0.012, M.hole, 0, 0.758, z0 + 0.06, {b: 0});
  k.box(0.62, 0.2, 0.18, mat, -0.36, 0.63, z0 + 0.98, 0.02);
  k.box(0.62, 0.2, 0.18, mat, 0.36, 0.27, z0 + 0.98, 0.02);
  for (const x of [-0.33, 0.33]) k.box(0.36, 0.34, 0.03, M.hole, x, 0.45, z0 + 0.915, 0.01);
  for (const x of [-0.33, 0.33]) k.box(0.2, 0.05, 0.1, M.steel, x, 0.45, z0 + 0.9, 0.01, 0.2);
}
function battery(k) {
  k.box(7.1, 5.5, 3.0, M.bone, 0, 2.75, 0, 0.09);
  k.box(7.14, 0.1, 3.04, M.bone, 0, 5.42, 0, 0.04);
  k.box(7.02, 0.26, 2.92, M.bone, 0, 5.58, 0, 0.05);
  // Lid is raised except at the two terminal corners
  k.slab(
    [
      [-3.5, -1.45],
      [3.5, -1.45],
      [3.5, 0.2],
      [2.45, 0.2],
      [2.45, 1.42],
      [-2.45, 1.42],
      [-2.45, 0.2],
      [-3.5, 0.2],
    ],
    0.82,
    M.bone,
    0,
    5.66,
    0,
    {b: 0.07},
  );
  for (let i = 0; i < 6; i++) k.box(0.9, 0.012, 0.9, M.bone, -2.0 + (i % 3) * 2, 6.485, i < 3 ? -0.9 : 0.45, 0);
  for (const x of [-2.45, -1.2, 1.2, 2.45]) k.box(0.1, 0.5, 0.16, M.bone, x, 5.2, 1.52, 0.03);
  for (const s of [-1, 1]) {
    k.box(0.72, 0.2, 0.78, s < 0 ? M.wred : M.chip, s * 2.95, 5.78, 0.82, 0.05);
    k.box(0.42, 0.5, 0.09, M.steel, s * 2.95, 6.06, 0.72, 0.02);
    k.cyl(0.16, 0.1, M.steel, s * 2.95, 6.12, 0.82, 'z', 0.16, 6);
    k.ring(0.17, 0.05, M.copper, s * 2.95, 6.12, 0.9, 'z', 24);
  }
  for (const [s, m] of [
    [-1, M.red],
    [1, M.rubber],
  ]) {
    k.tube(
      [
        [s * 2.95, 6.1, 0.94],
        [s * 2.86, 5.98, 1.75],
        [s * 2.1, 4.2, 2.15],
        [s * 0.9, 1.5, 2.1],
        [s * 0.36, 0.5, 2.16],
        [s * 0.32, 0.45, 2.5],
      ],
      0.15,
      m,
      40,
    );
    k.tube(
      [
        [s * 2.95, 6.11, 0.92],
        [s * 2.92, 6.06, 1.3],
        [s * 2.82, 5.86, 1.72],
      ],
      0.185,
      m,
      12,
    );
  }
  sb50(k, 2.92, M.blue);
  const m = print(
    6.4,
    4.2,
    (g, T) => {
      const c = '#15181b';
      T('12V 18Ah', -1.1, -0.9, 0.86, {w: 900, c});
      T('SEALED LEAD-ACID BATTERY', -1.0, -0.2, 0.26, {w: 700, c});
      T('NON-SPILLABLE · RECHARGEABLE', -1.0, 0.16, 0.2, {c});
      T('Charge at 14.4 to 14.6 V, 25 °C', -1.0, 0.46, 0.17, {c});
      T('⚠  Do not short the terminals', -1.0, 0.8, 0.2, {w: 700, c});
      g.fillStyle = '#e9c53a';
      g.fillRect(1.35, -1.5, 1.7, 0.95);
      T('BATTERY', 2.2, -1.25, 0.2, {c, w: 800});
      T('04', 2.2, -0.85, 0.5, {c, w: 900});
    },
    120,
  );
  m.position.set(0, 2.9, 1.506);
  k.g.add(m);
}

function oled() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#fff';
  g.font = '700 19px "JetBrains Mono",monospace';
  ['12.3V 00000  ---', 'WiFi: 172.30.0.1', 'Eth : 10.0.0.2', 'USB1: 172.26.0.1', 'CAN : OK', 'IO  : OK'].forEach((t, i) =>
    g.fillText(t, 6, 20 + i * 20),
  );
  g.strokeStyle = '#fff';
  for (let i = 0; i < 5; i++) g.strokeRect(112 + i * 15, 88, 10, 11);
  for (let i = 0; i < 6; i++) g.fillRect(112 + i * 15, 109, 11, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// A keyed three-way Molex SL socket seen from above
const slHole = (x, z) => [x, z, 0.235, 0.42, 0.02];
function systemcore(k, out, d) {
  const T0 = 0.9,
    can = d.ports.filter((p) => p.kind === 'can'),
    io = d.ports.filter((p) => p.kind === 'io'),
    usb = d.ports.filter((p) => p.kind === 'usbh'),
    pw = d.ports.find((p) => p.id === 'pwr').pos,
    eth = d.ports.find((p) => p.id === 'eth').pos,
    cz = -1.12;
  k.slab(rr(5.335, 2.815, 0.17), 0.4, M.abs, 0, 0, 0, {b: 0.03});
  k.slab(rr(5.28, 2.76, 0.17), 0.05, M.hole, 0, 0.38, 0, {b: 0});
  k.slab(rr(5.335, 2.815, 0.17), T0 - 0.41, M.abs, 0, 0.41, 0, {
    b: 0.045,
    seg: 12,
    holes: [
      ...can.map((p) => [p.pos[0], cz, 0.26, 0.26, 0.03]),
      [pw[0], -1.0, 0.36, 0.5, 0.04],
      [-0.835, cz + 0.02, 0.56, 0.34, 0.1],
      [-2.36, 0.85, 0.27, 0.27, 0.03],
      ...io.map((p) => slHole(p.pos[0], 1.08)),
      ...[2.03, 2.32].map((x) => [x, 0.72, 0.2, 0.44, 0.02]),
      ...[-2.52, 2.52].flatMap((x) => [-1.26, 1.26].map((z) => [x, z, 0.1])),
    ],
  });
  k.box(5.0, 0.03, 2.5, M.hole, 0, 0.62, 0, 0);
  // Raised collars around the sockets
  const collar = (x, z, w, h, t = 0.045) =>
    k.slab(rr(w + t * 2, h + t * 2, 0.05), 0.05, M.abs, x, T0 - 0.005, z, {b: 0.012, holes: [[0, 0, w, h, 0.03]]});
  const pins = (x, z, n, dz, dx = 0) => {
    for (let i = 0; i < n; i++) k.box(0.032, 0.24, 0.032, M.gold, x + dx * (i - (n - 1) / 2), 0.73, z + dz * (i - (n - 1) / 2), 0);
  };
  for (const p of can) {
    collar(p.pos[0], cz, 0.26, 0.26);
    k.box(0.26, 0.24, 0.05, M.satin, p.pos[0], 0.76, cz - 0.11, 0);
    pins(p.pos[0], cz + 0.02, 2, 0, 0.1);
  }
  collar(-2.36, 0.85, 0.27, 0.27);
  pins(-2.36, 0.85, 2, 0.1);
  k.slab(rr(io.length * 0.29 + 0.1, 0.56, 0.06), 0.05, M.abs, (io[0].pos[0] + io[5].pos[0]) / 2, T0 - 0.005, 1.08, {
    b: 0.012,
    holes: io.map((p, i) => slHole((i - 2.5) * 0.29, 0)),
  });
  for (const p of io) {
    pins(p.pos[0], 1.08, 3, 0.1);
    for (const s of [-1, 1]) k.box(0.05, 0.3, 0.12, M.satin, p.pos[0] + s * 0.105, 0.78, 0.94, 0);
  }
  k.slab(rr(0.58, 0.56, 0.05), 0.05, M.abs, 2.175, T0 - 0.005, 0.72, {
    b: 0.012,
    holes: [
      [-0.145, 0, 0.2, 0.44, 0.02],
      [0.145, 0, 0.2, 0.44, 0.02],
    ],
  });
  for (const x of [2.03, 2.32]) pins(x, 0.72, 4, 0.09);
  // Power: a 2 × 2 Micro-Fit socket sitting low in its well
  k.box(0.28, 0.26, 0.28, M.satin, pw[0], 0.75, -1.06, 0.01);
  for (const a of [-0.065, 0.065]) for (const b of [-0.065, 0.065]) k.box(0.09, 0.01, 0.09, M.hole, pw[0] + a, 0.882, -1.06 + b, 0);
  k.box(0.1, 0.2, 0.1, M.satin, pw[0], 0.74, -0.86, 0.01);
  k.slab(rr(0.34, 0.12, 0.055), 0.2, M.steel, -0.835, 0.63, cz + 0.05, {b: 0.01});
  k.slab(rr(0.28, 0.07, 0.03), 0.01, M.hole, -0.835, 0.828, cz + 0.05, {b: 0});
  k.cyl(0.145, 0.05, M.abs, -1.97, T0 + 0.015, cz + 0.02);
  k.cyl(0.1, 0.03, M.rubber, -1.97, T0 + 0.035, cz + 0.02);
  // USB block
  const uw = 0.4 * 3 + 0.5;
  k.slab(rr(uw + 0.02, 0.82, 0.08), 0.22, M.abs, (usb[0].pos[0] + usb[3].pos[0]) / 2, T0 - 0.02, 0.86, {
    b: 0.03,
    holes: usb.map((p, i) => [(i - 1.5) * 0.4, 0, 0.25, 0.58, 0.02]),
  });
  for (const p of usb) {
    const x = p.pos[0];
    k.slab(rr(0.25, 0.58, 0.02), 0.2, M.steel, x, 0.9, 0.86, {b: 0, holes: [[0, 0, 0.215, 0.545, 0.01]]});
    k.box(0.09, 0.2, 0.46, M.blueUsb, x - 0.035, 0.98, 0.86, 0);
    for (let i = 0; i < 4; i++) k.box(0.02, 0.18, 0.05, M.gold, x + 0.018, 1.0, 0.86 - 0.16 + i * 0.107, 0);
  }
  // Ethernet jack faces up
  k.slab(rr(0.84, 0.84, 0.07), 0.28, M.abs, eth[0], T0 - 0.02, eth[2], {b: 0.03, holes: [[0, 0, 0.68, 0.68, 0.02]]});
  k.slab(rr(0.67, 0.67, 0.02), 0.24, M.nickel, eth[0], T0, eth[2], {
    b: 0.004,
    holes: [[0.1, 0, 0.34, 0.46, 0.01]],
  });
  k.box(0.33, 0.05, 0.45, M.amber, eth[0] + 0.1, 0.93, eth[2], 0);
  for (const s of [-1, 1]) k.box(0.33, 0.24, 0.02, M.amber, eth[0] + 0.1, 1.02, eth[2] + s * 0.225, 0);
  for (let i = 0; i < 8; i++) k.box(0.2, 0.02, 0.022, M.gold, eth[0] + 0.08, 0.98, eth[2] - 0.14 + i * 0.04, 0, 0, 0, 0.3);
  // Heat-set brass inserts
  for (const [x, z] of [
    [0.06, 1.2],
    [2.12, 1.16],
  ]) {
    k.cyl(0.085, 0.03, M.brass, x, T0 + 0.002, z, 'y', 0.085, 20);
    k.cyl(0.055, 0.035, M.hole, x, T0 + 0.002, z, 'y', 0.055, 16);
  }
  // Screen window with three status lamps
  k.slab(rr(1.42, 0.72, 0.09), 0.04, M.glass, -0.59, T0 - 0.005, -0.24, {b: 0.012});
  const sc = new THREE.Mesh(
    new THREE.PlaneGeometry(0.98, 0.49),
    new THREE.MeshStandardMaterial({color: '#05070b', emissive: '#dff0ff', emissiveMap: oled(), emissiveIntensity: 0, roughness: 0.15}),
  );
  flat(sc, -0.42, T0 + 0.038, -0.24);
  k.g.add(sc);
  out.screen = sc;
  decal(k, 5.335, 2.815, T0 + 0.003, (g, T) => {
    T('LIMELIGHT', 0.84, -0.52, 0.2, {w: 300, c: ico});
    T('SYSTEMCORE', 0.94, -0.3, 0.2, {w: 300, c: ico});
    T('POWERED BY RASPBERRY PI', 0.93, -0.13, 0.085, {w: 400});
    T('PWR/BRIDGE', pw[0], -0.66, 0.095);
    T('LINK', -0.835, -0.83, 0.095);
    T('CONF', -1.97, -0.86, 0.095);
    can.forEach((p, i) => T('S' + i, p.pos[0], -0.86, 0.1));
    T('CAN BUS', can[2].pos[0], -0.73, 0.09);
    T('L/G', 2.42, -1.2, 0.08);
    T('H/Y', 2.42, -1.07, 0.08);
    T('SMART I/O', io[2].pos[0] + 0.14, 0.52, 0.1);
    io.forEach((p, i) => T('' + i, p.pos[0], 0.7, 0.11));
    usb.forEach((p, i) => T('' + i, p.pos[0], 0.36, 0.11));
    T('USB', (usb[1].pos[0] + usb[2].pos[0]) / 2, 0.22, 0.09);
    T('I2C', 2.17, 0.26, 0.09);
    T('0      1', 2.17, 0.38, 0.09);
    T('RSL', -2.36, 0.56, 0.1);
    T('+', -2.12, 0.78, 0.1);
    T('−', -2.12, 0.92, 0.1);
    T('S', -0.18, 0.96, 0.09);
    T('+', -0.18, 1.08, 0.09);
    T('−', -0.18, 1.2, 0.09);
    T('PWR', -1.36, -0.42, 0.09, {a: 'right'});
    T('MODE', -1.36, -0.24, 0.09, {a: 'right'});
    T('STATUS', -1.36, -0.06, 0.09, {a: 'right'});
    T('FRC', -2.05, 0.02, 0.34, {w: 900, c: '#aeb3b8'});
  });
  for (let i = 0; i < 3; i++) {
    const l = led(-1.1, T0 + 0.036, -0.42 + i * 0.18, true);
    l.scale.set(1.6, 0.5, 1.7);
    l.material.color.set('#9a9fa5');
    out.leds.push(l);
    k.g.add(l);
  }
}

// Black shrouded pin header. n along z (or x when flat), m rows
function header(k, x, y, z, n, m, pitch, along = 'z') {
  const L = n * pitch + 0.08,
    W = m * 0.1 + 0.08,
    zx = along === 'z';
  k.slab(rr(zx ? W : L, zx ? L : W, 0.02), 0.22, M.chip, x, y, z, {
    b: 0.008,
    holes: [[0, 0, zx ? W - 0.06 : L - 0.06, zx ? L - 0.06 : W - 0.06, 0.01]],
  });
  k.box(zx ? W - 0.04 : L - 0.04, 0.03, zx ? L - 0.04 : W - 0.04, M.hole, x, y + 0.03, z, 0);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = (i - (n - 1) / 2) * pitch,
        b = (j - (m - 1) / 2) * 0.1;
      k.box(0.025, 0.17, 0.025, M.gold, x + (zx ? b : a), y + 0.1, z + (zx ? a : b), 0);
    }
}
function roborio(k, out, d) {
  const T0 = 0.98;
  k.slab(rr(5.75, 5.63, 0.32), 0.46, M.slate, 0, 0, 0, {b: 0.05});
  k.slab(rr(5.68, 5.56, 0.3), 0.05, M.hole, 0, 0.44, 0, {b: 0});
  k.slab(rr(5.75, 5.63, 0.32), T0 - 0.48, M.slate, 0, 0.48, 0, {b: 0.06});
  // Raised connector block across the back
  k.slab(rr(2.66, 0.92, 0.12), 0.44, M.slate, 0.02, T0 - 0.03, -2.34, {b: 0.05});
  k.box(0.52, 0.42, 0.06, M.steel, -0.94, 0.98, -2.8, 0.02);
  k.box(0.36, 0.3, 0.03, M.sock, -0.94, 0.98, -2.825, 0.04);
  k.box(0.2, 0.14, 0.03, M.hole, -0.94, 0.98, -2.835, 0);
  for (const p of d.ports)
    if (p.kind === 'usbh') {
      const y = p.pos[1];
      k.box(0.58, 0.27, 0.06, M.steel, p.pos[0], y, -2.8, 0.02);
      k.box(0.5, 0.19, 0.03, M.hole, p.pos[0], y, -2.825, 0);
      k.box(0.44, 0.06, 0.04, M.chip, p.pos[0], y + 0.03, -2.83, 0);
    }
  const e = d.ports.find((p) => p.id === 'eth').pos;
  k.box(0.66, 0.6, 0.06, M.steel, e[0], 0.98, -2.8, 0.02);
  k.box(0.46, 0.38, 0.03, M.hole, e[0], 0.95, -2.825, 0);
  for (let i = 0; i < 8; i++) k.box(0.025, 0.02, 0.05, M.gold, e[0] - 0.16 + i * 0.046, 1.1, -2.83, 0);
  for (const [x, m] of [
    [-0.24, M.amber],
    [0.24, M.green],
  ])
    k.box(0.1, 0.06, 0.03, m, e[0] + x, 0.72, -2.83, 0);
  for (const [x, z] of [
    [-0.5, -2.02],
    [0.44, -2.02],
    [1.24, -1.72],
    [-1.02, -1.72],
  ])
    k.screw(x, z > -1.8 ? T0 + 0.02 : 1.4, z, 0.1);
  // Power plug with screw flanges, and the push-in CAN terminal
  const p = d.ports.find((q) => q.id === 'pwr').pos;
  k.box(0.42, 0.5, 0.62, M.chip, p[0], T0 + 0.12, -2.5, 0.04);
  for (const s of [-1, 1]) {
    k.cyl(0.075, 0.02, M.steel, p[0] + s * 0.1, T0 + 0.375, -2.42, 'y', 0.075, 14);
    k.cyl(0.06, 0.02, M.hole, p[0] + s * 0.1, T0 + 0.1, -2.815, 'z', 0.06, 12);
    k.box(0.14, 0.3, 0.2, M.chip, p[0] + s * 0.27, T0 + 0.06, -2.66, 0.05);
  }
  const c = d.ports.find((q) => q.id === 'can0').pos;
  k.box(0.46, 0.36, 0.4, M.sock, c[0] + 0.22, T0 + 0.08, c[2], 0.03);
  for (const s of [-1, 1]) {
    k.cyl(0.055, 0.02, M.hole, c[0] - 0.012, T0 + 0.08, c[2] + s * 0.09, 'x', 0.055, 12);
    k.box(0.12, 0.03, 0.1, M.lever, c[0] + 0.14, T0 + 0.27, c[2] + s * 0.09, 0.01);
  }
  header(k, -2.56, T0 - 0.02, -1.54, 4, 1, 0.1);
  header(k, -2.56, T0 - 0.02, -1.1, 3, 1, 0.1);
  const io = d.ports.filter((q) => q.kind === 'io');
  header(k, -2.54, T0 - 0.02, io[0].pos[2] + 4.5 * 0.305, 10, 3, 0.305);
  header(k, 2.53, T0 - 0.02, 0.65, 10, 3, 0.305);
  header(k, 1.73, T0 - 0.02, -1.95, 5, 2, 0.14);
  header(k, 0, T0 - 0.02, 1.14, 17, 2, 0.108, 'x');
  header(k, -0.65, T0 - 0.02, 2.5, 4, 3, 0.28, 'x');
  header(k, 0.64, T0 - 0.02, 2.5, 4, 3, 0.28, 'x');
  header(k, -2.0, T0 - 0.02, 2.5, 1, 2, 0.16, 'x');
  for (const x of [1.78, 2.16]) k.cyl(0.115, 0.07, M.blueUsb, x, T0 + 0.03, 2.49, 'y', 0.105, 24);
  decal(k, 5.75, 5.63, T0 + 0.003, (g, T) => {
    const c = '#e4e9ea';
    T('roboRIO 2.0', 0, 1.62, 0.2, {c, w: 500});
    T('NI', 0, 0.1, 0.72, {c, w: 900});
    T('DIO', -2.18, 0.65, 0.13, {c, r: -HALF});
    T('PWM', 2.18, 0.65, 0.13, {c, r: -HALF});
    T('CAN', -2.3, -2.38, 0.11, {c});
    T('I²C', -2.28, -1.54, 0.11, {c});
    T('RS-232', -2.18, -1.1, 0.11, {c});
    T('SPI', 1.73, -1.42, 0.11, {c});
    T('RELAY', -0.65, 2.18, 0.12, {c});
    T('ANALOG IN', 0.64, 2.18, 0.12, {c});
    T('RSL', -2.0, 2.24, 0.11, {c});
    T('RESET  USER', 1.97, 2.24, 0.1, {c});
    ['POWER', 'STATUS', 'RADIO', 'COMM', 'MODE', 'RSL'].forEach((t, i) => T(t, 2.42, -2.3 + i * 0.22, 0.09, {c, a: 'right'}));
    g.lineWidth = 0.018;
    g.strokeStyle = c;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(s * 2.26, -0.85);
      g.lineTo(s * 2.18, -0.85);
      g.lineTo(s * 2.18, 0.4);
      g.moveTo(s * 2.18, 0.9);
      g.lineTo(s * 2.18, 2.1);
      g.lineTo(s * 2.26, 2.1);
      g.stroke();
    }
  });
  for (let i = 0; i < 6; i++) k.box(0.2, 0.05, 0.1, M.chip, 2.72, T0 - 0.02, -2.3 + i * 0.22, 0.02, 0, 0, -0.5);
  for (let i = 0; i < 3; i++) {
    const l = led(2.72, T0 + 0.02, -2.3 + i * 0.22, true);
    l.scale.set(1.3, 0.8, 1);
    l.rotation.z = -0.5;
    out.leds.push(l);
  }
  k.g.add(...out.leds);
}

// A plain satin box: notched lid, five ringed lamps and embossed lettering
function radio(k, out, d) {
  const W = 3.03,
    D = 4.525,
    H = 1.18;
  k.slab(rr(W, D, 0.13), 0.24, M.abs, 0, 0, 0, {b: 0.03});
  k.slab(rr(W - 0.03, D - 0.03, 0.12), 0.03, M.hole, 0, 0.23, 0, {b: 0});
  k.slab(rr(W, D, 0.13), 0.68, M.satin, 0, 0.25, 0, {b: 0.015});
  k.slab(rr(W - 0.03, D - 0.03, 0.12), 0.03, M.hole, 0, 0.92, 0, {b: 0});
  k.slab(rr(W, D, 0.15), H - 0.94, M.satin, 0, 0.94, 0, {b: 0.045});
  for (const x of [-1, 1]) for (const z of [-1.55, 1.55]) k.box(0.09, 0.27, 0.3, M.hole, x * (W / 2 - 0.02), 1.055, z, 0.01);
  k.slab(rr(0.32, 1.32, 0.09), 0.014, M.glass, -1.12, H - 0.003, 0, {b: 0.004});
  for (let i = 0; i < 5; i++) {
    const z = -0.5 + i * 0.25;
    k.add(new THREE.TorusGeometry(0.075, 0.011, 8, 28), M.white, -1.12, H + 0.012, z, HALF);
    const l = led(-1.12, H + 0.008, z);
    l.scale.set(0.95, 0.22, 0.95);
    out.leds.push(l);
    k.g.add(l);
  }
  const lab = (t, x, s) => {
    const m = print(0.7, 0.16, (g, T) => T(t, 0, 0, 0.12, {w: 600, c: '#c9ccd0'}));
    m.position.set(x, 0.86, s * (D / 2 + 0.003));
    if (s < 0) m.rotation.y = Math.PI;
    k.g.add(m);
  };
  for (const p of d.ports) {
    const s = Math.sign(p.pos[2]);
    if (p.kind === 'eth') {
      rj45(k, p.pos[0], 0.52, s * (D / 2 - 0.04), s, M.chip);
      for (const x of [-0.24, 0.24]) k.box(0.09, 0.06, 0.02, M.green, p.pos[0] + x, 0.73, s * (D / 2 + 0.002), 0);
    } else {
      k.box(0.46, 0.3, 0.3, M.sock, p.pos[0], 0.52, D / 2 - 0.09, 0.03);
      for (const x of [-0.1, 0.1]) {
        k.box(0.13, 0.05, 0.1, M.light, p.pos[0] + x, 0.68, D / 2 + 0.03, 0.01);
        k.cyl(0.055, 0.02, M.hole, p.pos[0] + x, 0.49, D / 2 + 0.064, 'z', 0.055, 12);
      }
    }
    lab({pwr: '12V', rio: 'RIO', ds: 'DS', aux1: 'AUX1', aux2: 'AUX2'}[p.id], p.pos[0], s);
  }
  k.box(0.52, 0.2, 0.03, M.red, -0.95, 0.52, -D / 2, 0);
  for (let i = 0; i < 4; i++) k.box(0.06, 0.07, 0.03, M.white, -1.13 + i * 0.12, 0.49, -D / 2 - 0.01, 0);
  decal(k, 2.2, 0.5, H + 0.003, (g, T) => T('VIVID-HOSTING  VH-109', 0, 0, 0.19, {w: 700, c: '#4b4e54'}), 0.3, 1.86);
}

// Rubber exit where a wire pair leaves the case
function leads(k, xs, z) {
  for (const x of xs) k.box(0.28, 0.12, 0.12, M.rubber, x, 0.2, z, 0.03);
}
function cancoder(k, out) {
  // Keyhole outline: round sensor end, square cable end
  const key = (r, w, z1) => {
    const s = new THREE.Shape(),
      a = Math.asin(w / 2 / r);
    s.absarc(0, 0.1, r, -HALF + a, -HALF - a + Math.PI * 2, false);
    s.lineTo(-w / 2, -z1);
    s.lineTo(w / 2, -z1);
    return s;
  };
  k.slab(key(0.42, 0.72, 0.5), 0.05, M.pcbK, 0, 0.1, 0, {b: 0.004});
  k.slab(key(0.5, 0.84, 0.56), 0.36, M.shell, 0, 0, 0, {b: 0.05, seg: 24});
  k.ring(0.2, 0.03, M.shell, 0, 0.37, -0.1, 'y', 28);
  // Sensor chip, passives and silver test pads
  k.box(0.2, 0.05, 0.2, M.chip, 0, 0.17, -0.1, 0.01);
  k.box(0.17, 0.05, 0.17, M.chip, 0.02, 0.17, 0.22, 0.01);
  for (const [x, z] of [
    [-0.26, -0.12],
    [-0.24, 0.02],
    [0.24, -0.16],
    [0.26, 0],
    [-0.18, 0.22],
    [0.2, 0.2],
    [0.08, -0.34],
    [-0.1, -0.34],
  ])
    k.box(0.06, 0.03, 0.035, (x * 10) % 2 > 0 ? M.nickel : M.amber, x, 0.165, z, 0);
  for (let i = 0; i < 8; i++) k.cyl(0.028, 0.012, M.nickel, -0.3 + i * 0.086, 0.156, 0.4, 'y', 0.028, 10);
  leads(k, [-0.3, 0, 0.3], 0.55);
  const l = led(0.2, 0.17, 0.06);
  l.scale.set(0.8, 0.5, 0.8);
  out.leds.push(l);
  k.g.add(l);
}

// Flat Autonics BTF-style through-beam head: black frame, ruby window, two ears, cable out of the bottom
function beam(k, out, rx) {
  const W = 0.51,
    z = 0.1;
  k.ext(
    [
      [-0.255, 0.42],
      [-0.255, 0.86],
      [-0.2, 0.92],
      [0.2, 0.92],
      [0.255, 0.86],
      [0.255, 0.42],
      [0.16, 0.36],
      [0.09, 0.36],
      [0.09, 0.2],
      [-0.09, 0.2],
      [-0.09, 0.36],
      [-0.16, 0.36],
    ],
    0.146,
    M.abs,
    0,
    0,
    z,
    {b: 0.015, holes: [[0, 0.66, 0.37, 0.42, 0.05]]},
  );
  for (const s of [-1, 1])
    k.ext(new THREE.Shape().absarc(s * 0.2, 0.36, 0.1, 0, Math.PI * 2), 0.09, M.abs, 0, 0, z, {
      b: 0.01,
      holes: [[s * 0.2, 0.36, 0.055]],
      seg: 18,
    });
  k.box(0.365, 0.415, 0.05, M.chip, 0, 0.66, z + 0.03, 0);
  k.box(0.37, 0.42, 0.06, M.ruby, 0, 0.66, z + 0.11, 0.02);
  k.box(0.15, 0.15, 0.03, M.red, 0, 0.66, z + 0.07, 0);
  k.cyl(0.055, 0.04, M.lens, 0, 0.66, z + 0.14, 'z', 0.055, 20);
  for (const y of [0.24, 0.3]) k.box(0.1, 0.025, 0.02, M.red, 0, y, z + 0.142, 0);
  k.tube(
    [
      [0, 0.24, z + 0.07],
      [0, 0.1, z + 0.05],
      [0, 0.08, -0.08],
      [0, 0.12, -0.3],
    ],
    0.05,
    M.rubber,
  );
  // Small printed bracket that holds it upright
  k.box(0.6, 0.05, 0.5, M.abs2, 0, 0.025, -0.02, 0.01);
  k.box(0.6, 0.45, 0.06, M.abs2, 0, 0.24, z - 0.035, 0.01);
  for (const [s, t] of [
    [-1, rx ? 'BTF1M-R' : 'BTF1M-T'],
    [1, 'Autonics'],
  ]) {
    const m = print(0.4, 0.06, (g, T) => T(t, 0, 0, 0.055, {w: 700, c: '#fff'}), 400);
    m.rotation.z = HALF;
    m.position.set(s * 0.222, 0.65, z + 0.149);
    k.g.add(m);
  }
  const l = led(0, 0.86, z + 0.148);
  l.scale.set(0.8, 0.5, 0.4);
  out.leds.push(l);
  k.g.add(l);
}

function limelight(k, out) {
  const W = 3.15,
    H = 1.89,
    cy = H / 2 + 0.02,
    F = 0.5;
  const fins = [];
  for (let i = 0; i < 11; i++) {
    const x = -0.86 + i * 0.185;
    if (Math.abs(x + 0.585) < 0.12) fins.push([x, -0.22, 0.095, 0.52, 0.045]);
    else if (Math.abs(x - 0.1) < 0.3) fins.push([x, -0.26, 0.095, 0.44, 0.045], [x, 0.76, 0.095, 0.1, 0.045]);
    else fins.push([x, 0.17, 0.095, 1.28, 0.045]);
  }
  k.ext(rr(W, H, 0.09), 0.2, M.anod, 0, cy, F - 0.2, {
    b: 0.02,
    holes: [
      ...fins,
      [-0.585, 0.33, 0.17, 0.44, 0.08],
      [0.1, 0.33, 0.25],
      ...[-1.42, 1.42].flatMap((x) => [-0.79, 0.79].map((y) => [x, y, 0.085])),
    ],
  });
  k.ext(rr(W, H, 0.09), 0.62, M.anod, 0, cy, -0.33, {b: 0.02});
  k.ext(rr(W - 0.06, H - 0.06, 0.08), 0.03, M.hole, 0, cy, F - 0.215, {b: 0});
  k.ext(rr(W, H, 0.09), 0.2, M.abs, 0, cy, -0.55, {b: 0.02});
  k.cyl(0.25, 0.3, M.satin, 0.1, cy + 0.33, F - 0.03, 'z', 0.25, 40);
  k.ring(0.2, 0.035, M.satin, 0.1, cy + 0.33, F + 0.12, 'z', 40);
  k.cyl(0.18, 0.02, M.lens, 0.1, cy + 0.33, F + 0.115, 'z', 0.18, 32);
  k.add(new THREE.SphereGeometry(0.2, 24, 8, 0, Math.PI * 2, 0, 0.9).rotateX(HALF).scale(1, 1, 0.4), M.lens, 0.1, cy + 0.33, F + 0.075);
  k.ext(rr(0.16, 0.43, 0.075), 0.05, M.white, -0.585, cy + 0.33, F - 0.08, {b: 0.01});
  const m = print(W, H, (g, T) => {
    g.save();
    g.scale(1, 0.82);
    [...'LIMELIGHT'].forEach((c, i) => T(c, -0.92 + i * 0.245, 0.9, 0.24, {w: 600, c: '#e6eaed'}));
    g.restore();
    T('+', 1.38, -0.34, 0.16, {c: '#e6eaed'});
    T('−', 1.38, -0.16, 0.16, {c: '#e6eaed'});
  });
  m.position.set(0, cy, F + 0.004);
  k.g.add(m);
  weid(k, -1.0, 0.45, -0.5, -1, 2);
  rj45(k, 0.9, 0.5, -0.54, -1);
  for (let i = 0; i < 7; i++) {
    const l = led(-0.9 + i * 0.3, H + 0.02, 0.1);
    l.scale.set(0.7, 0.3, 0.7);
    out.leds.push(l);
    k.g.add(l);
  }
}

function kraken(k, out, r, name) {
  // Round body with one flat, so it can sit on a plate
  const body = (q, cut = 0.9) => {
    const s = new THREE.Shape(),
      a = Math.acos(cut);
    s.absarc(0, 0, q, -HALF + a, -HALF - a + Math.PI * 2, false);
    return s;
  };
  k.ext(body(r), 2.42, M.satin, 0, 0, -1.28, {b: 0.035, seg: 56});
  k.ext(body(r * 0.985), 0.02, M.hole, 0, 0, 1.135, {b: 0, seg: 48});
  k.ext(body(r), 0.36, M.satin, 0, 0, 1.15, {b: 0.04, seg: 56});
  k.cyl(0.375, 0.1, M.satin, 0, 0, -1.33, 'z', 0.375, 40);
  k.ring(0.26, 0.05, M.steel, 0, 0, -1.38, 'z', 32);
  k.cyl(0.24, 0.02, M.hole, 0, 0, -1.375, 'z', 0.24, 24);
  const bc = name === 'X60' ? 1 : 0.6875;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    if (Math.sin(a) < -0.8) continue;
    k.cyl(0.085, 0.02, M.hole, Math.cos(a) * bc, Math.sin(a) * bc, -1.282, 'z', 0.085, 16);
    k.ring(0.08, 0.012, M.steel, Math.cos(a) * bc, Math.sin(a) * bc, -1.29, 'z', 16);
  }
  // Two vent plugs on top
  for (const z of [-0.3, 0.55]) {
    k.cyl(0.13, 0.05, M.satin, 0, r + 0.015, z, 'y', 0.12, 24);
    k.add(new THREE.SphereGeometry(0.12, 20, 8, 0, Math.PI * 2, 0, HALF).scale(1, 0.5, 1), M.satin, 0, r + 0.04, z);
    k.cyl(0.05, 0.01, M.hole, 0, r + 0.1, z, 'y', 0.05, 6);
  }
  // Power and CAN terminals on the back cap
  for (const s of [-1, 1]) {
    k.box(0.5, 0.5, 0.1, M.abs2, s * 0.31, r * 0.45, 1.52, 0.05);
    k.cyl(0.14, 0.12, s < 0 ? M.red : M.chip, s * 0.31, r * 0.45, 1.56, 'z', 0.14, 20);
    k.screw(s * 0.31, r * 0.45, 1.64, 0.1, 'z');
    k.box(0.42, 0.24, 0.06, M.abs2, s * r * 0.5, -r * 0.38, 1.52, 0.03);
    for (const q of [-1, 1]) k.screw(s * r * 0.5 + q * 0.11, -r * 0.38, 1.56, 0.06, 'z');
  }
  // Printed name wraps around both sides
  for (const s of [-1, 1]) {
    const w = 2.0,
      h = r * 1.0,
      p = print(w, h, (g, T) => {
        T('KRAKEN', 0, -h * 0.1, h * 0.36, {w: 800, c: '#eef2f5'});
        T(name, 0, h * 0.25, h * 0.32, {w: 800, c: '#2f8fe6'});
        g.fillStyle = '#2f8fe6';
        g.fillRect(-w * 0.42, -h * 0.4, w * 0.84, h * 0.045);
      });
    p.geometry.dispose();
    const a = h / r;
    p.geometry = new THREE.CylinderGeometry(r + 0.004, r + 0.004, w, 20, 1, true, -a / 2, a).rotateZ(HALF);
    // u runs around the barrel on a cylinder; swap so the text runs along it
    const uv = p.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
    p.geometry.rotateX(-0.75).rotateY(s > 0 ? HALF : -HALF);
    p.position.z = 0;
    k.g.add(p);
  }
  for (const x of [-0.14, 0.14]) {
    const l = led(x, -r * 0.68, 1.51);
    l.scale.set(0.8, 0.8, 0.4);
    out.leds.push(l);
  }
  k.g.add(...out.leds);
  const sh = new THREE.Group(),
    q = new Kit(),
    sp = new THREE.Shape();
  // Splined output shaft
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2,
      R = i % 4 < 2 ? 0.187 : 0.162;
    i ? sp.lineTo(Math.cos(a) * R, Math.sin(a) * R) : sp.moveTo(R, 0);
  }
  q.ext(sp, 0.72, M.steel, 0, 0, -0.62, {b: 0.012, holes: [[0, 0, 0.06]]});
  q.box(0.05, 0.1, 0.02, M.red, 0, 0.11, -0.625, 0);
  sh.add(q.done());
  sh.position.z = -1.4;
  k.g.add(sh);
  out.shaft = sh;
}

export const REAL = {
  ...CTRE,
  pdh,
  breaker,
  battery,
  systemcore,
  roborio,
  radio,
  cancoder,
  limelight,
  beamTx: (k, o) => beam(k, o, false),
  beamRx: (k, o) => beam(k, o, true),
  x60: (k, o) => kraken(k, o, 1.18, 'X60'),
  x44: (k, o) => kraken(k, o, 0.865, 'X44'),
};
