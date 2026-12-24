// Part bodies matched to product photos and drawings (inches). Shapes, colours and connector positions follow the
// real parts. Names are printed as plain text; maker logos are left out.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {M, Kit, rr, print, flat, led, weid, rj45} from './kit.js';
import {CTRE} from './ctre.js';
import {VISION} from './vision.js';

const HALF = Math.PI / 2;
const decal = (k, w, d, y, draw, x = 0, z = 0, res) => k.g.add(flat(print(w, d, draw, res), x, y, z));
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
  k.slab(rr(1.3, 0.78, 0.08), 0.06, M.deck, 0.19, top + 0.12, 2.72, {b: 0.025, holes: [[0, 0, 1.0, 0.52, 0.03]]});
  k.slab(rr(1.0, 0.52, 0.03), 0.02, M.smoke, 0.19, top + 0.13, 2.72, {b: 0});
  out.disp = {w: 0.92, h: 0.43, pos: [0.19, top + 0.155, 2.72]};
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

// Six-channel module: staggered fuse slots, output levers down one side and a pair of input levers at the end
function mpm(k, out, d) {
  const W = 1.875,
    D = 3.375,
    x = W / 2,
    z = D / 2,
    top = 0.86;
  k.slab(
    [
      [-x + 0.12, -z],
      [x - 0.12, -z],
      [x, -z + 0.12],
      [x, z - 0.12],
      [x - 0.12, z],
      [-x + 0.12, z],
      [-x, z - 0.12],
      [-x, -z + 0.12],
    ],
    0.2,
    M.abs,
    0,
    0,
    0,
    {b: 0.02, holes: [-0.745, 0.745].flatMap((a) => [-1.46, 1.46].map((b) => [a, b, 0.105]))},
  );
  // Shell with its four corners notched out for the mounting screws
  const n = (a, b, c) => [
    [-b, -a],
    [b, -a],
    [b, -a + c],
    [x, -a + c + 0.14],
    [x, a - c - 0.14],
    [b, a - c],
    [b, a],
    [-b, a],
    [-b, a - c],
    [-x, a - c - 0.14],
    [-x, -a + c + 0.14],
    [-b, -a + c],
  ];
  k.slab(n(z, 0.56, 0.36), 0.66, M.abs, 0, 0.1, 0, {b: 0.1});
  k.slab(rr(1.22, D - 0.03, 0.05), top - 0.45, M.deck, 0, 0.45, 0, {b: 0.05});
  k.slab(
    [
      [0.3, 0.58],
      [0.88, 0.58],
      [0.9, 1.1],
      [0.58, 1.34],
      [0.3, 1.34],
    ],
    top - 0.5,
    M.abs,
    0,
    0.45,
    0,
    {b: 0.06},
  );
  for (const p of d.ports)
    if (p.slot)
      for (const [o, m] of [
        [-0.07, M.wred],
        [0.07, M.abs2],
      ])
        clamp(k, 0.68, 0.4, p.pos[2] + o, 1, 0.62, 0.5, 0.136, m);
  k.box(0.66, 0.36, 1.72, M.abs, 0.6, 0.25, -0.36, 0.02);
  // Input clamps
  for (const [a, m] of [
    [-0.17, M.wred],
    [0.18, M.abs2],
  ]) {
    k.box(0.34, 0.72, 0.92, m, a, 0.62, 1.2, 0.02);
    k.box(0.26, 0.02, 0.14, M.hole, a, 0.985, 0.83, 0);
    k.slab(rr(0.27, 0.84, 0.06), 0.11, M.lever, a, 0.99, 1.36, {b: 0.025, rx: 0.06});
    k.cyl(0.045, 0.02, M.hole, a, 1.095, 1.46, 'y', 0.045, 14);
    k.cyl(0.12, 0.02, M.hole, a, 0.52, 1.664, 'z', 0.12, 18);
  }
  for (const s of d.slots) {
    const [a, , b] = s.pos;
    k.slab(rr(0.55, 0.17, 0.015), 0.012, M.hole, a, top + 0.004, b, {b: 0});
    // Curled fuse contacts at each end of the slot
    for (const q of [-1, 1]) k.ring(0.042, 0.011, M.nickel, a + q * 0.17, top + 0.02, b, 'y', 14);
    const l = led(0.297, top + 0.012, b, true);
    l.scale.set(0.7, 0.6, 1.1);
    out.slotLed[s.id] = l;
    k.g.add(l);
  }
  decal(k, 1.22, D, top + 0.008, (g, T) => {
    T('MINI POWER MODULE', 0, -1.38, 0.105, {w: 800, c: '#f2f4f5'});
    for (const s of d.slots) {
      const [a, , b] = s.pos,
        x0 = a + 0.28;
      g.fillStyle = '#eceef0';
      g.beginPath();
      g.roundRect(x0, b - 0.055, 0.35 - x0, 0.115, 0.035);
      g.fill();
      T(s.id.slice(1), 0.215, b, 0.09, {c: '#15171a', w: 700, r: -HALF});
    }
    T('+     INPUT     −', 0, 0.67, 0.085, {w: 700});
  });
  out.leds.push(led(0.16, top + 0.012, 0.67));
  out.leds[0].scale.setScalar(0.4);
  k.g.add(out.leds[0]);
}

// Oblong ridge, ears, rivets and yellow print follow the 185-series surface-mount breaker
// Eaton Bussmann 285 series: glossy base, bare studs on plated pads, textured cover and a yellow reset flag
function breaker(k, out) {
  k.slab(rr(1.78, 2.9, 0.16), 0.36, M.jet, 0, 0, 0, {
    b: 0.045,
    holes: [
      [-0.6, -1.12, 0.13],
      [0.6, 1.12, 0.13],
    ],
  });
  for (const s of [-1, 1]) {
    // One corner carries the terminal, the other the mounting hole, with a wall between
    k.slab(rr(0.94, 0.86, 0.1), 0.12, M.jet, -s * 0.41, 0.34, s * 1.01, {b: 0.03});
    k.box(0.09, 0.42, 0.72, M.jet, s * 0.12, 0.5, s * 1.06, 0.03);
    k.slab(rr(0.66, 0.66, 0.03), 0.05, M.nickel, -s * 0.42, 0.455, s * 1.12, {b: 0.012});
    k.cyl(0.26, 0.04, M.nickel, -s * 0.42, 0.525, s * 1.12, 'y', 0.26, 32);
    k.cyl(0.24, 0.035, M.nickel, -s * 0.42, 0.56, s * 1.12, 'y', 0.24, 32);
    k.cyl(0.215, 0.17, M.nickel, -s * 0.42, 0.66, s * 1.12, 'y', 0.225, 6);
    k.cyl(0.118, 0.5, M.nickel, -s * 0.42, 0.82, s * 1.12, 'y', 0.118, 24);
    for (let i = 0; i < 6; i++) k.ring(0.119, 0.011, M.nickel, -s * 0.42, 0.79 + i * 0.045, s * 1.12, 'y', 22);
    k.cyl(0.095, 0.03, M.nickel, -s * 0.42, 1.08, s * 1.12, 'y', 0.115, 24);
    // Rubber boot folded off to the side on its strap
    k.tube(
      [
        [-s * 0.94, 0.72, s * 0.5],
        [-s * 1.12, 0.8, s * 0.62],
        [-s * 1.22, 0.62, s * 0.9],
        [-s * 1.26, 0.34, s * 1.16],
      ],
      0.045,
      M.rubber,
    );
    k.cyl(0.25, 0.3, M.rubber, -s * 1.34, 0.16, s * 1.36, 'y', 0.34, 32);
    k.cyl(0.21, 0.03, M.rubber, -s * 1.34, 0.32, s * 1.36, 'y', 0.24, 32);
  }
  k.slab(rr(1.78, 1.62, 0.16), 0.56, M.jet, 0, 0.3, 0, {b: 0.04});
  k.slab(rr(1.9, 1.66, 0.2), 0.25, M.shellK, 0, 0.84, 0, {b: 0.045});
  for (const x of [-0.74, 0.74])
    for (const z of [-0.6, 0.6]) {
      k.cyl(0.165, 0.012, M.hole, x, 1.09, z, 'y', 0.165, 28);
      k.cyl(0.13, 0.03, M.jet, x, 1.1, z, 'y', 0.14, 28);
      k.add(new THREE.SphereGeometry(0.075, 16, 8, 0, Math.PI * 2, 0, HALF).scale(1, 0.4, 1), M.jet, x, 1.114, z);
    }
  // Bridge over the reset flag, with the red trip button at one end
  k.slab(rr(1.92, 0.4, 0.19), 0.12, M.shellK, 0, 1.24, 0, {b: 0.035});
  k.slab(rr(1.28, 0.36, 0.17), 0.18, M.shellK, 0.3, 1.08, -0.01, {b: 0.02});
  k.cyl(0.14, 0.16, M.shellK, -0.76, 1.16, 0, 'y', 0.14, 24);
  decal(k, 1.84, 1.6, 1.094, (g, T) => {
    const y = '#b9c04a';
    T('285120F', -0.08, -0.68, 0.115, {c: y, w: 500});
    T('120 AMPERE', -0.08, -0.53, 0.125, {c: y, w: 500});
    T('THERMAL CIRCUIT BREAKER', 0, -0.37, 0.1, {c: y, w: 500});
    T('42 VOLTS DC MAXIMUM', 0.1, 0.38, 0.1, {c: y, w: 600});
    T('IGNITION PROTECTED', 0.12, 0.52, 0.1, {c: y, w: 500});
    T('WATERPROOF', 0.12, 0.66, 0.1, {c: y, w: 500});
  });
  const btn = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.34, 0.19, 4, 0.09), M.wred);
  btn.position.set(0.66, 1.45, 0);
  btn.castShadow = true;
  k.g.add(btn);
  const pv = new THREE.Group();
  pv.position.set(-0.72, 1.16, 0.06);
  const k2 = new Kit();
  k2.cyl(0.13, 0.12, M.flag, 0, 0, 0, 'y', 0.13, 24);
  k2.box(0.86, 0.12, 0.2, M.flag, 0.5, 0, 0.05, 0.03);
  const lab = print(0.46, 0.13, (g, T) => T('RESET', 0, 0, 0.125, {w: 700, c: '#8c7a10'}), 200);
  flat(lab, 0.54, 0.0625, 0.05);
  pv.add(k2.done(), lab);
  k.g.add(pv);
  out.lever = pv;
  out.btn = btn;
  for (const [t, x, z] of [
    ['BATT', 0.02, -1.3],
    ['AUX', -0.02, 1.3],
  ])
    decal(k, 0.5, 0.18, 0.464, (g, T) => T(t, 0, 0, 0.12, {w: 600, c: '#5b5f66', r: HALF}), x, z);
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
// 12 V 18 Ah sealed battery, 7.13 × 2.99 × 6.57 in, with the usual SB50 lead
function battery(k) {
  k.box(7.1, 5.6, 2.96, M.bone, 0, 2.8, 0, 0.07);
  k.box(7.13, 0.05, 2.99, M.bone, 0, 5.55, 0, 0.02);
  k.box(7.06, 0.3, 2.92, M.bone, 0, 5.73, 0, 0.05);
  // Lid: raised along the back and in the middle, open at both terminal corners
  k.slab(
    [
      [-3.5, -1.44],
      [3.5, -1.44],
      [3.5, 0.0],
      [2.4, 0.0],
      [2.4, 1.42],
      [-2.0, 1.42],
      [-2.0, 0.0],
      [-3.5, 0.0],
    ],
    0.74,
    M.bone,
    0,
    5.83,
    0,
    {b: 0.05},
  );
  // Two open pockets with the vent caps inside
  k.box(3.0, 0.5, 0.02, M.hole, 0.72, 6.18, 1.42, 0);
  k.box(3.1, 0.06, 0.12, M.bone, 0.72, 6.46, 1.42, 0.02);
  k.box(3.1, 0.06, 0.12, M.bone, 0.72, 5.9, 1.42, 0.02);
  for (const x of [-0.8, 0.62, 2.24]) k.box(0.08, 0.6, 0.12, M.bone, x, 6.18, 1.42, 0.02);
  for (const x of [-0.12, 1.4]) k.cyl(0.42, 0.3, M.bone, x, 6.05, 1.2, 'y', 0.42, 28);
  k.box(6.5, 0.01, 0.02, M.hole, 0, 6.571, -0.55, 0);
  for (const s of [-1, 1]) {
    k.box(0.8, 0.02, 0.8, s < 0 ? M.chip : M.wred, s * 2.98, 5.885, 0.86, 0);
    k.box(0.42, 0.5, 0.07, M.nickel, s * 2.95, 6.1, 0.74, 0.02);
    k.cyl(0.17, 0.12, M.nickel, s * 2.95, 6.14, 0.84, 'z', 0.17, 6);
    k.cyl(0.09, 0.3, M.nickel, s * 2.95, 6.14, 0.9, 'z', 0.09, 16);
    k.ring(0.17, 0.05, M.copper, s * 2.95, 6.14, 0.92, 'z', 24);
  }
  for (const [s, m] of [
    [1, M.red],
    [-1, M.rubber],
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
    6.6,
    4.6,
    (g, T) => {
      const c = '#26282b',
        t = (s, x, y, h, w = 600, a = 'left') => T(s, x, y, h, {w, c, a});
      t('12V 18Ah', -3.0, -1.55, 0.68, 900);
      t('AGM NON-SPILLABLE BATTERY', -3.0, -0.86, 0.19, 600);
      t('ES17-12', -3.0, -0.42, 0.42, 800);
      t('12V-15.3AH/5HR', -3.0, -0.02, 0.23, 700);
      t('12V-18AH/20HR', -3.0, 0.28, 0.23, 700);
      [
        'SEALED LEAD-ACID. CONTAINS SULFURIC ACID.',
        'DO NOT SHORT THE TERMINALS.',
        'DO NOT CHARGE IN A GAS-TIGHT CONTAINER.',
        'NEVER USE A CRACKED OR LEAKING BATTERY.',
        'WASH HANDS AFTER HANDLING.',
      ].forEach((q, i) => t(q, -3.0, 0.76 + i * 0.2, 0.125));
      t('CHARGING INSTRUCTIONS (25°C)', 0.55, -1.72, 0.12, 700);
      g.strokeStyle = c;
      g.lineWidth = 0.015;
      g.strokeRect(0.55, -1.6, 2.5, 0.72);
      g.beginPath();
      for (const y of [-1.36, -1.12]) {
        g.moveTo(0.55, y);
        g.lineTo(3.05, y);
      }
      for (const x of [1.45, 2.25]) {
        g.moveTo(x, -1.6);
        g.lineTo(x, -0.88);
      }
      g.stroke();
      [
        ['APPLICATION', 'VOLTAGE', 'CURRENT'],
        ['STANDBY', '13.5-13.8', '0.3 CAP.'],
        ['CYCLE USE', '14.4-15.0', '0.3 CAP.'],
      ].forEach((r, y) => r.forEach((q, x) => t(q, [0.6, 1.5, 2.3][x], -1.48 + y * 0.24, 0.115)));
      g.fillStyle = c;
      g.fillRect(0.55, -0.72, 2.5, 0.24);
      T('⚠ DANGER / POISON', 1.8, -0.59, 0.17, {w: 800, c: '#c3c6c8'});
      t('SHIELD EYES   NO SPARKS   ACID BURNS', 0.55, -0.34, 0.12);
      g.strokeRect(0.55, -0.18, 2.5, 0.01);
      T('Pb', 1.0, 1.42, 0.62, {w: 500, c});
      g.lineWidth = 0.035;
      g.beginPath();
      g.moveTo(0.72, 0.28);
      g.lineTo(1.28, 1.02);
      g.moveTo(1.28, 0.28);
      g.lineTo(0.72, 1.02);
      g.moveTo(0.8, 0.42);
      g.lineTo(0.88, 0.9);
      g.lineTo(1.12, 0.9);
      g.lineTo(1.2, 0.42);
      g.closePath();
      g.stroke();
      // Team sticker
      g.fillStyle = '#e9c53a';
      g.fillRect(1.65, 0.3, 1.4, 1.1);
      T('BATTERY', 2.35, 0.52, 0.2, {c, w: 800});
      T('04', 2.35, 1.0, 0.56, {c, w: 900});
    },
    150,
  );
  m.position.set(0, 2.85, 1.486);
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
const slHole = (x, z) => [x, z, 0.235, 0.42, 0.03];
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
    b: 0.025, // less than half the gap between sockets, or the holes merge and close
    seg: 12,
    holes: [
      ...can.map((p) => [p.pos[0], cz, 0.26, 0.26, 0.03]),
      [pw[0], -1.0, 0.36, 0.5, 0.04],
      [-0.835, cz + 0.02, 0.56, 0.34, 0.1],
      [-2.36, 0.85, 0.27, 0.27, 0.03],
      ...io.map((p) => slHole(p.pos[0], 1.08)),
      ...[2.03, 2.32].map((x) => [x, 0.72, 0.2, 0.44, 0.03]),
    ],
  });
  for (const x of [-2.545, 2.545]) for (const z of [-1.285, 1.285]) k.cyl(0.085, 0.004, M.hole, x, T0 + 0.001, z, 'y', 0.085, 24);
  k.box(5.0, 0.03, 2.5, M.hole, 0, 0.62, 0, 0);
  // Raised collars around the sockets
  const collar = (x, z, w, h, t = 0.045) =>
    k.slab(rr(w + t * 2, h + t * 2, 0.05), 0.05, M.abs, x, T0 - 0.005, z, {b: 0.012, holes: [[0, 0, w, h, 0.03]]});
  // Molex SL sockets: side by side pins for CAN, a keyed back wall and gold posts
  const pins = (x, z, n, dz, dx = 0) => {
    for (let i = 0; i < n; i++) k.box(0.034, 0.24, 0.034, M.gold, x + dx * (i - (n - 1) / 2), 0.73, z + dz * (i - (n - 1) / 2), 0);
  };
  const well = (x, z, w, h) => {
    for (const s of [-1, 1]) {
      k.box(0.02, 0.27, h, M.satin, x + s * (w / 2 - 0.005), 0.755, z, 0);
      k.box(w, 0.27, 0.02, M.satin, x, 0.755, z + s * (h / 2 - 0.005), 0);
    }
  };
  for (const p of can) {
    collar(p.pos[0], cz, 0.26, 0.26);
    well(p.pos[0], cz, 0.26, 0.26);
    for (const s of [-1, 1]) k.box(0.05, 0.25, 0.05, M.satin, p.pos[0] + s * 0.1, 0.76, cz - 0.1, 0);
    pins(p.pos[0], cz + 0.02, 2, 0, 0.1);
  }
  collar(-2.36, 0.85, 0.27, 0.27);
  well(-2.36, 0.85, 0.27, 0.27);
  pins(-2.36, 0.85, 2, 0.1);
  k.slab(rr(io.length * 0.29 + 0.1, 0.56, 0.06), 0.05, M.abs, (io[0].pos[0] + io[5].pos[0]) / 2, T0 - 0.005, 1.08, {
    b: 0.012,
    holes: io.map((p, i) => slHole((i - 2.5) * 0.29, 0)),
  });
  for (const p of io) {
    pins(p.pos[0], 1.08, 3, 0.1);
    well(p.pos[0], 1.08, 0.235, 0.42);
    k.box(0.05, 0.27, 0.1, M.satin, p.pos[0] - 0.09, 0.77, 0.93, 0);
    for (const s of [-0.09, 0.09]) k.box(0.05, 0.27, 0.07, M.satin, p.pos[0] + 0.09, 0.77, 1.08 + s * 1.7, 0);
  }
  k.slab(rr(0.58, 0.56, 0.05), 0.05, M.abs, 2.175, T0 - 0.005, 0.72, {
    b: 0.012,
    holes: [
      [-0.145, 0, 0.2, 0.44, 0.03],
      [0.145, 0, 0.2, 0.44, 0.03],
    ],
  });
  for (const x of [2.03, 2.32]) {
    pins(x, 0.72, 4, 0.09);
    well(x, 0.72, 0.2, 0.44);
  }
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
    T('C', 2.56, 0.54, 0.08);
    T('D', 2.56, 0.67, 0.08);
    T('+', 2.56, 0.8, 0.08);
    T('−', 2.56, 0.93, 0.08);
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
  const T0 = 0.98,
    HT = 1.36, // top of the raised connector block; its sockets face up
    at = (id) => d.ports.find((p) => p.id === id).pos;
  k.slab(rr(5.75, 5.63, 0.32), 0.46, M.slate, 0, 0, 0, {b: 0.05});
  k.slab(rr(5.68, 5.56, 0.3), 0.05, M.hole, 0, 0.44, 0, {b: 0});
  k.slab(rr(5.75, 5.63, 0.32), T0 - 0.48, M.slate, 0, 0.48, 0, {b: 0.06});
  for (const s of [-1, 1]) k.box(0.1, 0.24, 0.02, M.hole, s * 2.3, 0.36, 2.812, 0);
  // Raised block across the back: USB-B, SD card, two USB-A and Ethernet
  k.slab(
    [
      [-1.08, -2.9],
      [1.0, -2.9],
      [1.0, -2.0],
      [-1.08, -2.0],
    ],
    HT - T0 + 0.03,
    M.slate,
    0,
    T0 - 0.03,
    0,
    {
      b: 0.028,
      holes: [
        [-0.78, -2.46, 0.4, 0.4, 0.04],
        [0.02, -2.6, 0.48, 0.2, 0.04],
        [0.02, -2.32, 0.48, 0.2, 0.04],
        [0.68, -2.46, 0.54, 0.62, 0.04],
      ],
    },
  );
  k.slab(rr(0.24, 0.62, 0.03), 0.16, M.slate, -0.42, HT - 0.02, -2.56, {b: 0.02, holes: [[0, 0.03, 0.06, 0.38, 0.02]]});
  k.box(0.05, 0.02, 0.36, M.hole, -0.42, HT + 0.02, -2.53, 0);
  for (const x of [-0.72, 0.7]) {
    k.slab(rr(0.28, 0.34, 0.13), 0.09, M.slate, x, T0 - 0.02, -1.92, {b: 0.025});
    k.cyl(0.075, 0.02, M.nickel, x, T0 + 0.075, -1.87, 'y', 0.075, 20);
    k.cyl(0.04, 0.022, M.hole, x, T0 + 0.076, -1.87, 'y', 0.04, 6);
  }
  // USB-B
  k.slab(rr(0.38, 0.38, 0.03), 0.3, M.nickel, -0.78, HT - 0.33, -2.46, {b: 0, holes: [[0, 0, 0.33, 0.33, 0.05]]});
  k.box(0.33, 0.02, 0.33, M.hole, -0.78, HT - 0.25, -2.46, 0);
  k.box(0.19, 0.2, 0.15, M.chip, -0.78, HT - 0.15, -2.46, 0.01);
  // USB-A, tongue on the far side
  for (const p of d.ports)
    if (p.kind === 'usbh') {
      const [x, , z] = p.pos;
      k.slab(rr(0.47, 0.19, 0.02), 0.3, M.nickel, x, HT - 0.33, z, {b: 0, holes: [[0, 0, 0.44, 0.16, 0.01]]});
      k.box(0.44, 0.02, 0.16, M.hole, x, HT - 0.25, z, 0);
      k.box(0.4, 0.22, 0.06, M.wred, x, HT - 0.14, z - 0.03, 0);
      for (let i = 0; i < 4; i++) k.box(0.05, 0.2, 0.012, M.gold, x - 0.14 + i * 0.093, HT - 0.14, z + 0.006, 0);
    }
  // Ethernet: shielded jack with its lamps at the front edge
  const e = at('eth');
  k.slab(rr(0.52, 0.6, 0.02), 0.32, M.nickel, e[0], HT - 0.33, e[2], {b: 0, holes: [[0, -0.02, 0.44, 0.36, 0.01]]});
  k.box(0.44, 0.02, 0.36, M.hole, e[0], HT - 0.26, e[2] - 0.02, 0);
  for (let i = 0; i < 8; i++) k.box(0.02, 0.2, 0.06, M.gold, e[0] - 0.14 + i * 0.04, HT - 0.18, e[2] + 0.1, 0, -0.5);
  for (const [x, m] of [
    [-0.19, M.amber],
    [0.19, M.green],
  ])
    k.box(0.1, 0.02, 0.07, m, e[0] + x, HT - 0.008, e[2] + 0.23, 0);
  // Power plug: a two-way screw block held by a screw at each end
  const p = at('pwr');
  k.box(0.3, 0.42, 0.72, M.chip, p[0] - 0.22, T0 + 0.16, -2.4, 0.03);
  k.box(0.2, 0.3, 0.42, M.chip, p[0], T0 + 0.13, -2.44, 0.03);
  for (const s of [-1, 1]) {
    k.cyl(0.1, 0.44, M.chip, p[0] - 0.19, T0 + 0.16, -2.4 + s * 0.31, 'y', 0.1, 20);
    k.cyl(0.055, 0.02, M.steel, p[0] - 0.19, T0 + 0.375, -2.4 + s * 0.31, 'y', 0.055, 16);
    k.box(0.13, 0.02, 0.13, M.hole, p[0], T0 + 0.281, -2.44 + s * 0.09, 0);
    k.cyl(0.045, 0.024, M.steel, p[0] - 0.22, T0 + 0.371, -2.44 + s * 0.09, 'y', 0.045, 14);
  }
  // Push-in CAN terminal: black body, white levers, wires enter from the side
  const c = at('can0');
  k.box(0.42, 0.36, 0.42, M.chip, c[0] + 0.22, T0 + 0.06, c[2], 0.02);
  for (const s of [-1, 1]) {
    k.cyl(0.06, 0.02, M.hole, c[0] + 0.012, T0 + 0.08, c[2] + s * 0.09, 'x', 0.06, 14);
    k.box(0.15, 0.1, 0.13, M.sock, c[0] + 0.28, T0 + 0.25, c[2] + s * 0.09, 0.01);
    k.cyl(0.04, 0.012, M.hole, c[0] + 0.12, T0 + 0.242, c[2] + s * 0.09, 'y', 0.04, 12);
  }
  header(k, -2.48, T0 - 0.02, -1.66, 4, 1, 0.1, 'x');
  header(k, -2.53, T0 - 0.02, -1.3, 3, 1, 0.1, 'x');
  const io = d.ports.filter((q) => q.kind === 'io');
  header(k, -2.54, T0 - 0.02, io[0].pos[2] + 4.5 * 0.285, 10, 3, 0.285);
  header(k, 2.54, T0 - 0.02, io[0].pos[2] + 4.5 * 0.285, 10, 3, 0.285);
  header(k, 1.44, T0 - 0.02, -2.32, 5, 2, 0.12);
  k.slab(rr(2.12, 0.36, 0.02), 0.26, M.chip, 0, T0 - 0.02, 0.68, {b: 0.008, holes: [[0, 0, 2.0, 0.26, 0.01]]});
  k.box(2.0, 0.02, 0.26, M.hole, 0, T0 + 0.01, 0.68, 0);
  for (let i = 0; i < 17; i++) for (const s of [-1, 1]) k.box(0.025, 0.2, 0.025, M.gold, -0.8 + i * 0.1, T0 + 0.1, 0.68 + s * 0.05, 0);
  header(k, -0.72, T0 - 0.02, 2.34, 4, 3, 0.3, 'x');
  header(k, 0.66, T0 - 0.02, 2.34, 4, 3, 0.3, 'x');
  header(k, -2.02, T0 - 0.02, 2.36, 1, 2, 0.22, 'x');
  k.slab(rr(0.82, 0.38, 0.06), 0.02, M.slate, 1.97, T0 - 0.004, 2.4, {b: 0.008});
  for (const x of [1.77, 2.17]) {
    k.cyl(0.12, 0.03, M.hole, x, T0 + 0.012, 2.4, 'y', 0.12, 24);
    k.cyl(0.1, 0.1, M.blueUsb, x, T0 + 0.05, 2.4, 'y', 0.092, 24);
  }
  decal(
    k,
    5.75,
    5.63,
    T0 + 0.003,
    (g, T) => {
      const c = '#e4e9ea',
        t = (s, x, y, h = 0.075, o = {}) => T(s, x, y, h, {c, w: 500, ...o});
      t('roboRIO 2.0', 0, 1.08, 0.2);
      T('NI', 0, -0.36, 0.46, {c, w: 900});
      t('DIO', -2.08, 0.35, 0.13, {r: HALF});
      t('PWM', 2.08, 0.35, 0.13, {r: -HALF});
      t('INPUT', -1.78, -2.62, 0.09, {a: 'right'});
      t('7-16V  45W MAX', -1.78, -2.5, 0.058, {a: 'right'});
      t('L (GRN)', -2.18, -2.2, 0.07, {a: 'left'});
      t('H (YEL)', -2.18, -2.08, 0.07, {a: 'left'});
      t('I²C', -2.12, -1.66, 0.12);
      t('RS-232', -2.04, -1.3, 0.11);
      t('SPI', 1.44, -1.9, 0.11);
      t('RELAY', -0.72, 1.9, 0.12);
      t('ANALOG IN', 0.66, 1.9, 0.12);
      t('RSL', -2.02, 2.1, 0.12);
      t('RESET', 1.77, 2.12, 0.085);
      t('USER', 2.17, 2.12, 0.085);
      t('33', -0.84, 0.38, 0.08);
      t('1', 0.82, 0.38, 0.08);
      t('ACCELEROMETER', 1.5, 1.42, 0.075);
      for (let i = 0; i < 4; i++) {
        t('' + i, -1.17 + i * 0.3, 2.06, 0.075);
        t('' + i, 0.21 + i * 0.3, 2.06, 0.075);
      }
      for (let i = 0; i < 10; i++) {
        t('' + i, -2.27, -0.7 + i * 0.285, 0.075, {r: HALF});
        t('' + i, 2.27, -0.7 + i * 0.285, 0.075, {r: -HALF});
      }
      ['POWER', 'STATUS', 'RADIO', 'COMM', 'MODE', 'RSL'].forEach((q, i) => t(q, 2.5, LAMPS[i], 0.085, {a: 'right'}));
      // Pin maps for the serial sockets
      g.lineWidth = 0.012;
      g.strokeStyle = c;
      g.fillStyle = c;
      const map = (x, y, w, h, pins, two) => {
        g.strokeRect(x - w / 2, y - h / 2, w, h);
        for (let i = 0; i < pins; i++)
          for (const s of two ? [-1, 1] : [0]) {
            g.beginPath();
            g.arc(x + (two ? s * 0.06 : (i - (pins - 1) / 2) * 0.1), y + (two ? (i - (pins - 1) / 2) * 0.085 : 0), 0.013, 0, 7);
            g.fill();
          }
      };
      map(-1.62, -1.68, 0.42, 0.2, 4);
      map(-1.6, -1.3, 0.32, 0.2, 3);
      map(1.44, -1.5, 0.28, 0.5, 5, true);
      t('3.3V  SDA', -1.62, -1.84, 0.062);
      t('SCL', -1.56, -1.52, 0.062);
      t('RXD TXD', -1.6, -1.14, 0.062);
      ['SCLK', 'COPI', 'CIPO', '3.3 V'].forEach((q, i) => t(q, 1.27, -1.585 + i * 0.085, 0.06, {a: 'right'}));
      ['CS0', 'CS1', '5 V', 'CS2', 'CS3'].forEach((q, i) => t(q, 1.61, -1.67 + i * 0.085, 0.06, {a: 'left'}));
      g.lineWidth = 0.014;
      g.beginPath();
      for (const s of [-1, 1]) {
        g.moveTo(s * 2.18, -0.8);
        g.lineTo(s * 2.08, -0.8);
        g.lineTo(s * 2.08, 0.16);
        g.moveTo(s * 2.08, 0.54);
        g.lineTo(s * 2.08, 1.93);
        g.lineTo(s * 2.18, 1.93);
      }
      // Accelerometer axes
      g.moveTo(1.5, 1.3);
      g.lineTo(1.5, 1.08);
      g.moveTo(1.5, 1.3);
      g.lineTo(1.74, 1.3);
      g.stroke();
      g.beginPath();
      g.arc(1.5, 1.3, 0.035, 0, 7);
      g.stroke();
      t('Y', 1.5, 1.02, 0.065);
      t('X', 1.79, 1.3, 0.065);
      t('Z', 1.41, 1.26, 0.065);
    },
    0,
    0,
    200,
  );
  LAMPS.forEach((z, i) => {
    k.box(0.22, 0.07, 0.1, M.chip, 2.72, T0 - 0.03, z, 0.02, 0, 0, -0.5);
    if (i > 2) return;
    const l = led(2.72, T0 + 0.02, z, true);
    l.scale.set(1.3, 0.8, 1);
    l.rotation.z = -0.5;
    out.leds.push(l);
  });
  k.g.add(...out.leds);
}
const LAMPS = [-2.3, -2.16, -1.94, -1.8, -1.64, -1.42];

// Dimensions from the maker's drawing: 2.126 × 4.525 × 1.181 in, zip tie notches 3.031 in apart
function radio(k, out, d) {
  const W = 2.126,
    D = 4.525,
    H = 1.181,
    ends = [-1, 1].map((s) => d.ports.filter((p) => Math.sign(p.pos[2]) === s));
  k.slab(rr(W, D, 0.15), 0.24, M.shellK, 0, 0, 0, {b: 0.03});
  k.slab(rr(W - 0.03, D - 0.03, 0.14), 0.03, M.hole, 0, 0.23, 0, {b: 0});
  // Lid: straight walls up to the notches, then the top with four notches cut out
  k.slab(rr(W, D, 0.15), 0.66, M.shellK, 0, 0.25, 0, {b: 0.012, seg: 12});
  const n = 0.138,
    c = 1.5155,
    q = 0.105,
    w = W / 2,
    h = D / 2,
    r = 0.15,
    s = new THREE.Shape();
  s.moveTo(w - r, -h);
  s.absarc(w - r, -h + r, r, -HALF, 0, false);
  for (const z of [-c, c]) {
    s.lineTo(w, z - n);
    s.lineTo(w - q, z - n);
    s.lineTo(w - q, z + n);
    s.lineTo(w, z + n);
  }
  s.absarc(w - r, h - r, r, 0, HALF, false);
  s.absarc(-w + r, h - r, r, HALF, Math.PI, false);
  for (const z of [c, -c]) {
    s.lineTo(-w, z + n);
    s.lineTo(-w + q, z + n);
    s.lineTo(-w + q, z - n);
    s.lineTo(-w, z - n);
  }
  s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  k.slab(s, H - 0.905, M.shellK, 0, 0.905, 0, {b: 0.05, seg: 12});
  // Status strip along the left edge: five ringed icons
  const sx = -0.857;
  k.slab(rr(0.21, 1.26, 0.05), 0.01, M.hole, sx, H - 0.004, -0.1, {b: 0.002});
  k.slab(rr(0.19, 1.24, 0.045), 0.012, M.satin, sx, H - 0.002, -0.1, {b: 0.003});
  for (let i = 0; i < 5; i++) {
    const z = -0.58 + i * 0.24;
    k.add(new THREE.TorusGeometry(0.066, 0.0065, 6, 30), M.white, sx, H + 0.011, z, HALF);
    const l = led(sx, H + 0.006, z);
    l.scale.set(0.8, 0.16, 0.8);
    out.leds.push(l);
    k.g.add(l);
  }
  // Raised lettering: a light edge above a dark copy reads as embossed plastic
  decal(
    k,
    1.2,
    0.24,
    H + 0.002,
    (g, T) => {
      T('VIVIDHOSTING', 0.005, 0.007, 0.137, {w: 500, c: '#08090a'});
      T('VIVIDHOSTING', -0.003, -0.005, 0.137, {w: 500, c: '#4a4c50'});
      T('VIVIDHOSTING', 0, 0, 0.137, {w: 500, c: '#1d1e20'});
    },
    0.43,
    2.07,
  );
  const lab = (t, x, y, s, size = 0.1) => {
    const m = print(0.6, 0.16, (g, T) => T(t, 0, 0, size, {w: 600, c: '#d9dbde'}), 200);
    m.position.set(x, y, s * (D / 2 + 0.003));
    if (s < 0) m.rotation.y = Math.PI;
    k.g.add(m);
  };
  ends.forEach((ports, e) => {
    const s = e ? 1 : -1,
      zf = s * (D / 2 + 0.002);
    for (const p of ports) {
      const x = p.pos[0];
      if (p.kind === 'eth') {
        // Stepped RJ45 opening, eight contacts and a green light pipe in the corner
        k.box(0.6, 0.56, 0.006, M.satin, x, 0.5, zf, 0);
        k.box(0.47, 0.3, 0.01, M.hole, x, 0.42, zf, 0);
        k.box(0.3, 0.08, 0.01, M.hole, x, 0.6, zf, 0);
        k.box(0.17, 0.08, 0.01, M.hole, x, 0.67, zf, 0);
        for (let i = 0; i < 8; i++) k.box(0.018, 0.018, 0.07, M.gold, x - 0.154 + i * 0.044, 0.33, zf, 0, s * 0.7);
        for (const a of [-1, 1]) k.box(0.11, 0.09, 0.03, a * s < 0 ? M.green : M.amber, x + a * 0.225, 0.7, zf, 0.015);
        lab({rio: 'RIO', ds: 'DS', aux1: 'AUX1', aux2: 'AUX2'}[p.id], x, 0.87, s);
      } else {
        k.box(0.36, 0.42, 0.006, M.satin, x, 0.47, zf, 0);
        k.box(0.3, 0.3, 0.02, M.hole, x, 0.45, zf, 0);
        for (const a of [-1, 1]) {
          k.box(0.125, 0.12, 0.13, M.sock, x + a * 0.07, 0.4, zf, 0.012);
          k.box(0.1, 0.1, 0.17, M.sock, x + a * 0.07, 0.52, zf, 0.012);
          k.cyl(0.04, 0.01, M.hole, x + a * 0.07, 0.4, zf + 0.066, 'z', 0.04, 12);
        }
        lab('12V', x, 0.92, s);
        lab('−  +', x, 0.8, s, 0.13);
      }
    }
  });
  // Underside: regulatory sticker, four screws and the DIP switches in their recess
  k.box(1, 0.004, 1.5, M.satin, 0.02, -0.001, 0, 0);
  k.box(0.42, 0.004, 0.66, M.hole, -0.76, -0.001, 0.13, 0);
  k.box(0.38, 0.006, 0.28, M.red, -0.76, -0.002, 0.13, 0);
  for (const [x, z] of [
    [0.82, -2.02],
    [0.82, 2.02],
    [-0.81, 2.02],
    [-0.83, -1.26],
  ])
    k.cyl(0.095, 0.01, M.nickel, x, -0.001, z, 'y', 0.095, 20);
}

// Rubber exit where a wire pair leaves the case
function leads(k, xs, z) {
  for (const x of xs) k.box(0.28, 0.12, 0.12, M.rubber, x, 0.2, z, 0.03);
}
// Outlines and part positions measured from the maker's CAD. Shape y runs away from the cable end
function cancoder(k, out) {
  const o = 0.23,
    line = (pts) => {
      const s = new THREE.Shape();
      pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y + o));
      return s;
    },
    // Round nose with a screw ear on each side, then a square cable end
    shell = [
      [-0.33, -0.72],
      [-0.29, -0.76],
      [0.29, -0.76],
      [0.33, -0.72],
      [0.33, -0.36],
      [0.365, -0.27],
      [0.395, -0.15],
      [0.42, -0.04],
      [0.428, 0.05],
      [0.405, 0.12],
      [0.35, 0.175],
      [0.27, 0.225],
      [0.19, 0.262],
      [0.1, 0.29],
      [0, 0.299],
      [-0.1, 0.29],
      [-0.19, 0.252],
      [-0.27, 0.195],
      [-0.33, 0.12],
      [-0.375, 0.03],
      [-0.395, -0.06],
      [-0.41, -0.14],
      [-0.424, -0.24],
      [-0.405, -0.33],
      [-0.33, -0.42],
    ],
    r = 0.314,
    a = Math.asin(0.28 / r),
    pcb = new THREE.Shape();
  pcb.absarc(0, o, r, -HALF + a, -HALF - a + Math.PI * 2, false);
  pcb.lineTo(-0.28, o - 0.6);
  pcb.lineTo(0.28, o - 0.6);
  const y = 0.12,
    at = (w, h, d, m, x, z) => k.box(w, h, d, m, x, y + 0.05 + h / 2, -z - o, 0.004);
  k.slab(pcb, 0.05, M.pcbK, 0, y, 0, {b: 0.004});
  // Magnet sensor, transceiver, regulator and passives
  at(0.2, 0.035, 0.2, M.chip, -0.09, 0.08);
  k.cyl(0.045, 0.006, M.sensor, -0.085, y + 0.088, -0.09 - o, 'y', 0.045, 18);
  at(0.1, 0.035, 0.11, M.chip, -0.17, -0.235);
  k.cyl(0.03, 0.006, M.sensor, -0.17, y + 0.088, 0.235 - o, 'y', 0.03, 14);
  at(0.1, 0.03, 0.13, M.green, 0.18, 0.1);
  at(0.05, 0.04, 0.1, M.amber, 0.21, -0.05);
  at(0.08, 0.04, 0.055, M.chip, 0.17, -0.25);
  at(0.08, 0.03, 0.05, M.amber, 0.17, -0.36);
  for (const [x, z] of [
    [-0.05, 0.25],
    [0.13, 0.22],
    [0.06, 0.06],
    [0.07, 0],
    [-0.24, 0.1],
    [-0.2, -0.08],
    [-0.08, -0.12],
    [0.09, -0.3],
  ])
    at(0.05, 0.02, 0.028, M.nickel, x, z);
  k.cyl(0.055, 0.012, M.nickel, 0, y + 0.05, 0.23 - o, 'y', 0.055, 20);
  k.cyl(0.034, 0.014, M.hole, 0, y + 0.05, 0.23 - o, 'y', 0.034, 16);
  // Six soldered leads: two CAN pairs with power between them, bunched at the exit
  [
    [-0.24, M.wyel],
    [-0.15, M.wgrn],
    [-0.05, M.wblk],
    [0.05, M.wred],
    [0.15, M.wyel],
    [0.24, M.wgrn],
  ].forEach(([x, m], i) => {
    const z = (i % 3 === 1 ? 0.45 : 0.53) - o;
    k.cyl(0.036, 0.02, M.nickel, x * 0.92, y + 0.055, z, 'y', 0.026, 14);
    k.tube(
      [
        [x * 0.92, y + 0.06, z],
        [x * 0.96, y + 0.1, z + 0.1],
        [x, y + 0.08, 0.6],
      ],
      0.036,
      m,
      8,
    );
  });
  const l = led(0, y + 0.065, -0.19 - o);
  l.scale.set(0.9, 0.5, 0.7);
  out.leds.push(l);
  k.g.add(l);
  k.slab(line(shell), 0.533, M.haze, 0, 0, 0, {b: 0.045, seg: 10});
  k.ring(0.09, 0.012, M.frost, 0, 0.535, 0.33 - o, 'y', 28);
  k.ring(0.055, 0.008, M.frost, 0, 0.535, 0.33 - o, 'y', 24);
  decal(k, 0.62, 0.2, 0.536, (g, T) => T('CTR', 0, 0, 0.155, {w: 800, c: '#7dbb2c'}), 0, -0.03 - o);
}

// NVIDIA's dev kit from its hardware layout page. The connector edge faces -z, with the DC jack at +x
function jetson(k, out) {
  const T = 0.3,
    P = 0.36,
    Z = -1.555;
  k.slab(rr(3.94, 3.11, 0.12), T, M.jet, 0, 0, 0, {b: 0.035, seg: 8});
  k.slab(rr(3.74, 2.5, 0.06), 0.06, M.pcbK, 0, T, -0.22, {b: 0.004});
  for (const [x, z] of [
    [1.72, -1.02],
    [1.72, 0.82],
    [-1.52, -1.0],
    [-1.72, 0.88],
  ]) {
    k.cyl(0.11, 0.012, M.nickel, x, P, z, 'y', 0.11, 24);
    k.add(new THREE.SphereGeometry(0.085, 18, 8, 0, Math.PI * 2, 0, HALF).scale(1, 0.55, 1), M.chip, x, P + 0.005, z);
    k.box(0.085, 0.012, 0.02, M.hole, x, P + 0.05, z, 0);
    k.box(0.02, 0.012, 0.085, M.hole, x, P + 0.05, z, 0);
  }
  // DC jack: 5.5 mm barrel with a 2.5 mm pin
  k.ext(
    [
      [-0.18, 0],
      [0.18, 0],
      [0.18, 0.28],
      [0.1, 0.43],
      [-0.1, 0.43],
      [-0.18, 0.28],
    ],
    0.16,
    M.abs,
    1.58,
    P,
    Z + 0.02,
    {b: 0.012, holes: [[0, 0.22, 0.115]]},
  );
  k.cyl(0.17, 0.4, M.abs, 1.58, P + 0.2, Z + 0.36, 'z', 0.17, 28);
  k.cyl(0.115, 0.01, M.hole, 1.58, P + 0.22, Z + 0.165, 'z', 0.115, 24);
  k.cyl(0.049, 0.15, M.nickel, 1.58, P + 0.22, Z + 0.1, 'z', 0.049, 18);
  // Power chips, coils and passives between the sockets and the module
  for (const [w, h, d, m, x, z] of [
    [0.26, 0.1, 0.26, M.chip, 1.2, -0.98],
    [0.18, 0.05, 0.18, M.chip, 1.42, -0.72],
    [0.22, 0.05, 0.16, M.chip, -0.14, -0.78],
    [0.16, 0.05, 0.16, M.chip, -1.46, -0.72],
    [0.14, 0.06, 0.2, M.copper, 1.3, 0.2],
    [0.14, 0.06, 0.2, M.copper, 1.34, 0.9],
  ])
    k.box(w, h, d, m, x, P + h / 2, z, 0.01);
  for (let i = 0; i < 46; i++) {
    const x = 1.45 - ((i * 0.618) % 1) * 2.95;
    k.box(0.055, 0.03, 0.03, i % 3 ? M.nickel : M.amber, x, P + 0.015, -0.76 - ((i * 0.377) % 1) * 0.1, 0);
  }
  // DisplayPort
  k.box(0.68, 0.25, 0.6, M.tin, 0.9, P + 0.135, Z + 0.32, 0.02);
  k.box(0.6, 0.17, 0.01, M.hole, 0.9, P + 0.135, Z + 0.019, 0);
  k.box(0.5, 0.045, 0.02, M.chip, 0.9, P + 0.14, Z + 0.018, 0);
  for (const x of [-0.16, 0.16]) k.box(0.05, 0.008, 0.2, M.hole, 0.9 + x, P + 0.262, Z + 0.2, 0);
  // Two stacks of two USB-A sockets
  for (const x of [0.18, -0.48]) {
    k.box(0.57, 0.63, 0.7, M.tin, x, P + 0.32, Z + 0.37, 0.025);
    k.box(0.3, 0.012, 0.3, M.tin, x, P + 0.638, Z + 0.32, 0.004);
    for (const y of [0.17, 0.48]) {
      k.box(0.5, 0.225, 0.01, M.hole, x, P + y, Z + 0.018, 0);
      k.box(0.44, 0.07, 0.02, M.chip, x, P + y + 0.045, Z + 0.014, 0);
      for (let i = -1.5; i < 2; i++) k.box(0.04, 0.008, 0.02, M.gold, x + i * 0.09, P + y + 0.007, Z + 0.012, 0);
      for (const a of [-0.14, 0.14]) k.box(0.05, 0.02, 0.02, M.nickel, x + a, P + y - 0.1, Z + 0.012, 0);
    }
  }
  // Gigabit Ethernet
  k.box(0.64, 0.54, 0.84, M.tin, -1.14, P + 0.275, Z + 0.44, 0.02);
  k.box(0.47, 0.3, 0.01, M.hole, -1.14, P + 0.25, Z + 0.018, 0);
  k.box(0.26, 0.09, 0.01, M.hole, -1.14, P + 0.12, Z + 0.018, 0);
  for (let i = 0; i < 8; i++) k.box(0.018, 0.02, 0.06, M.gold, -1.294 + i * 0.044, P + 0.37, Z + 0.02, 0, 0.7);
  for (const [a, m] of [
    [-0.24, M.green],
    [0.24, M.amber],
  ])
    k.box(0.1, 0.08, 0.02, m, -1.14 + a, P + 0.47, Z + 0.016, 0.01);
  // USB-C
  k.box(0.35, 0.13, 0.32, M.tin, -1.68, P + 0.07, Z + 0.18, 0.055);
  k.box(0.29, 0.075, 0.01, M.hole, -1.68, P + 0.07, Z + 0.018, 0);
  k.box(0.22, 0.025, 0.014, M.chip, -1.68, P + 0.07, Z + 0.016, 0);
  // 40-pin header down one side, two camera connectors down the other
  k.box(0.2, 0.1, 2, M.chip, -1.72, P + 0.05, -0.18, 0.01);
  for (let i = 0; i < 20; i++) for (const a of [-0.05, 0.05]) k.box(0.025, 0.34, 0.025, M.gold, -1.72 + a, P + 0.24, -1.13 + i * 0.1, 0);
  for (const z of [-0.5, 0.42]) {
    k.box(0.17, 0.1, 0.56, M.sock, 1.62, P + 0.05, z, 0.01);
    k.box(0.06, 0.06, 0.6, M.chip, 1.73, P + 0.05, z, 0.01);
    for (let i = 0; i < 11; i++) k.box(0.05, 0.01, 0.018, M.nickel, 1.52, P + 0.01, z - 0.24 + i * 0.048, 0);
  }
  // Module in its edge connector, held by two spring clips
  k.box(2.8, 0.26, 0.26, M.chip, 0.06, P + 0.13, -0.58, 0.02);
  k.box(2.66, 0.03, 0.06, M.hole, 0.06, P + 0.262, -0.52, 0);
  for (let i = 0; i < 58; i++) k.box(0.022, 0.012, 0.07, M.gold, -1.24 + i * 0.0452, P + 0.012, -0.74, 0);
  for (const x of [-1.38, 1.5]) k.box(0.08, 0.22, 0.42, M.nickel, x, P + 0.13, -0.4, 0.015);
  k.slab(rr(2.74, 1.76, 0.03), 0.045, M.pcbK, 0.06, P + 0.24, 0.3, {b: 0.003});
  for (const [x, z] of [
    [1.2, -0.38],
    [0.5, -0.4],
    [-0.4, -0.4],
    [-1.05, -0.38],
  ])
    k.box(0.16, 0.05, 0.1, M.chip, x, P + 0.3, z, 0.008);
  // Heat sink: finned block with a solid lid, and the fan sunk into a round well
  const hx = 0.06,
    hz = 0.42,
    W = 2.5,
    D = 1.62,
    y0 = P + 0.3,
    y1 = 1.24;
  k.box(W, 0.1, D, M.anod, hx, y0 + 0.05, hz, 0.01);
  // Fins run the long way, so the slots show at the two short ends
  for (let i = 0; i < 10; i++)
    k.box(W - 0.02, y1 - y0 - 0.1, i % 9 ? 0.05 : 0.07, M.anod, hx, (y0 + y1) / 2 + 0.05, hz + (i - 4.5) * 0.172, 0);
  k.slab(rr(W, D, 0.03), 0.13, M.anod, hx, y1, hz, {b: 0.012, holes: [[0.36, 0, 0.71]]});
  const fx = hx + 0.36;
  k.add(new THREE.CylinderGeometry(0.712, 0.712, 0.42, 56, 1, true), M.wellIn, fx, y1 - 0.09, hz);
  k.cyl(0.71, 0.012, M.hole, fx, y1 - 0.3, hz, 'y', 0.71, 48);
  const fan = new THREE.Group(),
    f = new Kit();
  f.cyl(0.34, 0.2, M.abs, 0, -0.02, 0, 'y', 0.32, 40);
  f.ring(0.06, 0.006, M.nickel, 0, 0.083, 0, 'y', 20);
  f.cyl(0.02, 0.01, M.nickel, 0, 0.082, 0, 'y', 0.02, 10);
  for (let i = 0; i < 9; i++) {
    // Blades sweep back and twist along their length
    const a = (i * Math.PI * 2) / 9,
      g = new THREE.PlaneGeometry(0.4, 0.26, 8, 2),
      q = g.attributes.position;
    for (let j = 0; j < q.count; j++) {
      const u = q.getX(j) / 0.4 + 0.5,
        w = q.getY(j),
        t = 0.95 - u * 0.35,
        R = 0.3 + u * 0.385,
        th = a + u * 0.42 + (w * Math.cos(t)) / R;
      q.setXYZ(j, Math.cos(th) * R, w * Math.sin(t) - 0.02, Math.sin(th) * R);
    }
    g.computeVertexNormals();
    f.add(g, M.blade);
  }
  fan.add(f.done());
  fan.position.set(fx, y1 + 0.01, hz);
  k.g.add(fan);
  out.fan = fan;
  const l = led(-1.36, P + 0.02, -0.62);
  l.scale.set(0.6, 0.4, 0.6);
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

// Kraken X60 and X44, from the maker's CAD and drawing. The shaft leaves at -z and the wiring end is at +z.
// The wiring cover is left off, so the terminals show the way they do while you wire one.
const KRAKEN = {
  X60: {
    r: 1.178,
    flat: 1.3,
    half: 0.31,
    bc: 1,
    slope: [0.3, 2.938, 1.16, 2.53],
    pwr: [0.561, -0.5, 2.6],
    can: [0.256, -0.709, 2.49],
    plugs: [0.82, 1.815],
  },
  X44: {
    r: 0.866,
    flat: 1.0,
    half: 0.24,
    bc: 0.6875,
    slope: [0.6, 2.938, 0.866, 2.6],
    pwr: [0.468, -0.401, 2.63],
    can: [0.248, -0.639, 2.51],
    plugs: [],
  },
};
function kraken(k, out, name) {
  const d = KRAKEN[name],
    r = d.r,
    F = -1.28, // mounting face
    seam = 2.46,
    lip = -0.07; // lower edge of the electronics housing
  // Teardrop outline: a circle with two flats running down to a narrow keel
  const L = Math.hypot(d.half, d.flat),
    a1 = Math.atan2(-d.flat, d.half) + Math.acos(r / L),
    drop = (q) => {
      const s = new THREE.Shape(),
        f = q / r;
      s.moveTo(-d.half * f, -d.flat * f);
      s.lineTo(d.half * f, -d.flat * f);
      s.absarc(0, 0, q, a1, Math.PI - a1, false);
      s.closePath();
      return s;
    };
  k.ext(drop(r), seam, M.motor, 0, 0, F, {b: 0.045, seg: 64});
  k.ext(drop(r * 0.988), 0.03, M.hole, 0, 0, F + seam - 0.4, {b: 0, seg: 48});
  k.ext(drop(r * 1.001), 0.36, M.motor, 0, 0, F + seam - 0.375, {b: 0.012, seg: 64});
  // Mounting face: centring boss, bearing and #10-32 holes every 30°, none at the keel
  k.cyl(0.375, 0.22, M.motor, 0, 0, F - 0.109, 'z', 0.375, 48);
  k.cyl(0.255, 0.012, M.steel, 0, 0, F - 0.222, 'z', 0.255, 36);
  k.cyl(0.2, 0.014, M.hole, 0, 0, F - 0.224, 'z', 0.2, 30);
  for (let i = 0; i < 12; i++) {
    if (i === 9) continue;
    const a = (i * Math.PI) / 6;
    k.cyl(0.095, 0.01, M.hole, Math.cos(a) * d.bc, Math.sin(a) * d.bc, F - 0.002, 'z', 0.095, 20);
    k.ring(0.095, 0.01, M.satin, Math.cos(a) * d.bc, Math.sin(a) * d.bc, F - 0.003, 'z', 20);
  }
  // Case screws near the face, on both sides
  for (const a of [0.62, -0.42, Math.PI - 0.62, Math.PI + 0.42]) {
    const at = (q) => [Math.cos(a) * q, Math.sin(a) * q, F + 0.33];
    k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), M.hole, ...at(r - 0.006), 0, 0, a - HALF);
    k.add(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 20), M.satin, ...at(r - 0.002), 0, 0, a - HALF);
  }
  // Plugs on top that come out for liquid or air cooling
  for (const q of d.plugs) {
    const z = F + q;
    k.cyl(0.135, 0.05, M.satin, 0, r + 0.02, z, 'y', 0.125, 28);
    k.add(new THREE.SphereGeometry(0.125, 24, 8, 0, Math.PI * 2, 0, HALF).scale(1, 0.45, 1), M.satin, 0, r + 0.045, z);
    k.cyl(0.05, 0.01, M.hole, 0, r + 0.1, z, 'y', 0.05, 6);
  }
  // Electronics housing: upright band, then a sloped and finned heat sink
  const [y0, z0, y1, z1] = d.slope,
    cut = (lo, hi) => {
      const s = new THREE.Shape(),
        q = r * 0.985,
        a = Math.asin(lo / q),
        b = hi ? Math.asin(hi / q) : HALF;
      s.absarc(0, 0, q, a, b, false);
      if (hi) s.absarc(0, 0, q, Math.PI - b, Math.PI - a, false);
      else s.absarc(0, 0, q, HALF, Math.PI - a, false);
      s.closePath();
      return s;
    },
    top = (y) => z0 + ((y - y0) / (y1 - y0)) * (z1 - z0);
  k.ext(cut(lip, y0), z0 - seam + 0.01, M.motor, 0, 0, F + seam - 0.01, {b: 0.012, seg: 32});
  const g = new THREE.ExtrudeGeometry(cut(y0), {depth: 1, bevelEnabled: false, curveSegments: 40}),
    v = g.attributes.position;
  for (let i = 0; i < v.count; i++) if (v.getZ(i) > 0) v.setZ(i, Math.max(0.01, top(v.getY(i)) - seam));
  g.computeVertexNormals();
  k.add(g, M.motor, 0, 0, F + seam);
  const tilt = Math.atan2(z0 - z1, y1 - y0),
    len = Math.hypot(y1 - y0, z0 - z1),
    // u runs up the slope
    slope = (x, u, lift, w, h, t, m, b = 0.012) =>
      k.box(w, h, t, m, x, y0 + u * Math.cos(tilt) + lift * Math.sin(tilt), F + z0 - u * Math.sin(tilt) + lift * Math.cos(tilt), b, -tilt);
  const n = name === 'X60' ? 5 : 2;
  for (let i = 0; i < n; i++) {
    const u = name === 'X60' ? 0.1 + i * 0.155 : 0.07 + i * 0.12,
      y = y0 + u * Math.cos(tilt),
      w = 2 * Math.sqrt(Math.max(0.02, r * r - y * y)) * (i === 0 || i === 1 ? 0.62 : 0.74);
    slope(0, u, 0.002, w, 0.085, 0.012, M.hole);
    slope(0, u + 0.052, 0.015, w + 0.03, 0.03, 0.06, M.motor);
  }
  if (name === 'X44')
    for (let i = 0; i < 2; i++) {
      k.box(0.8 - i * 0.05, 0.09, 0.012, M.hole, 0, 0.36 + i * 0.16, F + z0 + 0.002, 0);
      k.box(0.84 - i * 0.05, 0.03, 0.05, M.motor, 0, 0.415 + i * 0.16, F + z0 + 0.01, 0.012);
    }
  for (const s of [-1, 1]) {
    const x = s * r * 0.71,
      u = 0.2 * len;
    if (name === 'X60') {
      const y = y0 + u * Math.cos(tilt),
        z = F + z0 - u * Math.sin(tilt);
      k.add(new THREE.CylinderGeometry(0.125, 0.14, 0.05, 28), M.motor, x, y, z + 0.01, HALF - tilt);
      k.add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 24), M.hole, x, y + 0.014, z + 0.032, HALF - tilt);
    }
    // Green light pipes at the lower edge, wrapping onto the sides
    k.box(0.22, 0.06, 0.012, M.pipe, s * (r * 0.985 - 0.12), lip + 0.035, F + z0 + 0.002, 0);
    k.box(0.012, 0.06, z0 - seam, M.pipe, s * (r * 0.985 + 0.002), lip + 0.035, F + (z0 + seam) / 2, 0);
    const l = led(s * (r * 0.985 - 0.12), lip + 0.035, F + z0 + 0.012);
    l.scale.set(1.5, 0.45, 0.25);
    l.material.color.set('#9be88f');
    out.leds.push(l);
    // Power stud and CAN screw on each side of the keel
    const [px, py, pz] = d.pwr,
      [cx, cy, cz] = d.can;
    k.cyl(0.16, 0.05, M.abs2, s * px, py, F + seam + 0.02, 'z', 0.17, 28);
    k.cyl(0.14, pz - seam, M.nickel, s * px, py, F + (seam + pz) / 2, 'z', 0.14, 28);
    k.cyl(0.066, 0.01, M.hole, s * px, py, F + pz + 0.001, 'z', 0.066, 20);
    k.screw(s * px, py, F + pz + 0.04, 0.1, 'z');
    k.cyl(0.125, 0.03, M.abs2, s * cx, cy, F + seam + 0.012, 'z', 0.13, 24);
    k.cyl(0.108, cz - seam, M.nickel, s * cx, cy, F + (seam + cz) / 2, 'z', 0.108, 24);
    k.screw(s * cx, cy, F + cz + 0.03, 0.062, 'z');
    k.cyl(0.05, 0.012, M.hole, s * r * 0.72, py + 0.12, F + seam + 0.002, 'z', 0.05, 14);
  }
  k.cyl(0.075, 0.03, M.motor, 0, d.pwr[1] - 0.13, F + seam + 0.01, 'z', 0.075, 20);
  k.cyl(0.035, 0.034, M.hole, 0, d.pwr[1] - 0.13, F + seam + 0.012, 'z', 0.035, 6);
  const mark = (w, h, x, y, z, draw) => {
    const m = print(w, h, draw, 180);
    m.position.set(x, y, z);
    k.g.add(m);
  };
  mark(r * 1.9, r * 1.9, 0, 0, F + seam + 0.006, (g, T) => {
    const [px, py] = d.pwr,
      [cx, cy] = d.can,
      t = (q, x, y, c, h = 0.15) => T(q, x, -y, h, {w: 800, c});
    t('−', -px - 0.2, py - 0.1, '#eef0f2', 0.2);
    t('+', px + 0.2, py - 0.1, '#ff3b30', 0.2);
    t('H', -cx - 0.01, cy - 0.2, '#c8d62f', 0.13);
    t('L', cx + 0.01, cy - 0.2, '#4fbf4a', 0.13);
  });
  mark(r * 1.8, 0.32, 0, (lip + y0) / 2 + 0.05 - (name === 'X44' ? 0.17 : 0), F + z0 + 0.006, (g, T) => {
    const h = r * 0.235;
    g.transform(1.22, 0, -0.18, 1, 0, 0);
    T('TALON', -r * 0.24, 0.01, h, {w: 800, c: '#b9cf2b'});
    T('FX', r * 0.41, 0.01, h, {w: 800, c: '#eef2f5'});
  });
  // Name on both sides, over blue sweeps
  for (const s of [-1, 1]) {
    const w = 1.95,
      h = r * 1.05,
      p = print(
        w,
        h,
        (g, T) => {
          g.lineCap = 'round';
          g.strokeStyle = '#1e6fd0';
          for (const q of [-1, 1])
            for (const [x, y, u, t] of [
              [0.62, -0.46, 0.2, 0.075],
              [0.4, -0.38, 0.12, 0.06],
              [0.66, 0.4, -0.22, 0.07],
              [0.36, 0.42, -0.1, 0.055],
            ]) {
              g.lineWidth = t * h * 0.9;
              g.beginPath();
              g.moveTo(q * x * w * 0.56, y * h);
              g.bezierCurveTo(
                q * (x - 0.2) * w * 0.56,
                y * h * 0.8,
                q * (x + 0.12) * w * 0.56,
                y * h * 0.4,
                q * (x - u) * w * 0.56,
                y * h * 0.12,
              );
              g.stroke();
            }
          g.save();
          g.transform(1.32, 0, -0.16, 1, 0, 0);
          T('KRAKEN', 0, -h * 0.02, h * 0.23, {w: 700, c: '#f2f5f8'});
          T(name, 0, h * 0.22, h * 0.19, {w: 600, c: '#f2f5f8'});
          g.restore();
        },
        220,
      ),
      a = h / r;
    p.geometry.dispose();
    p.geometry = new THREE.CylinderGeometry(r + 0.004, r + 0.004, w, 24, 1, true, -a / 2, a).rotateZ(HALF);
    // u runs around the barrel on a cylinder; swap so the text runs along it
    const uv = p.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), uv.getX(i));
    p.geometry.rotateX(-0.2).rotateY(s > 0 ? HALF : -HALF);
    p.position.z = F + 1.32;
    k.g.add(p);
  }
  k.g.add(...out.leds);
  const sh = new THREE.Group(),
    q = new Kit(),
    sp = new THREE.Shape();
  // Splined output shaft, 14 teeth, 1.25 in long with a tapped end
  for (let i = 0; i < 112; i++) {
    const a = (i / 112) * Math.PI * 2,
      R = i % 8 < 4 ? 0.157 : 0.136;
    i ? sp.lineTo(Math.cos(a) * R, Math.sin(a) * R) : sp.moveTo(R, 0);
  }
  q.ext(sp, 1.3, M.steel, 0, 0, -1.25, {b: 0.012, holes: [[0, 0, 0.075]]});
  q.cyl(0.078, 0.02, M.hole, 0, 0, -0.9, 'z', 0.078, 16);
  q.box(0.05, 0.07, 0.02, M.red, 0, 0.115, -1.255, 0);
  sh.add(q.done());
  sh.position.z = F - 0.219;
  k.g.add(sh);
  out.shaft = sh;
}

export const REAL = {
  ...CTRE,
  ...VISION,
  pdh,
  mpm,
  breaker,
  battery,
  systemcore,
  roborio,
  radio,
  cancoder,
  jetson,
  beamTx: (k, o) => beam(k, o, false),
  beamRx: (k, o) => beam(k, o, true),
  x60: (k, o) => kraken(k, o, 'X60'),
  x44: (k, o) => kraken(k, o, 'X44'),
};
