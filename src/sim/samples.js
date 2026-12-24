// 3D models for the sample cables: a coil on the bench with both ends facing you and a name card in front
import * as THREE from 'three';
import {AWG, CABLE_KINDS, FERRULE} from './data.js';
import {CABLE_SAMPLES} from './cables.js';
import {endMesh} from './plugs.js';
import {M, Kit, rr, print, flat} from './kit.js';

const HALF = Math.PI / 2,
  V3 = THREE.Vector3,
  UP = new V3(0, 1, 0),
  jacket = (color, matte) =>
    new THREE.MeshPhysicalMaterial({color, roughness: matte ? 0.62 : 0.4, clearcoat: matte ? 0 : 0.25, clearcoatRoughness: 0.5});

function card(k, text) {
  k.box(5, 0.05, 0.98, M.white, 0, 0.03, 3.42, 0.01);
  const m = print(4.9, 0.9, (g, T) => T(text, 0, 0.02, Math.min(0.74, 8.1 / text.length), {w: 700, c: '#15181d'}), 130);
  k.g.add(flat(m, 0, 0.058, 3.42));
}
// Path of a coil: in from the left plug, round and round, and out to the right plug
function loop(od, turns = 3, y = 0.3) {
  const p = [new V3(-0.9, y, 1.9), new V3(-0.95, y * 0.8, 1.35)],
    R = 1.45,
    n = Math.round((turns - 0.5) * 20),
    rows = Math.max(1, Math.ceil(turns / 2));
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (i / 20) * Math.PI * 2,
      lap = i / 20,
      r = R - (lap % 2) * od * 1.1 + Math.sin(i * 1.7) * 0.02;
    p.push(new V3(Math.cos(a) * r, od / 2 + Math.min(rows - 1, lap / 2) * od * 0.95 + 0.02, -0.35 + Math.sin(a) * r));
  }
  p.push(new V3(0.95, y * 0.8, 1.35), new V3(0.9, y, 1.9));
  return new THREE.CatmullRomCurve3(p, false, 'centripetal');
}
// Lay several conductors along a path: 'side' keeps them flat side by side, 'twist' winds them together
function strands(k, curve, od, colors, mode = 'side', matte) {
  const len = curve.getLength(),
    n = Math.min(420, Math.round(len * (mode === 'twist' ? 9 : 5))),
    P = curve.getSpacedPoints(n),
    N = colors.length;
  colors.forEach((c, i) => {
    const pts = P.map((p, j) => {
      if (N === 1) return p;
      const t = P[Math.min(n, j + 1)]
          .clone()
          .sub(P[Math.max(0, j - 1)])
          .normalize(),
        side = new V3().crossVectors(t, UP).normalize(),
        nn = new V3().crossVectors(side, t);
      if (mode === 'twist') {
        const a = (j / n) * len * 5.2 + (i / N) * Math.PI * 2;
        return p
          .clone()
          .addScaledVector(side, Math.cos(a) * od * 0.52)
          .addScaledVector(nn, Math.sin(a) * od * 0.52);
      }
      return p.clone().addScaledVector(side, (i - (N - 1) / 2) * od * 0.97);
    });
    k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, od / 2, 10), jacket(c, matte));
  });
}
const end = (k, m, x, y, z, ry = Math.PI, s = 1) => {
  m.position.set(x, y, z);
  m.rotation.y = ry;
  m.scale.setScalar(s);
  k.g.add(m);
  return m;
};
// Bare copper strands showing at a cut end
function bare(k, x, y, z, d, dir = 1) {
  k.cyl(d / 2, 0.34, M.copper, x, y, z + dir * 0.17, 'z', d / 2, 14);
  for (let i = 0; i < 9; i++)
    k.cyl(d * 0.13, 0.35, M.copper, x + Math.cos(i * 0.7) * d * 0.4, y + Math.sin(i * 0.7) * d * 0.4, z + dir * 0.175, 'z', d * 0.13, 6);
}
const data = (id, fam, kid, a, b) => (k) => {
  const K = CABLE_KINDS[fam][kid];
  strands(k, loop(K.od, 3), K.od, [K.color], 'side', kid === 'solid' || kid === 'usb2');
  end(k, endMesh(a, 24, K.color, K), -0.9, 0.3, 2.75);
  end(k, endMesh(b, 24, K.color, K), 0.9, 0.3, 2.75);
  card(k, CABLE_SAMPLES[id].tag);
};
const pair = (id, od, colors, mode, tip) => (k) => {
  strands(k, loop(od * colors.length * 0.8, 3, 0.25), od, colors, mode);
  for (const x of [-0.9, 0.9])
    colors.forEach((c, i) => {
      const q = x + (i - (colors.length - 1) / 2) * od * 1.5;
      k.cyl(od / 2, 0.45, jacket(c), q, 0.25, 2.1, 'z', od / 2, 12);
      if (tip) end(k, endMesh(tip, 22, c), q, 0.25, 2.5);
      else bare(k, q, 0.25, 2.32, od * 0.45);
    });
  card(k, CABLE_SAMPLES[id].tag);
};
// Three-way crimp housing with its square sockets showing
const house = (k, x, n, w, h, m = M.chip) => {
  k.box(w, h, 0.55, m, x, 0.25, 2.35, 0.015);
  for (let i = 0; i < n; i++) k.box(0.055, 0.055, 0.01, M.hole, x + (i - (n - 1) / 2) * 0.1, 0.25, 2.627, 0);
};

export const SAMPLES = {
  s_gauge(k) {
    const G = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28];
    k.box(4.5, 0.05, 3.3, M.white, 0, 0.03, 0.5, 0.02);
    G.forEach((g, i) => {
      const {od, d} = AWG[g];
      const x = -2.03 + i * 0.342,
        c = g < 20 ? (i % 2 ? '#17181b' : '#c8201c') : ['#e8b90e', '#1c7f3a', '#2f6fd0', '#e9ebee', '#8a56b5'][i - 8];
      k.cyl(od / 2, 1.9, jacket(c), x, od / 2 + 0.06, -0.05, 'z', od / 2, 24);
      bare(k, x, od / 2 + 0.06, 0.9, d);
      const m = print(0.34, 0.3, (q, T) => T('' + g, 0, 0, 0.19, {w: 800, c: '#15181d'}), 200);
      k.g.add(flat(m, x, 0.062, 1.62));
    });
    const t = print(2.6, 0.28, (q, T) => T('AWG, actual size to each other', 0, 0, 0.17, {w: 600, c: '#4a515c'}), 160);
    k.g.add(flat(t, 0, 0.062, 1.95));
    card(k, 'Gauges');
  },
  s_ins(k) {
    k.box(4.5, 0.05, 3.3, M.white, 0, 0.03, 0.5, 0.02);
    [
      ['PVC', '#c8201c', 0.15, M.copper],
      ['Silicone', '#d43a2c', 0.18, M.copper, true],
      ['ETFE', '#e9ebee', 0.115, M.nickel],
      ['XLPE', '#17181b', 0.14, M.copper],
      ['CCA', '#b3261f', 0.15, M.nickel],
    ].forEach(([n, c, od, core, soft], i) => {
      const x = -1.6 + i * 0.8;
      if (soft)
        // Silicone flops into a curve that the others would spring out of
        k.add(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3(
              [
                [x - 0.12, -1],
                [x + 0.2, -0.6],
                [x - 0.2, -0.15],
                [x + 0.14, 0.35],
                [x, 0.9],
              ].map(([a, b]) => new V3(a, od / 2 + 0.06, b)),
            ),
            40,
            od / 2,
            14,
          ),
          jacket(c, true),
        );
      else k.cyl(od / 2, 1.9, jacket(c), x, od / 2 + 0.06, -0.05, 'z', od / 2, 24);
      k.cyl(0.04, 0.36, core, x, od / 2 + 0.06, 1.08, 'z', 0.04, 14);
      k.g.add(
        flat(
          print(0.8, 0.28, (q, T) => T(n, 0, 0, 0.18, {w: 700, c: '#15181d'}), 200),
          x,
          0.062,
          1.62,
        ),
      );
    });
    card(k, 'Insulation');
  },
  s_bond(k) {
    const od = AWG[12].od;
    strands(k, loop(od * 1.7, 3, 0.25), od, ['#c8201c', '#17181b'], 'side', true);
    ['#c8201c', '#17181b'].forEach((c, i) => {
      const s = i ? 1 : -1;
      for (const x of [-0.9, 0.9]) {
        k.tube(
          [
            [x + s * od * 0.5, 0.25, 1.85],
            [x + s * 0.13, 0.25, 2.1],
            [x + s * 0.2, 0.25, 2.35],
          ],
          od / 2,
          jacket(c, true),
          10,
        );
      }
      end(k, endMesh('ringP', 12, c), -0.9 + s * 0.2, 0.25, 2.85);
      bare(k, 0.9 + s * 0.2, 0.25, 2.33, AWG[12].d);
    });
    card(k, 'Motor power');
  },
  s_batt(k) {
    const od = AWG[6].od;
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
      M.blue,
      0,
      0.05,
      1.7,
      {b: 0.04},
    );
    for (const x of [-0.33, 0.33]) {
      k.box(0.36, 0.34, 0.03, M.hole, x, 0.36, 2.615, 0.01);
      k.box(0.2, 0.05, 0.1, M.nickel, x, 0.36, 2.6, 0.01, 0.2);
      const c = x < 0 ? '#c8201c' : '#17181b',
        s = Math.sign(x);
      k.tube(
        [
          [x, 0.36, 0.8],
          [x + s * 0.2, 0.3, 0.2],
          [x + s * 1.0, 0.16, -0.5],
          [x + s * 0.8, 0.16, -1.2],
          [x + s * 0.2, 0.18, -1.5],
        ],
        od / 2,
        jacket(c, true),
        40,
      );
      // Heavy lug with its crimp barrel in heat shrink
      k.cyl(0.17, 0.5, jacket(c), x + s * 0.12, 0.18, -1.62, 'z', 0.16, 24);
      k.box(0.34, 0.06, 0.3, M.nickel, x + s * 0.05, 0.18, -1.95, 0.01);
      k.slab(rr(0.5, 0.5, 0.24), 0.07, M.nickel, x + s * 0.05, 0.145, -2.2, {b: 0.01, holes: [[0, 0, 0.13]]});
    }
    card(k, 'Battery lead');
  },
  s_ferr(k) {
    k.box(4.5, 0.05, 3.3, M.white, 0, 0.03, 0.5, 0.02);
    [22, 20, 18, 16, 14, 10].forEach((g, i) => {
      const x = -2 + i * 0.36,
        {od, d} = AWG[g],
        y = 0.16;
      k.cyl(od / 2, 1.3, jacket(g % 4 ? '#17181b' : '#c8201c'), x, y, -0.4, 'z', od / 2, 18);
      k.cyl(od * 0.62, 0.3, new THREE.MeshStandardMaterial({color: FERRULE[g], roughness: 0.5}), x, y, 0.38, 'z', od * 0.75, 20);
      k.cyl(d * 0.62, 0.42, M.nickel, x, y, 0.72, 'z', d * 0.62, 16);
      k.g.add(
        flat(
          print(0.34, 0.28, (q, T) => T('' + g, 0, 0, 0.18, {w: 700, c: '#15181d'}), 200),
          x,
          0.062,
          1.62,
        ),
      );
    });
    [
      ['#6', 12, 0.12],
      ['#4', 22, 0.08],
      ['1/4', 6, 0.2],
    ].forEach(([n, g, r], i) => {
      const x = 0.55 + i * 0.7,
        {od} = AWG[g],
        y = 0.18,
        c = i === 1 ? '#e8b90e' : '#c8201c';
      k.cyl(od / 2, 1.1, jacket(c), x, y, -0.5, 'z', od / 2, 18);
      k.cyl(od * 0.62, 0.36, jacket(c), x, y, 0.2, 'z', od * 0.62, 20);
      k.slab(rr(r * 2.1, r * 2.1, r), 0.045, M.nickel, x, y - 0.022, 0.42 + r * 1.9, {b: 0.006, holes: [[0, 0, r * 0.62]]});
      k.box(r * 1.1, 0.045, r * 1.6, M.nickel, x, y, 0.36 + r * 0.6, 0.005);
      k.g.add(
        flat(
          print(0.5, 0.28, (q, T) => T(n, 0, 0, 0.18, {w: 700, c: '#15181d'}), 200),
          x,
          0.062,
          1.62,
        ),
      );
    });
    card(k, 'Wire ends');
  },
  s_dc(k) {
    const od = AWG[18].od;
    strands(k, loop(od * 1.7, 3, 0.25), od, ['#c8201c', '#17181b']);
    k.cyl(0.19, 0.75, M.rubber, -0.9, 0.25, 2.15, 'z', 0.12, 28);
    k.cyl(0.108, 0.42, M.nickel, -0.9, 0.25, 2.7, 'z', 0.108, 28);
    k.cyl(0.05, 0.01, M.hole, -0.9, 0.25, 2.912, 'z', 0.05, 18);
    k.ring(0.08, 0.02, M.chip, -0.9, 0.25, 2.905, 'z', 24);
    ['#c8201c', '#17181b'].forEach((c, i) => {
      const x = 0.9 + (i ? 1 : -1) * 0.1;
      k.cyl(od / 2, 0.5, jacket(c), x, 0.25, 2.1, 'z', od / 2, 14);
      bare(k, x, 0.25, 2.33, AWG[18].d);
    });
    card(k, 'Barrel lead');
  },
  s_can: pair('s_can', 0.066 * 1.25, ['#e8b90e', '#1c7f3a'], 'twist'),
  s_canfd: pair('s_canfd', 0.043 * 1.25, CABLE_KINDS.can.etfe.colors, 'twist'),
  s_flat: pair('s_flat', 0.066 * 1.25, ['#e8b90e', '#1c7f3a'], 'side'),
  s_sig(k) {
    const od = 0.075,
      C = ['#eef0f2', '#c8201c', '#17181b'];
    strands(k, loop(od * 2, 3, 0.25), od, C);
    for (const x of [-0.9, 0.9]) house(k, x, 3, 0.32, 0.12);
    card(k, '3-wire');
  },
  s_led(k) {
    const od = 0.08,
      C = ['#c8201c', '#1c7f3a', '#eef0f2'];
    strands(k, loop(od * 2, 3, 0.25), od, C);
    k.box(0.42, 0.26, 0.5, M.white, -0.9, 0.25, 2.3, 0.02);
    k.box(0.1, 0.05, 0.4, M.white, -0.9, 0.4, 2.3, 0.01);
    for (let i = 0; i < 3; i++) k.box(0.07, 0.07, 0.01, M.hole, -1.02 + i * 0.12, 0.25, 2.552, 0);
    C.forEach((c, i) => {
      const x = 0.78 + i * 0.12;
      k.cyl(od / 2, 0.4, jacket(c), x, 0.25, 2.05, 'z', od / 2, 12);
      bare(k, x, 0.25, 2.22, 0.035);
    });
    card(k, 'LED lead');
  },
  s_rib(k) {
    const od = 0.05;
    strands(k, loop(0.12, 2, 0.25), od, ['#b3261f', ...Array(9).fill('#9aa1ab')], 'side', true);
    for (const x of [-0.9, 0.9]) {
      k.box(0.44, 0.16, 0.2, M.chip, x, 0.25, 1.98, 0.01);
      k.box(0.34, 0.2, 0.22, M.chip, x, 0.25, 2.1, 0.01);
      for (let i = 0; i < 10; i++) k.box(0.022, 0.022, 0.01, M.gold, x - 0.1 + (i % 5) * 0.05, 0.225 + Math.floor(i / 5) * 0.05, 2.213, 0);
    }
    card(k, 'Ribbon');
  },
  s_cat5e: data('s_cat5e', 'eth', 'cat5e', 'rj45', 'rj45'),
  s_cat6: data('s_cat6', 'eth', 'cat6', 'rj45', 'rj45'),
  s_cat6a: data('s_cat6a', 'eth', 'cat6a', 'rj45', 'rj45'),
  s_slim: data('s_slim', 'eth', 'slim', 'rj45', 'rj45'),
  s_solid: data('s_solid', 'eth', 'solid', 'rj45', 'rj45'),
  s_poe(k) {
    const K = {...CABLE_KINDS.eth.cat5e, color: '#1b1d21'};
    strands(k, loop(K.od, 2), K.od, [K.color]);
    end(k, endMesh('rj45', 24, K.color, K), -0.9, 0.3, 2.75);
    // Female socket for the cable from the controller
    k.box(0.72, 0.62, 0.95, M.abs, 0.9, 0.32, 2.15, 0.04);
    k.box(0.46, 0.32, 0.01, M.hole, 0.9, 0.32, 2.628, 0);
    for (let i = 0; i < 8; i++) k.box(0.022, 0.02, 0.05, M.gold, 0.746 + i * 0.044, 0.45, 2.62, 0);
    [
      ['#c8201c', -0.06],
      ['#17181b', 0.06],
    ].forEach(([c, x]) => {
      k.tube(
        [
          [0.7, 0.2, 1.75],
          [0.35 + x, 0.12, 1.3],
          [x * 1.4, 0.14, 1.5],
          [x * 1.4, 0.2, 2.0],
        ],
        0.03,
        jacket(c),
        24,
      );
      end(k, endMesh('weid', 20, c), x * 1.4, 0.2, 2.3);
    });
    card(k, 'PoE injector');
  },
  s_lock2: data('s_lock2', 'usb', 'lock2', 'usba', 'usbc'),
  s_lock3: data('s_lock3', 'usb', 'lock3', 'usba', 'usbc'),
  s_lockc: data('s_lockc', 'usb', 'lockc', 'usbc', 'usbc'),
  s_usb2: data('s_usb2', 'usb', 'usb2', 'usba', 'usbc'),
  s_charge: data('s_charge', 'usb', 'charge', 'usba', 'usbc'),
  s_usbb(k) {
    const K = {...CABLE_KINDS.usb.usb2, color: '#24272e', od: 0.17};
    strands(k, loop(K.od, 3), K.od, [K.color]);
    end(k, endMesh('usba', 24, K.color, K), -0.9, 0.3, 2.75);
    k.box(0.5, 0.46, 0.7, M.abs, 0.9, 0.3, 2.05, 0.06);
    k.ext(
      [
        [-0.165, -0.16],
        [0.165, -0.16],
        [0.165, 0.08],
        [0.09, 0.16],
        [-0.09, 0.16],
        [-0.165, 0.08],
      ],
      0.4,
      M.nickel,
      0.9,
      0.3,
      2.38,
      {b: 0.012},
    );
    k.box(0.2, 0.17, 0.01, M.hole, 0.9, 0.29, 2.782, 0);
    k.box(0.13, 0.07, 0.012, M.white, 0.9, 0.29, 2.784, 0);
    card(k, 'USB A to B');
  },
};
