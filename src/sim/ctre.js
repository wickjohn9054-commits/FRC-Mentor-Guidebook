// CTR Electronics power and CAN parts. Outlines, terminal order and printing follow the maker's public CAD and user
// guides. Everything is redrawn here; no vendor CAD file is included.
import * as THREE from 'three';
import {M, rr, print, flat, led} from './kit.js';

const HALF = Math.PI / 2;
const LIME = '#c9f08e',
  RED = '#e8482c',
  INK = '#111316';
const decal = (k, w, d, y, draw, x = 0, z = 0, res) => k.g.add(flat(print(w, d, draw, res), x, y, z));
const patch = (g, c, x, y, w, h, r = 0.05) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

// One pole of a sloped cage-clamp strip. x0 to x1 runs outwards, s is the side it faces
function pole(k, s, x0, x1, z, w, y0, H, mat) {
  const L = x1 - x0,
    run = L * 0.34,
    lip = H * 0.36,
    th = Math.atan2(H - lip, run),
    f = (x, y) => [s * x, y];
  k.ext(
    [f(x0, y0), f(x1, y0), f(x1, y0 + lip), f(x1 - run, y0 + H), f(x0 + 0.05, y0 + H), f(x0, y0 + H - 0.07)],
    w - 0.008,
    mat,
    0,
    0,
    z - w / 2 + 0.004,
    {b: 0.012},
  );
  // Wire hole low on the slope, release slot above it, probe slot on top
  const at = (t, q) => [s * (x1 - run * t + Math.sin(th) * q), y0 + lip + (H - lip) * t + Math.cos(th) * q],
    [hx, hy] = at(0.24, 0),
    [lx, ly] = at(0.68, 0);
  k.add(new THREE.CylinderGeometry(w * 0.36, w * 0.36, 0.012, 20), M.hole, hx, hy, z, 0, 0, -s * th);
  k.add(new THREE.TorusGeometry(w * 0.37, 0.012, 6, 20).rotateX(HALF), mat, hx, hy, z, 0, 0, -s * th);
  k.add(new THREE.BoxGeometry(H * 0.26, 0.012, w * 0.5), M.hole, lx, ly, z, 0, 0, -s * th);
  k.box(L * 0.2, 0.012, w * 0.34, M.hole, s * (x0 + L * 0.36), y0 + H, z, 0);
}
// Pale plate that closes the open end of a terminal strip
const cap = (k, s, x0, x1, z, y0, H) => {
  const L = x1 - x0;
  k.ext(
    [
      [s * x0, y0],
      [s * (x1 + 0.02), y0],
      [s * (x1 + 0.02), y0 + H * 0.37],
      [s * (x1 - L * 0.33), y0 + H + 0.03],
      [s * x0, y0 + H + 0.03],
    ],
    0.05,
    M.light,
    0,
    0,
    z - 0.025,
    {b: 0.01},
  );
};
// Row of 3.5 mm push-in terminals: black body, white release tabs. face is the outward direction
export function pushIn(k, x, y, z, n, face, flip = 1) {
  const p = 0.138,
    [ax, s] = face,
    W = n * p + 0.03,
    alongX = ax === 'z',
    B = (w, h, d, m, u, v, o, r = 0.01) =>
      k.box(alongX ? w : d, h, alongX ? d : w, m, alongX ? x + u : x + s * o, y + v, alongX ? z + s * o : z + u, r);
  B(W, 0.33, 0.44, M.chip, 0, 0, -0.21);
  for (let i = 0; i < n; i++) {
    const u = (i - (n - 1) / 2) * p;
    B(0.112, 0.13, 0.12, M.white, u, flip * 0.07, 0.03);
    B(0.05, 0.05, 0.01, M.hole, u, flip * 0.075, 0.091, 0);
    k.cyl(0.048, 0.014, M.hole, alongX ? x + u : x + s * 0.012, y - flip * 0.075, alongX ? z + s * 0.012 : z + u, ax, 0.048, 14);
  }
}
// Soldered Y-lead that carries CAN on to the next device, so each terminal still holds one conductor
function yLead(k, a, b, sp) {
  [M.yellow, M.green].forEach((m, i) => {
    const o = (i - 0.5) * sp,
      q = (i - 0.5) * 0.1;
    k.tube(
      [
        [a[0] + (a[3] ? 0 : o), a[1], a[2] + (a[3] ? o : 0)],
        [a[0] + (a[3] || 0) * 0.16, a[1], a[2] + (a[3] ? o : 0.16)],
        [(a[0] + b[0]) / 2 + q, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + (a[3] ? q : 0.05)],
        [b[0] + q, b[1], b[2] - 0.1],
        [b[0] + q, b[1], b[2] + 0.02],
      ],
      0.032,
      m,
      14,
    );
  });
  k.box(0.2, 0.1, 0.24, M.rubber, b[0], b[1], b[2] - 0.08, 0.045);
}
// Rectangle with a quarter circle bitten out of each corner
function bitten(w, h, r) {
  const s = new THREE.Shape(),
    a = w / 2,
    b = h / 2,
    P = Math.PI;
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.absarc(a, -b, r, P, HALF, true);
  s.lineTo(a, b - r);
  s.absarc(a, b, r, -HALF, -P, true);
  s.lineTo(-a + r, b);
  s.absarc(-a, b, r, 0, -HALF, true);
  s.lineTo(-a, -b + r);
  s.absarc(-a, -b, r, HALF, 0, true);
  return s;
}

function pdp(k, out, d) {
  const T0 = 0.7,
    W = 4.52,
    D = 7.56,
    holes = [-1, 1].flatMap((x) => [-3.45, 3.5].map((z) => [x * 1.96, z, 0.1]));
  k.slab(rr(W, D - 0.2, 0.18), 0.27, M.abs, 0, 0, 0, {b: 0.03, holes});
  k.slab(rr(W - 0.04, 5.9, 0.03), 0.07, M.pcb, 0, 0.26, 0.29, {b: 0});
  k.slab(rr(2.1, 6.0, 0.05), T0 - 0.3, M.abs2, 0, 0.3, 0.15, {b: 0.02});
  // Raised ends: controller supplies at the front, battery and CAN at the back
  k.slab(rr(3.6, 0.72, 0.12), T0 - 0.24, M.abs2, 0, 0.24, 3.42, {b: 0.03});
  k.slab(rr(3.7, 1.05, 0.12), T0 - 0.24, M.abs2, 0, 0.24, -3.24, {b: 0.03});
  // Battery boot: two barrels over the M6 studs
  k.slab(rr(1.7, 1.2, 0.1), 0.24, M.abs, 0.9, T0 - 0.02, -3.17, {b: 0.05});
  for (const p of d.ports)
    if (p.conn === 'stud') {
      k.cyl(0.36, 1.18, M.abs, p.pos[0], 0.78, -3.19, 'z', 0.36, 36);
      k.ring(0.29, 0.045, M.abs2, p.pos[0], 0.78, -3.785, 'z', 32);
      k.cyl(0.27, 0.02, M.hole, p.pos[0], 0.78, -3.785, 'z', 0.27, 28);
      k.cyl(0.055, 0.02, M.hole, p.pos[0], 1.14, -3.0, 'y', 0.055, 16);
    }
  for (const p of d.ports) {
    if (!/^c\d/.test(p.id)) continue;
    const s = Math.sign(p.pos[0]),
      big = p.cls === 'hi',
      w = p.sp,
      H = big ? 1.06 : 0.92;
    for (const [i, m] of [M.wred, M.abs].entries()) pole(k, s, 1.02, big ? 2.36 : 2.24, p.pos[2] + p.ax[2] * (i - 0.5) * w, w, 0.33, H, m);
  }
  for (const s of [-1, 1]) {
    const end = s < 0 ? [-2.63, 0.79] : [0.77, 3.22];
    cap(k, s, 1.02, 2.36, end[0], 0.33, 1.06);
    cap(k, s, 1.02, 2.24, end[1], 0.33, 0.92);
  }
  // Breaker contacts: the big Maxi-style breakers sit at an angle, the small ones square
  for (const q of d.slots) {
    const [x, , z] = q.pos,
      a = q.ang || 0,
      mini = q.type === 'atm',
      r = mini ? 0.14 : q.big ? 0.34 : 0.24;
    if (mini) k.box(0.52, 0.2, 0.22, M.chip, x, T0 + 0.03, z, 0.02);
    for (const o of [-1, 1]) {
      const X = x + o * r * Math.cos(a),
        Z = z - o * r * Math.sin(a);
      if (!mini) k.box(q.big ? 0.36 : 0.26, 0.05, 0.11, M.chip, X, T0 + 0.005, Z, 0.01);
      k.box(mini ? 0.13 : 0.24, 0.012, 0.045, M.hole, X, T0 + (mini ? 0.132 : 0.032), Z, 0);
      for (const e of [-0.06, 0.06]) if (!mini) k.box(0.05, 0.014, 0.05, M.steel, X + e, T0 + 0.034, Z, 0);
    }
  }
  const ctl = d.ports.find((p) => p.id === 'ctl').pos,
    can = d.ports.find((p) => p.id === 'can1').pos;
  pushIn(k, 0, T0 + 0.1, ctl[2] - 0.03, 6, ['z', 1]);
  pushIn(k, can[0] - 0.02, T0 + 0.1, (can[2] + d.ports.find((p) => p.id === 'can2').pos[2]) / 2, 4, ['x', -1]);
  k.box(0.11, 0.2, 0.2, M.chip, -1.3, T0 + 0.08, -2.88, 0.01);
  decal(k, 4.6, 7.6, T0 + 0.006, (g, T) => {
    for (const q of d.slots) {
      if (q.type !== 'ato') continue;
      const [x, , z] = q.pos,
        n = q.id.slice(1),
        s = Math.sign(x);
      if (q.big) {
        patch(g, LIME, s < 0 ? -0.95 : 0.75, z - (s < 0 ? 0.2 : 0.2), 0.2, 0.42);
        T(n, s * 0.85, z + (s < 0 ? -0.08 : 0.1), 0.15, {c: INK, w: 800, r: -s * HALF});
      } else {
        patch(g, LIME, s < 0 ? -0.62 : 0.05, z - 0.09, 0.57, 0.18);
        patch(g, LIME, s < 0 ? -0.27 : 0.05, z - 0.09, 0.22, 0.34);
        T(n, s * 0.16, z + 0.12, 0.15, {c: INK, w: 800, r: -s * HALF});
      }
    }
    // Supply labels at the front edge
    patch(g, '#4a35c8', 0.22, 3.06, 0.86, 0.12, 0.01);
    T('Vbat CONTROLLER PWR', 0.65, 3.12, 0.07, {c: '#fff', w: 700});
    patch(g, LIME, -1.06, 3.06, 1.26, 0.12, 0.01);
    T('Vbat VRM PCM PWR', -0.43, 3.12, 0.075, {c: INK, w: 700});
    for (const p of d.ports)
      if (['ctl', 'vrm1', 'vrm2'].includes(p.id)) {
        const X = p.pos[0] - p.ax[0] * p.sp * 0.5;
        patch(g, RED, X - 0.06, 3.19, 0.12, 0.08, 0.01);
        T('+', X, 3.23, 0.09, {c: '#fff', w: 800});
      }
    T('10 A', 1.4, 3.18, 0.08);
    T('20 A', -1.4, 3.18, 0.08);
    // CAN block and status windows
    patch(g, '#f3f4f2', -1.36, -3.46, 0.26, 0.66, 0.01);
    T('CAN', -1.23, -3.13, 0.13, {c: INK, w: 800, r: HALF});
    patch(g, '#f3f4f2', -1.76, -2.68, 0.7, 0.16, 0.01);
    T('TERM RES  ON', -1.41, -2.6, 0.085, {c: INK, w: 700});
    for (const [t, z] of [
      ['COMM', -3.36],
      ['STAT', -2.89],
    ]) {
      patch(g, LIME, -0.82, z - 0.1, 0.56, 0.2, 0.1);
      T(t, -0.44, z, 0.1, {c: INK, w: 800});
    }
    T('+', 0.02, -3.02, 0.24, {c: RED, w: 900});
    T('−', 1.86, -3.1, 0.24, {c: '#fff', w: 900});
  });
  for (const z of [-3.36, -2.89]) out.leds.push(led(-0.72, T0 + 0.01, z));
  for (const l of out.leds) l.scale.set(1.2, 0.35, 1.2);
  k.g.add(...out.leds);
}

function pdp2(k, out, d) {
  const T0 = 0.76,
    Z0 = -0.28;
  k.slab(rr(3.9, 9.2, 0.2), 0.26, M.abs, 0, 0, 0, {b: 0.03, holes: [-1, 1].flatMap((x) => [-4.29, 4.29].map((z) => [x * 1.72, z, 0.09]))});
  k.slab(rr(4.0, 7.2, 0.05), 0.08, M.pcb, 0, 0.25, 0.35, {b: 0});
  k.slab(rr(2.0, 9.1, 0.1), T0 - 0.28, M.abs2, 0, 0.28, 0, {b: 0.03});
  k.slab(rr(2.95, 0.6, 0.12), T0 - 0.24, M.abs2, 0, 0.24, 4.27, {b: 0.03});
  k.slab(rr(2.95, 1.2, 0.12), T0 - 0.24, M.abs2, 0, 0.24, -4.0, {b: 0.03});
  for (const p of d.ports)
    if (p.slot) {
      const s = Math.sign(p.pos[0]);
      for (const [i, m] of [M.wred, M.abs].entries()) pole(k, s, 0.95, 2.08, p.pos[2] + p.ax[2] * (i - 0.5) * 0.3, 0.3, 0.33, 0.91, m);
    }
  for (const s of [-1, 1]) for (const z of s < 0 ? [-3.02, 0.61] : [0.61, 4.26]) cap(k, s, 0.95, 2.08, z + Z0, 0.33, 0.91);
  // Rubber boots over the battery lugs
  for (const p of d.ports)
    if (p.conn === 'stud') {
      const x = p.pos[0] - 0.62,
        z = p.pos[2];
      k.box(1.28, 0.38, 0.68, M.rubber, x, T0 + 0.18, z, 0.12);
      k.cyl(0.32, 1.26, M.rubber, x, T0 + 0.33, z, 'x', 0.32, 32);
      k.cyl(0.25, 0.02, M.nickel, x + 0.635, T0 + 0.33, z, 'x', 0.25, 28);
      k.cyl(0.19, 0.02, M.hole, x + 0.642, T0 + 0.33, z, 'x', 0.19, 24);
    }
  for (const q of d.slots) {
    const [x, , z] = q.pos;
    for (const o of [-0.24, 0.24]) {
      k.box(0.26, 0.05, 0.13, M.chip, x + o, T0 + 0.005, z, 0.01);
      k.box(0.22, 0.012, 0.045, M.hole, x + o, T0 + 0.034, z, 0);
    }
  }
  decal(k, 4.2, 9.26, T0 + 0.006, (g, T) => {
    g.strokeStyle = '#d8dadc';
    g.lineWidth = 0.022;
    for (const q of d.slots) {
      const [x, , z] = q.pos,
        s = Math.sign(x);
      g.strokeRect(s > 0 ? 0.12 : -0.8, z - 0.26, 0.68, 0.52);
      patch(g, '#cfd1d3', s > 0 ? 0.12 : -0.8, z + (s > 0 ? -0.26 : 0.19), 0.68, 0.07, 0);
      T(q.id.slice(1), x, z + (s > 0 ? 0.17 : -0.17), 0.13, {w: 700, c: '#fff'});
    }
    T('POWER DISTRIBUTION PANEL 2.0', 0, 4.4, 0.13, {w: 700, c: '#fff'});
    // Orange field round the positive terminal
    g.fillStyle = RED;
    g.strokeStyle = '#fff';
    g.beginPath();
    g.moveTo(-0.02, -4.42);
    g.lineTo(-1.35, -4.42);
    g.lineTo(-1.4, -3.95);
    g.lineTo(-1.8, -3.82);
    g.lineTo(-1.8, -3.4);
    g.lineTo(-0.02, -3.4);
    g.closePath();
    g.fill();
    g.stroke();
    T('POSITIVE', -0.95, -3.55, 0.13, {w: 700, c: '#fff'});
    T('NEGATIVE', 0.72, -4.24, 0.13, {w: 700, c: '#fff'});
  });
}

// Black box with bitten corners, two 8-way strips, input at the front and two round lamps
function vrm(k, out, d) {
  const H = 0.72;
  k.slab(rr(2.2, 2.02, 0.24), 0.22, M.abs, 0, 0, 0, {b: 0.03, holes: [-1, 1].flatMap((x) => [-0.8, 0.8].map((z) => [x * 0.9, z, 0.085]))});
  k.slab(bitten(2.2, 2.02, 0.34), H - 0.18, M.abs, 0, 0.18, 0, {b: 0.04, seg: 14});
  k.slab(bitten(2.06, 1.88, 0.36), 0.012, M.chip, 0, H - 0.006, 0, {b: 0, seg: 14});
  const s0 = d.ports.find((p) => p.id === 'in').pos;
  for (const s of [-1, 1]) {
    k.box(0.36, 0.1, 1.14, M.chip, s * 0.83, H + 0.02, -0.015, 0.01);
    for (let i = 0; i < 8; i++) {
      const z = -0.498 + i * 0.138;
      k.box(0.13, 0.12, 0.1, M.white, s * 0.77, H + 0.07, z, 0.01);
      k.cyl(0.03, 0.012, M.hole, s * 0.77, H + 0.132, z, 'y', 0.03, 10);
      k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14), M.hole, s * 0.93, H + 0.066, z, 0, 0, -s * 0.35);
    }
  }
  k.box(0.32, 0.1, 0.34, M.chip, s0[0], H + 0.02, s0[2] - 0.1, 0.01);
  for (const o of [-0.069, 0.069]) {
    k.box(0.1, 0.12, 0.13, M.white, s0[0] + o, H + 0.07, s0[2] - 0.16, 0.01);
    k.cyl(0.05, 0.012, M.hole, s0[0] + o, H + 0.072, s0[2] - 0.01, 'y', 0.05, 14);
  }
  decal(
    k,
    2.2,
    2.02,
    H + 0.009,
    (g, T) => {
      for (const s of [-1, 1]) {
        const v = s < 0 ? '5V' : '12V',
          x = s < 0 ? -1.03 : 0.45;
        patch(g, LIME, x, -0.6, 0.58, 0.6, 0.04);
        patch(g, '#f3f4f2', x, 0, 0.58, 0.6, 0.04);
        patch(g, INK, s < 0 ? -1.03 : 0.6, -0.57, 0.43, 1.14, 0);
        for (let i = 0; i < 8; i++)
          if (i % 2 === (s < 0 ? 0 : 1)) for (const u of [0.605, 1.0]) patch(g, RED, s * u - 0.05, -0.565 + i * 0.138, 0.1, 0.13, 0);
        T(v + '/500mA', s * 0.52, -0.3, 0.095, {c: INK, r: HALF, w: 600});
        T(v + '/2A', s * 0.52, 0.3, 0.095, {c: INK, r: HALF, w: 600});
        patch(g, LIME, s * 0.23 - 0.08, -0.84, 0.16, 0.5, 0.05);
        g.beginPath();
        g.arc(s * 0.3, -0.72, 0.13, 0, 7);
        g.fill();
        T(v, s * 0.23, -0.46, 0.1, {c: INK, r: HALF, w: 700});
      }
      patch(g, LIME, -0.24, 0.24, 0.48, 0.2, 0.05);
      T('12Vin', 0, 0.35, 0.13, {c: INK, w: 600});
      patch(g, RED, -0.23, 0.42, 0.23, 0.55, 0);
      T('+', -0.13, 0.5, 0.15, {c: '#fff', w: 900});
      T('−', 0.13, 0.5, 0.15, {c: '#fff', w: 900});
      ['Voltage', 'Regulator', 'Module'].forEach((t, i) => T(t, 0, -0.2 + i * 0.125, 0.105, {c: '#fff', w: 700}));
    },
    0,
    0,
    260,
  );
  for (const x of [-0.3, 0.3]) {
    const l = led(x, H + 0.012, -0.72);
    l.scale.set(1.7, 0.3, 1.7);
    out.leds.push(l);
  }
  k.g.add(...out.leds);
}

// Clear moulded case with a black label
function clearCase(k, w, d, h, label, posts, draw, r = 0.2, body = M.shell) {
  const b = w < 1.5 ? 0.03 : 0.055;
  k.slab(rr(w - 0.14, d - 0.14, r - 0.06), 0.06, M.pcb, 0, h * 0.32, 0, {b: 0.005, holes: posts.map((p) => [...p, 0.09])});
  const parts = [
    [0.2, 0.1, 0.22, -0.2, -0.12],
    [0.14, 0.08, 0.3, 0.24, 0.08],
    [0.1, 0.06, 0.1, 0.02, 0.24],
    [0.08, 0.06, 0.05, -0.3, 0.22],
    [0.08, 0.06, 0.05, 0.3, -0.24],
  ];
  for (const [a, b, c, x, z] of parts) k.box(a, b, c, M.chip, x, h * 0.32 + 0.08, z * (d / 1.4), 0.01);
  k.slab(rr(w, d, r), h * 0.42, body, 0, 0, 0, {b, holes: posts.map((p) => [...p, 0.085])});
  k.slab(rr(w, d, r), h * 0.57, body, 0, h * 0.43, 0, {b, holes: posts.map((p) => [...p, 0.085])});
  for (const [x, z] of posts) {
    k.add(new THREE.CylinderGeometry(0.14, 0.14, h * 0.94, 24, 1, true), body, x, h * 0.48, z);
    k.ring(0.11, 0.024, body, x, h * 0.985, z, 'y', 24);
  }
  if (label) {
    k.slab(label, 0.01, M.glass, 0, h - 0.004, 0, {b: 0});
    decal(k, w, d, h + 0.011, draw, 0, 0, 300);
  }
}
const outline = (pts, r = 0.07) => {
  // Polygon with every corner rounded
  const s = new THREE.Shape(),
    n = pts.length,
    toward = (a, b, q) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [a[0] + ((b[0] - a[0]) * q) / L, a[1] + ((b[1] - a[1]) * q) / L];
    };
  pts.forEach((p, i) => {
    const A = toward(p, pts[(i + n - 1) % n], r),
      B = toward(p, pts[(i + 1) % n], r);
    i ? s.lineTo(A[0], -A[1]) : s.moveTo(A[0], -A[1]);
    s.quadraticCurveTo(p[0], -p[1], B[0], -B[1]);
  });
  return s;
};

function canivore(k, out) {
  const H = 0.76;
  clearCase(
    k,
    1.56,
    2.16,
    H,
    outline([
      [-0.38, 0.95],
      [-0.38, 0.58],
      [-0.65, 0.58],
      [-0.65, -0.95],
      [0.38, -0.95],
      [0.38, -0.58],
      [0.65, -0.58],
      [0.65, 0.95],
    ]),
    [
      [-0.55, 0.76],
      [0.55, -0.76],
    ],
    (g, T) => {
      T('CANivore', 0, -0.1, 0.27, {w: 800, c: '#a6d42b'});
      T('CTR ELECTRONICS', 0, 0.11, 0.09, {c: '#eef1f2'});
      ['STAT', 'CAN', 'WiFi', 'BT'].forEach((t, i) => T(t, -0.42 + i * 0.25, -0.46, 0.075, {c: '#eef1f2'}));
      ['V+', 'V−', 'H', 'L'].forEach((t, i) =>
        T(t, -0.18 + i * 0.15, 0.86, 0.09, {c: ['#ff8a76', '#eef1f2', '#f2d23c', '#7fd48e'][i], w: 700}),
      );
    },
    0.24,
  );
  pushIn(k, 0, H * 0.46, 1.085, 4, ['z', 1]);
  // USB-C mouth at the other end
  k.ext(rr(0.36, 0.14, 0.065), 0.3, M.steel, 0, H * 0.45, -1.09, {b: 0.01});
  k.ext(rr(0.3, 0.085, 0.04), 0.01, M.hole, 0, H * 0.45, -1.096, {b: 0});
  for (let i = 0; i < 4; i++) {
    const l = led(-0.42 + i * 0.25, H + 0.008, -0.6);
    l.scale.set(0.85, 0.25, 0.85);
    out.leds.push(l);
  }
  k.g.add(...out.leds);
}

function canrange(k, out) {
  const H = 0.71;
  // Square label with a bite out of each side for the screw posts
  const label = new THREE.Shape(),
    A = Math.acos(0.06 / 0.15);
  label.moveTo(-0.49, -0.56);
  label.lineTo(0.49, -0.56).absarc(0.49, -0.49, 0.07, -Math.PI / 2, 0, false);
  label.absarc(0.5, 0, 0.15, -A, A, true);
  label.absarc(0.49, 0.49, 0.07, 0, Math.PI / 2, false).absarc(-0.49, 0.49, 0.07, Math.PI / 2, Math.PI, false);
  label.absarc(-0.5, 0, 0.15, Math.PI - A, Math.PI + A, true).absarc(-0.49, -0.49, 0.07, Math.PI, Math.PI * 1.5, false);
  clearCase(
    k,
    1.36,
    1.36,
    H,
    label,
    [
      [-0.5, 0],
      [0.5, 0],
    ],
    (g, T) => {
      T('CANrange', 0, -0.38, 0.17, {w: 700});
      ['V+', 'V−', 'H', 'L'].forEach((t, i) =>
        T(t, -0.207 + i * 0.138, 0.46, 0.08, {c: ['#ff8a76', '#eef1f2', '#f2d23c', '#7fd48e'][i], w: 700}),
      );
    },
    0.2,
    M.frost,
  );
  // Recessed time-of-flight window with its two gold dies
  k.slab(rr(0.44, 0.34, 0.04), 0.03, M.white, 0, H, 0, {b: 0.01, holes: [[0, 0, 0.34, 0.24, 0.02]]});
  k.slab(rr(0.34, 0.24, 0.02), 0.012, M.hole, 0, H + 0.006, 0, {b: 0});
  for (const x of [-0.075, 0.075]) k.box(0.09, 0.012, 0.11, M.gold, x, H + 0.02, 0, 0);
  pushIn(k, 0, 0.3, 0.685, 4, ['z', 1], -1);
  yLead(k, [0.138, 0.37, 0.7], [0.5, 0.2, 1.05], 0.138);
  for (const x of [-0.18, 0.18]) {
    const l = led(x, H + 0.01, -0.24);
    l.scale.set(0.8, 0.3, 0.8);
    out.leds.push(l);
  }
  k.g.add(...out.leds);
}

// Long clear box: robot side on the left, sensor side on the right, six terminals each
function candi(k, out) {
  const H = 0.74;
  clearCase(
    k,
    2.26,
    1.06,
    H,
    outline(
      [
        [-1.08, -0.45],
        [-0.07, -0.45],
        [-0.07, -0.34],
        [0.07, -0.34],
        [0.07, -0.45],
        [1.08, -0.45],
        [1.08, 0.45],
        [0.07, 0.45],
        [0.07, 0.34],
        [-0.07, 0.34],
        [-0.07, 0.45],
        [-1.08, 0.45],
      ],
      0.035,
    ),
    [
      [-0.51, 0],
      [0.51, 0],
    ],
    (g, T) => {
      ['V+(R)', 'CANL(G)', 'CANH(Y)', 'CANL(G)', 'CANH(Y)', 'V−(B)'].forEach((t, i) =>
        T(t, -1.05, -0.345 + i * 0.138, 0.085, {a: 'left', c: '#fff', w: 700}),
      );
      ['V+OUT', '5VOUT', 'S1IN', 'S2IN', 'V−OUT', 'V−OUT'].forEach((t, i) =>
        T(t, 1.05, -0.345 + i * 0.138, 0.085, {a: 'right', c: '#fff', w: 700}),
      );
      T('CANdi', 0, 0.2, 0.17, {w: 800, c: '#fff'});
    },
    0.12,
  );
  pushIn(k, -1.135, H * 0.5, 0, 6, ['x', -1]);
  pushIn(k, 1.135, H * 0.5, 0, 6, ['x', 1]);
  for (const z of [-0.39, 0.39]) {
    const l = led(0, H + 0.004, z);
    l.scale.set(0.9, 0.35, 0.9);
    out.leds.push(l);
  }
  k.g.add(...out.leds);
}

// Black base plate with slotted ends, frosted cover, eight pixels underneath
function candle(k, out) {
  const y = 0.2;
  for (const x of [-1.12, 1.12]) k.box(0.26, y, 0.5, M.abs2, x, y / 2, 0, 0.03);
  k.slab(
    outline(
      [
        [-1.35, -0.5],
        [1.35, -0.5],
        [1.35, -0.1],
        [1.17, -0.1],
        [1.17, 0.1],
        [1.35, 0.1],
        [1.35, 0.5],
        [-1.35, 0.5],
        [-1.35, 0.1],
        [-1.17, 0.1],
        [-1.17, -0.1],
        [-1.35, -0.1],
      ],
      0.05,
    ),
    0.12,
    M.abs,
    0,
    y,
    0,
    {b: 0.015},
  );
  k.box(1.96, 0.05, 0.84, M.pcbK, 0, y + 0.15, 0, 0.01);
  out.pix = [];
  for (let i = 0; i < 8; i++) {
    const l = led(-0.66 + (i % 4) * 0.44, y + 0.2, i < 4 ? -0.2 : 0.2, true);
    l.scale.set(2.2, 1.6, 3.4);
    out.pix.push(l);
    k.g.add(l);
  }
  k.slab(rr(2.14, 1.0, 0.07), 0.34, M.frost, 0, y + 0.12, 0, {b: 0.035});
  decal(k, 2, 0.9, y + 0.465, (g, T) => T('CANdle', 0, 0.39, 0.09, {w: 800, c: '#2a2d32'}));
  // Eight wires drop through the base in two groups of four
  const run = (m, x, z, to) =>
    k.tube([[x, y + 0.06, z], [x, y - 0.06, z], [x + (to[0] - x) * 0.4, 0.09, z + (to[2] - z) * 0.4], to], 0.036, m, 14);
  [
    [M.red, -0.3, -0.37],
    [M.chip, -0.15, -0.23],
  ].forEach(([m, z, q]) => run(m, -0.85, z, [-1.5, 0.09, q]));
  [
    [M.yellow, 0.3, 0.23],
    [M.green, 0.15, 0.37],
  ].forEach(([m, z, q]) => run(m, -0.85, z, [-1.5, 0.09, q]));
  [
    [M.red, -0.15, -0.13],
    [M.chip, 0.15, 0],
    [M.white, 0.3, 0.13],
  ].forEach(([m, z, q]) => run(m, 0.85, z, [1.5, 0.09, q]));
  k.box(0.2, 0.13, 0.34, M.rubber, -1.46, 0.09, -0.3, 0.04);
  k.box(0.2, 0.13, 0.34, M.rubber, -1.46, 0.09, 0.3, 0.04);
  k.box(0.2, 0.13, 0.42, M.rubber, 1.46, 0.09, 0, 0.04);
  yLead(k, [-1.3, 0.12, 0.3, -1], [-0.95, 0.1, 0.8], 0.1);
  const l = led(0.98, y + 0.47, -0.4);
  l.scale.set(0.7, 0.3, 0.7);
  out.leds.push(l);
  k.g.add(l);
}

// The breaker that belongs in the panel's 40 A slots: longer body, blades set at an angle
export function bigBreaker(k, amps) {
  const c = {20: '#c9a516', 30: '#3f8d4c'}[amps];
  k.ext(
    [
      [-0.57, 0.3],
      [-0.42, 0.12],
      [-0.36, 0.12],
      [-0.36, 0.02],
      [0.36, 0.02],
      [0.36, 0.12],
      [0.42, 0.12],
      [0.57, 0.3],
      [0.57, 0.72],
      [-0.57, 0.72],
    ],
    0.35,
    M.satin,
    0,
    0,
    -0.175,
    {b: 0.012},
  );
  for (const s of [-1, 1]) {
    k.box(0.2, 0.62, 0.034, M.copper, s * 0.45, -0.1, 0, 0.005, 0, 0.7);
    k.cyl(0.075, 0.012, M.hole, s * 0.45, 0.72, 0, 'y', 0.075, 18);
    k.box(0.11, 0.014, 0.022, M.copper, s * 0.45, 0.722, 0, 0, 0, 0.7);
  }
  decal(
    k,
    1.1,
    0.34,
    0.727,
    (g, T) => {
      if (c) patch(g, c, -0.34, -0.15, 0.3, 0.3, 0.02);
      T('' + amps, -0.19, -0.06, 0.15, {c: '#fff', w: 700});
      T('AMP', -0.19, 0.08, 0.1, {c: '#fff', w: 700});
      T('AUTO', 0.17, -0.05, 0.075, {c: '#fff', w: 600});
      T('RESET', 0.17, 0.05, 0.075, {c: '#fff', w: 600});
    },
    0,
    0,
    400,
  );
}

export const CTRE = {pdp, pdp2, vrm, canivore, canrange, candi, candle};
