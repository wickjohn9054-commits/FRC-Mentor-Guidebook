// The 2026 REBUILT field in inches, simplified. x runs from the red wall (-) to the blue wall (+), z is minus the field's y.
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {print} from '../../sim/kit.js';
import {BALL, BUMP, HALF_L, HALF_W, HUB, SOLID, ground} from '../arena.js';
import {surface} from './surface.js';

export function buildField(M) {
  const g = new THREE.Group(),
    lists = new Map(),
    put = (m, geo, x = 0, y = 0, z = 0, ry = 0) => {
      if (ry) geo.rotateY(ry);
      geo.translate(x, y, z);
      const q = geo.index ? geo.toNonIndexed() : geo;
      q.deleteAttribute('uv');
      lists.has(m) ? lists.get(m).push(q) : lists.set(m, [q]);
    },
    box = (m, w, h, d, x, y, z, ry) => put(m, new THREE.BoxGeometry(w, h, d), x, y, z, ry),
    rod = (m, r, l, x, y, z, axis = 'y') => {
      const c = new THREE.CylinderGeometry(r, r, l, 14);
      if (axis === 'x') c.rotateZ(Math.PI / 2);
      if (axis === 'z') c.rotateX(Math.PI / 2);
      put(m, c, x, y, z);
    },
    std = (o, kind) => surface(new THREE.MeshStandardMaterial(o), kind),
    paint = {red: std({color: '#b3161a'}, 'abs'), blue: std({color: '#1a2fa8'}, 'abs')},
    ramp = {red: std({color: '#a3171b'}, 'deck'), blue: std({color: '#1b2c9a'}, 'deck')},
    white = std({color: '#d5d8dc'}, 'abs'),
    dark = std({color: '#1b1d21'}, 'abs'),
    net = new THREE.MeshStandardMaterial({color: '#d9dde2', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6}),
    glass = M.poly;
  // Guardrails down both long sides
  for (const s of [-1, 1]) {
    const z = s * (HALF_W + 1);
    for (const y of [1, 19.3]) box(M.alu, HALF_L * 2, 1.5, 1.5, 0, y, z);
    for (let i = 0; i <= 12; i++) box(M.alu, 1.5, 19, 1.5, -HALF_L + (i * HALF_L) / 6, 10, z);
    box(glass, HALF_L * 2, 16.8, 0.2, 0, 10.2, z);
  }
  // Alliance walls: three driver stations each, a shelf for the laptop, and clear plastic above
  for (const s of [-1, 1]) {
    const c = s < 0 ? 'red' : 'blue',
      x = s * (HALF_L + 1);
    box(white, 1, 36, HALF_W * 2, x, 18, 0);
    box(glass, 0.3, 40, HALF_W * 2, x, 57, 0);
    box(paint[c], 1.6, 2.2, HALF_W * 2, x, 37, 0);
    box(M.alu, 1.6, 2, HALF_W * 2, x, 78, 0);
    for (let i = 0; i <= 3; i++) box(M.alu, 2, 78, 2, x, 39, -HALF_W + 1 + (i * (HALF_W * 2 - 2)) / 3);
    for (let i = 0; i < 3; i++) {
      const z = -s * (i - 1) * 104;
      box(dark, 12, 1, 66, x + s * 7, 38.4, z);
      box(M.abs2, 9, 0.7, 13, x + s * 8, 39.3, z);
      box(M.screen || dark, 0.4, 8.5, 13, x + s * 12, 43.4, z);
      // The team sign hangs over each station
      const no = s > 0 && i === 1 ? '9609' : `${c === 'red' ? 'RED' : 'BLUE'} ${i + 1}`,
        sign = print(44, 11, (k, T) => {
          k.fillStyle = '#0a0b0d';
          k.fillRect(-22, -5.5, 44, 11);
          T(no, 0, 0.4, 8.6, {c: c === 'red' ? '#ff4a3d' : '#6d8dff', w: 800});
        }, 24);
      box(dark, 1.4, 12, 46, x - s * 0.4, 72, z);
      sign.position.set(x - s * 1.4, 72, z);
      sign.rotation.y = (-s * Math.PI) / 2;
      g.add(sign);
    }
  }
  for (const s of [-1, 1]) {
    const c = s < 0 ? 'red' : 'blue',
      X = s * HUB;
    // Hub: a square base with a six-sided funnel 72 inches up. Scored fuel rolls out of the side that faces midfield
    for (const a of [-1, 1]) for (const b of [-1, 1]) box(M.alu, 2, 60, 2, X + a * 22.4, 30, b * 22.4);
    box(paint[c], 45, 13, 45, X, 53, 0);
    box(white, 46.4, 1.4, 46.4, X, 60, 0);
    for (const b of [-1, 1]) box(net, 43, 32, 0.2, X, 30, b * 23.2);
    box(white, 0.6, 32, 44, X + s * 23, 30, 0);
    box(paint[c], 45, 4, 45, X, 13, 0);
    box(dark, 44, 11, 44, X, 5.6, 0);
    const funnel = new THREE.CylinderGeometry(24.1, 13.5, 13, 6, 1, true);
    put(M.funnel ||= std({color: '#c3c7cc', side: THREE.DoubleSide}, 'abs'), funnel, X, 66.5, 0);
    put(white, new THREE.TorusGeometry(24.1, 0.7, 8, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6), X, 73, 0);
    put(dark, new THREE.CylinderGeometry(13.4, 13.4, 0.5, 6), X, 60.9, 0);
    // Bumps on both sides of it, then the trench under its low bridge
    for (const k of [-1, 1]) {
      const tri = new THREE.Shape([new THREE.Vector2(-BUMP.half, 0), new THREE.Vector2(BUMP.half, 0), new THREE.Vector2(0, BUMP.top)]),
        e = new THREE.ExtrudeGeometry(tri, {depth: 73, bevelEnabled: false});
      put(ramp[c], e, X, 0.05, k > 0 ? 24 : -97);
      box(paint[c], 0.5, 0.2, 73, X, BUMP.top, k * 60.5);
      // The trench: a block at the end of the bump and an arm across to the guardrail, 22 inches up
      box(paint[c], 47, 38, 1.2, X, 19, k * 107.6);
      box(paint[c], 47, 38, 1.2, X, 19, k * 97.8);
      for (const q of [-1, 1]) box(M.alu, 1.6, 40, 11, X + q * 22.7, 20, k * 102.7);
      box(white, 47, 1, 11, X, 39.2, k * 102.7);
      box(paint[c], 5.6, 9, 52, X, 27, k * 134);
      box(M.alu, 6, 0.6, 52, X, 31.8, k * 134);
      box(white, 7, 3, 9, X, 33, k * 120);
      box(dark, 5.8, 0.6, 52, X, 22.6, k * 134);
      box(M.alu, 4, 32, 3, X, 16, k * 160.5);
    }
    // Tower with three rungs, in front of the alliance wall
    const tz = s * -12;
    for (const b of [-1, 1]) {
      box(dark, 3, 72, 3, s * 288, 36, tz + b * 17.5);
      box(M.alu, 36, 2, 2, s * 307, 70, tz + b * 17.5);
      box(M.alu, 40, 2, 2, s * 306, 2, tz + b * 17.5);
    }
    for (const y of [27, 45, 63]) rod(M.steel, 0.83, 45, s * 286, y, tz, 'z');
    box(dark, 1.4, 60, 36, s * 322, 34, tz);
    // Depot: a low tray of fuel against the wall
    const dz = s * 76.4;
    for (const [w, d, dx, z] of [[27, 1.4, 0, -21], [27, 1.4, 0, 21], [1.4, 42, -13, 0]]) box(paint[c], w, 1.2, d, s * 312 + s * dx, 0.6, dz + z);
    // Outpost: where people feed fuel in, behind the wall
    box(white, 24, 30, 32, s * 341, 34, s * -132);
    box(paint[c], 2, 32, 34, s * 328, 34, s * -132);
  }
  // The hall: black drapes, a lighting truss and its lamps
  const drape = new THREE.CylinderGeometry(900, 900, 420, 180, 1, true),
    p = drape.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      k = 1 + 0.008 * Math.sin(a * 90);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k * 0.72);
  }
  drape.computeVertexNormals();
  put(new THREE.MeshStandardMaterial({color: '#0c0f16', roughness: 0.95, side: THREE.BackSide}), drape, 0, 205, 0);
  const lamp = new THREE.MeshBasicMaterial({color: '#fff6e6', toneMapped: false});
  for (const z of [-210, 0, 210]) {
    for (const y of [266, 278]) box(M.truss, 960, 1.6, 1.6, 0, y, z);
    for (let i = -20; i <= 20; i++) rod(M.truss, 0.5, 12, i * 24, 272, z);
    for (let i = -2; i <= 2; i++) {
      put(M.truss, new THREE.CylinderGeometry(6, 7, 9, 20), i * 190, 264, z);
      put(lamp, new THREE.CylinderGeometry(5.6, 5.6, 0.4, 20), i * 190, 259.4, z);
    }
  }
  // These hang above the light, so they would only throw odd blots on the carpet
  const above = new Set([M.truss, lamp]),
    roof = new THREE.Group();
  g.add(roof);
  g.userData.roof = roof;
  for (const [m, list] of lists) {
    const o = new THREE.Mesh(mergeGeometries(list), m);
    list.forEach((q) => q.dispose());
    o.castShadow = !m.transparent && !above.has(m) && m.side !== THREE.BackSide;
    o.receiveShadow = !m.transparent;
    (above.has(m) ? roof : g).add(o);
  }
  return g;
}

// Every ball on the carpet. A robot that drives into them pushes them away
export class Fuel {
  constructor(M) {
    this.at = [];
    for (let i = 0; i < 12; i++) for (let j = 0; j < 30; j++) this.at.push([(i - 5.5) * 6.02, (j - 14.5) * 6.02]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) this.at.push([s * (322 - i * 6), s * 76.4 + (j - 2.5) * 6]);
    this.home = this.at.map((p) => [...p]);
    this.v = this.at.map(() => [0, 0]);
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL, 18, 12), M.ball, this.at.length);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.m = new THREE.Matrix4();
    this.awake = new Set(this.at.keys());
  }
  reset() {
    this.home.forEach((p, i) => ((this.at[i] = [...p]), (this.v[i] = [0, 0])));
    this.awake = new Set(this.at.keys());
  }
  step(dt, bot) {
    const c = Math.cos(bot.h),
      s = Math.sin(bot.h),
      R = 17.5 + BALL;
    this.at.forEach((p, i) => {
      const dx = p[0] - bot.x,
        dz = p[1] - bot.z;
      if (dx * dx + dz * dz > 780) return;
      // In the robot's own frame: is it inside the bumpers?
      const a = dx * c - dz * s,
        b = dx * s + dz * c;
      if (Math.abs(a) > R || Math.abs(b) > R) return;
      const ea = R - Math.abs(a),
        eb = R - Math.abs(b);
      const [na, nb, e] = ea < eb ? [Math.sign(a) || 1, 0, ea] : [0, Math.sign(b) || 1, eb],
        nx = na * c + nb * s,
        nz = -na * s + nb * c;
      p[0] += nx * e;
      p[1] += nz * e;
      const push = Math.max(0, bot.vx * nx + bot.vz * nz) * 1.12;
      this.v[i] = [nx * push + (i % 5) - 2, nz * push + (i % 7) - 3];
      this.awake.add(i);
    });
    for (const i of this.awake) {
      const p = this.at[i],
        v = this.v[i],
        k = Math.exp(-dt * 1.5);
      p[0] += v[0] * dt;
      p[1] += v[1] * dt;
      v[0] *= k;
      v[1] *= k;
      if (Math.abs(p[0]) > HALF_L - BALL) (p[0] = Math.sign(p[0]) * (HALF_L - BALL)), (v[0] *= -0.5);
      if (Math.abs(p[1]) > HALF_W - BALL) (p[1] = Math.sign(p[1]) * (HALF_W - BALL)), (v[1] *= -0.5);
      for (const [x, z, a, b] of SOLID) {
        const ox = a + BALL - Math.abs(p[0] - x),
          oz = b + BALL - Math.abs(p[1] - z);
        if (ox <= 0 || oz <= 0) continue;
        if (ox < oz) (p[0] += (Math.sign(p[0] - x) || 1) * ox), (v[0] *= -0.4);
        else (p[1] += (Math.sign(p[1] - z) || 1) * oz), (v[1] *= -0.4);
      }
      this.mesh.setMatrixAt(i, this.m.makeTranslation(p[0], BALL + ground(p[0], p[1]), p[1]));
      if (Math.hypot(...v) < 0.4) this.awake.delete(i);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
