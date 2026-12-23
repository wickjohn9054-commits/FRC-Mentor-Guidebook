// Mechanism structures: frames, elevators, turrets. Each builder returns moving nodes and an update function.
import * as THREE from 'three';
import {Kit, materials} from './models.js';

const rad = Math.PI / 180;
const grp = (parent, x, y, z) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
const plates = (k, M, x, y, z, w, h, d) => k.box(w, h, d, M.alu, x, y, z, 0.02);
function gear(k, r, t, mat, x, y, z, ax = 'y', n = 28) {
  k.cyl(r, t, mat, x, y, z, ax, r, 48);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      c = Math.cos(a) * r,
      s = Math.sin(a) * r;
    ax === 'y' ? k.box(0.14, t, 0.14, mat, x + c, y, z + s, 0, 0, -a, 0) : k.box(t, 0.14, 0.14, mat, x, y + c, z + s, 0, a, 0, 0);
  }
}
function roller(parent, M, x, y, z, len, r = 0.75, mat) {
  const g = grp(parent, x, y, z),
    k = new Kit();
  k.cyl(r, len, mat || M.foam, 0, 0, 0, 'x');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.box(len, 0.05, 0.16, M.rubber, 0, Math.cos(a) * r, Math.sin(a) * r, 0, a);
  }
  k.cyl(0.19, len + 1.2, M.steel, 0, 0, 0, 'x');
  g.add(k.done());
  return g;
}

export function buildFrame(root, kind) {
  const M = materials(),
    k = new Kit();
  if (kind === 'swerve') {
    for (const s of [-1, 1]) {
      k.tile(29.5, 2, 1, M.tube, 0, 1, s * 14.25);
      k.tile(1, 2, 27.5, M.tube, s * 14.25, 1, 0);
    }
    for (const s of [-1, 1]) k.tile(1, 1, 27.5, M.tube, s * 9.2, -0.65, 0);
    root.add(k.done());
  }
}

export const MECH = {
  swerveSteer(root, m, reg) {
    const M = materials(),
      k = new Kit(),
      [x, z] = m.at,
      sx = Math.sign(x),
      sz = Math.sign(z);
    k.box(5.4, 0.25, 5.4, M.alu, x - sx * 0.1, 3.95, z - sz * 0.1, 0.12);
    k.box(5.4, 0.25, 5.4, M.alu, x - sx * 0.1, 2.15, z - sz * 0.1, 0.12);
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(0.2, 1.6, M.anod, x - sx * 0.1 + a * 2.3, 3.05, z - sz * 0.1 + b * 2.3);
    gear(k, 1.9, 0.35, M.steel, x, 2.75, z);
    gear(k, 0.5, 0.35, M.brass, x - sx * 1.6, 2.75, z + sz * 0.8, 'y', 14);
    root.add(k.done());
    const g = grp(root, x, 0, z),
      q = new Kit();
    q.cyl(1.35, 0.5, M.anod, 0, 1.85, 0);
    for (const s of [-1, 1]) q.box(0.22, 3.2, 1.6, M.alu, s * 0.95, 0.5, 0, 0.08);
    q.cyl(0.2, 2.3, M.steel, 0, -0.5, 0, 'x');
    g.add(q.done());
    const w = grp(g, 0, -0.5, 0),
      r = new Kit();
    r.cyl(2, 1.4, M.tread, 0, 0, 0, 'x', 2, 48);
    r.cyl(1.55, 1.46, M.anod, 0, 0, 0, 'x', 1.55, 40);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      r.cyl(0.3, 1.5, M.hole, 0, Math.cos(a) * 1.0, Math.sin(a) * 1.0, 'x', 0.3, 16);
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283;
      r.box(1.42, 0.06, 0.12, M.rubber, 0, Math.cos(a) * 1.99, Math.sin(a) * 1.99, 0, a);
    }
    w.add(r.done());
    reg.wheels[m.id] = w;
    return {
      node: g,
      update: (p) => {
        g.rotation.y = p * rad;
      },
    };
  },
  swerveDrive(root, m, reg) {
    return {
      update: (p) => {
        const w = reg.wheels[m.steer];
        if (w) w.rotation.x = p * rad;
      },
    };
  },
  elevator(root, m) {
    const M = materials(),
      k = new Kit(),
      [x, z] = m.at,
      H = 31;
    k.tile(14, 0.25, 9, M.pan, x, 0.1, z + 1.5);
    for (const s of [-1, 1]) {
      k.tile(1, H, 2, M.tube, x + s * 5.6, H / 2 + 0.2, z);
      k.box(0.3, 6, 0.3, M.alu, x + s * 5.6, 3, z - 2, 0.02, 0.55);
    }
    k.tile(12.2, 1, 1, M.tube, x, H - 0.3, z - 0.4);
    k.tile(10.2, 1, 1, M.tube, x, 0.8, z - 0.6);
    k.cyl(0.85, 2.6, M.alu, x, 2.2, 7.5, 'x');
    k.cyl(1.15, 0.12, M.anod, x - 1.35, 2.2, 7.5, 'x');
    k.cyl(1.15, 0.12, M.anod, x + 1.35, 2.2, 7.5, 'x');
    k.cyl(0.24, 5.4, M.steel, x, 2.2, 7.5, 'x');
    for (const s of [-1, 1]) {
      k.box(0.22, 3.2, 2.8, M.alu, x + s * 2.15, 1.7, 7.5, 0.05);
    }
    k.cyl(0.5, 0.4, M.anod, x, H - 0.9, z + 1.0, 'x');
    k.tube(
      [
        [x, 3.05, 7.4],
        [x, H * 0.5, z + 2.6],
        [x, H - 0.5, z + 1.3],
      ],
      0.05,
      M.yellow,
      12,
    );
    root.add(k.done());
    const st = grp(root, x, 0, z),
      a = new Kit();
    for (const s of [-1, 1]) a.tile(1, H - 3, 1, M.tube, s * 4.4, H / 2, 0);
    a.tile(9.8, 1, 1, M.tube, 0, H - 2, 0);
    a.tile(9.8, 1, 1, M.tube, 0, 2.0, -0.2);
    st.add(a.done());
    const c = grp(root, x, 0, z),
      b = new Kit();
    b.box(7.4, 4, 0.25, M.alu, 0, 2.2, 0.2, 0.05);
    b.box(7.4, 0.25, 3.0, M.alu, 0, 0.57, 1.5, 0.05);
    for (const s of [-1, 1]) {
      b.box(0.25, 2.6, 3.0, M.alu, s * 3.6, 1.8, 1.5, 0.05);
      b.cyl(0.35, 0.4, M.chip, s * 3.9, 3.6, 0.1, 'x');
      b.cyl(0.35, 0.4, M.chip, s * 3.9, 0.9, 0.1, 'x');
    }
    c.add(b.done());
    const r = roller(c, M, 1.75, 1.9, 2.6, 3.0, 0.7);
    const L = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1, 0.12), M.yellow);
    L.position.set(x, 0, z + 1.1);
    root.add(L);
    return {
      node: c,
      guide: [
        [x - 6.7, 0.3, z + 1.2],
        [x - 6.5, 7, z + 1.1],
        [x - 6.3, 15, z + 1.2],
      ],
      spin: {roll: [r, 'x']},
      update: (p) => {
        c.position.y = 3 + p;
        st.position.y = p * 0.35;
        const y0 = 7 + p,
          h = Math.max(0.5, H - 0.9 - y0);
        L.scale.y = h;
        L.position.y = y0 + h / 2;
      },
    };
  },
  turret(root, m) {
    const M = materials(),
      k = new Kit(),
      [x, z] = m.at;
    k.tile(14, 0.25, 13, M.pan, x, 0.1, z + 0.5);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + 0.785;
      k.cyl(0.3, 1.2, M.alu, x + Math.cos(a) * 4.4, 0.7, z + Math.sin(a) * 4.4);
    }
    k.add(new THREE.TorusGeometry(4.6, 0.32, 14, 64), M.anod, x, 1.35, z, Math.PI / 2);
    k.box(3.2, 0.25, 3.4, M.alu, 7.6, 1.45, 7.6, 0.08);
    for (const [a, b] of [
      [-1.2, -1.3],
      [1.2, 1.3],
      [-1.2, 1.3],
    ])
      k.cyl(0.18, 1.3, M.alu, 7.6 + a, 0.7, 7.6 + b);
    root.add(k.done());
    const g = grp(root, x, 1.75, z),
      q = new Kit();
    q.add(new THREE.RingGeometry(1.1, 5, 64).rotateX(-Math.PI / 2), M.alu, 0, 0.14, 0);
    q.add(new THREE.CylinderGeometry(5, 5, 0.25, 64, 1, true), M.alu, 0, 0.02, 0);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * 6.283;
      q.box(0.2, 0.25, 0.2, M.alu, Math.cos(a) * 5.05, 0.02, Math.sin(a) * 5.05, 0, 0, -a);
    }
    for (const s of [-1.45, 3.1]) q.box(0.22, 5.2, 4.2, M.alu, s, 2.7, 0, 0.1);
    q.add(new THREE.CylinderGeometry(2.75, 2.75, 4.3, 32, 1, true, 0.4, 2.0), M.poly, 0.82, 2.6, 0, 0, 0, Math.PI / 2);
    q.box(3.4, 0.2, 0.5, M.alu, 0.82, 4.95, -2.0, 0.04);
    q.box(0.25, 3.4, 0.5, M.alu, -1.2, 1.7, -2.2, 0.04);
    q.box(0.8, 0.2, 1.2, M.alu, -1.2, 0.3, 3.1, 0.04);
    g.add(q.done());
    const f = grp(g, 0.82, 2.6, 0),
      w = new Kit();
    for (const s of [-1.05, 1.05]) {
      w.cyl(2, 0.9, M.rubber, s, 0, 0, 'x', 2, 40);
      w.cyl(1.5, 0.94, M.anod, s, 0, 0, 'x', 1.5, 32);
      for (let i = 0; i < 5; i++) w.cyl(0.3, 0.98, M.orange, s, Math.cos(i * 1.257) * 0.95, Math.sin(i * 1.257) * 0.95, 'x', 0.3, 14);
    }
    w.cyl(0.22, 5, M.steel, -0.4, 0, 0, 'x');
    f.add(w.done());
    const pin = grp(root, 7.6, 1.85, 7.6),
      pk = new Kit();
    gear(pk, 1.3, 0.3, M.brass, 0, 0, 0, 'y', 22);
    pin.add(pk.done());
    return {
      node: g,
      spin: {fly: [f, 'x']},
      guide: [
        [x, 0.5, z],
        [x, 2.5, z],
      ],
      update: (p) => {
        g.rotation.y = p * rad;
        pin.rotation.y = -p * rad * 3.9;
      },
    };
  },
  pivot(root, m) {
    const M = materials(),
      k = new Kit(),
      [x, z] = m.at,
      h = m.h;
    k.tile(12, 0.25, 7, M.pan, x, 0.1, z);
    for (const s of [-1, 1]) {
      k.tile(1, 4.6, 2, M.tube, x + s * 3.7, 2.4, z);
    }
    k.box(0.22, 3.6, 2.8, M.alu, x - 3.1 - 0.9, 3.2, z, 0.05);
    k.box(0.2, 2.6, 2, M.alu, x + 4.75, 3.2, z, 0.05);
    k.cyl(0.25, 9.6, M.steel, x + 0.1, h, z, 'x');
    root.add(k.done());
    const g = grp(root, x, h, z),
      q = new Kit();
    for (const s of [-1, 1]) {
      q.tile(0.25, 1.6, 10.4, M.tube, s * 2.7, 0, 4.7);
      gear(q, 1.35, 0.25, M.anod, s * 2.45, 0, 0, 'x', 26);
    }
    q.cyl(0.3, 5.2, M.alu, 0, 0, 3.2, 'x');
    q.box(5.2, 0.06, 4.6, M.poly, 0, -0.75, 5.2, 0);
    g.add(q.done());
    const r = roller(g, M, 0, 0.4, 9.2, 4.7, 0.85),
      r2 = roller(g, M, 0, 0.2, 6.6, 4.7, 0.6, M.orange);
    return {
      node: g,
      guide: [
        [x - 5.4, 0.3, z - 1.2],
        [x - 5.0, h - 0.6, z - 0.9],
      ],
      spin: {roll: [r, 'x'], _b: [r2, 'x', 'roll']},
      update: (p) => {
        g.rotation.x = (-85 + p) * rad;
      },
    };
  },
  rack(root, m) {
    const M = materials(),
      k = new Kit(),
      [x, z] = m.at;
    k.tile(12, 0.25, 13, M.pan, x, 0.1, z + 1);
    for (const s of [-1, 1]) {
      k.tile(1, 1, 12, M.tube, x + s * 4.2, 0.75, z + 1);
      k.cyl(0.35, 0.5, M.chip, x + s * 4.2, 1.45, z + 6.4, 'x');
    }
    k.box(0.22, 2.8, 2.4, M.alu, 9.9, 1.6, z + 1, 0.05);
    gear(k, 0.6, 0.6, M.brass, 10.4, 2.2, z + 1, 'x', 14);
    root.add(k.done());
    const g = grp(root, x, 0.9, z),
      q = new Kit();
    for (const s of [-1, 1]) {
      q.tile(1, 1, 12, M.tube, s * 3.1, 0.4, 0.6);
      q.box(0.2, 2.4, 2, M.alu, s * 3.1, 1.2, 6.3, 0.06);
    }
    for (let i = 0; i < 40; i++) q.box(0.6, 0.18, 0.12, M.steel, -2.75, 0.98, -5.2 + i * 0.28, 0);
    q.tile(6, 1, 1, M.tube, 0, 0.4, -4.8);
    q.tile(5.2, 0.12, 5.5, M.poly, 0, 0.0, 3.0);
    g.add(q.done());
    const r = roller(g, M, 0, 1.3, 6.3, 5.4, 0.8);
    return {
      node: g,
      guide: [[x - 5.6, 0.35, z + 5]],
      spin: {roll: [r, 'x']},
      update: (p) => {
        g.position.z = z + p;
      },
    };
  },
  arm(root, m) {
    const M = materials(),
      k = new Kit(),
      [x, z] = m.at,
      h = m.h;
    k.tile(12, 0.25, 8, M.pan, x, 0.1, z);
    for (const s of [-1, 1]) {
      k.tile(1, h + 1.4, 2, M.tube, x + s * 2.4, (h + 1.6) / 2, z);
      k.box(0.3, 8.6, 0.6, M.alu, x + s * 2.4, 3.9, z - 2.1, 0.02, 0.42);
    }
    k.box(0.22, 7, 2.8, M.alu, x - 3.0, 7.4, z, 0.05);
    k.box(0.2, 2.4, 2.2, M.alu, x + 3.7, h, z, 0.05);
    k.cyl(0.25, 7.4, M.steel, x + 0.2, h, z, 'x');
    gear(k, 0.9, 0.2, M.steel, x - 2.75, 5.8, z, 'x', 18);
    gear(k, 0.9, 0.2, M.steel, x - 2.75, h, z, 'x', 18);
    for (const s of [-0.9, 0.9]) k.box(0.12, 3.2, 0.08, M.chip, x - 2.75, 7.4, z + s, 0);
    root.add(k.done());
    const g = grp(root, x, h, z),
      q = new Kit();
    q.tile(2, 1, 17, M.tube, 0, 0, 6.5);
    gear(q, 1.7, 0.4, M.anod, -1.4, 0, 0, 'x', 34);
    for (const s of [-1, 1]) {
      q.box(0.2, 1.8, 4, M.alu, s * 1.7, 0.4, 15.6, 0.05);
    }
    q.box(3.4, 0.5, 0.2, M.alu, 0, 0, 14, 0.03);
    g.add(q.done());
    const r = roller(g, M, 0.35, 0.2, 14.8, 2.4, 0.65),
      r2 = roller(g, M, 0.1, 1.2, 16.4, 2.6, 0.45, M.orange);
    return {
      node: g,
      guide: [
        [x - 4.4, 0.3, z - 2.4],
        [x - 3.9, h * 0.6, z - 2],
        [x - 3.4, h + 0.4, z - 1.2],
      ],
      spin: {grip: [r, 'x'], _b: [r2, 'x', 'grip']},
      update: (p) => {
        g.rotation.x = -p * rad;
      },
    };
  },
  spin() {
    return {update() {}};
  },
};
