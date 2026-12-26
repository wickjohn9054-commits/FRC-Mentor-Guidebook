// Runs in a browser page. Writes the simulator's hand-drawn parts to .glb so Blender can light and render them.
import * as THREE from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {buildPart, materials} from '../../src/sim/models.js';
import {buildModule} from '../../src/sim/swerve.js';
import {PARTS} from '../../src/sim/parts.js';
import {modulePlan} from '../../src/sim/data.js';

const M = materials();
for (const [k, m] of Object.entries(M)) m.name = k;
const part = (type) => {
  const p = buildPart({...PARTS[type], type});
  if (p.shaft) p.shaft.name = 'shaft';
  p.leds.forEach((l, i) => (l.name = 'led' + i));
  return p.group;
};
const SETS = {
  x60: () => part('x60'),
  cancoder: () => part('cancoder'),
  candle: () => part('candle'),
  canrange: () => part('canrange'),
  canivore: () => part('canivore'),
  battery: () => part('battery'),
  pdh: () => part('pdh'),
  systemcore: () => part('systemcore'),
  radio: () => part('radio'),
  breaker: () => part('breaker'),
  module() {
    const g = new THREE.Group(),
      reg = {wheels: {}},
      plan = modulePlan('mk4n');
    const mod = buildModule(g, {kind: 'mk4n', at: [-plan.wheel[0], -plan.wheel[1]], id: 'steerFL'}, reg);
    // Name what moves, so the page can turn it: rates are per degree of steering, in thousandths
    const was = new Map();
    g.traverse((o) => was.set(o, o.rotation.y));
    const moved = (f) => {
      const hit = [];
      f(10);
      g.traverse((o) => Math.abs(o.rotation.y - was.get(o)) > 1e-6 && hit.push([o, Math.round(((o.rotation.y - was.get(o)) * 180000) / Math.PI / 10)]));
      f(0);
      return hit;
    };
    for (const [o, r] of moved(reg.trains.steerFL)) o.name = `sp_${r}`;
    for (const [o, r] of moved(mod.update)) o.name = r === 1000 ? 'az' : `st_${r}`;
    reg.wheels.steerFL.name = 'roll';
    for (const k of ['drive', 'steer']) {
      const m = part('x60');
      m.position.set(-plan[k][0], plan.motorY, -plan[k][1]);
      m.rotation.set(Math.PI / 2, 0, Math.PI / 4);
      m.name = k;
      g.add(m);
    }
    const c = part('cancoder');
    c.name = 'encoder';
    c.position.set(-plan.wheel[0], plan.encY, -plan.wheel[1]);
    g.add(c);
    return g;
  },
};
window.exportSet = async (name) => {
  const g = SETS[name]();
  // Printed labels keep their texture; the rest is looked up by material name in Blender
  g.traverse((o) => o.isMesh && o.userData.print && (o.material.name = 'print'));
  const buf = await new GLTFExporter().parseAsync(g, {binary: true});
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
};
window.SETS = Object.keys(SETS);
