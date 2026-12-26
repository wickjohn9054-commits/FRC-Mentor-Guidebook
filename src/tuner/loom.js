// The robot's wiring. Every run starts and ends at the real terminals of the parts, in the colours FRC teams must use:
// red is +12 V, black is ground, yellow is CAN high, green is CAN low. Data cables are black USB and blue Ethernet.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {PARTS} from '../sim/parts.js';
import {MODS} from './sim.js';

const V3 = THREE.Vector3;
export const WIRES = [
  ['wred', '#c9211f', 'Red', '+12 V power'],
  ['wblk', '#33363b', 'Black', 'Ground (power return)'],
  ['wyel', '#e8b90e', 'Yellow', 'CAN high'],
  ['wgrn', '#1c7f3a', 'Green', 'CAN low'],
  ['blue', '#2b7fd4', 'Blue', 'Ethernet to the radio'],
];
// at(key): the part's node. root: the group the wires belong to
export function loom(root, at, M) {
  root.updateWorldMatrix(true, true);
  const inv = root.matrixWorld.clone().invert(),
    geos = {};
  const port = (key, type, id) => {
    const p = PARTS[type].ports.find((q) => q.id === id),
      m = inv.clone().multiply(at(key).matrixWorld),
      dir = new V3(...p.dir).transformDirection(m),
      ax = new V3(...(p.ax || [1, 0, 0])),
      n = p.pins.length;
    return {
      dir,
      pins: p.pins.map((_, i) => new V3(...p.pos).addScaledVector(ax, (i - (n - 1) / 2) * p.sp).applyMatrix4(m)),
    };
  };
  const add = (mat, pts, r) => {
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
      g = new THREE.TubeGeometry(c, Math.min(120, Math.max(14, Math.round(c.getLength() * 3))), r, 7);
    (geos[mat] ||= []).push(g);
  };
  let lane = 0;
  // From one port, out, down to the belly pan, along `via`, and up into the other port
  const path = (a, b, i, via, gap, y) => {
    const out = (p, k) => p.pins[i].clone().addScaledVector(p.dir, k),
      n = a.pins.length,
      off = (i - (n - 1) / 2) * gap;
    const mid = via.map(([x, z, h], k) => {
      const p = via[Math.max(0, k - 1)],
        q = via[Math.min(via.length - 1, k + 1)],
        dx = q[0] - p[0],
        dz = q[1] - p[1],
        l = Math.hypot(dx, dz) || 1;
      return new V3(x - (dz / l) * off, h ?? y, z + (dx / l) * off);
    });
    return [a.pins[i].clone(), out(a, 0.35), ...mid, out(b, 0.35), b.pins[i].clone()];
  };
  const pair = (a, b, via, r = 0.062, mats = ['wred', 'wblk'], y = 0.14 + (lane++ % 3) * 0.13) => mats.forEach((m, i) => add(m, path(a, b, i, via, r * 2.3, y), r));
  // CAN is a twisted pair: the two wires wind round each other along the middle of the run
  const can = (a, b, via, y = 0.2) => {
    const mid = {
      dir: null,
      pts: new THREE.CatmullRomCurve3([a.pins[0].clone().lerp(a.pins[1], 0.5).addScaledVector(a.dir, 0.45), ...via.map(([x, z, h]) => new V3(x, h ?? y, z)), b.pins[0].clone().lerp(b.pins[1], 0.5).addScaledVector(b.dir, 0.45)], false, 'centripetal'),
    };
    const L = mid.pts.getLength(),
      n = Math.max(6, Math.round(L * 3.2)),
      f = mid.pts.computeFrenetFrames(n);
    ['wyel', 'wgrn'].forEach((m, i) => {
      const p = [a.pins[i].clone(), a.pins[i].clone().addScaledVector(a.dir, 0.2)];
      for (let k = 1; k < n; k++) {
        const t = (k / n) * L * 3.6 + i * Math.PI;
        p.push(mid.pts.getPointAt(k / n).addScaledVector(f.normals[k], Math.cos(t) * 0.055).addScaledVector(f.binormals[k], Math.sin(t) * 0.055));
      }
      p.push(b.pins[i].clone().addScaledVector(b.dir, 0.2), b.pins[i].clone());
      const c = new THREE.CatmullRomCurve3(p, false, 'centripetal');
      (geos[m] ||= []).push(new THREE.TubeGeometry(c, p.length * 2, 0.04, 6));
    });
  };
  const one = (mat, a, i, b, j, via, r, y = 0.3) => add(mat, path({...a, pins: [a.pins[i]]}, {...b, pins: [b.pins[j]]}, 0, via, 0, y), r);
  const P = (id) => port('pdh', 'pdh', id);

  // Battery, main breaker, power hub
  one('wred', port('battery', 'battery', '+'), 0, port('breaker', 'breaker', 'bat'), 0, [[-4.9, 12.6, 0.5], [-6.0, 9.6, 0.35], [-7.1, 5.4, 0.35], [-10, 4.7, 0.6]], 0.15);
  one('wred', port('breaker', 'breaker', 'aux'), 0, P('in+'), 0, [[-9.6, -1.7, 0.5], [-7.2, -0.9, 0.4], [-5.6, 1.4, 0.7]], 0.15);
  one('wblk', port('battery', 'battery', '-'), 0, P('in-'), 0, [[-4.3, 11.9, 0.3], [-5.4, 9.2, 0.25], [-6.2, 4.2, 0.6]], 0.15);
  // Each motor has its own pair from a 40 A channel. Front modules use the front row, rear modules the back row
  const ch = {FL: ['c9', 'c8'], FR: ['c1', 'c0'], BL: ['c10', 'c11'], BR: ['c18', 'c19']};
  for (const m of MODS) {
    const s = m[1] === 'L' ? -1 : 1,
      f = m[0] === 'F' ? -1 : 1;
    ['d', 's'].forEach((k, i) => pair(P(ch[m][i]), port(k + m, 'x60', 'pwr'), [[s * (4.6 + i * 0.5), f < 0 ? -0.7 - i * 0.35 : 5.9 + i * 0.3], [s * (5.9 + i * 0.35), f * (f < 0 ? 3.4 : 6.6)], [s * 7.2, f * (6.9 + i * 0.5)]]));
  }
  // Low current channels: controller, radio, CANdle
  pair(P('c2'), port('systemcore', 'systemcore', 'pwr'), [[2.4, -0.8], [0.4, -0.95], [-5.3, -1.7], [-5.4, -4.7]], 0.045);
  pair(P('c3'), port('radio', 'radio', 'pwr'), [[3.4, -0.7], [6.6, 0.4], [8.4, 3.3], [10.4, 3.9]], 0.045);
  pair(P('c4'), port('candle', 'candle', 'pwr'), [[-0.6, -0.8], [-5.9, -1.5], [-6.1, -6.6], [-3.2, -9.4]], 0.04);
  // CAN FD bus "Drivetrain": CANivore to each corner in turn, ending at the Pigeon 2
  const canOf = (k, t, id) => port(k, t, id);
  let last = canOf('canivore', 'canivore', 'can0');
  const hop = (key, type, via) => {
    can(last, canOf(key, type, 'can1'), via);
    last = canOf(key, type, 'can2');
  };
  hop('dFR', 'x60', [[4.4, -1.6], [6.2, -4.4], [7.0, -6.6]]);
  hop('sFR', 'x60', [[7.3, -7.4, 0.6]]);
  hop('dBR', 'x60', [[7.0, -6.2], [7.6, 0], [7.0, 6.2]]);
  hop('sBR', 'x60', [[7.3, 7.4, 0.6]]);
  hop('dBL', 'x60', [[6.2, 6.2], [4.4, 6.5], [-4.4, 6.5], [-6.6, 6.6]]);
  hop('sBL', 'x60', [[-7.3, 7.4, 0.6]]);
  hop('dFL', 'x60', [[-7.0, 6.2], [-7.6, 0], [-7.0, -6.2]]);
  hop('sFL', 'x60', [[-7.3, -7.4, 0.6]]);
  // CANdle sits on the controller's own bus, can_s2
  can(port('systemcore', 'systemcore', 'can2'), port('candle', 'candle', 'can1'), [[-1.4, -5.6, 0.7], [-2.9, -7.2, 0.25], [-2.7, -9.0, 0.25]]);
  const pg = new THREE.Box3().setFromObject(at('pigeon')).getCenter(new V3()).applyMatrix4(inv),
    end = {dir: new V3(0, 0, 1), pins: [new V3(pg.x - 0.1, 0.18, pg.z + 1.0), new V3(pg.x + 0.1, 0.18, pg.z + 1.0)]};
  can(last, end, [[-6.4, -6.4], [-4.8, -7.4], [2.6, -7.2], [4.2, -6.2]]);
  // Robot Signal Light: + to La, with a jumper from La to Lb inside, and - to N
  const sc = at('systemcore').matrixWorld,
    rm = inv.clone().multiply(sc),
    up = new V3(0, 1, 0),
    light = at('rsl'),
    foot = light.position,
    neck = light.userData.port;
  pair(
    {dir: up, pins: [0.78, 0.92].map((z) => new V3(-2.36, 0.95, z).applyMatrix4(rm))},
    {dir: new V3(0, -1, 0), pins: [-0.12, 0.12].map((x) => new V3(foot.x + x, neck.y, foot.z))},
    [[-5.5, -1.7, 0.6], [-6.5, 0.4], [-6.6, 3.6], [-5.9, 9.6], [-4.4, 11.6], [-0.6, 12.2], [foot.x - 0.75, foot.z + 0.2, 0.5], [foot.x - 0.42, foot.z + 0.2, 2.2], [foot.x - 0.3, foot.z + 0.1, 5.6]],
    0.045,
  );
  // Data
  one('blue', port('systemcore', 'systemcore', 'eth'), 0, port('radio', 'radio', 'rio'), 0, [[1.4, -1.9, 0.7], [5.4, -0.9], [7.4, 2.4], [9.2, 4.4], [10.2, 4.2]], 0.1);
  one('wblk', port('systemcore', 'systemcore', 'usb0'), 0, port('canivore', 'canivore', 'usb'), 0, [[-1.4, -1.5, 1.7], [1.2, -2.2, 0.8], [1.5, -5.3, 0.4], [2.6, -5.8, 0.4]], 0.085);
  const g = new THREE.Group();
  for (const [k, list] of Object.entries(geos)) {
    const m = new THREE.Mesh(mergeGeometries(list), M[k]);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  root.add(g);
  return g;
}
