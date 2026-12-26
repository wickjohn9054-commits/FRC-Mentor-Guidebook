// The practice robot and the 2026 field in 3D. Everything here only shows what robot.js works out.
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {ScenePass} from '../sim/fx.js';
import {materials, print, rr} from '../sim/kit.js';
import {BALL, HALF_L, HALF_W, HUB, IN, SOLID, ground} from './arena.js';
import {AirPass} from './scene/air.js';
import {superstructure} from './scene/bot.js';
import {Fuel, buildField} from './scene/field.js';
import {loom} from './scene/loom.js';
import {signalLight} from './scene/rsl.js';
import {FLOOR, detail, surface} from './scene/surface.js';

const V3 = THREE.Vector3,
  TAU = Math.PI * 2,
  Q = Math.PI / 2,
  MODS = ['FL', 'FR', 'BL', 'BR'],
  ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  COLOR = {red: '#ff2213', green: '#21ff4e', orange: '#ff8410', off: '#000000'},
  RIDE = 1.75; // the wheels hold the frame this far off the carpet
// Camera, target, and whether they travel with the robot
const VIEWS = {
  field: [[0, 360, 400], [0, 0, 14], false],
  robot: [[-46, 40, 52], [0, 11, 0], true],
  drive: [[0, 58, 92], [0, 14, -34], 'behind'],
  top: [[0, 640, 3], [0, 0, 0], false],
};
const PARTS = ['chassis', 'module', 'x60', 'systemcore', 'pdh', 'radio', 'breaker', 'battery', 'pigeon', 'canivore', 'candle'];
// The camera feeds are drawn apart from the page's own picture, so they need the same tone curve
const FILM = `uniform sampler2D t; varying vec2 vUv;
  vec3 aces(vec3 v) { v *= 1.0 / 0.6;
    const mat3 a = mat3(0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), b = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    v = a * v; v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081); return clamp(b * v, 0.0, 1.0); }
  void main() { vec2 q = vUv - 0.5; vec3 c = aces(texture2D(t, vUv).rgb * 1.25) * (1.0 - dot(q, q) * 0.7);
    gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)), 1.0); }`;

export class Stage {
  constructor(el, robot, load) {
    const low = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) < 4;
    Object.assign(this, {el, robot, load, low, nodes: {}, leds: [], shots: [], t: 0, wait: 0, slow: 0, wheelA: 0, rollA: 0, tilt: [0, 0, 0], side: new V3(1, 1, 1)});
    const r = (this.r = new THREE.WebGLRenderer({antialias: false, powerPreference: 'high-performance'}));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.28;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.setAttribute('aria-label', '3D view of the robot on the field. Drag to turn it, scroll to zoom.');
    el.append(r.domElement);
    this.s = new THREE.Scene();
    this.s.background = new THREE.Color('#07090d');
    this.cam = new THREE.PerspectiveCamera(36, 1, 3, 2400);
    this.ctl = new OrbitControls(this.cam, r.domElement);
    Object.assign(this.ctl, {enableDamping: true, dampingFactor: 0.12, minDistance: 22, maxDistance: 760, maxPolarAngle: 1.52, zoomToCursor: true});
    this.ctl.addEventListener('start', () => ((this.fly = null), (this.hand = true)));
    const key = (this.key = new THREE.DirectionalLight('#fff1dd', 2.5));
    key.castShadow = true;
    key.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.12;
    key.shadow.radius = 6;
    this.s.add(key, key.target, new THREE.HemisphereLight('#cfdcff', '#26221e', 0.35));
    this.pr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.75);
    this.scenePass = new ScenePass(this.s, this.cam, low ? 8 : 12);
    const ao = this.scenePass.ao;
    ao.fragmentShader = ao.fragmentShader.replace('vec4 p = invP', 'vec2 n = vec2(textureSize(tDepth, 0)); uv = (floor(uv * n + 0.01) + 0.5) / n; vec4 p = invP');
    this.comp = new EffectComposer(r);
    this.comp.addPass(this.scenePass);
    this.air = new AirPass(this.cam, this.scenePass.rt.depthTexture, low);
    this.comp.addPass(this.air);
    this.comp.addPass(new OutputPass());
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
    robot.onEvent((kind) => kind === 'shot' && this.shoot());
  }
  resize() {
    const w = this.el.clientWidth || 4,
      h = this.el.clientHeight || 4,
      a = w / h;
    this.r.setPixelRatio(this.pr);
    this.r.setSize(w, h, false);
    this.comp.setPixelRatio(this.pr);
    this.comp.setSize(w, h);
    this.cam.aspect = a;
    // The field is about twice as long as it is wide, so a narrow panel needs a wider lens
    this.cam.fov = Math.min(66, a < 1.75 ? (2 * Math.atan((Math.tan((36 * Math.PI) / 360) * 1.75) / a) * 180) / Math.PI : 36);
    this.cam.updateProjectionMatrix();
    if (this.ready && !this.hand && !VIEWS[this.name][2]) this.view(this.name, 0);
    this.dirty = true;
  }
  dispose() {
    this.gone = true;
    this.ro.disconnect();
    this.ctl.dispose();
    this.track?.getTracks().forEach((t) => t.stop());
    for (const x of [this.scenePass, this.air, this.mirror, this.comp, this.film?.rt, this.film?.out, this.r]) x?.dispose();
    this.r.forceContextLoss?.();
    this.r.domElement.remove();
  }
  // For slow graphics: first fewer pixels, then no reflection
  ease() {
    if (this.pr > 1) this.pr = Math.max(1, this.pr - 0.35);
    else if (!this.plain) {
      this.plain = true;
      this.mirror.material.uniforms.uMirror.value = 0;
      this.mirror.onBeforeRender = () => {};
    } else if (this.pr > 0.6) this.pr -= 0.15;
    this.resize();
  }

  // Loading ------------------------------------------------------------------------------------------
  async build(onPart) {
    const M = (this.M = {...materials(this.low ? 4 : 8)}),
      std = (o) => new THREE.MeshStandardMaterial(o),
      loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    Object.assign(M, {ball: std({color: '#dc9f0a'}), tread2: std({color: '#23262b'})});
    // Copies, so the wiring simulator's shared set stays as it is
    for (const k of Object.keys(M)) M[k] = surface(M[k].clone(), k === 'tread2' ? 'rubber' : k);
    M.up = surface(M.alu.clone(), 'alu', 'y');
    M.truss = surface(std({color: '#23262c', roughness: 0.6, metalness: 0.4}));
    M.claw = surface(new THREE.MeshPhysicalMaterial({color: '#d3491a', metalness: 0.6}), 'anod');
    M.hood = surface(M.smoke.clone(), 'abs');
    Object.assign(M.hood, {transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false});
    M.bumper = surface(std({color: '#10309c'}), 'bumper');
    let done = 0;
    const got = await Promise.all(
      PARTS.map((n) =>
        this.load(n + '.glb')
          .then((b) => loader.parseAsync(b, ''))
          .then((g) => (onPart?.(++done / (PARTS.length + 1)), g.scene)),
      ),
    );
    if (this.gone) return;
    const pm = new THREE.PMREMGenerator(this.r);
    this.s.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture;
    this.s.environmentIntensity = 0.42;
    pm.dispose();
    this.G = Object.fromEntries(PARTS.map((n, i) => [n, got[i]]));
    for (const n of PARTS) this.dress(this.G[n]);
    const field = buildField(M);
    this.roof = field.userData.roof;
    this.s.add(field);
    this.fuel = new Fuel(M);
    this.s.add(this.fuel.mesh);
    const px = this.low ? 256 : 640;
    this.mirror = new Reflector(new THREE.PlaneGeometry(2000, 1500), {shader: FLOOR, textureWidth: px, textureHeight: px, multisample: 0});
    this.mirror.rotation.x = -Q;
    const u = this.mirror.material.uniforms;
    u.uCarpet.value = detail('carpet');
    u.uConc.value = detail('concrete');
    this.s.add(this.mirror);
    const shade = (this.shade = new THREE.Mesh(new THREE.PlaneGeometry(900, 560), new THREE.ShadowMaterial({opacity: 0.5})));
    shade.rotation.x = -Q;
    shade.position.y = 0.05;
    shade.receiveShadow = true;
    this.s.add(shade);
    this.bot3();
    this.air.setLeds(this.leds.map((l) => l.size || 0.2));
    this.flying = Array.from({length: 4}, () => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(BALL, 20, 14), M.ball);
      b.castShadow = true;
      b.visible = false;
      this.s.add(b);
      return {b, t: 9};
    });
    this.ready = true;
    this.view(this.name || 'field', 0);
    this.sync(0);
  }
  dress(g) {
    g.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.material.name;
      if (n === 'print') return void Object.assign(o.material, {transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, metalness: 0});
      if (this.M[n]) o.material = this.M[n];
      o.castShadow = o.receiveShadow = !o.material.transparent;
    });
  }
  // Remember which device a model is, and give it status lights of its own
  own(g, key) {
    this.nodes[key] = g;
    g.traverse((o) => {
      if (!o.isMesh || !/^led\d/.test(o.name || o.parent?.name)) return;
      o.material = new THREE.MeshStandardMaterial({color: '#20242a', roughness: 0.3, emissive: '#000'});
      o.castShadow = false;
      this.leds.push({key, i: +/led(\d+)/.exec(o.name.startsWith('led') ? o.name : o.parent.name)[1], m: o.material, o});
    });
  }
  bot3() {
    const R = (this.bot = new THREE.Group());
    R.rotation.order = 'YXZ';
    this.s.add(R);
    R.add(this.G.chassis);
    this.mods = MODS.map((m) => {
      const g = this.G.module.clone(true),
        // The MK4n has mirrored A and B versions. Neighbouring corners use different ones
        [turn, side] = {FL: [0, 1], FR: [0, -1], BL: [0.5, -1], BR: [0.5, 1]}[m],
        q = {turn, side, spin: [], steer: []};
      g.rotation.y = turn * TAU;
      g.traverse((o) => {
        // Motors, encoder, wheel fork and lettering are the same part in both versions
        const whole = (p) => p && (/^(az|drive|steer|encoder)$/.test(p.name) || whole(p.parent));
        if (/^(az|drive|steer|encoder)$/.test(o.name) || (o.material?.name === 'print' && !whole(o))) o.scale.x *= side;
        if (o.name === 'az') q.az = o;
        if (o.name === 'roll') q.roll = o;
        if (/^sp_/.test(o.name)) q.spin.push([o, +o.name.slice(3) / 1000, !whole(o)]);
        if (/^st_/.test(o.name)) q.steer.push([o, +o.name.slice(3) / 1000]);
      });
      g.scale.x = side;
      R.add(g);
      const at = (n) => g.getObjectByName(n);
      this.own(at('drive'), 'd' + m);
      this.own(at('steer'), 's' + m);
      this.own(at('encoder'), 'c' + m);
      return q;
    });
    const part = (name, key, at, rot = [0, 0, 0], parent = R) => {
      const g = this.G[name].clone(true);
      g.position.set(...at);
      g.rotation.set(...rot);
      parent.add(g);
      this.own(g, key);
      return g;
    };
    part('battery', 'battery', [0, 0, 8.6]);
    part('pdh', 'pdh', [0, 0, 2.9], [0, -Q, 0]);
    part('breaker', 'breaker', [-10.4, 0, 1.4], [0, Math.PI, 0]);
    part('systemcore', 'systemcore', [-2.3, 0, -3.4]);
    part('canivore', 'canivore', [2.6, 0, -3.4]);
    part('radio', 'radio', [10.4, 0, 0.6]);
    part('pigeon', 'pigeon', [4.9, 0, -5.2]);
    part('candle', 'candle', [0, 0, -9.6]);
    const rsl = signalLight(this.M);
    rsl.g.position.set(2.4, 0, 12.3);
    this.nodes.rsl = rsl.g;
    R.add(rsl.g);
    this.leds.push({key: 'rsl', i: 0, m: rsl.lens, o: rsl.glow, size: 1.05, dark: '#c75a06', lit: '#d96a0a', gain: 1.5, dim: 0.5});
    loom(R, (k) => this.nodes[k], this.M);
    let n = 0;
    this.top = superstructure(this.M, (parent, at, rot) => part('x60', 'x' + n++, at, rot, parent).getObjectByName('shaft'));
    R.add(this.top.g);
    this.bumpers(R);
    // Addressable strips on both sides of the hopper
    const count = 32,
      x = new THREE.Matrix4(),
      tape = new THREE.BoxGeometry(0.06, 0.42, 15);
    this.strip = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.3, 0.5), new THREE.MeshBasicMaterial({color: '#fff'}), count);
    for (let i = 0; i < count; i++) {
      const s = i < count / 2 ? -1 : 1;
      this.strip.setMatrixAt(i, x.makeTranslation(s * 9.7, 20, -5.9 + (i % (count / 2)) * 0.92));
      this.strip.setColorAt(i, new THREE.Color(0, 0, 0));
    }
    R.add(this.strip);
    for (const s of [-1, 1]) {
      const o = new THREE.Mesh(tape, this.M.white);
      o.position.set(s * 9.62, 20, 1);
      R.add(o);
    }
  }
  // Pool noodles in worn fabric, with the team number the rules ask for on every side
  bumpers(R) {
    const sh = rr(35.2, 35.2, 2.6);
    sh.holes.push(rr(29.7, 29.7, 0.1, 0, 0, true));
    const geo = new THREE.ExtrudeGeometry(sh, {depth: 2.6, bevelEnabled: true, bevelSize: 1.15, bevelOffset: -1.15, bevelThickness: 1.2, bevelSegments: 8, curveSegments: 20}),
      m = new THREE.Mesh(geo.rotateX(-Q).translate(0, 1.5, 0), this.M.bumper);
    m.castShadow = m.receiveShadow = true;
    R.add(m);
    for (let i = 0; i < 4; i++) {
      const t = print(13, 4.2, (c, T) => T('9609', 0, 0.12, 4.1, {c: '#f3f4f2', w: 800}), 60),
        h = new THREE.Group();
      t.material.roughness = 0.75;
      t.position.set(0, 2.8, 17.63);
      h.rotation.y = i * Q;
      h.add(t);
      R.add(h);
    }
  }

  // Cameras ------------------------------------------------------------------------------------------
  // Where a view wants the camera right now
  goal(name = this.name) {
    const [c, t, how] = VIEWS[name],
      cam = new V3(...c),
      at = new V3(...t);
    if (!how) {
      // Far enough back to get both alliance walls in
      const half = Math.tan((this.cam.fov * Math.PI) / 360) * this.cam.aspect,
        d = cam.distanceTo(at);
      cam.sub(at).multiplyScalar(Math.max(0.6, 372 / half / d)).add(at);
    } else {
      const p = this.bot?.position || new V3();
      if (how === true) cam.multiply(this.side);
      if (how === 'behind') {
        const a = this.back ?? 0;
        cam.applyAxisAngle(new V3(0, 1, 0), a);
        at.applyAxisAngle(new V3(0, 1, 0), a);
      }
      cam.add(new V3(p.x, 0, p.z));
      at.add(new V3(p.x, 0, p.z));
    }
    return [cam, at];
  }
  // The hub or a wall can come between the camera and the robot. Then look from another corner
  clear(side) {
    const [x, , z] = VIEWS.robot[0],
      p = this.bot.position;
    return [0.45, 0.75, 1, 1.15].every((k) => {
      const a = p.x + x * side.x * k,
        b = p.z + z * side.z * k;
      return Math.abs(a) < HALF_L - 6 && Math.abs(b) < HALF_W + (k > 1 ? 60 : 30) && !SOLID.some(([u, v, l, w]) => Math.abs(a - u) < l + 8 && Math.abs(b - v) < w + 8);
    });
  }
  corner() {
    if (this.clear(this.side)) return false;
    const s = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, z]) => new V3(x, 1, z)).find((q) => this.clear(q));
    if (s) this.side.copy(s);
    return !!s;
  }
  view(name, sec = 1.3) {
    if (!VIEWS[name]) return;
    this.name = name;
    this.hand = false;
    this.cam.up.set(0, 1, 0);
    this.back = this.bot ? this.bot.rotation.y : 0;
    if (!this.ready) return;
    this.roof.visible = !!VIEWS[name][2];
    if (name === 'robot') this.corner();
    this.aim();
    if (sec <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const [c, t] = this.goal();
      this.fly = null;
      this.cam.position.copy(c);
      this.ctl.target.copy(t);
      this.ctl.update();
    } else this.fly = {t: 0, d: sec, a: [this.cam.position.clone(), this.ctl.target.clone()]};
    this.last = this.bot.position.clone();
    this.dirty = true;
  }
  // Point the shadow light: at the robot when it is close, at the whole field otherwise
  aim() {
    const near = !!VIEWS[this.name][2],
      k = this.key,
      s = near ? 74 : 345,
      p = near ? this.bot.position : new V3();
    // Whole texels at a time, or the edge of every shadow would crawl
    const g = (s * 2) / k.shadow.mapSize.x,
      x = Math.round(p.x / g) * g,
      z = Math.round(p.z / g) * g;
    k.target.position.set(x, 0, z);
    k.position.set(x - 95, 330, z + 150);
    if (this.span === s) return;
    this.span = s;
    Object.assign(k.shadow.camera, {left: -s, right: s, top: s * (near ? 1 : 0.72), bottom: -s * (near ? 1 : 0.72), near: 60, far: 720});
    k.shadow.camera.updateProjectionMatrix();
  }

  // Every frame --------------------------------------------------------------------------------------
  sync(dt) {
    const r = this.robot,
      B = this.bot,
      on = r.power && r.enabled;
    this.t += dt;
    const x = r.x * IN,
      z = -r.y * IN,
      yaw = r.h - Q,
      c = Math.cos(yaw),
      s = Math.sin(yaw);
    // Stand on whatever is under the four wheels
    const y = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => ground(x + a * 12.1 * c + b * 12.1 * s, z - a * 12.1 * s + b * 12.1 * c));
    const want = [(y[0] + y[1] + y[2] + y[3]) / 4, Math.atan2((y[0] + y[1] - y[2] - y[3]) / 2, 24.2), Math.atan2((y[1] + y[3] - y[0] - y[2]) / 2, 24.2)];
    this.tilt = this.tilt.map((v, i) => v + (want[i] - v) * (dt ? Math.min(1, dt * 22) : 1));
    B.position.set(x, RIDE + this.tilt[0], z);
    B.rotation.set(this.tilt[1], yaw, this.tilt[2]);
    r.mods.forEach((m, i) => {
      const q = this.mods[i],
        a = m.a / TAU,
        roll = m.roll / TAU;
      q.az.rotation.y = q.side * (a - q.turn) * TAU;
      q.roll.rotation.x = -roll * TAU;
      for (const [o, k, plate] of q.spin) o.rotation.y = -roll * TAU * k * (plate ? q.side : 1);
      for (const [o, k] of q.steer) o.rotation.y = q.side * a * TAU * k;
    });
    // Above some speed a wheel only looks like a blur, so turn it slower than it really goes
    this.wheelA += Math.min(38, (r.shoot.rpm / 60) * TAU) * dt;
    this.rollA += (on ? 14 : 0) * dt;
    this.top.pose({h: r.elev.h, wheelA: this.wheelA, rollA: this.rollA, balls: r.fuel});
    if (this.top.spin) this.top.spin.rotation.z = this.wheelA;
    if (this.top.lift) this.top.lift.rotation.z = r.elev.h * 60;
    const team = r.alliance === 'red' ? '#a3141a' : '#10309c';
    if (this.team !== team) this.M.bumper.color.set((this.team = team));
    this.fuel.step(dt, {x, z, h: yaw, vx: r.vx * IN, vz: -r.vy * IN});
    for (const f of this.flying) {
      if (f.t > f.end || !f.v) continue;
      f.t += dt;
      const k = f.t / f.end;
      f.b.position.lerpVectors(f.a, f.v, k);
      f.b.position.y += f.up * 4 * k * (1 - k);
      if (f.t > f.end) f.b.visible = false;
    }
    this.lights(on);
  }
  // A ball leaves the shooter and drops into the hub it faces
  shoot() {
    if (!this.ready) return;
    const f = this.flying.find((q) => !q.b.visible) || this.flying[0],
      a = this.bot.localToWorld(new V3(0, 19, -11)),
      v = new V3((this.robot.alliance === 'red' ? -1 : 1) * HUB, 66, 0);
    Object.assign(f, {a, v, t: 0, end: 0.75 + a.distanceTo(v) / 420, up: 34 + a.distanceTo(v) * 0.16});
    f.b.visible = true;
  }
  lights(on) {
    const {robot: r, t} = this;
    for (const l of this.leds) {
      let c = 'off';
      if (r.power) {
        if (l.key === 'rsl') c = r.enabled && t % 1 > 0.5 ? 'off' : 'orange';
        else if (/^[dsx]/.test(l.key) && l.key !== 'systemcore') {
          const lost = l.key === 'dBL' && r.faults.has('can'),
            beat = Math.floor(t / 0.35) % 2 === l.i % 2;
          c = beat ? (lost ? 'red' : on ? 'green' : 'orange') : on && !lost ? (Math.floor(t / 0.12) % 2 ? 'green' : 'off') : 'off';
        } else c = l.key === 'canivore' ? (l.i < 2 && t % 0.5 < 0.2 ? 'green' : 'off') : l.key === 'candle' ? 'off' : 'green';
      }
      if (l.c === c) continue;
      l.c = c;
      l.m.emissive.set(COLOR[c]);
      l.m.emissiveIntensity = c === 'off' ? 0 : (l.gain ?? 2.6);
      l.m.color.set(c === 'off' ? l.dark || '#2a2f36' : l.lit || '#000');
    }
    // Only these points reach the bloom
    const at = this.air.g.attributes,
      p = new V3(),
      k = new THREE.Color();
    if (at.position)
      this.leds.forEach((l, i) => {
        l.o.getWorldPosition(p);
        at.position.setXYZ(i, p.x, p.y, p.z);
        k.set(COLOR[l.c]).multiplyScalar(l.dim ?? 1);
        at.color.setXYZ(i, k.r, k.g, k.b);
      });
    if (at.position) at.position.needsUpdate = at.color.needsUpdate = true;
    this.air.t = t;
    const led = new THREE.Color(/^#[0-9a-f]{6}$/i.test(r.tune.led) ? r.tune.led : '#000');
    for (let i = 0; i < this.strip.count; i++) {
      const w = !r.power ? 0.02 : on ? 0.55 + 0.75 * Math.max(0, Math.cos((i % 16) * 0.6 - t * 7)) : 0.5 + 0.25 * Math.sin(t * 2);
      this.strip.setColorAt(i, k.copy(led).multiplyScalar(w));
    }
    this.strip.instanceColor.needsUpdate = true;
  }
  tick(dt) {
    if (!this.ready || this.gone) return;
    this.sync(dt);
    const how = VIEWS[this.name][2],
      p = this.bot.position;
    if (how === 'behind') {
      let d = this.bot.rotation.y - this.back;
      d -= TAU * Math.round(d / TAU);
      this.back += d * Math.min(1, dt * 2.6);
    }
    if (how === true && !this.hand && !this.fly && this.corner()) this.fly = {t: 0, d: 1.4, a: [this.cam.position.clone(), this.ctl.target.clone()]};
    const f = this.fly;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.d);
      const [c, t] = this.goal(),
        k = ease(f.t);
      this.cam.position.lerpVectors(f.a[0], c, k);
      this.ctl.target.lerpVectors(f.a[1], t, k);
      if (f.t >= 1) this.fly = null;
    } else if (how === 'behind' && !this.hand) {
      const [c, t] = this.goal();
      this.cam.position.copy(c);
      this.ctl.target.copy(t);
    } else if (how) {
      const d = p.clone().sub(this.last).setY(0);
      this.cam.position.add(d);
      this.ctl.target.add(d);
    }
    this.last.copy(p);
    if (how) this.aim();
    this.ctl.update();
    // Elastic needs the graphics card too, so 40 pictures a second are plenty here
    this.wait += dt;
    if (this.wait < 0.024) return;
    this.wait = 0;
    this.render();
    // Slower than about 20 a second for a while? Then draw less
    this.slow = dt > 0.05 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 3 && this.t > 8) (this.slow = 0), this.ease();
  }
  render() {
    this.comp.render();
  }

  // The robot's own cameras ----------------------------------------------------------------------------
  film3(w, h) {
    if (!this.film) {
      const eye = new THREE.PerspectiveCamera(66, 4 / 3, 0.8, 1500),
        m = new THREE.ShaderMaterial({uniforms: {t: {value: null}}, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: FILM, depthTest: false, depthWrite: false});
      this.film = {eye, m, quad: new FullScreenQuad(m), rt: new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 2}), out: new THREE.WebGLRenderTarget(4, 4, {depthBuffer: false}), c: document.createElement('canvas')};
      m.uniforms.t.value = this.film.rt.texture;
    }
    const f = this.film;
    if (f.c.width !== w || f.c.height !== h) {
      f.rt.setSize(w, h);
      f.out.setSize(w, h);
      f.c.width = w;
      f.c.height = h;
      f.eye.aspect = w / h;
      f.eye.updateProjectionMatrix();
      f.px = new Uint8Array(w * h * 4);
    }
    return f;
  }
  async shot(cam, w, h) {
    const f = this.film3(w, h),
      r = this.r,
      eye = this.top.eyes[cam] || this.top.eyes.front;
    f.eye.fov = cam === 'hopper' ? 88 : 66;
    f.eye.updateProjectionMatrix();
    this.roof.visible = true;
    eye.updateWorldMatrix(true, false);
    eye.getWorldPosition(f.eye.position);
    eye.getWorldQuaternion(f.eye.quaternion);
    f.eye.translateZ(-1);
    f.eye.updateMatrixWorld();
    const was = r.shadowMap.autoUpdate,
      mirror = this.mirror.material.uniforms.uMirror.value,
      hook = this.mirror.onBeforeRender;
    // Reuse this frame's shadows and leave the reflection out
    r.shadowMap.autoUpdate = false;
    this.mirror.material.uniforms.uMirror.value = 0;
    this.mirror.onBeforeRender = () => {};
    r.setRenderTarget(f.rt);
    r.clear();
    r.render(this.s, f.eye);
    r.setRenderTarget(f.out);
    f.quad.render(r);
    r.setRenderTarget(null);
    this.roof.visible = !!VIEWS[this.name][2];
    this.mirror.onBeforeRender = hook;
    this.mirror.material.uniforms.uMirror.value = mirror;
    r.shadowMap.autoUpdate = was;
    await r.readRenderTargetPixelsAsync(f.out, 0, 0, w, h, f.px);
    const g = f.c.getContext('2d'),
      im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(f.px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    g.putImageData(im, 0, 0);
    return f.c;
  }
  // One JPEG for an MJPEG stream
  async picture(cam, w, h, q = 0.7) {
    // One at a time: both cameras share one canvas
    const turn = (this.queue || Promise.resolve()).then(async () => {
      if (this.gone) return new Uint8Array();
      const c = await this.shot(cam, w, h),
        b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q));
      return new Uint8Array(await b.arrayBuffer());
    });
    this.queue = turn.catch(() => {});
    return turn;
  }
  // A live stream for WebRTC
  video(cam = 'hopper', fps = 15) {
    if (this.track) return this.track;
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 480;
    const g = c.getContext('2d');
    g.fillRect(0, 0, 640, 480);
    const s = c.captureStream(fps),
      again = async () => {
        if (this.gone || s.getTracks().every((t) => t.readyState === 'ended')) return;
        this.queue = (this.queue || Promise.resolve()).then(async () => g.drawImage(await this.shot(cam, 640, 480), 0, 0)).catch(() => {});
        await this.queue;
        setTimeout(again, 1000 / fps);
      };
    again();
    return (this.track = s);
  }
}
