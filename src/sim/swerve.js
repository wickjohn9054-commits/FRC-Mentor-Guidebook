// Swerve module geometry for the MK4i, MK4n, MK5i and MK5n. Footprint, wheel width, motor layout and steering
// drive follow the published specs. The gear train is simplified so learners can see what turns what.
import * as THREE from 'three';
import {Kit, materials} from './models.js';
import {MODULES, modulePlan} from './data.js';

const TAU = Math.PI * 2;

// A real toothed gear profile, with lightening holes when it is large enough
export function gearGeo(r, t, teeth, bore = 0.19) {
  const s = new THREE.Shape(),
    h = Math.min(0.1, (r * 2.2) / teeth);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU,
      w = TAU / teeth;
    for (const [k, q] of [
      [-0.5, -1],
      [-0.28, -1],
      [-0.14, 1],
      [0.14, 1],
      [0.28, -1],
    ]) {
      const x = Math.cos(a + k * w) * (r + q * h),
        y = Math.sin(a + k * w) * (r + q * h);
      i || k > -0.5 ? s.lineTo(x, y) : s.moveTo(x, y);
    }
  }
  s.closePath();
  const hole = (x, y, q) => s.holes.push(new THREE.Path().absarc(x, y, q, 0, TAU, true));
  hole(0, 0, bore);
  if (r > 0.6)
    for (let i = 0; i < 6; i++)
      hole(Math.cos((i / 6) * TAU) * (r + bore) * 0.5, Math.sin((i / 6) * TAU) * (r + bore) * 0.5, (r - bore) * 0.2);
  return new THREE.ExtrudeGeometry(s, {
    depth: t,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 1,
    curveSegments: 14,
  }).translate(0, 0, -t / 2);
}
// Machined plate: outline and holes given as x, z points; top face at y
function plate(k, mat, y, t, outline, holes) {
  const s = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  for (const [x, z, r] of holes) s.holes.push(new THREE.Path().absarc(x, z, r, 0, TAU, true));
  const g = new THREE.ExtrudeGeometry(s, {
    depth: t - 0.06,
    bevelEnabled: true,
    bevelSize: 0.03,
    bevelThickness: 0.03,
    bevelSegments: 2,
    curveSegments: 40,
  });
  // Texture coordinates are in inches; stretch them so the brushing reads as one sheet
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
  k.add(g, mat, 0, y - 0.03, 0, Math.PI / 2);
}
const flatGear = (k, mat, x, y, z, r, t, teeth) => k.add(gearGeo(r, t, teeth), mat, x, y, z, Math.PI / 2);

function wheel(M, spec) {
  const k = new Kit(),
    W = spec.tread;
  k.cyl(1.86, W, M.rubber, 0, 0, 0, 'x', 1.86, 56);
  if (spec.tread > 2) {
    // Moulded spike grip
    const rows = 9,
      n = 44;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < n; i++) {
        const a = ((i + (j % 2) / 2) / n) * TAU;
        k.add(
          new THREE.CylinderGeometry(0.035, 0.085, 0.16, 5),
          M.rubber,
          -W / 2 + ((j + 0.5) * W) / rows,
          Math.cos(a) * 1.92,
          Math.sin(a) * 1.92,
          a,
        );
      }
  } else {
    // Cut nitrile tread
    const n = 52;
    for (let i = 0; i < n; i++)
      for (const s of [-1, 1]) {
        const a = ((i + (s > 0 ? 0.5 : 0)) / n) * TAU;
        k.box(W * 0.46, 0.14, 0.13, M.rubber, s * W * 0.25, Math.cos(a) * 1.93, Math.sin(a) * 1.93, 0.02, a);
      }
  }
  for (const s of [-1, 1]) {
    k.cyl(1.5, 0.05, M.anod, s * (W / 2), 0, 0, 'x', 1.5, 48);
    k.ring(1.5, 0.05, M.alu, s * (W / 2 + 0.01), 0, 0, 'x', 48);
    k.cyl(0.55, 0.12, M.alu, s * (W / 2 + 0.04), 0, 0, 'x', 0.55, 32);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      k.cyl(0.27, 0.02, M.hole, s * (W / 2 + 0.03), Math.cos(a) * 1.02, Math.sin(a) * 1.02, 'x', 0.27, 20);
      k.screw(s * (W / 2 + 0.11), Math.cos(a + 0.52) * 0.4, Math.sin(a + 0.52) * 0.4, 0.06, 'x');
    }
  }
  return k.done();
}

export function buildModule(root, m, reg) {
  const M = materials(),
    spec = MODULES[m.kind] || MODULES.mk5n,
    plan = modulePlan(m.kind, m.sm),
    five = spec.tread > 2,
    k = new Kit(),
    sx = Math.sign(m.at[0]),
    sz = Math.sign(m.at[1]),
    P = (x, z) => [x * sx, z * sz],
    [wx, wz] = plan.wheel,
    motors = [
      [...plan.drive, 1.22],
      [...plan.steer, m.sm === 'x60' ? 1.22 : 0.9],
    ];
  const x0 = Math.min(13.72 - spec.inside[0], ...motors.map(([x, , r]) => x - r - 0.12)),
    z0 = Math.min(13.72 - spec.inside[1], ...motors.map(([, z, r]) => z - r - 0.12)),
    c = 0.7;
  const outline = (a, b, e) =>
    [
      [a + c, b],
      [e, b],
      [e, e - 0.9],
      [e - 0.9, e],
      [a, e],
      [a, spec.narrow ? b + c : e - 2.6],
      ...(spec.narrow ? [] : [[e - 2.6 - 3.2, b + 3.2]].filter(([x]) => x > a)),
    ].map(([x, z]) => P(x, z));
  const mir = (list) => list.map(([x, z, r]) => [...P(x, z), r]),
    pm = five ? M.anod : M.alu;
  // Bottom plate sits on the frame rails and carries the steering bearing
  const low = spec.narrow
    ? outline(x0, z0, 14.7)
    : [P(x0, wz - 2.55), P(wx - 2.55, wz - 2.55), P(wx - 2.55, z0), P(14.7, z0), P(14.7, 13.9), P(13.9, 14.7), P(x0, 14.7)];
  plate(k, pm, 2.3, 0.25, low, mir([[wx, wz, 1.85], ...motors.map(([x, z, r]) => [x, z, r + 0.02])]));
  // Motor plate
  const hi = spec.narrow
    ? outline(x0, z0, 13.68)
    : [P(x0, wz - 2.2), P(wx - 2.2, wz - 2.2), P(wx - 2.2, z0), P(13.68, z0), P(13.68, 13.0), P(13.0, 13.68), P(x0, 13.68)];
  const bolt = (r) => (r > 1 ? 1 : 0.6875);
  plate(k, pm, 4.86, 0.25, hi, mir([[wx, wz, 0.42], ...motors.map(([x, z]) => [x, z, 0.4])]));
  for (const [x, z, r] of motors)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.6;
      k.screw(...((q) => [q[0], 4.9, q[1]])(P(x + Math.cos(a) * bolt(r), z + Math.sin(a) * bolt(r))), 0.1);
    }
  for (let i = 0; i < 5; i++) {
    const [ax, az] = P(14.25, z0 + 0.5 + i * ((13.4 - z0) / 5)),
      [bx, bz] = P(x0 + 0.5 + i * ((13.4 - x0) / 5), 14.25);
    k.screw(ax, 2.33, az, 0.13);
    k.screw(bx, 2.33, bz, 0.13);
  }
  // Hex standoffs between the plates
  const posts = spec.narrow
    ? [
        [13.4, 13.0],
        [x0 + 0.4, 13.3],
        [13.4, 9.75],
        [x0 + 0.35, 9.4],
        [13.35, z0 + 0.4],
        [x0 + 0.95, z0 + 0.35],
      ]
    : [
        [13.3, 13.0],
        [13.0, 13.35],
        [x0 + 0.35, 13.3],
        [13.35, z0 + 0.35],
        [x0 + 0.4, wz - 1.9],
        [wx - 1.9, z0 + 0.4],
        [9.75, 9.75],
      ];
  for (const [x, z] of posts) {
    if (!spec.narrow && x < wx - 2.2 && z < wz - 2.2) continue;
    const [a, b] = P(x, z);
    k.cyl(0.19, 2.31, five ? M.alu : M.anod, a, 3.455, b, 'y', 0.19, 6);
    k.screw(a, 4.9, b, 0.13);
  }
  // Steering bearing
  k.add(new THREE.TorusGeometry(1.86, 0.1, 12, 64), M.steel, ...((q) => [q[0], 2.36, q[1]])(P(wx, wz)), Math.PI / 2);
  // Drive gears on top of the motor plate
  const D = plan.drive,
    dl = Math.hypot(wx - D[0], wz - D[1]),
    u = [(wx - D[0]) / dl, (wz - D[1]) / dl],
    turn = spec.narrow ? 0.62 : 0.6,
    dir = [u[0] * Math.cos(turn) + u[1] * Math.sin(turn), u[1] * Math.cos(turn) - u[0] * Math.sin(turn)],
    dg = [D[0] + dir[0] * 1.14, D[1] + dir[1] * 1.14];
  flatGear(k, M.brass, ...((q) => [q[0], 5.08, q[1]])(P(...D)), 0.3, 0.28, 14);
  flatGear(k, M.steel, ...((q) => [q[0], 5.08, q[1]])(P(...dg)), 0.84, 0.24, 40);
  k.screw(...((q) => [q[0], 5.23, q[1]])(P(...dg)), 0.14);
  root.add(k.done());

  // Everything that turns with the wheel
  const g = new THREE.Group();
  g.position.set(m.at[0], 0, m.at[1]);
  root.add(g);
  const q = new Kit(),
    W = spec.tread / 2 + 0.14;
  q.cyl(1.78, 0.34, M.anod, 0, 2.28, 0, 'y', 1.78, 56);
  q.cyl(0.95, 2.1, five ? M.alu : M.anod, 0, 3.35, 0, 'y', 0.8, 40);
  flatGear(q, M.steel, 0, 2.72, 0, 1.55, 0.3, 72);
  for (const s of [-1, 1]) {
    q.box(0.24, 2.9, 1.7, five ? M.anod : M.alu, s * W, 0.72, 0, 0.1);
    q.cyl(0.62, 0.26, five ? M.anod : M.alu, s * W, -0.5, 0, 'x', 0.62, 32);
    q.screw(s * (W + 0.14), -0.5, 0, 0.17, 'x');
  }
  q.cyl(0.2, W * 2, M.steel, 0, -0.5, 0, 'x');
  const steerR = 1.18;
  if (spec.belt) {
    q.cyl(steerR, 0.4, M.anod, 0, 5.1, 0, 'y', steerR, 56);
    for (const y of [4.92, 5.29]) q.cyl(steerR + 0.08, 0.03, M.alu, 0, y, 0, 'y', steerR + 0.08, 56);
  } else flatGear(q, M.steel, 0, 5.1, 0, steerR, 0.26, 60);
  q.cyl(0.3, 0.7, M.steel, 0, 5.05, 0);
  g.add(q.done());
  const roll = new THREE.Group();
  roll.position.set(0, -0.5, 0);
  roll.add(wheel(M, spec));
  g.add(roll);
  reg.wheels[m.id] = roll;

  // Steering input: belt on the MK4i, an idler gear on the others
  const b = new Kit(),
    S = plan.steer,
    dist = Math.hypot(S[0] - wx, S[1] - wz),
    n = [(S[0] - wx) / dist, (S[1] - wz) / dist],
    at = (d, side = 0) => P(wx + n[0] * d - n[1] * side, wz + n[1] * d + n[0] * side);
  let idler = null;
  if (spec.belt) {
    b.cyl(0.42, 0.42, M.anod, ...((v) => [v[0], 5.1, v[1]])(at(dist)), 'y', 0.42, 32);
    const pts = [],
      R1 = steerR + 0.04,
      R2 = 0.46,
      tilt = Math.asin((R1 - R2) / dist);
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI / 2 - tilt + (i / 24) * (Math.PI + 2 * tilt);
      pts.push(at(Math.cos(a) * R1, Math.sin(a) * R1));
    }
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + tilt + (i / 12) * (Math.PI - 2 * tilt);
      pts.push(at(dist + Math.cos(a) * R2, Math.sin(a) * R2));
    }
    pts.push(pts[0]);
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1],
        [bx, bz] = pts[i],
        l = Math.hypot(bx - ax, bz - az);
      b.box(l + 0.03, 0.3, 0.07, M.rubber, (ax + bx) / 2, 5.1, (az + bz) / 2, 0, 0, -Math.atan2(bz - az, bx - ax));
    }
  } else {
    const r = (dist - steerR - 0.3) / 2;
    flatGear(b, M.brass, ...((v) => [v[0], 5.1, v[1]])(at(dist)), 0.3, 0.3, 14);
    idler = {r, o: new THREE.Group()};
    const [ix, iz] = at(steerR + r);
    idler.o.position.set(ix, 5.1, iz);
    const ik = new Kit();
    flatGear(ik, M.steel, 0, 0, 0, r, 0.24, Math.round(r * 48));
    ik.screw(0, 0.16, 0, 0.14);
    idler.o.add(ik.done());
    root.add(idler.o);
  }
  // Encoder bridge over the steering axis
  const [ex, ez] = P(wx, wz);
  if (five) {
    b.cyl(0.86, 0.1, M.poly, ex, 5.52, ez, 'y', 0.86, 48);
    for (const a of [0.4, 2.5, 4.6]) b.cyl(0.08, 0.55, M.alu, ex + Math.cos(a) * 1.32, 5.2, ez + Math.sin(a) * 1.32, 'y', 0.08, 12);
    b.ring(1.0, 0.09, M.anod, ex, 5.5, ez, 'y', 48);
    for (const a of [0.4, 2.5, 4.6]) b.box(0.5, 0.1, 0.24, M.anod, ex + Math.cos(a) * 1.18, 5.5, ez + Math.sin(a) * 1.18, 0.03, 0, -a);
  } else {
    b.box(2.9, 0.12, 0.95, M.anod, ex, 5.52, ez, 0.05);
    for (const s of [-1, 1]) {
      b.cyl(0.13, 0.6, M.alu, ex + s * 1.32, 5.17, ez, 'y', 0.13, 6);
      b.screw(ex + s * 1.32, 5.6, ez, 0.1);
    }
  }
  root.add(b.done());
  return {
    node: g,
    update: (p) => {
      g.rotation.y = (p * Math.PI) / 180;
      if (idler) idler.o.rotation.y = (-p * Math.PI * steerR) / 180 / idler.r;
    },
  };
}
