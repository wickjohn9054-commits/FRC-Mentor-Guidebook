// Part bodies that are drawn from published dimensions. Parts matched to product photos are in real.js.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {fuseColor, FERRULE, AWG} from './data.js';
import {M, Kit, rr, materials, print, flat, led, rj45, usba} from './kit.js';
import {REAL} from './real.js';
import {bigBreaker} from './ctre.js';
export {Kit, materials};

const HALF = Math.PI / 2;

const B = {
  mpm(k, out, d) {
    k.box(3.2, 0.42, 2.0, M.abs, 0, 0.21, 0, 0.1);
    k.box(2.9, 0.5, 0.85, M.abs2, 0, 0.6, -0.3, 0.05);
    k.box(0.8, 0.55, 0.72, M.abs2, -1.25, 0.6, 0, 0.03);
    for (const z of [-0.17, 0.17]) {
      k.box(0.55, 0.1, 0.28, M.orange, -1.25, 0.93, z, 0.03);
      k.cyl(0.08, 0.03, M.hole, -1.66, 0.6, z, 'x', 0.08, 14);
    }
    for (const p of d.ports)
      if (p.slot) {
        k.box(0.4, 0.42, 0.6, M.abs2, p.pos[0], 0.45, 0.72, 0.02);
        for (const x of [-0.09, 0.09]) {
          k.box(0.14, 0.08, 0.4, M.orange, p.pos[0] + x, 0.7, 0.66, 0.02);
          k.cyl(0.05, 0.02, M.hole, p.pos[0] + x, 0.42, 1.03, 'z', 0.05, 10);
        }
      }
    for (const s of d.slots) {
      k.box(0.16, 0.03, 0.5, M.hole, s.pos[0], 0.855, s.pos[2], 0);
      const l = led(s.pos[0], 0.86, -0.62, true);
      out.slotLed[s.id] = l;
      k.g.add(l);
    }
    k.g.add(
      flat(
        print(3.2, 2.0, (g, T) => T('MINI POWER MODULE', 0, -0.88, 0.13)),
        0,
        0.424,
        0,
      ),
    );
    out.leds.push(led(1.4, 0.45, -0.8));
    k.g.add(out.leds[0]);
  },
  boost(k, out, d) {
    k.box(2.3, 0.08, 1.7, M.pcbK, 0, 0.14, 0, 0.02);
    k.box(1.1, 0.7, 0.5, M.alu, 0, 0.55, -0.5, 0.02);
    for (let i = 0; i < 7; i++) k.box(0.05, 0.72, 0.56, M.anod, -0.45 + i * 0.15, 0.56, -0.5, 0);
    k.ring(0.32, 0.14, M.copper, 0.15, 0.36, 0.35, 'y');
    for (const x of [-0.6, 0.72]) {
      k.cyl(0.2, 0.62, M.chip, x, 0.5, 0.4);
      k.cyl(0.19, 0.01, M.alu, x, 0.815, 0.4);
    }
    for (const s of [-1, 1]) {
      k.box(0.42, 0.42, 0.6, M.green, s * 1.05, 0.4, 0, 0.03);
      for (const z of [-0.12, 0.12]) {
        k.cyl(0.08, 0.03, M.steel, s * 1.05, 0.62, z, 'y', 0.08, 12);
        k.box(0.02, 0.14, 0.14, M.hole, s * 1.265, 0.36, z, 0);
      }
    }
    k.box(0.16, 0.2, 0.26, M.blue, -0.2, 0.28, 0.65, 0.01);
    k.g.add(
      flat(
        print(2.2, 1.6, (g, T) => {
          T('IN', -0.98, -0.55, 0.16);
          T('19 V OUT', 0.8, -0.55, 0.13);
        }),
        0,
        0.185,
        0,
      ),
    );
    out.leds.push(led(0.5, 0.2, 0.68));
    k.g.add(out.leds[0]);
  },
  splice(k) {
    for (const [z, m] of [[0, M.clear]]) {
      k.box(1.9, 0.36, 0.72, m, 0, 0.24, z, 0.05);
      k.box(1.8, 0.08, 0.2, M.copper, 0, 0.16, -0.05, 0);
      for (let i = 0; i < 5; i++) {
        k.box(0.14, 0.07, 0.62, M.orange, -0.8 + i * 0.36, 0.45, -0.02, 0.02);
        k.box(0.14, 0.07, 0.62, M.orange, -0.64 + i * 0.36, 0.45, -0.02, 0.02);
      }
    }
  },
  strip(k, out) {
    k.box(6.4, 0.05, 0.42, M.white, 0, 0.03, 0, 0.01);
    out.pix = [];
    for (let i = 0; i < 20; i++) {
      const l = led(-3.0 + i * 0.315, 0.08, 0, true);
      l.scale.set(1.8, 1.6, 3);
      out.pix.push(l);
      k.g.add(l);
      k.box(0.05, 0.04, 0.05, M.copper, -2.85 + i * 0.315, 0.06, 0.12, 0);
    }
  },
  thrifty(k, out) {
    k.box(1.6, 1.6, 0.6, M.abs, 0, 0.82, 0, 0.12);
    k.cyl(0.42, 0.24, M.abs2, 0, 0.86, 0.4, 'z', 0.36);
    k.cyl(0.24, 0.05, M.lens, 0, 0.86, 0.53, 'z');
    k.ring(0.28, 0.03, M.steel, 0, 0.86, 0.52);
    k.box(0.42, 0.16, 0.05, M.steel, 0, 0.4, -0.31, 0.05);
    for (const x of [-0.6, 0.6]) k.screw(x, 1.42, 0.31, 0.07, 'z');
    const m = print(1.5, 0.4, (g, T) => T('THRIFTY CAM', 0, 0, 0.16, {w: 800, c: '#f7b22c'}));
    m.position.set(0, 0.24, 0.305);
    k.g.add(m);
    out.leds.push(led(0.6, 0.3, 0.3));
    k.g.add(out.leds[0]);
  },
  jetson(k, out) {
    k.box(3.95, 0.07, 3.1, M.pcbK, 0, 0.24, 0, 0.02);
    for (const x of [-1.8, 1.8]) for (const z of [-1.4, 1.4]) k.cyl(0.1, 0.24, M.brass, x, 0.12, z, 'y', 0.1, 6);
    k.box(2.7, 0.12, 2.0, M.anod, 0.1, 0.42, 0.35, 0.02);
    for (let i = 0; i < 17; i++) k.box(0.05, 0.62, 2.0, M.anod, -1.14 + i * 0.155, 0.76, 0.35, 0);
    k.cyl(0.74, 0.1, M.abs2, 0.1, 1.09, 0.35);
    rj45(k, -0.3, 0.55, -1.55, -1);
    for (const x of [0.5, 1.15]) for (const y of [0.4, 0.7]) usba(k, x, y, -1.55, -1);
    k.box(0.36, 0.42, 0.5, M.chip, -1.6, 0.46, -1.3, 0.02);
    k.cyl(0.11, 0.02, M.hole, -1.6, 0.42, -1.56, 'z');
    k.cyl(0.04, 0.04, M.gold, -1.6, 0.42, -1.56, 'z');
    k.box(0.36, 0.14, 0.2, M.steel, 1.72, 0.34, -1.45, 0.04);
    k.box(1.9, 0.24, 0.2, M.chip, 0.2, 0.38, 1.44, 0);
    const fan = new THREE.Group(),
      f = new Kit();
    f.cyl(0.22, 0.13, M.chip, 0, 0, 0);
    for (let i = 0; i < 9; i++)
      f.add(new THREE.BoxGeometry(0.46, 0.02, 0.2).translate(0.42, 0, 0), M.abs, 0, 0, 0, 0.5, (i * Math.PI * 2) / 9, 0);
    fan.add(f.done());
    fan.position.set(0.1, 1.15, 0.35);
    k.g.add(fan);
    out.fan = fan;
    out.leds.push(led(1.4, 0.3, -1.2));
    k.g.add(out.leds[0]);
  },
  term(k) {
    k.cyl(0.07, 0.3, M.light, 0, 0.14, 0, 'x');
    for (const [x, m] of [
      [-0.09, M.red],
      [-0.03, M.copper],
      [0.05, M.copper],
    ])
      k.cyl(0.073, 0.03, m, x, 0.14, 0, 'x');
    k.cyl(0.02, 0.6, M.steel, 0, 0.14, 0, 'x', 0.02, 8);
    k.box(0.36, 0.14, 0.16, M.chip, 0, 0.12, 0.14, 0.02);
  },
};
export function buildPart(def) {
  materials();
  const k = new Kit(),
    out = {leds: [], slotLed: {}};
  (REAL[def.type] || B[def.type])(k, out, def);
  out.group = k.done();
  out.group.traverse((m) => {
    if (m.isMesh && !m.userData.led) m.userData.mat0 = m.material;
  });
  return out;
}

// Plug-in breaker or fuse
const BREAKER = {10: '#d8415c', 20: '#e8cf2e', 30: '#9fc22b', 40: '#f0a03c'};
const fcache = new Map();
export function fuseMesh(f, big) {
  big = big && f.fam === 'ato-b';
  const key = f.fam + f.amps + (big ? 'B' : '');
  if (big && !fcache.has(key)) {
    const k = new Kit();
    bigBreaker(k, f.amps);
    fcache.set(key, k.done());
  }
  if (!fcache.has(key)) {
    const k = new Kit(),
      mini = f.fam === 'atm-f',
      br = f.fam === 'ato-b',
      c = br ? BREAKER[f.amps] || fuseColor(f) : fuseColor(f),
      ink = br || ['#f0cf24', '#e9eef2'].includes(c) ? '#1a1a1a' : '#fff',
      w = mini ? 0.43 : 0.77,
      h = mini ? 0.3 : br ? 0.6 : 0.38,
      d = mini ? 0.15 : br ? 0.32 : 0.2;
    if (br) {
      // Snap-action breaker: glossy moulded block on a black base with brass blades
      const mat = new THREE.MeshPhysicalMaterial({color: c, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.25});
      k.add(new RoundedBoxGeometry(w, h, d, 4, 0.07), mat, 0, h / 2 + 0.07, 0);
      k.box(w * 0.98, h * 0.5, d * 0.98, mat, 0, h * 0.25 + 0.07, 0, 0.02);
      k.box(w + 0.02, 0.06, d + 0.02, M.chip, 0, 0.05, 0, 0.015);
    } else {
      // Blade fuse: clear tinted body, narrower raised window, link visible inside
      const mat = new THREE.MeshPhysicalMaterial({color: c, roughness: 0.16, clearcoat: 1, transparent: true, opacity: 0.84});
      k.box(w, h * 0.62, d, mat, 0, h * 0.31 + 0.05, 0, d * 0.3);
      k.box(w * 0.98, h * 0.3, d * 0.94, mat, 0, h * 0.72 + 0.05, 0, d * 0.25);
      k.box(w * 0.56, h * 0.3, d * 0.62, mat, 0, h * 0.94 + 0.05, 0, 0.02);
      for (const s of [-1, 1]) k.box(w * 0.1, 0.02, d * 0.2, M.steel, s * w * 0.36, h * 0.87 + 0.055, 0, 0);
      k.tube(
        [
          [-w * 0.3, 0.05, 0],
          [-w * 0.15, h * 0.6, 0],
          [w * 0.15, h * 0.6, 0],
          [w * 0.3, 0.05, 0],
        ],
        0.014,
        M.steel,
        10,
      );
    }
    for (const s of [-1, 1]) k.ext(rr(w * 0.24, 0.36, 0.03), 0.034, br ? M.brass : M.steel, s * w * 0.3, -0.1, -0.017, {b: 0.006});
    const top = br ? h + 0.073 : h * 1.09 + 0.055,
      lab = print(w, d, (g, T) => T('' + f.amps, 0, 0.005, br ? d * 0.6 : d * 0.62, {w: 800, c: ink}), 220);
    flat(lab, 0, top, 0);
    k.g.add(lab);
    for (const s of [-1, 1]) {
      const q = print(w * 0.9, h * 0.8, (g, T) => T(f.amps + (br ? ' A' : ''), 0, 0, h * 0.42, {w: 900, c: ink}), 180);
      q.position.set(0, h * 0.42 + 0.07, s * (d / 2 + 0.003));
      if (s < 0) q.rotation.y = Math.PI;
      k.g.add(q);
    }
    fcache.set(key, k.done());
  }
  return fcache.get(key).clone();
}

// What sits on the end of a wire. Built pointing along +z out of the terminal.
export function endMesh(conn, awg, color) {
  const k = new Kit(),
    od = AWG[awg]?.od || 0.2,
    r = od / 2;
  if (conn === 'rj45') {
    k.box(0.42, 0.3, 0.6, M.clear, 0, 0, 0.1, 0.02);
    k.box(0.36, 0.26, 0.5, M.white, 0, 0, 0.12, 0.02);
    k.box(0.1, 0.05, 0.4, M.clear, 0, 0.18, 0.15, 0.01);
    k.box(0.38, 0.32, 0.42, M.blue, 0, 0, 0.52, 0.08);
  } else if (conn === 'usba') {
    k.box(0.46, 0.17, 0.3, M.steel, 0, 0, 0.0, 0.02);
    k.box(0.6, 0.3, 0.75, M.abs, 0, 0, 0.45, 0.07);
  } else if (conn === 'usbc') {
    k.box(0.3, 0.1, 0.2, M.steel, 0, 0, 0, 0.04);
    k.box(0.46, 0.24, 0.6, M.abs, 0, 0, 0.36, 0.07);
  } else if (conn === 'barrel') {
    k.cyl(0.11, 0.3, M.steel, 0, 0, 0, 'z');
    k.cyl(0.17, 0.5, M.rubber, 0, 0, 0.35, 'z', 0.12);
  } else if (conn === 'stud') {
    k.ring(0.24, 0.06, M.copper, 0, 0, -0.02, 'y');
    k.cyl(r * 1.25, 0.5, M.copper, 0, 0, 0.42, 'z', r * 1.2, 16);
    k.cyl(r * 1.35, 0.35, new THREE.MeshStandardMaterial({color, roughness: 0.7}), 0, 0, 0.72, 'z', r * 1.3, 16);
  } else if (conn === 'ringP' || conn === 'ringC') {
    const q = conn === 'ringP' ? 0.13 : 0.07;
    k.ring(q, q * 0.4, M.steel, 0, 0, 0, 'z', 20);
    k.cyl(r * 1.15, 0.26, M.steel, 0, -q * 0.6, 0.16, 'z', r * 1.1, 14);
  } else if (conn === 'sl' || conn === 'microfit') k.box(0.12, 0.12, 0.4, M.chip, 0, 0, 0.12, 0.02);
  else if (conn === 'lead') {
    k.box(r * 3, r * 3, 0.34, M.chip, 0, 0, 0.1, 0.02);
  } else if (conn === 'sb50') {
    k.cyl(r * 1.05, 0.3, M.copper, 0, 0, 0, 'z', r, 16);
  } else {
    const c = FERRULE[awg];
    if (c) k.cyl(r * 1.25, 0.22, new THREE.MeshStandardMaterial({color: c, roughness: 0.5}), 0, 0, 0.13, 'z', r * 1.05, 16);
    k.cyl(Math.max(r * 0.55, 0.02), 0.16, M.steel, 0, 0, -0.02, 'z', r * 0.55, 12);
  }
  return k.done();
}
