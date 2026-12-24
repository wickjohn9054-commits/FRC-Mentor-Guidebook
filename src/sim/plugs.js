// Plugs, lugs and ferrules that go on the end of a wire
import * as THREE from 'three';
import {FERRULE, AWG} from './data.js';
import {M, Kit, rr} from './kit.js';

// What sits on the end of a wire. Built pointing along +z out of the terminal.
export function endMesh(conn, awg, color, kind) {
  const k = new Kit(),
    od = kind?.od || AWG[awg]?.od || 0.2,
    r = od / 2;
  const coat = (c, rough = 0.6) => new THREE.MeshStandardMaterial({color: c, roughness: rough});
  if (conn === 'rj45') {
    k.box(0.42, 0.3, 0.6, M.clear, 0, 0, 0.1, 0.02);
    if (kind?.metal) {
      k.box(0.44, 0.31, 0.42, M.nickel, 0, 0, 0.16, 0.02);
      k.box(0.2, 0.2, 0.12, M.nickel, 0, 0, 0.42, 0.03);
    } else k.box(0.36, 0.26, 0.5, M.white, 0, 0, 0.12, 0.02);
    k.box(0.1, 0.05, 0.4, M.clear, 0, 0.18, 0.15, 0.01);
    for (let i = 0; i < 8; i++) k.box(0.022, 0.05, 0.1, M.gold, -0.154 + i * 0.044, -0.13, -0.14, 0);
    k.box(0.38, 0.32, 0.42, kind ? coat(kind.color) : M.blue, 0, 0, 0.52, 0.08);
    k.cyl(0.13, 0.22, kind ? coat(kind.color) : M.blue, 0, 0, 0.8, 'z', 0.15, 18);
  } else if (conn === 'usba') {
    const m = kind?.ends && kind.color !== '#141517' && kind.color !== '#17191c' ? coat(kind.color, 0.5) : M.abs;
    k.box(0.48, 0.18, 0.5, M.nickel, 0, 0, 0, 0.015);
    k.box(0.42, 0.12, 0.01, M.hole, 0, 0, -0.252, 0);
    // A blue tongue marks USB 3.0
    k.box(0.42, 0.055, 0.02, kind?.gbps >= 5 ? M.blue : M.white, 0, 0.03, -0.25, 0);
    for (const s of [-1, 1]) k.box(0.07, 0.02, 0.07, M.hole, s * 0.12, 0.085, -0.08, 0);
    k.box(0.6, 0.3, 0.75, m, 0, 0, 0.55, 0.07);
    for (let i = 0; i < 4; i++) k.cyl(r * 1.5 - i * 0.008, 0.045, m, 0, 0, 0.96 + i * 0.075, 'z', r * 1.5 - i * 0.008, 18);
  } else if (conn === 'usbc') {
    const m = kind?.lock || !kind ? M.abs : coat(kind.color, 0.5);
    k.ext(rr(0.33, 0.1, 0.048), 0.26, M.nickel, 0, 0, -0.16, {b: 0.008});
    k.ext(rr(0.27, 0.05, 0.022), 0.01, M.hole, 0, 0, -0.168, {b: 0});
    if (kind?.lock) {
      // Wide body with an M2 thumb screw each side
      k.box(0.8, 0.28, 0.42, M.abs, 0, 0, 0.28, 0.035);
      k.box(0.42, 0.26, 0.3, M.abs, 0, 0, 0.58, 0.07);
      for (const s of [-1, 1]) {
        k.cyl(0.038, 0.2, M.nickel, s * 0.295, 0, 0, 'z', 0.038, 12);
        for (let i = 0; i < 3; i++) k.ring(0.038, 0.006, M.nickel, s * 0.295, 0, -0.07 + i * 0.035, 'z', 12);
        k.cyl(0.075, 0.2, M.nickel, s * 0.295, 0, 0.58, 'z', 0.075, 18);
        for (let i = 0; i < 9; i++)
          k.box(0.014, 0.014, 0.18, M.steel, s * 0.295 + Math.cos(i * 0.698) * 0.076, Math.sin(i * 0.698) * 0.076, 0.58, 0);
      }
    } else k.box(0.46, 0.25, 0.7, m, 0, 0, 0.45, 0.08);
    for (let i = 0; i < 4; i++) k.cyl(r * 1.5 - i * 0.008, 0.045, m, 0, 0, 0.8 + i * 0.075, 'z', r * 1.5 - i * 0.008, 18);
  } else if (conn === 'barrel') {
    k.cyl(0.11, 0.3, M.steel, 0, 0, 0, 'z');
    k.cyl(0.17, 0.5, M.rubber, 0, 0, 0.35, 'z', 0.12);
  } else if (conn === 'stud') {
    k.ring(0.24, 0.06, M.copper, 0, 0, -0.02, 'y');
    k.cyl(r * 1.25, 0.5, M.copper, 0, 0, 0.42, 'z', r * 1.2, 16);
    k.cyl(r * 1.35, 0.35, new THREE.MeshStandardMaterial({color, roughness: 0.7}), 0, 0, 0.72, 'z', r * 1.3, 16);
  } else if (conn === 'ringP' || conn === 'ringC') {
    const q = conn === 'ringP' ? 0.12 : 0.075;
    // Flat lug under the screw head, crimp barrel and a sleeve in the wire's colour
    k.ring(q, q * 0.42, M.nickel, 0, 0, 0, 'y', 24);
    k.box(q * 0.9, q * 0.3, q * 0.9, M.nickel, 0, 0, q * 1.5, 0.01);
    k.cyl(r * 1.2, q * 2, M.nickel, 0, 0, q * 2.6, 'z', r * 1.15, 14);
    k.cyl(r * 1.35, q * 2.2, new THREE.MeshStandardMaterial({color, roughness: 0.7}), 0, 0, q * 4.2, 'z', r * 1.25, 16);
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
