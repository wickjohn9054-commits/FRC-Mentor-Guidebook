// What stands on the drive base: a climber elevator, a fuel hopper, an intake and a shooter. Inches. The front is -z.
import * as THREE from 'three';
import {BALL} from '../arena.js';

export function superstructure(M, motor) {
  const g = new THREE.Group(),
    mesh = (geo, m, x = 0, y = 0, z = 0, p = g) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = !m.transparent;
      p.add(o);
      return o;
    },
    box = (w, h, d, m, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p),
    rod = (r, l, m, x, y, z, p, n = 20) => mesh(new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2), m, x, y, z, p),
    plate = (pts, t, m, x, p) => {
      // A flat plate standing along the robot, drawn as z, y points
      const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))),
        q = new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1});
      return mesh(q.rotateY(-Math.PI / 2).translate(t / 2, 0, 0), m, x, 0, 0, p);
    };
  const red = M.claw;
  // Elevator: fixed uprights, two moving stages, and a carriage with the climbing hooks
  const stages = [];
  for (const x of [-13.35, 13.35]) {
    box(1, 17.6, 2, M.up, x, 10.6, 3.4);
    box(2.4, 0.25, 3.4, M.alu, x, 2.0, 3.4);
  }
  box(27.7, 1, 1.6, M.alu, 0, 18.9, 5.1);
  for (const [x, len] of [[12.15, 16.4], [10.95, 15.8]]) {
    const s = new THREE.Group();
    for (const k of [-1, 1]) {
      box(1, len, 2, M.up, k * x, 3 + len / 2, 3.4, s);
      for (const y of [4, 3 + len - 0.8]) rod(0.55, 0.36, M.steel, k * (x + 0.72), y, 4.2, s);
    }
    box(x * 2, 1, 1, M.alu, 0, 3 + len - 0.5, 4.9 - (12.15 - x) * 0.2, s);
    g.add(s);
    stages.push(s);
  }
  const hooks = new THREE.Group();
  for (const k of [-1, 1]) {
    box(0.5, 6.5, 2.6, red, k * 9.9, 6.6, 3.4, hooks);
    plate([[0, 0], [1.2, 0], [1.2, 5], [-0.6, 7.2], [-3.4, 7.2], [-4.4, 5.6], [-4.4, 4], [-3.5, 4], [-3.3, 5.3], [-2.6, 6], [-1.1, 6], [0, 4.6]], 0.4, red, k * 9.9, hooks).position.set(k * 9.9, 9.2, 3.2);
  }
  box(19.4, 1, 1, M.alu, 0, 4.4, 4.5, hooks);
  g.add(hooks);
  const lift = motor(g, [-8.6, 12.7, 12.5], [0, Math.PI / 2, 0]);
  // Hopper: clear walls, a sloping floor, and the fuel inside
  for (const k of [-1, 1]) box(0.18, 9.2, 15.4, M.poly, k * 9.2, 15.4, 1.0);
  box(18.4, 9.2, 0.18, M.poly, 0, 15.4, 8.7);
  const floor = box(18.4, 0.25, 16, M.white, 0, 10.9, 1);
  floor.rotation.x = 0.09;
  for (const k of [-1, 1]) for (const z of [-6.6, 8.6]) box(0.75, 9.6, 0.75, M.alu, k * 9.2, 15.2, z);
  for (const k of [-1, 1]) box(0.75, 0.75, 15.4, M.alu, k * 9.2, 20, 1);
  const fuel = [];
  for (let i = 0; i < 8; i++) {
    const top = i > 5;
    fuel.push(mesh(new THREE.SphereGeometry(BALL, 22, 14), M.ball, top ? (i - 6.5) * 6.1 : ((i % 3) - 1) * 6.05, top ? 19 : 14.1 - (i > 2 ? 0.5 : 0), top ? 1.3 : i > 2 ? 4.5 : -1.7));
  }
  // Shooter across the front: two side plates, a row of wheels on one shaft, and a curved hood
  for (const k of [-1, 1]) plate([[-13, 9], [-5.6, 9], [-5.6, 18], [-7.4, 20.6], [-10, 20.6], [-13, 16.5]], 0.25, M.satin, k * 8.4);
  const wheel = new THREE.Group();
  wheel.position.set(0, 14.2, -9.4);
  rod(0.25, 19, M.steel, 0, 0, 0, wheel, 6);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 4.1;
    rod(2, 1.3, M.orange, x, 0, 0, wheel, 40);
    rod(1.25, 1.4, M.abs2, x, 0, 0, wheel, 6);
    for (let q = 0; q < 5; q++) box(1.42, 0.45, 0.45, M.white, x, Math.sin(q * 1.2566) * 1.6, Math.cos(q * 1.2566) * 1.6, wheel);
  }
  g.add(wheel);
  const kick = new THREE.Group();
  kick.position.set(0, 11.2, -6.2);
  rod(0.9, 16.4, M.tread2, 0, 0, 0, kick, 24);
  box(16.5, 0.2, 1.9, M.white, 0, 0, 0, kick);
  g.add(kick);
  const arc = new THREE.CylinderGeometry(7.9, 7.9, 16.4, 30, 1, true, 0, 1.25).rotateZ(Math.PI / 2);
  const hood = mesh(arc, M.hood, 0, 14.2, -9.4);
  hood.rotation.x = -0.35;
  const spin = motor(g, [9.4, 14.2, -9.4], [0, Math.PI / 2, 0]);
  // Intake: two rollers that reach over the back bumper
  const arm = new THREE.Group();
  arm.position.set(0, 9.6, 11.5);
  for (const k of [-1, 1]) {
    box(0.4, 1.6, 12, M.alu, k * 12.4, -0.6, 5.2, arm).rotation.x = 0.16;
    rod(0.7, 0.8, M.abs, k * 12.4, 0.2, -0.2, arm);
  }
  const rollers = [[-1.6, 10.4], [-6.0, 12.0]].map(([y, z]) => {
    const r = new THREE.Group();
    r.position.set(0, y, z);
    rod(0.85, 24.2, M.tread2, 0, 0, 0, r, 24);
    for (let i = -5; i <= 5; i++) rod(1.05, 0.7, M.green, i * 2.2, 0, 0, r, 6);
    arm.add(r);
    return r;
  });
  for (const k of [-1, 1]) box(0.4, 6.4, 1.2, M.alu, k * 12.4, -3.8, 11.2, arm).rotation.x = -0.34;
  g.add(arm);
  // Two USB cameras
  const cam = (x, y, z, tilt) => {
    const c = new THREE.Group();
    box(1.6, 1.6, 0.5, M.pcbK, 0, 0, 0, c);
    const l = mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.7, 24).rotateX(Math.PI / 2), M.lens, 0, 0, -0.55, c);
    l.castShadow = false;
    mesh(new THREE.TorusGeometry(0.45, 0.07, 8, 24), M.alu, 0, 0, -0.9, c);
    c.position.set(x, y, z);
    c.rotation.x = tilt;
    g.add(c);
    return c;
  };
  box(0.75, 9, 0.75, M.alu, -11.4, 13.6, -11.2);
  box(0.75, 0.75, 3, M.alu, -11.4, 9.4, -12.4);
  const eyes = {front: cam(-11.4, 18.7, -11.7, 0.2), hopper: cam(0, 20.6, -6.2, -0.95)};
  // This one looks back into the hopper
  eyes.hopper.rotation.set(-0.95, Math.PI, 0, 'YXZ');
  box(18.4, 0.6, 0.6, M.alu, 0, 20.6, -6.8);
  return {
    g, eyes, fuel, wheel, spin, lift,
    // h is the elevator in metres, sp and roll are angles
    pose({h, wheelA, rollA, balls}) {
      const y = h * 39.37 - 2;
      stages[0].position.y = y / 3;
      stages[1].position.y = (y * 2) / 3;
      hooks.position.y = y;
      wheel.rotation.x = -wheelA;
      kick.rotation.x = rollA;
      rollers.forEach((r, i) => (r.rotation.x = i ? -rollA : rollA));
      fuel.forEach((f, i) => (f.visible = i < balls));
    },
  };
}
