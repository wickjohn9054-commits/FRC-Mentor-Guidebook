// Part bodies that are drawn from published dimensions. Parts matched to product photos are in real.js.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {fuseColor} from './data.js';
import {M, Kit, rr, materials, print, flat, led, rj45, usba} from './kit.js';
import {REAL} from './real.js';
import {bigBreaker} from './ctre.js';
import {SAMPLES} from './samples.js';
export {Kit, materials};

const HALF = Math.PI / 2;

const B = {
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
  (REAL[def.type] || SAMPLES[def.type] || B[def.type])(k, out, def);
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
