// Swerve modules, redrawn from the maker's layout drawings (MK4n, MK5i, MK5n), the MK4i CAD, the MK4n assembly
// guide and product photos. Sizes, hole spacing, heights and shaft positions follow those drawings. MK5 gears are
// hidden inside its housing in every published picture, so that gear train is simplified.
import * as THREE from 'three';
import {Kit, materials, print} from './kit.js';
import {CORNER, MODULES, modulePlan} from './data.js';

const TAU = Math.PI * 2,
  HALF = Math.PI / 2;

// Outline drawings use inches from the outer corner of the robot: [across, back]. place() puts a finished Kit in
// one of the four corners, mirrored where the real part comes in a mirrored version.
function place(k, sx, sz) {
  const g = k.done(),
    flip = sx * sz < 0;
  for (const m of g.children) {
    const p = m.geometry.attributes.position,
      n = m.geometry.attributes.normal,
      u = m.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, sx * (CORNER - p.getX(i)), p.getY(i), sz * (CORNER - p.getZ(i)));
      n.setXYZ(i, -sx * n.getX(i), n.getY(i), -sz * n.getZ(i));
    }
    if (flip)
      for (let i = 0; i < p.count; i += 3)
        for (const a of [p, n, u])
          for (let c = 0; c < a.itemSize; c++) {
            const t = a.getComponent(i + 1, c);
            a.setComponent(i + 1, c, a.getComponent(i + 2, c));
            a.setComponent(i + 2, c, t);
          }
    m.geometry.computeBoundingSphere();
  }
  return g;
}

// Tight outline around a set of circles [x, z, r], which is how these plates and housings are drawn
function hull(circles, n = 64) {
  const all = [];
  for (const [x, z, r] of circles)
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU;
      all.push({cx: x, cz: z, r, c: Math.cos(a), s: Math.sin(a), x: x + Math.cos(a) * r, z: z + Math.sin(a) * r});
    }
  all.sort((a, b) => a.x - b.x || a.z - b.z);
  const turn = (o, a, b) => (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x),
    half = (list) => {
      const h = [];
      for (const p of list) {
        while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop();
        h.push(p);
      }
      h.pop();
      return h;
    };
  return [...half(all), ...half([...all].reverse())];
}
const inset = (h, d) => h.map((p) => [p.cx + p.c * (p.r - d), p.cz + p.s * (p.r - d)]);

// Flat sheet from an outline. holes are [x, z, r]; cuts are outlines of windows. y is the underside
function sheet(k, mat, y, t, outline, {holes = [], cuts = [], b = 0.02} = {}) {
  const path = (pts) => {
    const q = new THREE.Path();
    pts.forEach(([x, z], i) => (i ? q.lineTo(x, -z) : q.moveTo(x, -z)));
    q.closePath();
    return q;
  };
  k.ext(
    outline.map(([x, z]) => [x, -z]),
    t,
    mat,
    0,
    y,
    0,
    {
      b,
      seg: 20,
      rx: -HALF,
      holes: [...holes.map(([x, z, r]) => new THREE.Path().absarc(x, -z, r, 0, TAU, true)), ...cuts.map(path)],
    },
  );
}
// Wall or chamfer between two matching outlines at two heights
function skin(k, mat, h, d0, y0, d1, y1) {
  const a = inset(h, d0),
    b = inset(h, d1),
    pos = [],
    nor = [],
    uv = [],
    l = Math.hypot(y1 - y0, d1 - d0),
    up = (d1 - d0) / l,
    out = (y1 - y0) / l,
    n = h.length;
  let run = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n,
      w = Math.hypot(a[j][0] - a[i][0], a[j][1] - a[i][1]),
      v = [
        [a[i], y0, h[i], run],
        [a[j], y0, h[j], run + w],
        [b[j], y1, h[j], run + w],
        [b[i], y1, h[i], run],
      ];
    for (const q of [0, 2, 1, 0, 3, 2]) {
      const [p, y, e, r] = v[q];
      pos.push(p[0], y, p[1]);
      nor.push(e.c * out, up, e.s * out);
      uv.push(r / 4, y / 4);
    }
    run += w;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  k.add(g, mat);
}

// 20 DP spur gear: toothed rim, thin web and a hub, like the black steel gears in these modules
export function gearGeo(r, t, teeth, bore = 0.19) {
  const s = new THREE.Shape(),
    h = Math.min(0.1, (r * 2.2) / teeth);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU,
      w = TAU / teeth;
    for (const [k, q] of [
      [-0.5, -1.15],
      [-0.27, -1.15],
      [-0.13, 0.9],
      [0.13, 0.9],
      [0.27, -1.15],
    ]) {
      const x = Math.cos(a + k * w) * (r + q * h),
        y = Math.sin(a + k * w) * (r + q * h);
      i || k > -0.5 ? s.lineTo(x, y) : s.moveTo(x, y);
    }
  }
  s.closePath();
  s.holes.push(new THREE.Path().absarc(0, 0, bore, 0, TAU, true));
  return new THREE.ExtrudeGeometry(s, {
    depth: t - 0.02,
    bevelEnabled: true,
    bevelSize: 0.01,
    bevelOffset: -0.01,
    bevelThickness: 0.01,
    bevelSegments: 1,
    curveSegments: 20,
  }).translate(0, 0, -t / 2 + 0.01);
}
function spur(k, x, y, z, teeth, t, mat) {
  const r = teeth / 40,
    big = r > 0.6;
  teeth = Math.round(teeth);
  k.add(gearGeo(r, t, teeth, big ? r - 0.24 : Math.min(0.17, r - 0.09)), mat, x, y, z, HALF);
  if (!big) return;
  k.cyl(r - 0.2, t * 0.45, mat, x, y, z, 'y', r - 0.2, 40);
  k.cyl(0.34, t, mat, x, y, z, 'y', 0.34, 28);
  k.cyl(0.19, t + 0.06, k.M.steel, x, y, z, 'y', 0.19, 6);
}
// Black socket-head cap screw, head down on a surface at y
function cap(k, x, y, z, r = 0.155, h = 0.12) {
  k.cyl(r, h, k.M.gear, x, y + h / 2, z, 'y', r * 0.96, 20);
  k.cyl(r * 0.5, 0.01, k.M.hole, x, y + h + 0.002, z, 'y', r * 0.5, 6);
}
const post = (k, x, y, z, h, r = 0.19) => k.cyl(r, h, k.M.bright, x, y + h / 2, z, 'y', r, 24);
const kit = (M) => Object.assign(new Kit(), {M});

// Billet or moulded wheel, 4 in across the tread
function wheel(M, spec) {
  const k = kit(M),
    W = spec.tread,
    h = W / 2,
    grip = spec.blue ? M.tread : M.rubber;
  k.lathe(
    [
      [1.8, -h],
      [1.9, -h],
      [1.9, h],
      [1.8, h],
    ],
    grip,
    0,
    0,
    0,
    'x',
    64,
  );
  // Rows of moulded lugs, staggered
  const rows = Math.round(W / 0.19),
    n = 54,
    lug = new THREE.CylinderGeometry(0.035, 0.075, 0.13, 4, 1);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) / 2) / n) * TAU;
      k.add(lug, grip, -h + ((j + 0.5) * W) / rows, Math.cos(a) * 1.935, Math.sin(a) * 1.935, a);
    }
  // Machined rim, open on both sides
  const rim = W > 2 ? 1.62 : 1.5;
  k.lathe(
    [
      [rim, -h + 0.02],
      [1.78, -h - 0.02],
      [1.81, -h + 0.02],
      [1.81, h - 0.02],
      [1.78, h + 0.02],
      [rim, h - 0.02],
    ],
    M.bright,
    0,
    0,
    0,
    'x',
    64,
  );
  k.lathe(
    [
      [rim, h - 0.02],
      [rim, -h + 0.02],
    ],
    M.bright,
    0,
    0,
    0,
    'x',
    64,
  );
  // Web with six windows between the spokes
  const web = new THREE.Shape().absarc(0, 0, rim + 0.02, 0, TAU, false),
    kidney = (a0, a1, r0, r1) => {
      const p = new THREE.Path();
      p.absarc(0, 0, r1, a0, a1, false);
      p.absarc(0, 0, r0, a1 - 0.06, a0 + 0.06, true);
      p.closePath();
      return p;
    };
  const cuts = [];
  for (let i = 0; i < 6; i++) cuts.push(kidney((i / 6) * TAU + 0.16, ((i + 1) / 6) * TAU - 0.16, 0.86, rim - 0.12));
  k.ext(web, 0.3, M.bright, spec.five ? 0.02 : -0.3, 0, 0, {ry: HALF, b: 0.04, seg: 40, holes: cuts});
  k.lathe(
    [
      [0.2, -h + 0.05],
      [0.42, -h + 0.05],
      [0.5, -h + 0.25],
      [0.62, h - 0.4],
      [0.2, h - 0.4],
    ],
    M.bright,
    0,
    0,
    0,
    'x',
    40,
  );
  // 45-tooth bevel ring gear, screwed to the web
  const x = spec.five ? h - 0.42 : 0.42,
    t = 45;
  k.lathe(
    [
      [0.62, x - 0.2],
      [1.34, x - 0.2],
      [1.34, x - 0.08],
      [0.74, x + 0.2],
      [0.62, x + 0.2],
    ],
    M.gear,
    0,
    0,
    0,
    'x',
    48,
  );
  const tooth = new THREE.BoxGeometry(0.11, 0.62, 0.058).rotateZ(0.43).translate(x + 0.1, 1.05, 0);
  for (let i = 0; i < t; i++) k.add(tooth, M.gear, 0, 0, 0, (i / t) * TAU);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * TAU + HALF / 3;
    k.cyl(0.13, 0.1, M.gear, spec.five ? -0.02 : -0.34, Math.cos(a) * 0.72, Math.sin(a) * 0.72, 'x', 0.13, 14);
    k.cyl(0.06, 0.02, M.hole, spec.five ? -0.075 : -0.395, Math.cos(a) * 0.72, Math.sin(a) * 0.72, 'x', 0.06, 6);
  }
  // Bearing and shoulder bolt
  k.cyl(0.4, 0.05, M.steel, -h + 0.06, 0, 0, 'x', 0.4, 28);
  return k.done();
}

// Shaft and screw positions, all measured on the drawings: [across, back] from the outer corner
const LAY = {
  mk4i: {
    leg: [6.69, 6.69],
    main: [[6.69, 1], [5.6, 1.02], [4.98, 1.7], [4.95, 3.1], [5.22, 4.72], [5.22, 5.05], [5.05, 5.22], [4.72, 5.22], [3.1, 4.95], [1.7, 4.98], [1.02, 5.6], [1, 6.69]], // prettier-ignore
    top: [[2.62, 2.62, 1.6], [6.25, 2.23, 1.21], [2.23, 6.25, 1.21]], // prettier-ignore
    posts: [[4.5, 1.29], [1.29, 4.5], [4.9, 4.9]], // prettier-ignore
    idler: [5.04, 3.28],
    shaft: [3.06, 4.88],
    bolts: [0.5, 1.5, 4.5, 5.5, 6.5],
    ribs: [
      [[5.04, 3.28], [4.9, 4.9]], [[5.04, 3.28], [4.5, 1.29]], [[5.04, 3.28], [3.2, 2.85]], [[5.04, 3.28], [5.75, 2.75]],
      [[5.04, 3.28], [6.6, 3.25]], [[3.06, 4.88], [4.9, 4.9]], [[3.06, 4.88], [1.29, 4.5]], [[3.06, 4.88], [2.85, 3.2]],
      [[3.06, 4.88], [2.75, 5.75]], [[3.06, 4.88], [3.25, 6.6]], [[2.62, 2.62], [1.5, 1.5]],
    ], // prettier-ignore
    hubs: [[5.04, 3.28], [3.06, 4.88]], // prettier-ignore
    print: 'HTD  320-5M',
  },
  mk4n: {
    leg: [6.69, 6.6],
    main: [[6.69, 1], [5.55, 1.02], [5.02, 1.5], [5, 4.35], [4.75, 4.62], [3.7, 4.78], [2.75, 5.1], [2.35, 5.8], [2.05, 6.35], [1.6, 6.6]], // prettier-ignore
    top: [[2.62, 2.62, 1.6], [4.72, 1.28, 0.27], [3.8, 6.02, 1.2], [2.18, 7.78, 1.2]], // prettier-ignore
    posts: [[4.74, 1.25], [4.72, 4.5], [1.25, 4.2]], // prettier-ignore
    idler: [2.38, 5.1],
    shaft: [1.35, 6.45],
    bolts: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5],
    ribs: [
      [[2.38, 5.1], [4.72, 4.5]], [[2.38, 5.1], [3.02, 3.2]], [[2.38, 5.1], [2.6, 3.1]], [[2.38, 5.1], [1.25, 4.2]],
      [[2.38, 5.1], [1.35, 6.45]], [[2.62, 2.62], [4.74, 1.25]], [[2.62, 2.62], [1.55, 1.6]],
    ], // prettier-ignore
    hubs: [[2.38, 5.1], [1.35, 6.45]], // prettier-ignore
    print: 'HTD  390-5M',
  },
  mk5i: {
    leg: [6.25, 6.25],
    main: [[6.25, 1], [5, 1.02], [4.95, 3], [4.4, 4.0], [4.0, 4.4], [3, 4.95], [1.02, 5], [1, 6.25]], // prettier-ignore
    top: [[2.63, 2.63, 1.6], [2.21, 6.25, 1.2], [6.25, 2.23, 1.2]], // prettier-ignore
    foot: [[2.63, 2.63, 1.6], [2.2, 4.0, 0.9], [4.0, 2.2, 0.9]], // prettier-ignore
    plate: [2.94, 5.05, 1.12, 1.7],
    screws: [[3.05, 5.62], [2.88, 4.5]], // prettier-ignore
    inserts: [[1.63, 4.38], [4.37, 4.38], [4.37, 1.63]], // prettier-ignore
    pockets: [[1.83, 7.17], [3.15, 6.63], [1.29, 5.88], [1.29, 5.12], [4.86, 4.91], [6.62, 3.16], [7.1, 1.84], [6.0, 1.4], [5.12, 1.31]], // prettier-ignore
    vents: [],
    channel: [[3.6, 2.45], [4.3, 2.45], [5.75, 3.9], [5.5, 4.15], [4.15, 2.8], [3.6, 2.8]], // prettier-ignore
    bolts: [0.5, 4.5, 6],
    lug: [0.92, 0.94],
    text: '5i',
  },
  mk5n: {
    leg: [6.25, 6.25],
    main: [[6.25, 1], [5.25, 1.02], [5, 1.3], [5, 4.6], [1.02, 4.95], [1, 6.25]], // prettier-ignore
    top: [[2.62, 2.62, 1.6], [2.17, 6.32, 1.17], [4.43, 5.55, 0.56], [4.7, 1.3, 0.29]], // prettier-ignore
    foot: [[2.62, 2.62, 1.6], [1.4, 4.2, 0.38], [4.6, 4.2, 0.38], [4.7, 1.3, 0.29]], // prettier-ignore
    plate: [2.89, 5.04, 1.3, 1.62],
    screws: [[3.09, 5.52], [2.54, 4.55]], // prettier-ignore
    inserts: [[1.62, 4.12], [4.37, 4.12], [4.37, 1.62]], // prettier-ignore
    pockets: [[2.0, 7.29], [1.2, 6.14], [1.29, 5.12], [4.68, 6.0], [4.72, 5.14], [4.72, 4.49], [4.7, 1.29]], // prettier-ignore
    vents: [[3.17, 6.49], [3.72, 6.25]], // prettier-ignore
    channel: [[3.6, 2.45], [4.66, 2.45], [4.66, 2.78], [3.6, 2.78]], // prettier-ignore
    bolts: [0.5, 4.5, 6],
    lug: [0.92, 0.94],
    text: '5n',
  },
};
// Heights above the bottom of the frame rail. The rails are 2 in tall and the floor is 1.75 in below them
const AXLE = 0.25,
  RAIL = 2,
  DECK = 2.22;

export function buildModule(root, m, reg) {
  const M = materials(),
    spec = MODULES[m.kind] || MODULES.mk5n,
    L = LAY[m.kind] || LAY.mk5n,
    plan = modulePlan(m.kind, m.sm),
    five = spec.tread > 2,
    mod = new THREE.Group(),
    layer = (o = new THREE.Group()) => {
      mod.add(o);
      return o;
    },
    sx = Math.sign(m.at[0]),
    sz = Math.sign(m.at[1]),
    P = (x, z) => [sx * (CORNER - x), sz * (CORNER - z)],
    C = [CORNER - plan.wheel[0], CORNER - plan.wheel[1]],
    drive = [CORNER - plan.drive[0], CORNER - plan.drive[1]],
    steer = [CORNER - plan.steer[0], CORNER - plan.steer[1]],
    spin = [];
  root.add(mod);

  // L-shaped plate under the rails, cut away for the wheel
  const low = kit(M),
    [la, lb] = L.leg,
    arc = [];
  for (let i = 0; i <= 20; i++) {
    const r = 2.24,
      a0 = -Math.asin((C[1] - 1) / r),
      a1 = -HALF - Math.acos((C[1] - 1) / r) - (HALF - 2 * Math.acos((C[1] - 1) / r)),
      a = a0 + ((a1 - a0) * i) / 20;
    arc.push([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]);
  }
  const ell = (inner) => [
    ...[
      [0, 0.32],
      [0.1, 0.1],
      [0.32, 0],
      [la - 0.36, 0],
      [la - 0.1, 0.1],
      [la, 0.36],
      [la, 0.7],
      [la - 0.08, 0.92],
      [la - 0.3, 1],
    ],
    ...inner,
    ...[
      [1, lb - 0.3],
      [0.92, lb - 0.08],
      [0.7, lb],
      [0.36, lb],
      [0.1, lb - 0.1],
      [0, lb - 0.36],
    ],
  ];
  sheet(low, M.alu, -0.31, 0.31, ell(arc));
  // Main plate on top of the rails, with a row of tapped holes every half inch
  const base = kit(M),
    inner = L.main.slice(1, -1),
    row = [];
  for (let s = 0.5; s < Math.max(la, lb); s += 0.5) {
    const gap = five && s > 1.6 && s < 3.9;
    if (s < la - 0.1 && !gap) row.push([s, 0.5]);
    if (s > 0.6 && s < lb - 0.1 && !gap) row.push([0.5, s]);
  }
  const bolts = [];
  for (const s of L.bolts)
    if (s > 0.6) {
      if (s < la - 0.1) bolts.push([s, 0.5]);
      if (s < lb - 0.1) bolts.push([0.5, s]);
    }
  sheet(base, M.alu, RAIL, DECK - RAIL, ell(inner), {
    holes: [...row.map(([x, z]) => [x, z, 0.085]), [...C, 1.72]],
  });
  for (const [x, z] of bolts) {
    if (x > 1.2 && x < 4.2) continue;
    if (z > 1.2 && z < 4.2) continue;
    low.cyl(0.095, 2.75, M.gear, x, 1.02, z, 'y', 0.095, 14);
    low.cyl(0.155, 0.12, M.gear, x, -0.37, z, 'y', 0.155, 18);
    low.cyl(0.05, 0.01, M.hole, x, 2.4, z, 'y', 0.05, 6);
  }
  post(low, 0.5, 0, 0.5, 2, 0.21);
  cap(base, 0.5, DECK, 0.5, 0.14, 0.06);
  // Steering bearing pressed into the main plate
  base.lathe(
    [
      [1.74, RAIL - 0.12],
      [1.98, RAIL - 0.12],
      [1.98, RAIL + 0.14],
      [1.88, RAIL + 0.14],
    ],
    M.steel,
    C[0],
    0,
    C[1],
    'y',
    64,
  );

  // Everything that turns with the wheel
  const g = layer();
  g.position.set(m.at[0], 0, m.at[1]);
  const crown = new THREE.Group(),
    q = kit(M),
    qc = kit(M),
    F = five ? 1.38 : 1.2,
    ft = five ? 0.24 : 0.36;
  qc.ring(1.72, 0.05, M.gear, 0, RAIL - 0.04, 0, 'y', 56);
  // Turned base: a pulley bowl on the MK4 modules, a gear carrier on the MK5
  qc.lathe(
    five
      ? [
          [0.3, 1.84],
          [1.74, 1.84],
          [1.74, 2.3],
          [0.3, 2.3],
        ]
      : [
          [0.3, 2.12],
          [1.5, 2.12],
          [1.62, 1.88],
          [1.74, 1.88],
          [1.74, 2.24],
          [1.86, 2.24],
          [1.86, 2.9],
          [1.82, 2.94],
          [1.7, 2.94],
          [1.64, 2.88],
          [1.6, 2.36],
          [0.3, 2.3],
        ],
    M.alu,
    0,
    0,
    0,
    'y',
    72,
  );
  // Fork plates: a windowed triangle on the open side, a wide block over the bevel gears
  const vee = (w, r) => {
      const f = new THREE.Shape(),
        t = 0.28;
      f.moveTo(w, 1.86);
      f.lineTo(-w, 1.86);
      f.lineTo(-w, 1.5);
      f.absarc(0, AXLE, r, Math.PI + t, TAU - t, false);
      f.lineTo(w, 1.5);
      return f;
    },
    win = (pts, r = 0.1) => {
      const f = new THREE.Path(),
        n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[(i + n - 1) % n],
          b = pts[i],
          c = pts[(i + 1) % n],
          la1 = Math.hypot(a[0] - b[0], a[1] - b[1]),
          lc1 = Math.hypot(c[0] - b[0], c[1] - b[1]),
          p0 = [b[0] + ((a[0] - b[0]) * r) / la1, b[1] + ((a[1] - b[1]) * r) / la1],
          p1 = [b[0] + ((c[0] - b[0]) * r) / lc1, b[1] + ((c[1] - b[1]) * r) / lc1];
        i ? f.lineTo(...p0) : f.moveTo(...p0);
        f.quadraticCurveTo(...b, ...p1);
      }
      f.closePath();
      return f;
    };
  const side = {ry: HALF, b: 0.03, seg: 24};
  if (five) {
    q.ext(vee(1.12, 0.3), ft, M.bright, -F - ft / 2, 0, 0, {
      ...side,
      holes: [
        win([
          [-0.86, 1.6],
          [-0.66, 1.12],
          [-0.26, 1.12],
          [-0.2, 1.6],
        ]),
        win([
          [0.2, 1.6],
          [0.26, 1.12],
          [0.66, 1.12],
          [0.86, 1.6],
        ]),
      ],
    });
    q.box(0.1, 1.05, 0.3, M.bright, -F - 0.12, 0.98, 0, 0.05);
    // Broad rounded block with the pinion window
    const b = new THREE.Shape();
    b.moveTo(1.02, 1.86);
    b.lineTo(-1.02, 1.86);
    b.lineTo(-1.02, 0.3);
    b.quadraticCurveTo(-0.96, -0.5, 0, -0.56);
    b.quadraticCurveTo(0.96, -0.5, 1.02, 0.3);
    q.ext(b, 0.3, M.bright, F - 0.12, 0, 0, {
      ...side,
      b: 0.05,
      holes: [
        win([
          [-0.42, 1.76],
          [-0.42, 1.06],
          [0.42, 1.06],
          [0.42, 1.76],
        ]),
      ],
    });
    for (const s of [-1, 1]) {
      q.box(0.08, 1.9, 0.34, M.bright, F + 0.2, 0.86, s * 0.68, 0.1);
      q.box(0.03, 0.2, 0.3, M.hole, F + 0.245, 0.32, s * 0.56, 0.03);
    }
    q.box(0.08, 1.5, 0.46, M.bright, F + 0.2, 0.32, 0, 0.12);
  } else {
    q.ext(vee(1.1, 0.4), ft, M.bright, -F - ft / 2, 0, 0, {
      ...side,
      holes: [
        win([
          [-0.62, 1.56],
          [-0.24, 0.86],
          [0.24, 0.86],
          [0.62, 1.56],
        ]),
      ],
    });
    q.ext(vee(1.0, 0.42), ft, M.bright, F - ft / 2, 0, 0, {
      ...side,
      holes: [
        win([
          [-0.6, 1.78],
          [-0.6, 1.02],
          [0.6, 1.02],
          [0.6, 1.78],
        ]),
      ],
    });
    for (const s of [-1, 1]) q.cyl(0.13, 0.2, M.gear, -F, 1.62, s * 0.84, 'y', 0.13, 16);
  }
  for (const s of [-1, 1]) {
    const x = s * (F + ft / 2 + (five && s > 0 ? 0.12 : 0.02));
    q.cyl(five ? 0.17 : 0.27, 0.16, M.gear, x, AXLE, 0, 'x', five ? 0.17 : 0.27, 24);
    q.cyl(0.1, 0.17, M.hole, x + s * 0.002, AXLE, 0, 'x', 0.1, 6);
  }
  q.cyl(0.19, F * 2, M.steel, 0, AXLE, 0, 'x', 0.19, 24);
  // Vertical shaft with the 15-tooth bevel pinion below and a spur gear above
  const px = five ? 1.12 : 1.09,
    jack = new THREE.Group(),
    j = kit(M);
  jack.position.x = px;
  j.lathe(
    [
      [0.2, 1.2],
      [0.34, 1.2],
      [0.5, 1.58],
      [0.4, 1.74],
      [0.2, 1.74],
    ],
    M.gear,
    0,
    0,
    0,
    'y',
    30,
  );
  const cog = new THREE.BoxGeometry(0.07, 0.46, 0.085).rotateZ(-0.4).translate(0.44, 1.4, 0);
  for (let i = 0; i < 15; i++) j.add(cog, M.gear, 0, 0, 0, 0, (i / 15) * TAU);
  j.cyl(0.19, 1.7, M.steel, 0, 2.2, 0, 'y', 0.19, 6);
  spur(j, 0, 2.79, 0, 17, 0.46, M.gear);
  jack.add(j.done());
  crown.add(qc.done(), jack);
  g.add(q.done(), crown);
  spin.push([jack, 3]);
  const roll = new THREE.Group();
  roll.position.y = AXLE;
  roll.add(wheel(M, {...spec, five}));
  g.add(roll);
  reg.wheels[m.id] = roll;

  // Gear train above the deck. Shafts that spin get their own group
  const train = new THREE.Group(),
    turning = (x, z, rate, draw) => {
      const o = new THREE.Group(),
        b = kit(M),
        [a, c] = P(x, z);
      o.position.set(a, 0, c);
      draw(b);
      o.add(b.done());
      train.add(o);
      if (rate) spin.push([o, rate]);
      return o;
    },
    k2 = (3 * 17) / 27,
    hi = 3.74,
    st = 3.32,
    fixed = kit(M);
  let shaft = null,
    ratio = 1;
  turning(...C, -k2, (b) => {
    spur(b, 0, 2.79, 0, 27, 0.5, M.gear);
    b.cyl(0.52, 0.5, M.gear, 0, 3.26, 0, 'y', 0.52, 32);
    spur(b, 0, five ? 3.3 : hi, 0, five ? 42 : 50, 0.44, M.gear);
    b.cyl(0.33, 0.12, M.steel, 0, five ? 3.56 : 4.0, 0, 'y', 0.33, 32);
  });
  if (five) {
    // Simplified gearing under the housing
    const [s1, s2] = L.screws,
      far = (p, n) => Math.hypot(p[0] - n[0], p[1] - n[1]) * 40,
      g2 = far(s2, C) - 42,
      g1 = far(s1, s2) - g2,
      k3 = (k2 * 42) / g2,
      k4 = (k3 * g2) / g1;
    turning(...s2, k3, (b) => {
      spur(b, 0, 3.3, 0, g2, 0.4, M.gear);
      b.cyl(0.18, 1.3, M.steel, 0, 3.1, 0, 'y', 0.18, 24);
    });
    turning(...s1, -k4, (b) => {
      spur(b, 0, 3.3, 0, g1, 0.5, M.steel);
      spur(b, 0, 3.76, 0, far(s1, drive) - 15, 0.36, M.gear);
      b.cyl(0.12, 1.2, M.steel, 0, 3.3, 0, 'y', 0.12, 24);
    });
    turning(...drive, (k4 * (far(s1, drive) - 15)) / 15, (b) => {
      spur(b, 0, 3.76, 0, 15, 0.5, M.steel);
      b.cyl(0.17, 0.9, M.steel, 0, 3.7, 0);
    });
    crown.add(
      (() => {
        const b = kit(M);
        spur(b, 0, 2.42, 0, 66, 0.22, M.gear);
        return b.done();
      })(),
    );
    const dist = Math.hypot(steer[0] - C[0], steer[1] - C[1]),
      f = 1.65 + (dist - 1.65) * 0.46,
      idle = [C[0] + ((steer[0] - C[0]) * f) / dist, C[1] + ((steer[1] - C[1]) * f) / dist];
    shaft = turning(...idle, 0, (b) => {
      spur(b, 0, 2.42, 0, 14, 0.3, M.gear);
      spur(b, 0, 2.86, 0, 30, 0.26, M.gear);
      b.cyl(0.17, 1.1, M.steel, 0, 2.8, 0);
    });
    ratio = -66 / 14;
    turning(...steer, 0, (b) => {
      spur(b, 0, 2.86, 0, 12, 0.4, M.steel);
      b.cyl(0.16, 1, M.steel, 0, 3.1, 0);
    });
  } else {
    const [ix, iz] = L.idler,
      [hx, hz] = L.shaft;
    turning(ix, iz, k2, (b) => {
      spur(b, 0, hi, 0, 50, 0.48, M.gear);
      b.cyl(0.19, 1.95, M.steel, 0, 3.2, 0, 'y', 0.19, 6);
      b.cyl(0.32, 0.14, M.bright, 0, DECK + 0.07, 0, 'y', 0.32, 28);
    });
    turning(...drive, (-k2 * 50) / 16, (b) => {
      spur(b, 0, hi, 0, 16, 0.5, M.steel);
      b.cyl(0.17, 1.4, M.steel, 0, 3.6, 0);
      b.cyl(0.13, 0.1, M.gear, 0, 4.34, 0, 'y', 0.13, 16);
    });
    turning(...steer, 0, (b) => {
      spur(b, 0, st, 0, 16, 0.5, M.steel);
      b.cyl(0.17, 1.4, M.steel, 0, 3.6, 0);
      b.cyl(0.2, 0.5, M.bright, 0, 3.86, 0);
      b.cyl(0.13, 0.1, M.gear, 0, 4.34, 0, 'y', 0.13, 16);
    });
    shaft = turning(hx, hz, 0, (b) => {
      spur(b, 0, st, 0, 50, 0.48, M.gear);
      b.cyl(0.4, 0.66, M.bright, 0, 2.58, 0, 'y', 0.4, 28);
      b.cyl(0.19, 1.9, M.steel, 0, 3.15, 0, 'y', 0.19, 6);
      b.cyl(0.26, 0.5, M.bright, 0, 3.8, 0, 'y', 0.26, 24);
    });
    ratio = 1.9 / 0.42;
    // 15 mm toothed belt around the steering bowl and shaft
    const belt = hull(
      [
        [...C, 1.97],
        [hx, hz, 0.49],
      ],
      128,
    );
    sheet(fixed, M.rubber, 2.28, 0.6, inset(belt, 0), {cuts: [inset(belt, 0.09)], b: 0.012});
  }
  train.add(place(fixed, sx, sz));

  // Top: a truss motor plate on the MK4 modules, a moulded housing on the MK5
  const top = kit(M),
    enc = kit(M),
    H = hull(L.top);
  if (five) housing(top, enc, M, H, L, C, drive, steer);
  else {
    const y = 4.06,
      t = 0.25;
    sheet(top, M.alu, y, t, inset(H, 0), {cuts: [inset(H, 0.27)]});
    const boss = (x, z, r, hole, low = 0.012) => {
      top.cyl(r, t - low, M.alu, x, y + t / 2 - low / 2, z, 'y', r, 28);
      if (hole) {
        top.cyl(hole, 0.012, M.hole, x, y + t - low / 2 + 0.002, z, 'y', hole, 24);
        top.ring(hole, 0.012, M.bright, x, y + t, z, 'y', 24);
      }
    };
    const rib = ([ax, az], [bx, bz], w = 0.17) =>
      top.box(
        Math.hypot(bx - ax, bz - az),
        t - 0.02,
        w,
        M.alu,
        (ax + bx) / 2,
        y + t / 2 - 0.012,
        (az + bz) / 2,
        0.02,
        0,
        -Math.atan2(bz - az, bx - ax),
      );
    L.ribs.forEach(([a, b]) => rib(a, b));
    for (const [x, z] of L.hubs) boss(x, z, 0.36);
    // Bearing rings and slotted screw patterns over the motors
    for (const [x, z] of [drive, steer]) {
      top.lathe(
        [
          [0.32, y + 0.02],
          [0.52, y + 0.02],
          [0.52, y + t],
          [0.32, y + t],
        ],
        M.alu,
        x,
        0,
        z,
        'y',
        36,
      );
      top.cyl(0.32, 0.12, M.gear, x, y + 0.14, z, 'y', 0.32, 28);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU + 0.35,
          bx = x + Math.cos(a),
          bz = z + Math.sin(a),
          far = H.every((p) => (p.x - bx) * p.c + (p.z - bz) * p.s > 0.05);
        if (!far) continue;
        boss(bx, bz, 0.2);
        rib([x + Math.cos(a) * 0.45, z + Math.sin(a) * 0.45], [bx, bz], 0.15);
        cap(top, bx, y + t, bz, 0.15, 0.1);
        post(top, bx, y - 1.12, bz, 1.12, 0.16);
      }
    }
    for (const [x, z] of L.posts) {
      boss(x, z, 0.25);
      cap(top, x, y + t, z);
      post(top, x, DECK, z, y - DECK, 0.19);
    }
    // Encoder seat, then a small guard on three posts
    boss(...C, 0.74);
    top.cyl(0.34, 0.012, M.hole, C[0], y + t - 0.002, C[1], 'y', 0.34, 28);
    const f = 0.42,
      guard = [
        [C[0] - f, C[1] - f],
        [C[0] + f + 0.15, C[1] - f],
        [C[0] - f, C[1] + f + 0.15],
      ],
      G = hull([...guard.map(([x, z]) => [x, z, 0.17]), [C[0] + 0.08, C[1] + 0.08, 0.66]], 40);
    sheet(enc, M.alu, 4.94, 0.12, inset(G, 0), {cuts: [inset(G, 0.14)]});
    enc.box(Math.hypot(1.14, 1.14), 0.11, 0.15, M.alu, C[0] + 0.075, 5, C[1] + 0.075, 0.02, 0, HALF / 2);
    for (const [x, z] of guard) {
      post(enc, x, 4.31, z, 0.63, 0.13);
      cap(enc, x, 5.06, z, 0.15, 0.09);
    }
  }
  const lay = {
    low: layer(place(low, sx, sz)),
    base: layer(place(base, sx, sz)),
    train: layer(train),
    top: layer(place(top, sx, sz)),
    enc: layer(place(enc, sx, sz)),
  };
  // Lettering is added after mirroring so it always reads the right way round
  const word = (text, w, h, o, x, y, z, c) => {
    const p = print(w, h, (_, T) => T(text, 0, 0, h * 0.72, {w: 700, c}));
    p.rotation.set(-HALF, 0, 0);
    p.position.set(...((v) => [v[0], y, v[1]])(P(x, z)));
    o.add(p);
  };
  word(spec.name, 0.9, 0.22, lay.base, la - 0.95, DECK + 0.006, 0.8, '#6d7278');
  if (five) {
    word('1  2  3', 0.62, 0.17, lay.top, L.plate[0] - 0.02, 4.292, L.plate[1] + 0.22, '#5b6066');
    word(L.text, 0.4, 0.22, lay.top, L.plate[0] + 0.2, 4.292, L.plate[1] - 0.3, '#5b6066');
    word('R2', 0.3, 0.17, lay.top, drive[0], 4.262, drive[1] - 0.36, '#c9cdd2');
  } else {
    const p = print(2.4, 0.4, (_, T) => T(L.print, 0, 0, 0.2, {w: 700, c: '#a9adb2'}));
    p.geometry.dispose();
    p.geometry = new THREE.CylinderGeometry(1.974, 1.974, 0.4, 24, 1, true, -0.61, 1.22);
    p.position.set(m.at[0], 2.58, m.at[1]);
    p.rotation.y = Math.atan2(sx, sz);
    lay.train.add(p);
  }

  const tag = (text, o, x, y, z) => ({text, o, at: [x, y, z]}),
    on = (text, o, x, z, y) => tag(text, o, ...((v) => [v[0], y, v[1]])(P(x, z))),
    id = m.id.replace('steer', ''),
    face = five ? 6.4 : 8.4;
  (reg.modules ||= {})[id] = {
    node: mod,
    name: spec.name,
    // Lift of each motor and encoder when the module is pulled apart
    parts: [
      ['d' + id, face],
      ['s' + id, face],
      ['c' + id, five ? 9.7 : 9.6],
    ],
    tags: [
      tag('Wheel and tread', roll, 0, -1.2, 1.6),
      tag('Bevel gears', g, px - 0.2, 1.55, 0),
      tag('Fork', g, -F, 1.0, 0.75),
      on('Bottom plate', lay.low, la - 0.6, 0.6, 0),
      on('Main plate, bolts through the frame rail', lay.base, 0.6, lb - 0.6, DECK),
      on('Steering bearing', lay.base, C[0] - 1.3, C[1] - 1.3, RAIL + 0.1),
      ...(five
        ? [
            on('Nylon gear housing', lay.top, 1.1, 3.4, 3.4),
            on('Ratio plate', lay.top, L.plate[0], L.plate[1], 4.3),
            on('Drive pinion cover', lay.top, ...drive, 4.27),
            on('Gears (simplified)', lay.train, ...C, 3.4),
            on('Clear encoder cover', lay.enc, C[0] - 0.7, C[1], 4.3),
          ]
        : [
            on('Motor plate', lay.top, L.top[0][0] - 1.4, L.top[0][1] + 0.4, 4.3),
            on('Drive gears', lay.train, ...L.idler, hi + 0.2),
            on('Steering gear', lay.train, ...L.shaft, st + 0.2),
            on('Steering belt', lay.train, C[0] - 1.9, C[1] + 0.4, 2.6),
            on('Encoder guard', lay.enc, ...C, 5.06),
          ]),
    ],
    explode(v) {
      roll.position.y = AXLE + v * 0.9;
      g.position.y = v * 0.9;
      crown.position.y = v * 3.6;
      lay.base.position.y = v * 3.1;
      lay.train.position.y = v * (five ? 5.6 : 6.2);
      lay.top.position.y = v * (five ? 8.4 : 8.4);
      lay.enc.position.y = v * (five ? 10.6 : 10.4);
    },
  };
  reg.trains ||= {};
  reg.trains[m.id] = (deg) => {
    for (const [o, r] of spin) o.rotation.y = (deg * r * Math.PI) / 180;
  };
  return {
    node: g,
    update: (p) => {
      g.rotation.y = (p * Math.PI) / 180;
      if (shaft) shaft.rotation.y = (p * ratio * Math.PI) / 180;
    },
  };
}

// MK5 housing: a low drum over the bearing and a taller chamfered body over the gears and motors
function housing(top, enc, M, H, L, C, drive, steer) {
  const cut = 0.31,
    shell = 3.91,
    lid = 4.19,
    foot = hull(L.foot);
  top.lathe(
    [
      [1.98, DECK],
      [2.2, DECK],
      [2.18, 3.12],
      [2.12, 3.18],
      [1.2, 3.18],
    ],
    M.nylon,
    C[0],
    0,
    C[1],
    'y',
    96,
  );
  // Screw lug at the outer corner
  const lug = hull([[...L.lug, 0.24], [1.45, 1.45, 0.5]], 32); // prettier-ignore
  skin(top, M.nylon, lug, 0, DECK, 0, 3.02);
  sheet(top, M.nylon, 2.98, 0.05, inset(lug, 0), {b: 0});
  top.cyl(0.19, 0.012, M.hole, L.lug[0], 3.032, L.lug[1], 'y', 0.19, 24);
  skin(top, M.nylon, foot, 0, DECK, 0, 2.9);
  skin(top, M.nylon, H, 0.02, 2.83, 0, 2.86);
  skin(top, M.nylon, H, 0, 2.86, 0, shell);
  skin(top, M.nylon, H, 0, shell, cut, lid);
  const [px, pz, pw, pd] = L.plate,
    oct = (d) => {
      const w = pw / 2 - d,
        h = pd / 2 - d,
        c = 0.24;
      return [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(([x, z]) => [px + x, pz + z]); // prettier-ignore
    };
  sheet(top, M.nylon, lid - 0.06, 0.06, inset(H, cut), {holes: [[...C, 1.12]], cuts: [L.channel], b: 0});
  // Pocket for the encoder and its cable
  top.lathe(
    [
      [1.12, 3.5],
      [1.12, lid],
    ],
    M.nylon,
    C[0],
    0,
    C[1],
    'y',
    48,
  );
  top.cyl(1.12, 0.03, M.nylon, C[0], 3.6, C[1], 'y', 1.12, 48);
  sheet(top, M.hole, 3.9, 0.02, L.channel, {b: 0});
  // Billet ratio plate
  sheet(top, M.hole, lid, 0.008, oct(-0.04), {b: 0});
  sheet(top, M.alu, lid - 0.02, 0.12, oct(0), {b: 0.05});
  for (const [x, z] of L.screws) cap(top, x, lid + 0.09, z, 0.13, 0.08);
  // Covers over the drive pinion and the steering shaft
  for (const [[x, z], r] of [
    [drive, 0.5],
    [steer, 0.27],
  ]) {
    top.cyl(r + 0.04, 0.01, M.hole, x, lid + 0.002, z, 'y', r + 0.04, 40);
    top.cyl(r, 0.07, M.nylon, x, lid + 0.03, z, 'y', r - 0.02, 40);
    top.cyl(0.22, 0.08, M.gear, x, lid + 0.09, z, 'y', 0.21, 24);
    cap(top, x, lid + 0.13, z, 0.13, 0.08);
  }
  for (const [x, z] of L.inserts) {
    top.cyl(0.13, 0.012, M.brass, x, lid + 0.004, z, 'y', 0.13, 24);
    top.cyl(0.085, 0.014, M.hole, x, lid + 0.005, z, 'y', 0.085, 20);
  }
  for (const [x, z] of L.vents) {
    top.cyl(0.19, 0.01, M.hole, x, lid + 0.003, z, 'y', 0.19, 24);
    cap(top, x, lid - 0.08, z, 0.13, 0.09);
  }
  // Scooped screw pockets along the chamfer
  const slope = Math.atan2(lid - shell, cut);
  for (const [x, z] of L.pockets) {
    let e = H[0],
      best = -1e9;
    for (const p of H) {
      const d = (x - p.cx) * p.c + (z - p.cz) * p.s - p.r;
      if (d > best) {
        best = d;
        e = p;
      }
    }
    // Slide the pocket to the middle of the chamfer, then run the scoop down the wall below it
    const go = -best - cut / 2,
      turn = -Math.atan2(e.s, e.c),
      disc = new THREE.CylinderGeometry(0.17, 0.17, 0.012, 24).rotateZ(-slope).rotateY(turn);
    top.add(disc, M.hole, x + e.c * go, (shell + lid) / 2 + 0.003, z + e.s * go);
    top.box(0.012, 0.3, 0.3, M.hole, x - e.c * (best - 0.001), shell - 0.13, z - e.s * (best - 0.001), 0, 0, turn);
  }
  // Translucent encoder cover with two screws and an embossed outline
  enc.cyl(1.1, 0.07, M.haze, C[0], lid + 0.02, C[1], 'y', 1.08, 56);
  enc.ring(1.0, 0.025, M.haze, C[0], lid + 0.055, C[1], 'y', 56);
  for (const s of [-1, 1]) cap(enc, C[0], lid + 0.055, C[1] + s * 0.84, 0.12, 0.05);
}
