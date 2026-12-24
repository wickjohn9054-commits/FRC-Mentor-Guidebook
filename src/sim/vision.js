// Cameras, redrawn from the maker's drawing and CAD (Limelight 4) and from product photos (Thriftiest Cam, ThriftyCam)
import * as THREE from 'three';
import {M, rr, print, led, weid, rj45} from './kit.js';

const HALF = Math.PI / 2,
  mm = 1 / 25.4;

// Bottom of the camera sits this far above the mounting surface, so the Ethernet plug underneath has room
export const LL_Y = 1.5;

function limelight(k, out) {
  const W = 80.11 * mm,
    H = 48.11 * mm,
    cy = LL_Y + H / 2,
    F = 0.5,
    back = F - 26 * mm,
    fin = F + 5 * mm;
  const holes = [-36, 36].flatMap((x) => [-20, 20].map((y) => [x * mm, y * mm, 2.555 * mm]));
  // Two machined halves with a fine seam
  k.ext(rr(W, H, 0.17), 13 * mm - 0.008, M.anod, 0, cy, F - 13 * mm + 0.008, {b: 0.018, holes});
  k.ext(rr(W, H, 0.17), 13 * mm - 0.008, M.anod, 0, cy, back, {b: 0.018, holes: holes.map((h) => [...h])});
  k.ext(rr(W - 0.03, H - 0.03, 0.16), 0.03, M.hole, 0, cy, F - 13 * mm - 0.015, {b: 0});
  for (const [x, y, r] of holes) k.cyl(r, 0.01, M.hole, x, cy + y, F - 0.2, 'z', r, 20);
  // Finned heatsink. Slots run to the top edge, broken up around the lens and the light window
  const slots = [],
    bw = 59.54 * mm,
    x0 = -24.1,
    top = H / 2 + 0.05,
    slot = (x, y1, y2) => slots.push([x * mm, (y1 + y2) / 2, 0.113, y2 - y1, 0.055]);
  for (let i = 0; i < 12; i++) {
    const x = x0 + i * 4.36;
    if (i === 1 || i === 2) {
      slot(x, 17.9 * mm, top);
      slot(x, -14 * mm, 0);
    } else if (i > 3 && i < 8) {
      slot(x, (i === 4 || i === 7 ? 16.4 : 18.4) * mm, top);
      slot(x, -14 * mm, (i === 4 || i === 7 ? 1.6 : -0.3) * mm);
    } else slot(x, -14 * mm, top);
  }
  const hs = [
    [-bw / 2, H / 2],
    [-bw / 2, -H / 2 + 0.13],
    [-bw / 2 + 0.13, -H / 2],
    [bw / 2 - 0.13, -H / 2],
    [bw / 2, -H / 2 + 0.13],
    [bw / 2, H / 2],
  ];
  // Open slots at the top edge come from cutting the outline, not from holes
  const comb = [[-bw / 2, H / 2]];
  for (const [x, y, w, h] of slots)
    if (y + h / 2 > H / 2) {
      const l = y - h / 2 + w / 2;
      comb.push([x - w / 2, H / 2], [x - w / 2, l]);
      for (let a = 1; a < 6; a++) comb.push([x - (Math.cos((a / 6) * Math.PI) * w) / 2, l - (Math.sin((a / 6) * Math.PI) * w) / 2]);
      comb.push([x + w / 2, l], [x + w / 2, H / 2]);
    }
  k.ext([...comb, ...[...hs].reverse().slice(0, 5)], 5 * mm, M.anod, 0, cy, F - 0.005, {
    b: 0.022,
    seg: 14,
    holes: [...slots.filter(([, y, , h]) => y + h / 2 <= H / 2), [-17.6 * mm, 8.9 * mm, 0.19, 0.615, 0.09], [0, 8.9 * mm, 0.27]],
  });
  k.ext(rr(bw - 0.1, H - 0.08, 0.05), 0.012, M.chip, 0, cy, F + 0.004, {b: 0});
  // Lens, light window and status light
  const ly = cy + 8.9 * mm;
  k.lathe(
    [
      [0.283, 0],
      [0.283, fin + 1.61 * mm - F],
      [0.215, fin + 1.61 * mm - F],
      [0.17, 0.12],
      [0, 0.12],
    ],
    M.satin,
    0,
    ly,
    F,
    'z',
    44,
  );
  k.add(new THREE.SphereGeometry(0.2, 28, 10, 0, Math.PI * 2, 0, 1.0).rotateX(HALF).scale(1, 1, 0.45), M.lens, 0, ly, F + 0.115);
  k.ext(rr(0.18, 0.6, 0.085), 0.12, M.white, -17.6 * mm, ly, F + 0.03, {b: 0.01});
  const l = led(-27.6 * mm, ly, fin + 0.004);
  l.scale.set(1.05, 1.05, 0.2);
  out.leds.push(l);
  k.g.add(l);
  const m = print(W, H, (g, T) => {
    [...'LIMELIGHT'].forEach((c, i) => T(c, (-25 + i * 6.25) * mm, 18 * mm, 0.225, {w: 500, c: '#e8ebee'}));
  });
  m.position.set(0, cy, fin + 0.002);
  const pm = print(0.3, 0.4, (g, T) => {
    T('+', 0, -0.075, 0.17, {c: '#e8ebee'});
    T('−', 0, 0.075, 0.17, {c: '#e8ebee'});
  });
  pm.position.set(36 * mm, cy + 11 * mm, F + 0.003);
  k.g.add(m, pm);
  // Ports: Ethernet underneath, power on the side next to the + and - marks, USB-C on top
  const z = F - 9 * mm;
  k.box(0.64, 0.02, 0.55, M.hole, 21.5 * mm, LL_Y - 0.001, z, 0);
  rj45Down(k, 21.5 * mm, LL_Y, z);
  k.box(0.02, 0.32, 0.36, M.hole, W / 2 + 0.001, cy + 11 * mm, F - 11.5 * mm, 0);
  k.box(0.05, 0.31, 0.34, M.grey, W / 2 + 0.01, cy + 11 * mm, F - 11.5 * mm, 0.02);
  for (const s of [-1, 1]) {
    k.box(0.02, 0.09, 0.1, M.orange, W / 2 + 0.037, cy + 11 * mm + s * 0.075, F - 11.5 * mm + 0.1, 0.005);
    k.cyl(0.05, 0.012, M.hole, W / 2 + 0.037, cy + 11 * mm + s * 0.075, F - 11.5 * mm - 0.05, 'x', 0.05, 14);
  }
  k.slab(rr(0.5, 0.29, 0.06), 0.012, M.hole, 13.4 * mm, cy + H / 2 - 0.002, F - 11.5 * mm, {b: 0});
  k.slab(rr(0.35, 0.13, 0.06), 0.02, M.steel, 13.4 * mm, cy + H / 2 - 0.002, F - 11.5 * mm, {b: 0.004});
  k.slab(rr(0.28, 0.06, 0.03), 0.022, M.hole, 13.4 * mm, cy + H / 2, F - 11.5 * mm, {b: 0});
  k.box(0.19, 0.04, 0.05, M.satin, -16.9 * mm, LL_Y - 0.01, F - 12.5 * mm, 0.01);
  // Simple aluminium mount on the two rear M3 points
  k.ext(rr(2.0, LL_Y + 1.35, 0.12, 0, (LL_Y + 1.35) / 2), 0.1, M.alu, 0, 0.02, back - 0.12, {holes: [[0, 0.95, 1.2, 0.9, 0.16]]});
  k.box(2.0, 0.1, 1.0, M.alu, 0, 0.05, back - 0.55, 0.02);
  k.box(3.1, 0.34, 0.1, M.alu, 0, cy, back - 0.07, 0.03);
  for (const s of [-1, 1]) {
    k.screw(s * 36 * mm, cy, back - 0.14, 0.1, 'z');
    k.screw(s * 0.72, 0.12, back - 0.7, 0.13);
  }
}
// Ethernet jack facing down
function rj45Down(k, x, y, z) {
  k.box(0.6, 0.03, 0.5, M.steel, x, y, z, 0.01);
  k.box(0.46, 0.034, 0.32, M.hole, x, y - 0.002, z, 0);
  for (let i = 0; i < 8; i++) k.box(0.025, 0.04, 0.1, M.gold, x - 0.16 + i * 0.046, y - 0.003, z + 0.13, 0);
}

function thrifty(k, out) {
  const S = 1.668,
    cy = S / 2 + 0.02,
    F = 0.22,
    ears = [
      [-1, -0.1],
      [1, -0.1],
    ];
  // Machined case: square body in two halves, with a tapped ear flaring out of each side of the back half
  k.ext(rr(S, S, 0.12), 0.34, M.satin, 0, cy, F - 0.61, {b: 0.02});
  k.ext(rr(S, S, 0.12), 0.27, M.satin, 0, cy, F - 0.27, {b: 0.025});
  for (const [x, y] of ears) {
    const s = Math.sign(x),
      a = [];
    for (let i = 0; i <= 14; i++) a.push([s * (0.82 + 0.18 * (i / 14) ** 2), y - 0.42 + 0.22 * (1 - (1 - i / 14) ** 2)]);
    for (let i = 1; i < 40; i++)
      a.push([x + s * Math.cos(-HALF + (i / 40) * Math.PI) * 0.2, y + Math.sin(-HALF + (i / 40) * Math.PI) * 0.2]);
    for (let i = 14; i >= 0; i--) a.push([s * (0.82 + 0.18 * (i / 14) ** 2), y + 0.42 - 0.22 * (1 - (1 - i / 14) ** 2)]);
    k.ext(s < 0 ? a.reverse() : a, 0.34, M.satin, 0, cy, F - 0.61, {b: 0.018, holes: [[x, y, 0.08]]});
  }
  for (const [x, y] of ears) {
    k.cyl(0.165, 0.1, M.gear, x, cy + y, F - 0.22, 'z', 0.12, 24);
    k.cyl(0.07, 0.012, M.hole, x, cy + y, F - 0.168, 'z', 0.07, 6);
  }
  for (const [x, y] of [
    [-0.575, 0.575],
    [0.575, 0.575],
    [0.575, -0.575],
    [-0.575, -0.575],
  ]) {
    k.cyl(0.085, 0.03, M.gear, x, cy + y, F + 0.012, 'z', 0.07, 20);
    k.box(0.1, 0.022, 0.012, M.hole, x, cy + y, F + 0.026, 0);
    k.box(0.022, 0.1, 0.012, M.hole, x, cy + y, F + 0.026, 0);
  }
  // M12 lens with its ribbed lock ring
  k.lathe(
    [
      [0.25, 0],
      [0.25, 0.14],
      [0.225, 0.15],
      [0.225, 0.24],
      [0.315, 0.25],
      [0.315, 0.855],
      [0.295, 0.87],
      [0.27, 0.87],
      [0.2, 0.74],
      [0, 0.72],
    ],
    M.satin,
    0,
    cy,
    F,
    'z',
    44,
  );
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    k.box(0.03, 0.035, 0.12, M.abs2, Math.cos(a) * 0.25, cy + Math.sin(a) * 0.25, F + 0.07, 0.008, 0, 0, a);
  }
  k.ring(0.272, 0.01, M.nickel, 0, cy, F + 0.862, 'z', 40);
  k.add(new THREE.SphereGeometry(0.2, 28, 10, 0, Math.PI * 2, 0, 1.0).rotateX(HALF).scale(1, 1, 0.4), M.lens, 0, cy, F + 0.72);
  // Back: locking USB-C and a small window
  const B = F - 0.615,
    u = cy - 0.48;
  k.ext(rr(0.4, 0.17, 0.08), 0.02, M.hole, 0, u, B - 0.004, {b: 0});
  k.ext(rr(0.35, 0.13, 0.062), 0.03, M.steel, 0, u, B - 0.012, {b: 0.004});
  k.ext(rr(0.28, 0.06, 0.03), 0.034, M.hole, 0, u, B - 0.014, {b: 0});
  for (const s of [-1, 1]) k.cyl(0.045, 0.012, M.hole, s * 0.295, u, B - 0.002, 'z', 0.045, 14);
  k.ext(rr(0.15, 0.34, 0.07), 0.012, M.hole, -0.55, u + 0.1, B - 0.004, {b: 0});
  k.box(0.09, 0.2, 0.02, M.nickel, -0.55, u + 0.1, B, 0.005);
  const l = led(-0.55, u + 0.1, B - 0.012);
  l.scale.set(0.5, 0.5, 0.3);
  out.leds.push(l);
  k.g.add(l);
}

// Moulded case: a chamfered plate with four 10-32 holes on 1.75 × 1 in, rising to an oval hood around the lens
function thriftiest(k) {
  const cy = 2.5,
    W = 2.125,
    H = 1.625,
    c = 0.24,
    plate = (g) => {
      const w = W / 2 - g,
        h = H / 2 - g,
        q = c - g * 0.4;
      return [
        [w - q, -h],
        [w, -h + q],
        [w, h - q],
        [w - q, h],
        [-w + q, h],
        [-w, h - q],
        [-w, -h + q],
        [-w + q, -h],
      ];
    },
    H4 = [
      [0.875, 0.5],
      [-0.875, 0.5],
      [-0.875, -0.5],
      [0.875, -0.5],
    ],
    holes = () => H4.map(([x, y]) => [x, y, 0.1]);
  k.ext(plate(0), 0.115, M.jet, 0, cy, 0, {b: 0.02, holes: holes()});
  k.ext(plate(0.012), 0.02, M.hole, 0, cy, 0.112, {b: 0, holes: holes()});
  k.ext(plate(0), 0.267, M.jet, 0, cy, 0.128, {b: 0.022, holes: holes()});
  // Hood: rings of points from the plate up to an oval, with a round pocket cut in at each screw
  const N = 144,
    L = 16,
    z0 = 0.39,
    z1 = 1,
    oval = (a, w, r) => {
      // Distance to a stadium outline along angle a
      const x = Math.abs(Math.cos(a)),
        y = Math.abs(Math.sin(a)),
        flat = r / Math.max(y, 1e-6);
      if (flat * x <= w) return flat;
      const b = w * x;
      return b + Math.sqrt(Math.max(0, b * b - w * w + r * r));
    },
    box = (a, w, h, p = 9) => (Math.abs(Math.cos(a) / w) ** p + Math.abs(Math.sin(a) / h) ** p) ** (-1 / p),
    pos = [],
    idx = [];
  for (let j = 0; j <= L; j++) {
    const t = j / L,
      e = t < 0.94 ? t * 0.985 : 0.926 + ((t - 0.94) / 0.06) * 0.074,
      round = t > 0.9 ? 0.05 * (1 - Math.sqrt(1 - ((t - 0.9) / 0.1) ** 2)) : 0,
      rs = 0.235 + t * 0.12;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2,
        u = Math.cos(a),
        q = Math.sin(a);
      let r = box(a, W / 2 - 0.05, H / 2 - 0.05) * (1 - t) + (oval(a, 0.2125, 0.4275) - round) * t;
      for (const [x, y] of H4) {
        const m = u * x + q * y,
          d = m * m - (x * x + y * y - rs * rs);
        if (m > 0 && d > 0) r = Math.min(r, m - Math.sqrt(d));
      }
      pos.push(u * r, q * r, z0 + (z1 - z0) * e);
    }
  }
  for (let j = 0; j < L; j++)
    for (let i = 0; i < N; i++) {
      const a = j * N + i,
        b = j * N + ((i + 1) % N);
      idx.push(a, b, a + N, b, b + N, a + N);
    }
  const hood = new THREE.BufferGeometry();
  hood.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hood.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(
      pos.flatMap((_, i) => (i % 3 ? [] : [pos[i], pos[i + 1]])),
      2,
    ),
  );
  hood.setIndex(idx);
  hood.computeVertexNormals();
  k.add(hood, M.jet, 0, cy, 0);
  // Rim, dark well and the M12 lens sitting below the rim
  k.ext(rr(1.2, 0.775, 0.387), 0.02, M.jet, 0, cy, z1 - 0.012, {b: 0.008, holes: [[0, 0, 1.13, 0.705, 0.352]]});
  const well = rr(1.14, 0.715, 0.357).getPoints(20),
    wp = [];
  well.forEach((p, i) => {
    const q = well[(i + 1) % well.length];
    wp.push(
      p.x,
      p.y,
      z1,
      q.x,
      q.y,
      z1,
      p.x * 0.96,
      p.y * 0.96,
      0.38,
      q.x,
      q.y,
      z1,
      q.x * 0.96,
      q.y * 0.96,
      0.38,
      p.x * 0.96,
      p.y * 0.96,
      0.38,
    );
  });
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  wall.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((wp.length / 3) * 2).fill(0), 2));
  wall.computeVertexNormals();
  k.add(wall, M.blade, 0, cy, 0);
  k.ext(rr(1.12, 0.7, 0.349), 0.02, M.jet, 0, cy, 0.37, {b: 0});
  k.lathe(
    [
      [0.3175, 0],
      [0.3175, 0.12],
      [0.275, 0.13],
      [0.275, 0.45],
      [0.255, 0.475],
      [0.235, 0.475],
      [0.235, 0.45],
      [0.21, 0.45],
      [0.21, 0.425],
      [0.18, 0.425],
    ],
    M.satin,
    0,
    cy,
    0.39,
    'z',
    48,
  );
  k.add(new THREE.SphereGeometry(0.2, 28, 10, 0, Math.PI * 2, 0, 1.15).rotateX(HALF).scale(1, 1, 0.35), M.violet, 0, cy, 0.74);
  // Locking USB-C on the lower edge, between its two screw holes
  const e = cy - H / 2;
  k.slab(rr(0.42, 0.15, 0.07), 0.012, M.hole, 0, e - 0.006, 0.175, {b: 0});
  k.slab(rr(0.35, 0.1, 0.048), 0.02, M.steel, 0, e - 0.008, 0.175, {b: 0.004});
  k.slab(rr(0.29, 0.055, 0.026), 0.022, M.hole, 0, e - 0.011, 0.175, {b: 0});
  for (const s of [-1, 1]) k.cyl(0.043, 0.012, M.hole, s * 0.295, e - 0.002, 0.175, 'y', 0.043, 16);
  // Name on the lower slope, with the joke spelling
  const slope = Math.atan2(0.605, 0.335),
    lab = print(
      1.2,
      0.34,
      (g, T) => {
        T('Thrifty Cam', 0, 0.045, 0.155, {w: 600, c: '#eef0f2'});
        T('×', -0.005, 0.055, 0.12, {w: 700, c: '#35c04a'});
        T('iest', 0.03, -0.08, 0.13, {w: 700, c: '#35c04a'});
      },
      260,
    );
  lab.position.set(0, cy - 0.629, 0.649);
  lab.rotation.x = slope;
  k.g.add(lab);
  // Aluminium angle: the camera bolts to it, and the plug has room underneath
  k.ext(rr(2.3, 3.33, 0.14, 0, 1.665), 0.1, M.alu, 0, 0.02, -0.11, {
    b: 0.015,
    holes: [[0, 0.88, 1.3, 1.1, 0.16], ...H4.map(([x, y]) => [x, cy - 0.02 + y, 0.1])],
  });
  k.box(2.3, 0.1, 1.0, M.alu, 0, 0.05, -0.55, 0.02);
  for (const [x, y] of H4) {
    k.cyl(0.165, 0.1, M.chip, x, cy + y, 0.445, 'z', 0.15, 24);
    k.cyl(0.075, 0.012, M.hole, x, cy + y, 0.497, 'z', 0.075, 6);
  }
  for (const s of [-1, 1]) k.screw(s * 0.75, 0.12, -0.62, 0.13);
}

export const VISION = {limelight, thriftiest, thrifty};
