// The 3D workshop: baked room, three rigs and every CTRE device, all moved by the numbers in sim.js.
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {ScenePass} from '../sim/fx.js';
import {materials, print, rr} from '../sim/kit.js';
import {AirPass} from './air.js';
import {loom} from './loom.js';
import {signalLight} from './rsl.js';
import {FLOOR, detail, surface} from './surface.js';
import {LED_CODES} from './data.js';
import {ELEV, MODS} from './sim.js';

const V3 = THREE.Vector3,
  TAU = Math.PI * 2,
  ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const ROBOT = new V3(0, 8, 0),
  BENCH = new V3(-84, 34, -14),
  LIFT = new V3(80, 0, -10);
const COLOR = {red: '#ff2213', green: '#21ff4e', orange: '#ff8410', off: '#000000'};
// Camera positions: [camera, target]
export const VIEWS = {
  shop: [[30, 66, 142], [-4, 26, -12]],
  robot: [[-34, 38, 47], [0, 9, 0]],
  top: [[0.1, 62, 9], [0, 8, -0.5]],
  place: [[0.1, 77, 14], [0, 8, 6]], // the robot sits high in the picture, above the controls
  devices: [[2, 36, 30], [0, 9, 0]],
  module: [[-31, 21, -31], [-9.4, 10, -9.6]],
  wheels: [[-40, 13, 26], [-3, 8, 0]],
  bench: [[-69, 47, 14], [-84.5, 38.6, -14]],
  flywheel: [[-71, 44, 3], [-85, 39, -14]],
  lift: [[124, 46, 88], [80, 35, -8]],
  gearbox: [[62, 17, 16], [81, 6, -5]],
  carriage: [[108, 40, 40], [80, 30, -8]],
  mFL: [[-32, 24, -31], [-10.6, 9.6, -10.6]],
  mFR: [[32, 24, -31], [10.6, 9.6, -10.6]],
  mBL: [[-32, 24, 31], [-10.6, 9.6, 10.6]],
  mBR: [[32, 24, 31], [10.6, 9.6, 10.6]],
  candle: [[-15, 27, -46], [0, 9.6, -9]],
  drive: [[34, 58, 88], [6, 2, -22]],
};

export class Stage {
  constructor(el, world, load, {low = false} = {}) {
    Object.assign(this, {el, world, load, low, nodes: {}, leds: [], fly: null, tags: [], t: 0, need: 3, ready: false});
    const r = (this.r = new THREE.WebGLRenderer({antialias: low, powerPreference: 'high-performance'}));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.className = 'tx-gl';
    r.domElement.setAttribute('aria-label', '3D workshop view. Drag to orbit, scroll to zoom.');
    el.append(r.domElement);
    this.s = new THREE.Scene();
    this.s.background = new THREE.Color('#1a1d22');
    this.cam = new THREE.PerspectiveCamera(38, 1, 1, 700);
    this.ctl = new OrbitControls(this.cam, r.domElement);
    Object.assign(this.ctl, {enableDamping: true, dampingFactor: 0.1, minDistance: 6, maxDistance: 175, maxPolarAngle: 1.53, zoomToCursor: true});
    this.ctl.addEventListener('start', () => (this.fly = null));
    this.ctl.addEventListener('change', () => (this.need = 2));
    const key = (this.key = new THREE.DirectionalLight('#fff3e2', 1.7));
    key.castShadow = true;
    key.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.05;
    key.shadow.radius = 9;
    this.s.add(key, key.target);
    this.frame('robot');
    this.jump('shop');
    this.pr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2);
    this.scenePass = new ScenePass(this.s, this.cam, low ? 8 : 14);
    this.scenePass.ao.uniforms.radius.value = 2.6;
    // Occlusion is worked out at half size, where samples land on the border of two depth pixels. Snap them to one, or a large floor shows stripes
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
  }
  dispose() {
    this.gone = true;
    this.ro.disconnect();
    this.ctl.dispose();
    this.scenePass.dispose();
    this.air.dispose();
    this.mirror?.dispose();
    this.comp.dispose();
    this.r.dispose();
    this.r.forceContextLoss?.();
    this.r.domElement.remove();
  }
  // Last resort on slow graphics: no reflection and no fog march
  simple() {
    if (this.plain) return;
    this.plain = true;
    this.mirror.material.uniforms.uMirror.value = 0;
    this.mirror.onBeforeRender = () => {};
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.map?.dispose();
    this.key.shadow.map = null;
  }
  resize() {
    const w = this.el.clientWidth || 4,
      h = this.el.clientHeight || 4;
    this.r.setPixelRatio(this.pr);
    this.r.setSize(w, h, false);
    this.comp.setPixelRatio(this.pr);
    this.comp.setSize(w, h);
    this.cam.aspect = w / h;
    // Keep the same width in view when the panel is tall and narrow
    this.cam.fov = Math.min(64, w / h < 1.15 ? 2 * Math.atan((Math.tan((38 * Math.PI) / 360) * 1.15) / (w / h)) * (180 / Math.PI) : 38);
    this.cam.updateProjectionMatrix();
    this.need = 3;
  }
  // Aim the shadow light at one station
  frame(st) {
    const c = {robot: ROBOT, bench: BENCH, lift: LIFT}[st],
      k = this.key,
      s = st === 'lift' ? 44 : st === 'bench' ? 16 : 30;
    this.station = st;
    k.target.position.set(c.x, st === 'lift' ? 34 : c.y, c.z);
    k.position.copy(k.target.position).add(new V3(-26, 78, 40));
    Object.assign(k.shadow.camera, {left: -s, right: s, top: s, bottom: -s, near: 10, far: 170});
    k.shadow.camera.updateProjectionMatrix();
  }
  view(name, sec = 1.5) {
    const v = VIEWS[name];
    if (!v || this.viewName === name) return;
    this.viewName = name;
    const x = v[1][0],
      st = x < -50 ? 'bench' : x > 50 ? 'lift' : 'robot';
    if (st !== this.station && name !== 'shop') this.frame(st);
    if (sec <= 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return this.jump(name);
    const to = [new V3(...v[0]), new V3(...v[1])],
      far = to[1].distanceTo(this.ctl.target);
    this.fly = {t: 0, d: sec + far / 110, a: [this.cam.position.clone(), this.ctl.target.clone()], b: to, lift: far * 0.16};
  }
  jump(name) {
    const v = VIEWS[name];
    this.viewName = name;
    this.fly = null;
    this.cam.position.set(...v[0]);
    this.ctl.target.set(...v[1]);
    this.ctl.update();
    this.need = 3;
  }

  // Loading ------------------------------------------------------------------------------------------
  async build(onPart) {
    const M = (this.M = {...materials(this.low ? 4 : 8)}),
      loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    Object.assign(M, {
      ball: new THREE.MeshStandardMaterial({color: '#e8c21c'}),
      pine: new THREE.MeshStandardMaterial({color: '#b08a58'}),
      rope: new THREE.MeshStandardMaterial({color: '#d9dde2', roughness: 0.8}),
    });
    // Only the parts of this page are changed, not the wiring simulator's shared set
    for (const k of Object.keys(M)) M[k] = surface(M[k].clone(), k);
    M.up = surface(M.alu.clone(), 'alu', 'y');
    M.bumper = surface(new THREE.MeshStandardMaterial({color: '#10309c'}), 'bumper');
    let done = 0;
    const names = ['shop-near', 'shop-far', 'blocks', 'chassis', 'module', 'elevator', 'flywheel', 'x60', 'systemcore', 'pdh', 'radio', 'breaker', 'battery', 'pigeon', 'canivore', 'candle', 'canrange'],
      step = (p) => p.then((v) => (onPart?.(++done / (names.length + 4)), v));
    const env = step(
        this.load('shop.hdr').then((b) => {
          const d = new HDRLoader().parse(b),
            t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
          t.mapping = THREE.EquirectangularReflectionMapping;
          t.minFilter = t.magFilter = THREE.LinearFilter;
          t.flipY = true;
          t.needsUpdate = true;
          return t;
        }),
      ),
      pics = ['floor', 'near', 'far'].map((n) =>
        step(
          this.load(`shop-${n}.webp`).then(async (b) => {
            const t = new THREE.Texture(await createImageBitmap(new Blob([b], {type: 'image/webp'})));
            t.colorSpace = THREE.SRGBColorSpace;
            t.flipY = false;
            t.anisotropy = 8;
            t.needsUpdate = true;
            return t;
          }),
        ),
      ),
      models = names.map((n) => step(this.load(n + '.glb').then((b) => loader.parseAsync(b, '')).then((g) => g.scene)));
    const [e, tex, got] = await Promise.all([env, Promise.all(pics), Promise.all(models)]);
    if (this.gone) return;
    this.s.environment = e;
    this.s.environmentIntensity = 0.95;
    const G = (this.G = Object.fromEntries(names.map((n, i) => [n, got[i]])));
    for (const n of names) this.dress(G[n]);
    // The room's light was worked out in Blender, so walls and shelves only need showing
    ['near', 'far'].forEach((n, i) => {
      const m = new THREE.MeshBasicMaterial({map: tex[i + 1]});
      G['shop-' + n].traverse((o) => o.isMesh && Object.assign(o, {material: m, castShadow: false, receiveShadow: false}));
      this.s.add(G['shop-' + n]);
    });
    this.mirror = new Reflector(new THREE.PlaneGeometry(300, 228), {shader: FLOOR, textureWidth: this.low ? 256 : 768, textureHeight: this.low ? 256 : 768, multisample: 0});
    this.mirror.rotation.x = -Math.PI / 2;
    this.mirror.position.z = 36;
    const u = this.mirror.material.uniforms;
    u.uBake.value = tex[0];
    u.uCarpet.value = detail('carpet');
    u.uConc.value = detail('concrete');
    this.s.add(this.mirror);
    this.s.add(G.blocks);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({opacity: 0.32}));
    shade.rotation.x = -Math.PI / 2;
    shade.position.y = 0.06;
    shade.receiveShadow = true;
    this.s.add(shade);
    this.robot();
    this.bench();
    this.lift();
    this.air.setLeds(this.leds.map((l) => l.size || 0.2));
    this.ready = true;
    this.need = 4;
    this.sync(0);
  }
  dress(g) {
    g.traverse((o) => {
      if (!o.isMesh) return;
      const n = o.material.name;
      if (n === 'print') {
        Object.assign(o.material, {transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, metalness: 0});
        return;
      }
      if (this.M[n]) o.material = this.M[n];
      o.castShadow = o.receiveShadow = !o.material.transparent;
    });
  }
  part(name, key, at, rot = [0, 0, 0], parent = this.s) {
    const g = this.G[name].clone(true);
    g.position.set(...at);
    g.rotation.set(...rot);
    parent.add(g);
    this.own(g, key);
    return g;
  }
  // Remember which device a model is, and give it status lights of its own
  own(g, key) {
    this.nodes[key] = g;
    g.userData.key = key;
    g.traverse((o) => {
      if (!o.isMesh || !/^led\d/.test(o.name || o.parent?.name)) return;
      o.material = new THREE.MeshStandardMaterial({color: '#20242a', roughness: 0.3, emissive: '#000'});
      o.castShadow = false;
      this.leds.push({key, i: +/led(\d+)/.exec(o.name.startsWith('led') ? o.name : o.parent.name)[1], m: o.material, o});
    });
  }
  robot() {
    const R = (this.bot = new THREE.Group());
    R.position.copy(ROBOT);
    this.s.add(R);
    R.add(this.G.chassis);
    this.mods = {};
    MODS.forEach((m) => {
      const g = this.G.module.clone(true),
        q = {g, way: '', turn: 0, side: 1, az: null, roll: null, spin: [], steer: [], fix: []};
      g.traverse((o) => {
        // Motors, encoder, wheel fork and lettering are the same part in both module versions
        const whole = (p) => p && (/^(az|drive|steer|encoder)$/.test(p.name) || whole(p.parent));
        if (/^(az|drive|steer|encoder)$/.test(o.name) || (o.material?.name === 'print' && !whole(o))) q.fix.push([o, o.scale.x]);
        if (o.name === 'az') q.az = o;
        if (o.name === 'roll') q.roll = o;
        if (/^sp_/.test(o.name)) q.spin.push([o, +o.name.slice(3) / 1000, !whole(o)]);
        if (/^st_/.test(o.name)) q.steer.push([o, +o.name.slice(3) / 1000]);
      });
      R.add(g);
      this.mods[m] = q;
      const at = (n) => g.getObjectByName(n);
      this.own(at('drive'), 'd' + m);
      this.own(at('steer'), 's' + m);
      this.own(at('encoder'), 'c' + m);
      // Shown while you place the modules: the wheel from above, with a dot on the bevel gear side
      const mark = (q.mark = new THREE.Group()),
        flat = (geo, color, x) => {
          const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color, depthTest: false, transparent: true, fog: false, toneMapped: false}));
          o.rotation.x = -Math.PI / 2;
          o.position.x = x;
          o.renderOrder = 20;
          mark.add(o);
        };
      flat(new THREE.PlaneGeometry(1.9, 4.6), '#10151c', 0);
      flat(new THREE.PlaneGeometry(1.4, 4.1), '#9be12c', 0);
      flat(new THREE.CircleGeometry(0.62, 24), '#ffc21a', 1.45);
      mark.position.set(m[1] === 'L' ? -12.13 : 12.13, 0.25, m[0] === 'F' ? -12.13 : 12.13);
      mark.visible = false;
      R.add(mark);
    });
    this.placeModules();
    const Q = Math.PI / 2;
    this.part('battery', 'battery', [0, 0, 8.6], [0, 0, 0], R);
    this.part('pdh', 'pdh', [0, 0, 2.9], [0, -Q, 0], R);
    this.part('breaker', 'breaker', [-10.4, 0, 1.4], [0, Math.PI, 0], R);
    this.part('systemcore', 'systemcore', [-2.3, 0, -3.4], [0, 0, 0], R);
    this.part('canivore', 'canivore', [2.6, 0, -3.4], [0, 0, 0], R);
    this.part('radio', 'radio', [10.4, 0, 0.6], [0, 0, 0], R);
    this.part('pigeon', 'pigeon', [4.9, 0, -5.2], [0, 0, 0], R);
    this.part('candle', 'candle', [0, 0, -9.6], [0, 0, 0], R);
    // Behind the battery and above the bumpers, so it can be seen from every side
    const rsl = signalLight(this.M);
    rsl.g.position.set(2.4, 0, 12.3);
    rsl.g.userData.key = 'rsl';
    this.nodes.rsl = rsl.g;
    R.add(rsl.g);
    this.leds.push({key: 'rsl', i: 0, m: rsl.lens, o: rsl.glow, size: 1.05, dark: '#c75a06', lit: '#d96a0a', gain: 1.5, dim: 0.5});
    this.wires = loom(R, (k) => this.nodes[k], this.M);
    this.bumpers(R);
    // Addressable strip along the front rail
    const n = 20;
    this.strip = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.06, 0.3), new THREE.MeshBasicMaterial(), n);
    const x = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      this.strip.setMatrixAt(i, x.makeTranslation(-8.55 + i * 0.9, 2.06, -14.0));
      this.strip.setColorAt(i, new THREE.Color(0, 0, 0));
    }
    R.add(this.strip);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.03, 0.42), this.M.white);
    tape.position.set(0, 2.03, -14.0);
    R.add(tape);
  }
  // The MK4n comes in two mirrored versions, A and B. Neighbouring corners use different ones, so the motors of a
  // pair can both sit along the sides, or both along the front and back. Returns true when something moved
  placeModules() {
    let moved = false;
    for (const m of MODS) {
      const q = this.mods[m],
        way = this.world.place.way[m];
      if (q.way === way) continue;
      moved = true;
      q.way = way;
      const [turn, side] = (way === 'side' ? {FL: [0, 1], FR: [0, -1], BL: [0.5, -1], BR: [0.5, 1]} : {FL: [0.25, -1], FR: [-0.25, 1], BL: [0.25, 1], BR: [-0.25, -1]})[m];
      q.turn = turn;
      q.side = side;
      q.g.rotation.y = turn * TAU;
      q.g.scale.x = side;
      for (const [o, sx] of q.fix) o.scale.x = sx * side;
    }
    return moved;
  }
  // Pool noodles in worn fabric, with the team number the rules ask for on every side
  bumpers(R) {
    const g = (this.bump = new THREE.Group()),
      sh = rr(35.2, 35.2, 2.6);
    sh.holes.push(rr(29.7, 29.7, 0.1, 0, 0, true));
    const geo = new THREE.ExtrudeGeometry(sh, {depth: 2.6, bevelEnabled: true, bevelSize: 1.15, bevelOffset: -1.15, bevelThickness: 1.2, bevelSegments: 8, curveSegments: 20});
    const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2).translate(0, 1.2, 0), this.M.bumper);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    for (let i = 0; i < 4; i++) {
      const t = print(13, 4.2, (c, T) => T('9609', 0, 0.12, 4.1, {c: '#f3f4f2', w: 800}), 60);
      Object.assign(t.material, {roughness: 0.75});
      const h = new THREE.Group();
      t.position.set(0, 2.5, 17.63);
      h.rotation.y = (i * Math.PI) / 2;
      h.add(t);
      g.add(h);
    }
    g.position.y = 0.3;
    R.add(g);
    this.bumpUp = 0;
  }
  bench() {
    const g = this.G.flywheel;
    g.position.copy(BENCH);
    this.s.add(g);
    this.wheel = g.getObjectByName('fly');
    this.flyMotor = this.part('x60', 'fly', [-3.53 - 1.28, 5.2, 0], [0, -Math.PI / 2, 0], g);
  }
  lift() {
    const g = this.G.elevator;
    g.position.copy(LIFT);
    this.s.add(g);
    const at = (n) => g.getObjectByName(n);
    // Uprights are brushed along their length
    g.traverse((o) => o.isMesh && o.material === this.M.alu && (o.material = this.M.up));
    this.el3 = Object.fromEntries(['drum', 'jack', 'pinion0', 'pinion1', 'pulley', 'idler', 'carriage', 'ball'].map((n) => [n, at(n)]));
    ['elevL', 'elevR'].forEach((k, i) => {
      const p = at('at-motor' + i).position;
      this.part('x60', k, [p.x + 1.28, p.y, p.z], [0, Math.PI / 2, 0], g);
    });
    const c = at('at-canrange').position;
    this.part('canrange', 'range', [c.x, c.y, c.z], [0, 0, 0], g);
    // Rope: straight runs are stretched every frame, the wraps round the pulleys never change
    const geo = new THREE.CylinderGeometry(0.055, 0.055, 1, 8).translate(0, 0.5, 0),
      run = () => {
        const m = new THREE.Mesh(geo, this.M.rope);
        m.castShadow = true;
        g.add(m);
        return m;
      },
      wrap = (y, z, r, a, b) => {
        const p = [];
        for (let i = 0; i <= 20; i++) {
          const t = a + ((b - a) * i) / 20;
          p.push(new V3(0, y + Math.sin(t) * r, z + Math.cos(t) * r));
        }
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, 0.055, 8), this.M.rope));
      };
    // Tangent from the drum up to the head pulley, on the outer side of both
    const D = [4.2, 5.6, 1.05],
      P = [1.2, 64.5, 1.22],
      I = [0.6, 2.7, 0.52];
    const outer = (A, B, side) => {
      const dz = B[0] - A[0],
        dy = B[1] - A[1],
        d = Math.hypot(dz, dy),
        c1 = Math.atan2(dy, dz) + side * Math.acos((A[2] - B[2]) / d);
      return [c1, new V3(0, A[1] + Math.sin(c1) * A[2], A[0] + Math.cos(c1) * A[2]), new V3(0, B[1] + Math.sin(c1) * B[2], B[0] + Math.cos(c1) * B[2])];
    };
    const [a1, p1, p2] = outer(D, P, -1),
      cross = (A, B, side) => {
        const dz = B[0] - A[0],
          dy = B[1] - A[1],
          d = Math.hypot(dz, dy),
          c1 = Math.atan2(dy, dz) + side * Math.acos((A[2] + B[2]) / d);
        return [c1, new V3(0, A[1] + Math.sin(c1) * A[2], A[0] + Math.cos(c1) * A[2]), new V3(0, B[1] - Math.sin(c1) * B[2], B[0] - Math.cos(c1) * B[2])];
      };
    const [a2, q1, q2] = cross(D, I, 1);
    this.ropes = [run(), run(), run(), run()];
    this.stretch(this.ropes[0], p1, p2);
    this.stretch(this.ropes[1], q1, q2);
    wrap(P[1], P[0], P[2], a1, Math.PI);
    wrap(I[1], I[0], I[2], a2 + Math.PI > Math.PI * 1.2 ? a2 - Math.PI : a2 + Math.PI, -Math.PI);
    this.ropeAt = [P[0] - P[2], P[1], I[0] - I[2], I[1]];
  }
  stretch(m, a, b) {
    const d = b.clone().sub(a),
      l = d.length();
    m.position.copy(a);
    m.scale.set(1, l, 1);
    m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.divideScalar(l));
  }

  // Every frame --------------------------------------------------------------------------------------
  sync(dt) {
    const w = this.world,
      sw = w.swerve;
    this.t += dt;
    if (this.placeModules()) {
      // The motors moved, so their wires have to follow
      this.wires.traverse((o) => o.geometry?.dispose());
      this.wires.removeFromParent();
      this.wires = loom(this.bot, (k) => this.nodes[k], this.M);
      this.need = 4;
    }
    for (const m of MODS) {
      const q = this.mods[m],
        a = sw.angle(m),
        roll = sw.wheel(m);
      q.az.rotation.y = q.side * (a - q.turn) * TAU;
      q.mark.rotation.y = a * TAU;
      q.mark.visible = !!this.placing;
      q.roll.rotation.x = -roll * TAU;
      for (const [o, r, plate] of q.spin) o.rotation.y = -roll * TAU * r * (plate ? q.side : 1);
      for (const [o, r] of q.steer) o.rotation.y = q.side * a * TAU * r;
    }
    const tilt = w.get('pigeon').tilt,
      driving = sw.mode === 'drive',
      B = this.bot;
    this.G.blocks.visible = !driving;
    B.position.set(ROBOT.x + (driving ? sw.pose[0] : 0), driving ? 1.75 : ROBOT.y + Math.sin((tilt * Math.PI) / 180) * 13, ROBOT.z - (driving ? sw.pose[1] : 0));
    B.rotation.set(0, driving ? sw.pose[2] : 0, (-tilt * Math.PI) / 180);
    if (driving && this.station === 'robot') {
      this.key.target.position.set(B.position.x, 4, B.position.z);
      this.key.position.copy(this.key.target.position).add(new V3(-26, 78, 40));
    }
    const f = w.motor('fly').pos * TAU;
    this.wheel.rotation.x = -f;
    const sh = this.shaft('fly');
    if (sh) sh.rotation.z = f;
    const e = this.el3,
      p = w.motor('elevL').pos * TAU,
      turn = p / ELEV.ratio;
    // Going up pulls the rope down onto the front of the drum. Each gear mesh turns the other way
    e.drum.rotation.x = turn;
    e.jack.rotation.x = (-turn * 36) / 20;
    e.pinion0.rotation.x = e.pinion1.rotation.x = p;
    for (const k of ['elevL', 'elevR']) {
      const q = this.shaft(k);
      if (q) q.rotation.z = p;
    }
    e.pulley.rotation.x = (w.elev.y / 1.22) % TAU;
    e.idler.rotation.x = (w.elev.y / 0.52) % TAU;
    const cy = 17 + w.elev.y;
    e.carriage.position.y = cy;
    e.ball.visible = w.elev.ball;
    const [tz, ty, bz, by] = this.ropeAt;
    this.stretch(this.ropes[2], new V3(0, cy + 4.3, 0.02), new V3(0, ty, tz));
    this.stretch(this.ropes[3], new V3(0, by, bz), new V3(0, cy - 4.3, 0.1));
    // Bumpers lift off when a lesson needs a clear look at the wheels
    const want = this.bumpersOn ?? !['module', 'wheels', 'devices', 'top', 'place', 'candle', 'mFL', 'mFR', 'mBL', 'mBR'].includes(this.viewName) ? 0 : 1,
      go = Math.sign(want - this.bumpUp) * dt * 1.2;
    this.bumpUp = Math.abs(want - this.bumpUp) <= Math.abs(go) || !dt ? want : this.bumpUp + go;
    this.bump.position.y = 0.3 + ease(this.bumpUp) * 46;
    this.bump.visible = this.bumpUp < 0.98;
    this.lights();
  }
  shaft(k) {
    return (this.shafts ||= {})[k] ?? (this.shafts[k] = this.nodes[k].getObjectByName('shaft') || null);
  }
  lights() {
    const w = this.world,
      t = this.t;
    for (const l of this.leds) {
      const d = w.motor(l.key);
      let c = 'off';
      // Solid while the robot is on but disabled, blinking while it is enabled
      if (l.key === 'rsl') c = w.ds.enabled && t % 1 > 0.5 ? 'off' : 'orange';
      else if (!d) {
        c = l.key === 'systemcore' || l.key === 'radio' || l.key === 'pdh' ? 'green' : l.key === 'canivore' ? (l.i < 2 && t % (0.5 - l.i * 0.2) < 0.2 ? 'green' : 'off') : 'off';
        if (l.key === 'canivore' && w.canivores[0].blinkUntil > w.t) c = t % 0.1 < 0.05 ? 'orange' : 'off';
      } else c = ledAt(d.led(), l.i % 2, t, d.duty);
      if (l.c === c) continue;
      l.c = c;
      l.m.emissive.set(COLOR[c]);
      l.m.emissiveIntensity = c === 'off' ? 0 : (l.gain ?? 2.6);
      l.m.color.set(c === 'off' ? l.dark || '#2a2f36' : l.lit || '#000');
      this.need = Math.max(this.need, 1);
    }
    // Only these points reach the bloom
    const at = this.air.g.attributes,
      p = new V3(),
      k = new THREE.Color();
    this.leds.forEach((l, i) => {
      l.o.getWorldPosition(p);
      at.position.setXYZ(i, p.x, p.y, p.z);
      k.set(COLOR[l.c]);
      const g = 1.5 * (l.dim ?? 1);
      at.color.setXYZ(i, k.r * g, k.g * g, k.b * g);
    });
    at.position.needsUpdate = at.color.needsUpdate = true;
    this.air.t = t;
    const cd = w.get('candle'),
      col = new THREE.Color();
    for (let i = 0; i < cd.count; i++) {
      const q = cd.led3(i);
      this.strip.setColorAt(i, col.setRGB(q[0] * 1.5 + 0.03, q[1] * 1.5 + 0.03, q[2] * 1.5 + 0.03));
    }
    this.strip.instanceColor.needsUpdate = true;
  }
  tick(dt) {
    if (!this.ready) return;
    const f = this.fly;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.d);
      const k = ease(f.t);
      this.cam.position.lerpVectors(f.a[0], f.b[0], k);
      this.cam.position.y += Math.sin(k * Math.PI) * f.lift;
      this.ctl.target.lerpVectors(f.a[1], f.b[1], k);
      if (f.t >= 1) this.fly = null;
      this.need = 2;
    }
    const w = this.world;
    if (w.swerve.mode === 'drive' && this.viewName === 'drive' && !f) {
      const p = this.bot.position,
        d = new V3(p.x * 0.7 + 1, 4, p.z * 0.75 - 4).sub(this.ctl.target).multiplyScalar(Math.min(1, dt * 2.5));
      this.ctl.target.add(d);
      this.cam.position.addScaledVector(d, 0.6);
    }
    this.ctl.update();
    this.sync(dt);
  }
  render() {
    if (this.ready) this.comp.render();
  }
  // Where a device is on the page, for labels. Null when behind the camera
  screen(key) {
    const g = this.nodes[key];
    if (!g || !this.ready) return null;
    const b = (g.userData.mid ||= (() => {
      g.updateWorldMatrix(true, true);
      return g.worldToLocal(new THREE.Box3().setFromObject(g).getCenter(new V3()));
    })());
    const p = g.localToWorld(b.clone()).project(this.cam);
    return p.z > 1 ? null : [((p.x + 1) / 2) * this.el.clientWidth, ((1 - p.y) / 2) * this.el.clientHeight];
  }
  pick(ev) {
    if (!this.ready) return null;
    const r = this.r.domElement.getBoundingClientRect(),
      c = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2);
    this.ray ||= new THREE.Raycaster();
    this.ray.setFromCamera(c, this.cam);
    const h = this.ray.intersectObjects([this.bot, this.G.flywheel, this.G.elevator], true)[0];
    for (let o = h?.object; o; o = o.parent) if (o.userData.key) return o.userData.key;
    return null;
  }
}
// Colour of one status light at time t. i is 0 or 1
export function ledAt(state, i, t, duty = 0) {
  const c = LED_CODES[state] || LED_CODES.disabled;
  if (c.solid) return c.a;
  const per = c.rate ? 0.34 - Math.min(1, Math.abs(duty)) * 0.27 : c.t,
    on = Math.floor(t / per) % 2 === 0;
  if (c.swap) return on === !i ? c.a : c.b;
  if (c.boot) return i ? 'off' : on ? 'green' : 'orange';
  if (c.alt || c.walk) return on === !i ? c.a : 'off';
  return on ? (i ? c.b : c.a) : 'off';
}
