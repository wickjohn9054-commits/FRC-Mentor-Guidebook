// three.js scene: lighting, parts, wires, effects, picking and camera.
import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {workshopMap} from './env.js';
import {ScenePass, gradeShader} from './fx.js';
import {Inspector} from './inspect.js';
import {buildPart, fuseMesh, materials, Kit} from './models.js';
import {endMesh} from './plugs.js';
import {MECH, buildFrame} from './mechs.js';
import {CABLE_KINDS, WIRE_TYPES, wireLook} from './data.js';

const ENV = 0.95;
const V3 = THREE.Vector3,
  tmp = new V3(),
  tq = new THREE.Quaternion();
const lerp = (a, b, t) => a + (b - a) * t,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const COL = {off: 0x20242a, r: 0xff2a1a, o: 0xff8a12, g: 0x2bff5a, b: 0x2a7bff, y: 0xffd21f, w: 0xffffff, c: 0x39d6ff};
const heatRamp = [
  [25, 0x14306b],
  [45, 0x1c7fb8],
  [70, 0x2fbf71],
  [105, 0xf4d03f],
  [160, 0xff7a1a],
  [260, 0xff2415],
  [700, 0xffffff],
].map(([t, c]) => [t, new THREE.Color(c)]);
export function heatColor(T, out = new THREE.Color()) {
  for (let i = 1; i < heatRamp.length; i++)
    if (T <= heatRamp[i][0]) {
      const [a, ca] = heatRamp[i - 1],
        [b, cb] = heatRamp[i];
      return out.copy(ca).lerp(cb, clamp((T - a) / (b - a), 0, 1));
    }
  return out.set(0xffffff);
}

// Status light patterns, following the vendors' published blink codes
function ledColor(type, key, i, t, f) {
  const sq = (hz, ph = 0) => (t * hz + ph) % 1 < 0.5,
    alt = i % 2 === 0;
  if (key === 'off') return 0;
  if (type === 'x60' || type === 'x44') {
    switch (key) {
      case 'nocan':
        return sq(2.5) === alt ? COL.r : 0;
      case 'dis':
        return sq(1.6) ? COL.o : 0;
      case 'neutral':
        return COL.o;
      case 'fwd':
        return sq(2 + Math.abs(f.duty) * 9) ? COL.g : 0;
      case 'rev':
        return sq(2 + Math.abs(f.duty) * 9) ? COL.r : 0;
      case 'limit':
        return sq(3, alt ? 0 : 0.25) ? COL.r : 0;
      case 'thermal':
        return sq(2, alt ? 0 : 0.25) ? COL.o : 0;
    }
  }
  if (type === 'cancoder') return key === 'nocan' ? (sq(0.8) ? COL.r : 0) : sq(5) ? COL.g : 0;
  if (type === 'canrange' || type === 'candi')
    return key === 'nocan' ? (sq(2.5) === alt ? COL.r : 0) : sq(2.5) === alt ? (key === 'dis2' ? COL.o : COL.g) : 0;
  if (type === 'candle') return sq(2) ? (key === 'nocan1' ? COL.r : key === 'dis1' ? COL.o : COL.g) : 0;
  if (type === 'canivore')
    return key === 'dbl'
      ? t % 1.2 < 0.12 || (t % 1.2 > 0.24 && t % 1.2 < 0.36)
        ? i === 0
          ? COL.r
          : 0
        : 0
      : i === 0
        ? sq(2)
          ? COL.g
          : 0
        : i === 1
          ? sq(5)
            ? COL.g
            : 0
          : 0;
  if (type === 'pdh') return key === 'green' ? COL.g : COL.b;
  if (type === 'systemcore') return i === 0 ? COL.g : i === 1 ? (key === 'boot' ? 0 : key === 'en' ? (sq(1.6) ? COL.y : 0) : COL.y) : 0;
  if (type === 'roborio')
    return i === 0 ? COL.g : i === 1 ? (key === 'boot' ? (sq(3) ? COL.o : 0) : 0) : key === 'en' ? COL.g : key === 'boot' ? 0 : COL.o;
  if (type === 'radio')
    return i === 0 ? COL.g : key === 'boot' ? (i === 1 && sq(3) ? COL.g : 0) : i === 1 ? (sq(1) ? COL.g : 0) : i === 2 ? 0 : COL.g;
  if (type === 'limelight')
    return key === 'boot' ? (i === 3 && sq(2) ? COL.g : 0) : Math.floor(Math.abs(((t * 4) % 12) - 6)) === i ? COL.g : 0;
  if (key === 'boot') return sq(3) ? COL.g : 0;
  if (key === 'nodata') return sq(1) ? COL.o : 0;
  if (type === 'beamRx') return f.sees ? COL.o : COL.g;
  return COL.g;
}

// Wire has stiffness, so round off sharp bends but keep both ends where they plug in
function soften(p, passes = 5) {
  for (let k = 0; k < passes; k++) {
    let a = p[2].clone();
    for (let i = 3; i < p.length - 3; i++) {
      const c = p[i].clone();
      p[i]
        .multiplyScalar(0.5)
        .addScaledVector(a, 0.25)
        .addScaledVector(p[i + 1], 0.25);
      a = c;
    }
  }
  return p;
}

// Three digit segment meter. Dark segments stay faintly visible, as on the real part
const SEG = {0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg'};
function sevenSeg(g, text) {
  g.fillStyle = '#262823';
  g.fillRect(0, 0, 192, 88);
  const digits = text.replace('.', '').padStart(3),
    W = 32,
    H = 30;
  g.save();
  g.translate(24, 13);
  g.transform(1, 0, -0.1, 1, 6, 0);
  [...digits].forEach((n, i) => {
    const x = i * 52,
      bar = (on, a, b, w, h) => {
        g.fillStyle = on ? '#f6f2b0' : '#4d5047';
        g.beginPath();
        g.roundRect(x + a, b, w, h, 2.5);
        g.fill();
      },
      on = SEG[n] || '';
    for (const [k, y] of [
      ['a', 0],
      ['g', H],
      ['d', 2 * H],
    ])
      bar(on.includes(k), 3, y - 3, W - 6, 6);
    for (const [k, a, y] of [
      ['f', 0, 0],
      ['b', W, 0],
      ['e', 0, H],
      ['c', W, H],
    ])
      bar(on.includes(k), a - 3, y + 3, 6, H - 6);
    if (i < 2) bar(!!text && i === 1, W + 9, 2 * H - 3, 6, 6);
  });
  g.restore();
}

export class View {
  constructor(el, sim) {
    this.el = el;
    this.sim = sim;
    this.dirty = true;
    this.pv = new Map();
    this.wv = new Map();
    this.mv = [];
    this.thermal = false;
    this.marks = [];
    this.reg = {wheels: {}};
    this.fx = [];
    this.t = 0;
    this.quality = 'auto';
    const r = (this.r = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'}));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.92;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    el.append(r.domElement);
    r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    const s = (this.s = new THREE.Scene());
    const env = workshopMap();
    s.environment = env;
    s.environmentIntensity = ENV;
    s.background = env;
    s.backgroundBlurriness = 0.16;
    s.backgroundIntensity = 0.5;
    const key = (this.key = new THREE.DirectionalLight('#fff1dc', 2.3));
    key.position.set(-14, 34, 16);
    key.castShadow = true;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3.5;
    Object.assign(key.shadow.camera, {left: -27, right: 27, top: 27, bottom: -27, near: 5, far: 90});
    s.add(key);
    const rim = new THREE.DirectionalLight('#a9ccff', 0.7);
    rim.position.set(20, 14, -22);
    s.add(rim);
    this.flash = new THREE.PointLight('#ffb35c', 0, 26, 1.6);
    s.add(this.flash);
    this.cam = new THREE.PerspectiveCamera(36, 1, 0.4, 320);
    this.ctl = new OrbitControls(this.cam, r.domElement);
    Object.assign(this.ctl, {
      enableDamping: true,
      dampingFactor: 0.12,
      minDistance: 3,
      maxDistance: 95,
      maxPolarAngle: Math.PI * 0.49,
      zoomToCursor: true,
    });
    this.ctl.addEventListener('change', () => {
      this.dirty = true;
    });
    this.root = new THREE.Group();
    s.add(this.root);
    this.stage();
    this.makePoints();
    this.makeFx();
    this.ray = new THREE.Raycaster();
    this.sel = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({color: '#fad117', depthTest: false, transparent: true}),
    );
    this.sel.visible = false;
    this.sel.renderOrder = 8;
    s.add(this.sel);
    this.setQuality('auto');
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.resize();
  }
  dispose() {
    this.ro.disconnect();
    this.ctl.dispose();
    this.scenePass?.dispose();
    this.comp?.dispose();
    this.r.dispose();
    this.r.forceContextLoss?.();
    this.r.domElement.remove();
  }

  stage() {
    // Plywood bench top, or shop floor for the drivetrain
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#b08c62';
    g.fillRect(0, 0, 1024, 1024);
    let sd = 3;
    const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 520; i++) {
      const y = rn() * 1024,
        a = 6 + rn() * 22,
        l = rn() * 6;
      g.strokeStyle = `rgba(${rn() > 0.5 ? '92,62,34' : '214,180,136'},${0.05 + rn() * 0.12})`;
      g.lineWidth = 0.6 + rn() * 2.4;
      g.beginPath();
      for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x / 190 + l) * a);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    this.bench = new THREE.Mesh(new THREE.BoxGeometry(76, 1.6, 46), new THREE.MeshStandardMaterial({map: t, roughness: 0.62}));
    this.bench.position.y = -1.05;
    this.bench.receiveShadow = true;
    this.s.add(this.bench);
    this.makeFloor();
  }
  // Field carpet. It slides under the robot as the wheels turn, so driving looks like driving.
  makeFloor() {
    const S = 512,
      c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d'),
      im = g.createImageData(S, S);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = 78 + Math.random() * 46 + (Math.random() > 0.94 ? 26 : 0);
      im.data[i] = v;
      im.data[i + 1] = v * 1.01;
      im.data[i + 2] = v * 1.05;
      im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    // Short directional fibres
    for (let i = 0; i < 5200; i++) {
      const x = Math.random() * S,
        y = Math.random() * S,
        a = Math.random() * 6.3,
        v = 60 + Math.random() * 90;
      g.strokeStyle = `rgba(${v},${v},${v * 1.05},.45)`;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(60, 60);
    t.anisotropy = 8;
    this.floor = new THREE.Group();
    const carpet = new THREE.Mesh(
      new THREE.PlaneGeometry(720, 720),
      new THREE.MeshStandardMaterial({map: t, bumpMap: t, bumpScale: 1.4, roughness: 1, envMapIntensity: 0.7}),
    );
    carpet.rotation.x = -Math.PI / 2;
    carpet.receiveShadow = true;
    this.floor.add(carpet);
    // Tape lines every ten feet
    const tape = {};
    for (const [n, col] of Object.entries({red: '#b3222a', blue: '#1f4fb0', white: '#d9dbde'})) {
      const k = [];
      for (let i = -3; i <= 3; i++) {
        const which = ['white', 'red', 'blue'][(((i + 3) % 3) + 3) % 3];
        if (which !== n) continue;
        k.push(new THREE.PlaneGeometry(2, 720).rotateX(-Math.PI / 2).translate(i * 120 + 36, 0.02, 0));
        k.push(new THREE.PlaneGeometry(720, 2).rotateX(-Math.PI / 2).translate(0, 0.03, i * 120 + 44));
      }
      tape[n] = new THREE.Mesh(mergeGeometries(k), new THREE.MeshStandardMaterial({color: col, roughness: 0.55}));
      tape[n].receiveShadow = true;
      this.floor.add(tape[n]);
    }
    this.mat = new THREE.Group();
    this.mat.add(this.floor);
    this.mat.position.y = -1.77;
    this.s.add(this.mat);
    this.s.fog = new THREE.Fog('#2b2621', 80, 250);
  }
  // Put the carpet where the robot has driven to. The pattern repeats every 360 in.
  place(pose) {
    const w = (v) => ((((v + 180) % 360) + 360) % 360) - 180;
    this.floor.position.set(-w(pose[0]), 0, -w(pose[1]));
    this.mat.rotation.y = -pose[2];
  }
  setQuality(q) {
    this.quality = q;
    const n = devicePixelRatio || 1;
    this.dpr = q === 'low' ? Math.min(1, n) : q === 'high' ? n : q === 'ultra' ? Math.max(2, n) : Math.min(n, 2);
    const sz = q === 'low' ? 1024 : q === 'ultra' ? 4096 : 2048;
    if (this.key.shadow.mapSize.x !== sz) {
      this.key.shadow.mapSize.set(sz, sz);
      this.key.shadow.map?.dispose();
      this.key.shadow.map = null;
    }
    this.useComp = q !== 'low';
    if (this.useComp && !this.comp) {
      this.comp = new EffectComposer(this.r, new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType}));
      this.comp.addPass((this.scenePass = new ScenePass(this.s, this.cam)));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.2, 0.45, 1.5);
      this.comp.addPass(this.bloom);
      this.comp.addPass(new ShaderPass(gradeShader));
      this.comp.addPass(new OutputPass());
    }
    if (this.scenePass) {
      const n = q === 'ultra' ? 28 : q === 'high' ? 20 : 14;
      if (this.scenePass.ao.defines.SAMPLES !== n) {
        this.scenePass.ao.defines.SAMPLES = n;
        this.scenePass.ao.needsUpdate = true;
      }
    }
    this.ft = 0;
    this.fn = 0;
    this.resize();
    this.shadow();
  }
  shadow() {
    this.r.shadowMap.needsUpdate = true;
    this.dirty = true;
  }
  resize() {
    const w = this.el.clientWidth || 2,
      h = this.el.clientHeight || 2;
    this.w = w;
    this.h = h;
    this.r.setPixelRatio(this.dpr);
    this.r.setSize(w, h, false);
    if (this.comp) {
      this.comp.setPixelRatio(this.dpr);
      this.comp.setSize(w, h);
    }
    this.cam.aspect = w / h;
    this.cam.fov = w < h ? 52 : 36;
    this.cam.updateProjectionMatrix();
    this.pmat && (this.pmat.uniforms.dpr.value = this.dpr);
    this.dirty = true;
  }

  // ── loading ─────────────────────────────────────────────────
  load(scene) {
    this.inspect(null);
    this.scene = scene;
    this.gridInit();
    this.root.traverse((o) => {
      if (o.geometry && !o.userData.keep) o.geometry.dispose();
    });
    this.root.clear();
    this.pv.clear();
    this.wv.clear();
    this.mv = [];
    this.reg = {wheels: {}};
    this.sel.visible = false;
    this.smokeClear();
    const M = materials(),
      [w, d] = scene.board,
      sw = scene.frame === 'swerve',
      k = new Kit();
    if (sw) {
      // Belly pan with the corners cut away for the wheels
      k.tile(27.5, 0.12, 17.6, M.pan, 0, -0.07, 0);
      for (const e of [-1, 1]) k.tile(17.6, 0.12, 4.95, M.pan, 0, -0.07, e * 11.275);
    } else k.tile(w, 0.12, d, M.pan, 0, -0.07, 0);
    if (!sw) for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.35, 0.16, M.rubber, x * (w / 2 - 0.8), -0.19, z * (d / 2 - 0.8));
    this.root.add(k.done());
    this.bench.visible = !sw;
    this.mat.visible = sw;
    this.place([0, 0, 0]);
    if (scene.frame) buildFrame(this.root, scene.frame);
    for (const m of this.sim.mechs) {
      const b = MECH[m.type](this.root, m, this.reg);
      this.mv.push({m, ...b});
      b.update(m.pos, 0);
    }
    for (const p of this.sim.parts.values()) this.addPart(p);
    this.root.updateMatrixWorld(true);
    this.syncWires();
    this.frameAll(true);
    this.shadow();
  }
  addPart(p) {
    const b = buildPart(p.def),
      o = p.o,
      g = b.group,
      pos = o.pos || [0, 0, 0];
    g.position.set(pos[0], o.structure || o.on || !p.def.axis ? pos[1] : p.def.keel + 0.02, pos[2]);
    if (o.rot) g.rotation.set(...o.rot);
    if (b.shaft && (o.structure || o.on)) b.shaft.scale.z = 0.5; // cut to length inside a mechanism
    const par = o.on && this.mv.find((x) => x.m.id === o.on)?.node;
    (par || this.root).add(g);
    g.userData.part = p.id;
    b.slots = {};
    for (const s of p.def.slots) {
      const h = new THREE.Group();
      h.position.set(...s.pos);
      if (s.ang) h.rotation.y = s.ang;
      if (p.type === 'mpm') h.rotation.y = Math.PI / 2;
      const hit = new THREE.Mesh(
        new THREE.BoxGeometry(s.type === 'ato' ? 0.9 : 0.55, 0.6, s.type === 'ato' ? 0.4 : 0.36),
        new THREE.MeshBasicMaterial({visible: false}),
      );
      hit.position.y = 0.2;
      hit.userData = {part: p.id, slot: s.id};
      h.add(hit);
      g.add(h);
      b.slots[s.id] = {h, key: '', fuse: null};
    }
    if (b.disp) {
      const c = document.createElement('canvas');
      c.width = 192;
      c.height = 88;
      const t = new THREE.CanvasTexture(c);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(b.disp.w, b.disp.h), new THREE.MeshBasicMaterial({map: t, toneMapped: false}));
      m.rotation.x = -Math.PI / 2;
      m.position.set(...b.disp.pos);
      g.add(m);
      b.dispC = c;
      b.dispT = t;
      b.dispV = null;
    }
    b.p = p;
    this.pv.set(p.id, b);
    this.syncFuses(p);
    this.dirty = true;
    return b;
  }
  removePart(id) {
    const b = this.pv.get(id);
    if (b) {
      b.group.removeFromParent();
      this.pv.delete(id);
      this.shadow();
    }
  }
  rebuildPart(id) {
    this.removePart(id);
    this.addPart(this.sim.parts.get(id));
    this.root.updateMatrixWorld(true);
    if (this.thermal) this.setThermal(true);
    this.shadow();
  }
  syncFuses(p) {
    const b = this.pv.get(p.id);
    for (const s of p.def.slots) {
      const f = p.st.slots[s.id].fuse,
        k = f ? f.fam + f.amps : '',
        q = b.slots[s.id];
      if (q.key === k) continue;
      q.key = k;
      if (q.fuse) {
        q.fuse.removeFromParent();
        this.anims = (this.anims || []).filter((a) => a.o !== q.fuse);
      }
      q.fuse = null;
      if (f) {
        q.fuse = fuseMesh(f, s.big);
        q.fuse.traverse((m) => {
          if (m.isMesh) {
            m.userData.mat0 = m.material;
            m.userData.keep = true;
          }
        });
        q.fuse.position.y = 1.6;
        q.h.add(q.fuse);
        (this.anims ||= []).push({o: q.fuse, t: 0});
      }
    }
    this.shadow();
  }

  // ── wires ───────────────────────────────────────────────────
  portWorld(ref, pin) {
    const b = this.pv.get(ref.p),
      q = b.p.def.ports.find((x) => x.id === ref.port);
    const i = pin === undefined ? 0 : q.pins.indexOf(pin) - (q.pins.length - 1) / 2,
      a = q.ax;
    return {
      pos: new V3(q.pos[0] + a[0] * i * q.sp, q.pos[1] + a[1] * i * q.sp, q.pos[2] + a[2] * i * q.sp).applyMatrix4(b.group.matrixWorld),
      dir: new V3(...q.dir).normalize().applyQuaternion(b.group.getWorldQuaternion(tq)),
      q,
    };
  }
  obstacles() {
    if (this.obs) return this.obs;
    this.obs = [];
    for (const b of this.pv.values()) {
      if (b.p.o.on || b.p.o.structure) continue;
      const [w, h, d] = b.p.def.size,
        y = b.p.def.axis ? b.p.def.r * 2 : h;
      const r = Math.abs(Math.sin(b.group.rotation.y)) > 0.7;
      this.obs.push([
        b.group.position.x,
        b.group.position.z,
        (r ? d : w) / 2 + 0.12,
        (r ? w : d) / 2 + 0.12,
        y + (b.p.def.pd ? 0.55 : 0.08),
      ]);
    }
    return this.obs;
  }
  ground(x, z) {
    let y = 0.08;
    // Mechanisms stand on their own plate, a quarter inch up
    for (const {pan} of this.mv) if (pan && Math.abs(x - pan[0]) < pan[2] + 0.15 && Math.abs(z - pan[1]) < pan[3] + 0.15) y = 0.23;
    for (const o of this.obstacles()) if (Math.abs(x - o[0]) < o[2] && Math.abs(z - o[1]) < o[3]) y = Math.max(y, o[4]);
    return y;
  }
  // Harness routing: A* over the board, around parts and preferring cells other wires already use
  gridInit() {
    const [w, d] = this.scene.board,
      c = 0.6;
    this.gd = {c, w: Math.ceil((w + 1.2) / c), h: Math.ceil((d + 1.2) / c), x0: -(w + 1.2) / 2, z0: -(d + 1.2) / 2};
    const n = this.gd.w * this.gd.h;
    this.use = new Uint8Array(n);
    this.gc = null;
  }
  costs() {
    if (this.gc) return this.gc;
    const {c, w, h, x0, z0} = this.gd,
      k = (this.gc = new Float32Array(w * h).fill(1));
    const blk = (x, z, hw, hd, v) => {
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++)
          if (Math.abs(x0 + (i + 0.5) * c - x) < hw && Math.abs(z0 + (j + 0.5) * c - z) < hd) k[j * w + i] = Math.max(k[j * w + i], v);
    };
    for (const o of this.obstacles()) {
      blk(o[0], o[1], o[2] + 0.75, o[3] + 0.75, 2.2);
      blk(o[0], o[1], o[2] + 0.1, o[3] + 0.1, o[4] > 3 ? 60 : 16);
    }
    for (const v of this.mv) if (v.m.at && this.scene.frame !== 'swerve') blk(v.m.at[0], v.m.at[1], 5, 5, 3);
    return k;
  }
  path(P, Q, rec) {
    const {c, w, h, x0, z0} = this.gd,
      k = this.costs(),
      cell = (p) => clamp(Math.floor((p.z - z0) / c), 0, h - 1) * w + clamp(Math.floor((p.x - x0) / c), 0, w - 1),
      a = cell(P),
      b = cell(Q),
      n = w * h,
      g = new Float32Array(n).fill(1e9),
      from = new Int32Array(n).fill(-1),
      done = new Uint8Array(n),
      bx = b % w,
      bz = (b / w) | 0;
    const H = [[0, a]];
    g[a] = 0;
    const push = (f, i) => {
        let q = H.length;
        H.push([f, i]);
        while (q) {
          const u = (q - 1) >> 1;
          if (H[u][0] <= H[q][0]) break;
          [H[u], H[q]] = [H[q], H[u]];
          q = u;
        }
      },
      pop = () => {
        const t = H[0],
          e = H.pop();
        if (H.length) {
          H[0] = e;
          let q = 0;
          for (;;) {
            let m = q;
            const l = q * 2 + 1;
            if (l < H.length && H[l][0] < H[m][0]) m = l;
            if (l + 1 < H.length && H[l + 1][0] < H[m][0]) m = l + 1;
            if (m === q) break;
            [H[m], H[q]] = [H[q], H[m]];
            q = m;
          }
        }
        return t;
      };
    while (H.length) {
      const [, i] = pop();
      if (done[i]) continue;
      done[i] = 1;
      if (i === b) break;
      const x = i % w,
        z = (i / w) | 0;
      for (let dz = -1; dz < 2; dz++)
        for (let dx = -1; dx < 2; dx++) {
          if (!dx && !dz) continue;
          const X = x + dx,
            Z = z + dz;
          if (X < 0 || Z < 0 || X >= w || Z >= h) continue;
          const q = Z * w + X;
          if (done[q]) continue;
          const G = g[i] + (dx && dz ? 1.414 : 1) * k[q] * (this.use[q] ? 0.66 : 1);
          if (G < g[q]) {
            g[q] = G;
            from[q] = i;
            push(G + Math.hypot(X - bx, Z - bz) * 0.66, q);
          }
        }
    }
    const cells = [];
    for (let i = b; i !== -1; i = from[i]) cells.push(i);
    cells.reverse();
    rec.cells.push(...cells);
    cells.forEach((i) => {
      this.use[i]++;
    });
    return cells.map((i) => [x0 + ((i % w) + 0.5) * c, z0 + (((i / w) | 0) + 0.5) * c, this.use[i]]);
  }
  release(rec) {
    rec.cells?.forEach((i) => {
      if (this.use[i]) this.use[i]--;
    });
    rec.cells = [];
    rec.floor = null;
  }
  route(w, rec) {
    const A = this.portWorld(w.a),
      B = this.portWorld(w.b),
      od = wireLook(w).od,
      lane = ((parseInt(w.id.replace(/\D/g, ''), 10) || 1) % 7) - 3,
      X = this.sim
        .crosses(w)
        .map((m) => this.mv.find((v) => v.m === m))
        .find((v) => v?.guide),
      flip = X && X.m.carries.includes(w.a.p),
      S = flip ? B : A,
      E = flip ? A : B,
      // Some parts carry their cable straight out for a set distance before it drops
      out = (e) => this.sim.parts.get(e.p).o.run || Math.max(0.7, od * 6);
    // On a motor standing on its shaft, ring terminals leave sideways so the leads hang clear of the body
    for (const P of [A, B])
      if (/^ring/.test(P.q.conn) && P.dir.y > 0.4) {
        P.dir.setY(0).normalize().setY(0.3);
      }
    const s1 = S.pos.clone().addScaledVector(S.dir, 0.35),
      s2 = S.pos.clone().addScaledVector(S.dir, out(flip ? w.b : w.a)),
      e1 = E.pos.clone().addScaledVector(E.dir, 0.35),
      e2 = E.pos.clone().addScaledVector(E.dir, out(flip ? w.a : w.b)),
      pts = [S.pos, s1, s2];
    // A lead that points down stops at the surface below it
    for (const p of [s1, s2, e1, e2]) p.y = Math.max(p.y, Math.min(S.pos.y, E.pos.y, this.ground(p.x, p.z) + od * 0.7));
    const same = [w.a.p, w.b.p].every((p) => this.sim.parts.get(p).o.on),
      D = Math.hypot(e2.x - s2.x, e2.z - s2.z),
      sag = {tight: 0.03, normal: 0.2, loop: 0.36}[w.slack] ?? 0.2;
    const hang = (p, q, low = 0.3) => {
      const L = p.distanceTo(q),
        n = Math.max(2, Math.min(9, Math.round(L / 2)));
      for (let i = 1; i < n; i++) {
        const t = i / n;
        pts.push(new V3(lerp(p.x, q.x, t), Math.max(low, lerp(p.y, q.y, t) - 4 * t * (1 - t) * L * sag), lerp(p.z, q.z, t)));
      }
    };
    const deck = same && this.mv.find((v) => v.m.id === this.sim.parts.get(w.a.p).o.on)?.deck;
    if (same || D < 1.6 || (Math.min(s2.y, e2.y) > 2.5 && D < 9)) hang(s2, e2, deck ? deck + od : undefined);
    else {
      const G = X ? X.guide.map((g) => new V3(...g).add(new V3(lane * 0.1, 0, (lane % 2) * 0.12))) : null,
        goal = G ? G[0] : e2;
      if (!rec.floor) {
        const c = this.path(s2, goal, rec);
        rec.floor = c.map(([x, z, u]) => [x, z, u]);
      }
      const F = rec.floor,
        m = F.length,
        keep = [];
      for (let i = 1; i < m - 1; i++)
        if (i % 3 === 1 || i === m - 2) {
          const p = F[i - 1],
            q = F[i + 1],
            l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1,
            off = lane * 0.07;
          keep.push([F[i][0] - ((q[1] - p[1]) / l) * off, F[i][1] + ((q[0] - p[0]) / l) * off, F[i][2]]);
        }
      keep.forEach(([x, z, u]) => pts.push(new V3(x, this.ground(x, z) + od / 2 + Math.min(4, u - 1) * 0.05, z)));
      if (G) {
        pts.push(...G);
        // On a turntable the leads rest on its deck
        hang(G[G.length - 1], e2, X.deck ? X.deck + od : undefined);
      }
    }
    pts.push(e2, e1, E.pos);
    if (flip) pts.reverse();
    const cl = pts.filter((p, i) => i === 0 || i === pts.length - 1 || p.distanceTo(pts[i - 1]) > 0.14);
    return new THREE.CatmullRomCurve3(cl, false, 'centripetal');
  }
  wireGeo(w, rec) {
    const c = this.route(w, rec),
      len = c.getLength(),
      n = clamp(Math.round(len * (w.cable === 'can' ? 6 : 4)), 28, w.cable === 'can' ? 190 : 130);
    w.len = len / 12 + (w.slack === 'loop' ? 0.8 : 0.3);
    rec.curve = c;
    const look = wireLook(w),
      cs = look.colors,
      base = soften(c.getSpacedPoints(n)),
      up = new V3(0, 1, 0),
      od = look.od,
      map = this.sim.pinMap(w),
      cut = !!rec.cut;
    cs.forEach((_, i) => {
      const mp = map[i],
        a = mp ? this.portWorld(w.a, mp[0]).pos : base[0],
        b = mp ? this.portWorld(w.b, mp[1]).pos : base[n],
        pts = [];
      for (let j = 0; j <= n; j++) {
        const s = j / n,
          d = len * s,
          e = Math.min(1, d / 0.8, (len - d) / 0.8),
          T = tmp
            .copy(base[Math.min(n, j + 1)])
            .sub(base[Math.max(0, j - 1)])
            .normalize(),
          side = new V3().crossVectors(T, up);
        if (side.lengthSq() < 0.01) side.set(1, 0, 0);
        side.normalize();
        const nn = new V3().crossVectors(side, T);
        let ox = 0,
          oy = 0;
        if (cs.length > 1) {
          const th = (w.cable === 'can' && !look.flat ? d * 5.2 : cs.length === 3 ? 0.4 : 0) + (i / cs.length) * Math.PI * 2;
          ox = Math.cos(th) * od * 0.54;
          oy = Math.sin(th) * od * 0.54;
        }
        const p = base[j].clone().addScaledVector(side, ox).addScaledVector(nn, oy);
        if (e < 1)
          p.lerp(
            tmp
              .copy(d < len / 2 ? a : b)
              .add(d < len / 2 ? base[j] : base[j])
              .sub(d < len / 2 ? base[0] : base[n]),
            1 - e,
          );
        if (cut && Math.abs(s - 0.5) < 0.16) p.y -= (0.16 - Math.abs(s - 0.5)) * 3;
        pts.push(p);
      }
      const tube = (P) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), P.length - 1, od / 2, 9);
      let g;
      if (cut) {
        const h = Math.floor(n / 2),
          gp = Math.max(1, Math.round(n * 0.03));
        g = mergeGeometries([tube(pts.slice(0, h - gp)), tube(pts.slice(h + gp))]);
      } else g = tube(pts);
      if (rec.m[i]) {
        rec.m[i].geometry.dispose();
        rec.m[i].geometry = g;
      } else {
        const m = new THREE.Mesh(
          g,
          new THREE.MeshPhysicalMaterial({
            color: cs[i],
            roughness: w.ins === 'sil' ? 0.62 : 0.4,
            clearcoat: w.ins === 'sil' ? 0 : 0.25,
            clearcoatRoughness: 0.5,
          }),
        );
        m.castShadow = true;
        m.receiveShadow = true;
        m.userData.wire = w.id;
        rec.g.add(m);
        rec.m[i] = m;
        rec.base[i] = new THREE.Color(cs[i]);
      }
      if (mp || !map.length)
        [
          [w.a, a, 0],
          [w.b, b, 1],
        ].forEach(([r, pos, k]) => {
          const P = this.portWorld(r),
            key = i * 2 + k;
          let e = rec.e[key];
          if (!e) {
            e = rec.e[key] = endMesh(P.q.conn, w.awg, cs[i], CABLE_KINDS[w.cable]?.[w.kind]);
            e.traverse((x) => {
              if (x.isMesh) {
                x.userData.wire = w.id;
                x.castShadow = false;
              }
            });
            rec.g.add(e);
          }
          e.position.copy(pos);
          // A crimped ring turns on its screw until the barrel lines up with the wire
          const o = Math.max(1, Math.round(n * Math.min(0.4, 0.55 / len))),
            dir = /^ring/.test(P.q.conn) ? pts[k ? n - o : o].clone().sub(pos).normalize() : P.dir;
          e.quaternion.setFromUnitVectors(new V3(0, 0, 1), dir);
        });
    });
  }
  sig(w) {
    return [w.a.p, w.a.port, w.b.p, w.b.port, w.cable, w.kind, w.awg, w.ins, w.swap, w.slack].join('|');
  }
  syncWires() {
    this.obs = this.gc = null;
    for (const [id, r] of this.wv) {
      const w = this.sim.wires.get(id);
      if (!w || r.sig !== this.sig(w)) {
        r.g.traverse((o) => o.geometry?.dispose());
        r.g.removeFromParent();
        this.release(r);
        this.wv.delete(id);
      }
    }
    for (const w of this.sim.wires.values())
      if (!this.wv.has(w.id)) {
        const r = {
          g: new THREE.Group(),
          cells: [],
          m: [],
          e: [],
          base: [],
          sig: this.sig(w),
          cut: w.st.cut || w.st.cond.some((c) => !c.ok),
          moving: [w.a.p, w.b.p].some((p) => this.sim.parts.get(p)?.o.on),
          T: 0,
        };
        this.wv.set(w.id, r);
        this.root.add(r.g);
        this.wireGeo(w, r);
        if (this.thermal) this.setThermal(true);
      }
    this.shadow();
  }
  moved(id) {
    this.root.updateMatrixWorld(true);
    this.obs = this.gc = null;
    for (const w of this.sim.wires.values()) {
      const r = this.wv.get(w.id);
      if (r) this.release(r);
    }
    for (const w of this.sim.wires.values()) {
      const r = this.wv.get(w.id);
      if (r) this.wireGeo(w, r);
    }
    this.shadow();
  }

  // ── terminals ───────────────────────────────────────────────
  makePoints() {
    this.pmat = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: {dpr: {value: 1}},
      vertexShader:
        'attribute float size; attribute vec3 col; varying vec3 c; uniform float dpr; void main(){ c=col; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=size*dpr; }',
      fragmentShader:
        'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; float r=smoothstep(.62,.7,d); gl_FragColor=vec4(mix(c,vec3(.04,.06,.1),r), smoothstep(1.,.9,d)); }',
    });
    this.pts = new THREE.Points(new THREE.BufferGeometry(), this.pmat);
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 9;
    this.pts.visible = false;
    this.s.add(this.pts);
  }
  // marks: [{ref, c, s}]
  setMarks(marks) {
    this.marks = marks || [];
    const n = this.marks.length,
      g = this.pts.geometry;
    if (!n) {
      this.pts.visible = false;
      this.dirty = true;
      return;
    }
    g.dispose();
    const G = (this.pts.geometry = new THREE.BufferGeometry());
    G.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    G.setAttribute('col', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    G.setAttribute('size', new THREE.BufferAttribute(new Float32Array(n), 1));
    const c = new THREE.Color();
    this.marks.forEach((m, i) => {
      c.set(m.c);
      G.attributes.col.setXYZ(i, c.r, c.g, c.b);
    });
    this.pts.visible = true;
    this.placeMarks();
  }
  placeMarks() {
    if (!this.pts.visible) return;
    const a = this.pts.geometry.attributes;
    this.marks.forEach((m, i) => {
      if (!this.pv.has(m.ref.p)) return;
      const P = this.portWorld(m.ref);
      // Ports whose pins interleave carry their own marker offset, so each stays easy to tap
      m.w = P.q.mk
        ? tmp
            .set(...P.q.pos.map((v, j) => v + P.q.mk[j]))
            .applyMatrix4(this.pv.get(m.ref.p).group.matrixWorld)
            .clone()
        : P.pos.addScaledVector(P.dir, 0.12);
      a.position.setXYZ(i, m.w.x, m.w.y, m.w.z);
      a.size.setX(i, m.s * (m.pulse ? 1 + 0.25 * Math.sin(this.t * 6) : 1));
    });
    a.position.needsUpdate = a.size.needsUpdate = true;
    this.dirty = true;
  }
  pickPort(x, y, R = 30) {
    let best = null,
      bd = R;
    for (const m of this.marks) {
      if (!m.w || m.off) continue;
      tmp.copy(m.w).project(this.cam);
      if (tmp.z > 1) continue;
      const d = Math.hypot((tmp.x * 0.5 + 0.5) * this.w - x, (-tmp.y * 0.5 + 0.5) * this.h - y) - (m.pulse ? 6 : 0);
      if (d < bd) {
        bd = d;
        best = m.ref;
      }
    }
    return best;
  }
  pick(x, y) {
    this.ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.cam);
    const hits = this.ray.intersectObjects([this.root], true);
    for (const h of hits) {
      let o = h.object;
      if (this.ins?.hid.some((x) => x === o || x.getObjectById(o.id))) continue;
      if (o.userData.slot) return {slot: o.userData.slot, part: o.userData.part};
      if (o.userData.wire) return {wire: o.userData.wire, point: h.point};
      while (o && !o.userData.part) o = o.parent;
      if (o) return {part: o.userData.part, point: h.point};
    }
    return null;
  }
  plane(x, y) {
    this.ray.setFromCamera(new THREE.Vector2((x / this.w) * 2 - 1, -(y / this.h) * 2 + 1), this.cam);
    const p = new V3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), 0), p) ? p : null;
  }
  screen(id) {
    const b = this.pv.get(id);
    if (!b) return null;
    b.group.getWorldPosition(tmp);
    tmp.y += b.p.def.axis ? b.p.def.r + 0.4 : b.p.def.size[1] + 0.3;
    tmp.project(this.cam);
    return tmp.z > 1 ? null : [(tmp.x * 0.5 + 0.5) * this.w, (-tmp.y * 0.5 + 0.5) * this.h];
  }
  select(id) {
    const b = id && this.pv.get(id);
    this.selId = b ? id : null;
    this.sel.visible = !!b;
    if (b) {
      this.placeSel();
    }
    this.dirty = true;
  }
  placeSel() {
    const b = this.pv.get(this.selId);
    if (!b) return;
    const [w, h, d] = b.p.def.size;
    b.group.updateWorldMatrix(true, false);
    this.sel.matrixAutoUpdate = false;
    this.sel.matrix
      .copy(b.group.matrixWorld)
      .multiply(
        new THREE.Matrix4().compose(new V3(0, b.p.def.axis ? 0 : h / 2, 0), new THREE.Quaternion(), new V3(w + 0.25, h + 0.25, d + 0.25)),
      );
  }

  // ── camera ──────────────────────────────────────────────────
  fly(to, target, now) {
    if (now) {
      this.cam.position.copy(to);
      this.ctl.target.copy(target);
      this.ctl.update();
      this.fl = null;
    } else this.fl = {a: this.cam.position.clone(), b: to, c: this.ctl.target.clone(), d: target, t: 0};
    this.dirty = true;
  }
  inset = {l: 0, r: 0, t: 0, b: 0};
  frameAll(now) {
    // Pull back until the whole build fits between the on-screen controls
    const [w, d] = this.scene.board,
      sw = this.scene.frame,
      H = sw ? 7 : this.sim.mechs.some((m) => m.type === 'elevator') ? 32 : this.sim.mechs.some((m) => m.type === 'arm') ? 16 : 7,
      W = (sw ? 31 : w) / 2,
      Z = (sw ? 31 : d) / 2,
      tg = new V3(0, H * 0.3, 0.6),
      dir = new V3(0.1, this.w < this.h ? 0.95 : 0.78, 0.8).normalize(),
      cam = this.cam.clone(),
      R = 1 - (2 * 76) / this.w,
      B = -1 + (2 * 64) / this.h;
    let D = 12;
    for (; D < 92; D += 1.5) {
      cam.position.copy(tg).addScaledVector(dir, D);
      cam.lookAt(tg);
      cam.updateMatrixWorld(true);
      let ok = true;
      for (const x of [-W, W])
        for (const z of [-Z, Z])
          for (const y of [0, H]) {
            if (y && H > 10 && x < 0) continue;
            tmp.set(x, y, z).project(cam);
            if (tmp.x < -1.02 || tmp.x > R + 0.06 || tmp.y > 1.02 || tmp.y < B - 0.12) ok = false;
          }
      if (ok) break;
    }
    this.fly(tg.clone().addScaledVector(dir, D), tg, now);
  }
  focus(ids, near = 1) {
    const c = new V3(),
      ps = []
        .concat(ids)
        .map((i) => this.pv.get(i)?.group)
        .filter(Boolean);
    if (!ps.length) return;
    const box = new THREE.Box3();
    ps.forEach((g) => box.expandByObject(g));
    box.getCenter(c);
    const r = Math.max(2.4, box.getSize(tmp).length() * 0.62),
      D = (r / Math.tan((this.cam.fov * Math.PI) / 360)) * near * (this.w < this.h ? 1.25 : 1.1);
    const dir = this.cam.position.clone().sub(this.ctl.target).normalize();
    dir.y = Math.max(dir.y, 0.55);
    const g = ps[0],
      p = this.pv.get([].concat(ids)[0]).p;
    if (p.def.motor) {
      const back = new V3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(tq));
      dir.lerp(back, 0.55);
      dir.y = Math.max(dir.y, 0.35);
    }
    dir.normalize();
    this.fly(c.clone().addScaledVector(dir, D), c);
  }

  // Close-up of one part ({part: id}) or swerve module ({module: 'FR'}); null returns to the whole build
  inspect(t) {
    const was = this.ins;
    this.ins?.close();
    this.ins = null;
    this.sel.visible = false;
    if (t) this.ins = new Inspector(this, t);
    return was;
  }

  // ── effects ─────────────────────────────────────────────────
  makeFx() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      q = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    q.addColorStop(0, 'rgba(255,255,255,.9)');
    q.addColorStop(0.4, 'rgba(255,255,255,.4)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    this.puffs = Array.from({length: 110}, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, transparent: true, depthWrite: false, opacity: 0}));
      s.visible = false;
      s.userData = {l: 0};
      this.s.add(s);
      return s;
    });
    const n = 160;
    this.spk = {n, p: new Float32Array(n * 3), v: new Float32Array(n * 3), l: new Float32Array(n), i: 0};
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(this.spk.p, 3));
    this.spk.p.fill(-999);
    this.spk.o = new THREE.Points(
      G,
      new THREE.PointsMaterial({color: '#ffd27a', size: 0.16, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false}),
    );
    this.spk.o.frustumCulled = false;
    this.s.add(this.spk.o);
    this.beamL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 1, 8),
      new THREE.MeshBasicMaterial({
        color: '#ff3b2a',
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.beamL.visible = false;
    this.s.add(this.beamL);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 20), new THREE.MeshStandardMaterial({color: '#f3e23a', roughness: 0.75}));
    this.ball.visible = false;
    this.ball.castShadow = true;
    this.s.add(this.ball);
  }
  smokeClear() {
    this.puffs?.forEach((s) => {
      s.visible = false;
      s.userData.l = 0;
    });
  }
  puff(p, k = 1, fire) {
    const s = this.puffs.find((x) => x.userData.l <= 0);
    if (!s) return;
    s.userData = {
      l: fire ? 0.45 : 1.8 + Math.random(),
      L: fire ? 0.45 : 2.4,
      fire,
      k,
      v: [(Math.random() - 0.5) * 0.7, 1.6 + Math.random() * 1.3, (Math.random() - 0.5) * 0.7],
    };
    s.position.copy(p);
    s.position.x += (Math.random() - 0.5) * 0.3;
    s.material.color.set(fire ? '#ff8a2a' : Math.random() > 0.5 ? '#3b3b3d' : '#77787c');
    s.material.blending = fire ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.scale.setScalar(0.3);
    s.visible = true;
  }
  sparks(p, n = 40) {
    const q = this.spk;
    for (let i = 0; i < n; i++) {
      const k = q.i++ % q.n;
      q.p.set([p.x, p.y, p.z], k * 3);
      const a = Math.random() * 6.28,
        e = Math.random() * 7 + 2;
      q.v.set([Math.cos(a) * e, 3 + Math.random() * 9, Math.sin(a) * e], k * 3);
      q.l[k] = 0.4 + Math.random() * 0.6;
    }
    this.flash.position.copy(p).y += 1.5;
    this.flash.intensity = 420;
  }
  at(ref) {
    if (this.pv.has(ref)) {
      const p = new V3();
      this.pv.get(ref).group.getWorldPosition(p);
      p.y += this.pv.get(ref).p.def.axis ? 1 : this.pv.get(ref).p.def.size[1];
      return p;
    }
    const r = this.wv.get(ref);
    return r ? r.curve.getPointAt(0.5) : null;
  }
  burst(ref, n) {
    const p = this.at(ref);
    if (p) this.sparks(p, n);
  }

  setThermal(on) {
    this.thermal = on;
    this.tm ||= new Map();
    this.root.traverse((m) => {
      if (!m.isMesh || m.userData.slot || m.userData.led || !m.userData.mat0) return;
      let o = m;
      while (o && !o.userData.part) o = o.parent;
      if (!o) return;
      if (on) {
        let t = this.tm.get(o.userData.part);
        if (!t) this.tm.set(o.userData.part, (t = new THREE.MeshStandardMaterial({roughness: 0.9, emissiveIntensity: 0.55})));
        m.visible = !m.userData.print;
        m.material = t;
      } else {
        m.material = m.userData.mat0;
        m.visible = true;
      }
    });
    this.s.environmentIntensity = on ? 0.35 : ENV;
    this.charred = {};
    this.dirty = true;
  }

  // ── per-frame update from a simulation frame ────────────────
  apply(f, dt) {
    this.t += dt;
    let moving = false;
    const c = new THREE.Color();
    this.mv.forEach((v, i) => {
      const p = f.M[i];
      if (p === undefined || v.last === p) return;
      v.last = p;
      v.update(p);
      moving = true;
    });
    if (f.C && this.mat.visible) this.place(f.C);
    for (const v of this.mv)
      for (const k in v.spin || {}) {
        const [o, ax, id] = v.spin[k],
          q = f.P[id || k];
        if (q) o.rotation[ax] = (id ? -1 : 1) * q.ang * 0.25;
      }
    if (moving) {
      this.root.updateMatrixWorld(true);
      this.shadow();
      if (this.sel.visible) this.placeSel();
    }
    for (const [id, b] of this.pv) {
      const q = f.P[id];
      if (!q) continue;
      const ty = b.p.type;
      b.leds.forEach((l, i) => {
        const k = ledColor(ty, q.led, i, this.t, q);
        if (l.userData.c !== k) {
          l.userData.c = k;
          l.material.emissive.setHex(k || 0);
          l.material.emissiveIntensity = k ? 2.6 : 0;
          this.dirty = true;
        }
      });
      if (b.shaft) {
        if (b.shaft.rotation.z !== q.ang) {
          b.shaft.rotation.z = q.ang;
          this.dirty = true;
        }
      }
      if (b.fan && q.on) {
        b.fan.rotation.y += dt * 22;
        this.dirty = true;
      }
      if (b.lever) {
        const a = q.lever ? -0.14 : -0.95;
        b.lever.rotation.y = lerp(b.lever.rotation.y, a, Math.min(1, dt * 14));
        b.btn.position.y = lerp(b.btn.position.y, q.lever ? 1.45 : 1.38, 0.3);
        if (Math.abs(b.lever.rotation.y - a) > 0.01) this.shadow();
      }
      for (const k in b.slotLed) {
        const on = q.sl[k] !== 1 && q.V > 5,
          l = b.slotLed[k];
        const h = on && (q.sl[k] === 2 || b.p.type !== 'pdh' || this.used(id, k)) ? COL.r : 0;
        if (l.userData.c !== h) {
          l.userData.c = h;
          l.material.emissive.setHex(h);
          l.material.emissiveIntensity = h ? 2.4 : 0;
          this.dirty = true;
        }
      }
      for (const k in b.slots) {
        const u = b.slots[k].fuse;
        if (u && q.sl[k] === 2) {
          u.position.y = Math.max(u.position.y, 0.09);
          u.rotation.z = 0.12;
        } else if (u) u.rotation.z = 0;
      }
      if (b.dispC) {
        const s = q.on ? q.V.toFixed(1) : '';
        if (s !== b.dispV) {
          b.dispV = s;
          sevenSeg(b.dispC.getContext('2d'), s);
          b.dispT.needsUpdate = true;
          this.dirty = true;
        }
      }
      if (b.screen) {
        const e = q.on ? 1.1 : q.led === 'boot' ? 0.35 : 0;
        if (b.screen.material.emissiveIntensity !== e) {
          b.screen.material.emissiveIntensity = e;
          this.dirty = true;
        }
      }
      if (b.pix) {
        const n = b.pix.length;
        b.pix.forEach((l, i) => {
          let k = 0;
          if (q.on && q.alive) {
            c.setHSL((this.t * 0.18 + i / n) % 1, 1, f.en || ty === 'strip' ? 0.5 : 0.08);
            k = c.getHex();
          }
          l.material.emissive.setHex(k);
          l.material.emissiveIntensity = k ? 1.7 : 0;
        });
        if (q.on) this.dirty = true;
      }
      if (this.thermal) {
        const t = this.tm.get(id);
        if (t) {
          heatColor(q.T, t.color);
          t.emissive.copy(t.color);
        }
        this.dirty = true;
      } else if (!q.alive !== !!(this.charred ||= {})[id]) {
        this.charred[id] = !q.alive;
        const M = materials();
        b.group.traverse((m) => {
          if (m.isMesh && m.userData.mat0 && !m.userData.print && !m.material.transparent) m.material = !q.alive ? M.char : m.userData.mat0;
          if (m.userData.print) m.visible = q.alive;
        });
        this.dirty = true;
      }
      if (q.smoke && Math.random() < dt * 14) {
        const p = this.at(id);
        if (p) {
          this.puff(p, 1.3);
          if (Math.random() < 0.4) this.puff(p, 1, true);
        }
      }
    }
    for (const [id, r] of this.wv) {
      const q = f.W[id],
        w = this.sim.wires.get(id);
      if (!q || !w) continue;
      if ((r.moving && moving) || !!r.cut !== q.cut) {
        r.cut = q.cut;
        this.wireGeo(w, r);
        this.shadow();
      }
      const T = Math.max(q.T, q.melt ? 240 : 0),
        ty = WIRE_TYPES[w.ins];
      if (Math.abs(T - r.T) > 1 || r.th !== this.thermal || r.melt !== q.melt) {
        r.T = T;
        r.th = this.thermal;
        r.melt = q.melt;
        r.m.forEach((m, i) => {
          if (this.thermal) {
            heatColor(T, m.material.color);
            m.material.emissive.copy(m.material.color);
            m.material.emissiveIntensity = 0.6;
          } else {
            m.material.color.copy(r.base[i]).lerp(c.set('#0d0908'), clamp((T - ty.soft) / (ty.fail - ty.soft), 0, 0.93));
            const g = clamp((q.T - 330) / 420, 0, 1);
            m.material.emissive.set(g > 0.6 ? '#ffb04a' : '#ff3d0a');
            m.material.emissiveIntensity = g * 2.4;
          }
        });
        this.dirty = true;
      }
      if (q.T > ty.smoke && Math.random() < dt * 16) {
        const p = r.curve.getPointAt(Math.random());
        this.puff(p, clamp(q.T / 300, 0.6, 1.6));
        if (q.T > ty.fail) this.puff(p, 0.8, true);
      }
      // A loose joint is the hot spot: glow at that connector, not along the wire
      if (w.loose || r.hotE) {
        const E = w.loose ? q.E : 20,
          lit = E > 45;
        r.hotE = lit;
        r.e.forEach((e, k) => {
          if (e && k % 2 === 1)
            e.traverse((x) => {
              if (!x.isMesh) return;
              x.userData.m0 ||= x.material;
              if (!lit) {
                x.material = x.userData.m0;
                return;
              }
              r.hm ||= new THREE.MeshStandardMaterial({roughness: 0.8});
              x.material = r.hm;
            });
        });
        if (lit) {
          if (this.thermal) {
            heatColor(E, r.hm.color);
            r.hm.emissive.copy(r.hm.color);
            r.hm.emissiveIntensity = 0.9;
          } else {
            r.hm.color.set('#8d8f94').lerp(c.set('#1a0f0c'), clamp((E - 90) / 120, 0, 1));
            r.hm.emissive.set('#ff4a10');
            r.hm.emissiveIntensity = clamp((E - 140) / 200, 0, 1.4);
          }
          this.dirty = true;
        }
      }
      if (q.E > 130 && w.loose && Math.random() < dt * 10) this.puff(this.portWorld(w.b).pos, 0.7);
    }
    if (f.short && f.P[this.sim.pd()?.id]?.V > 0.5 && Math.random() < dt * 9) {
      const p = this.at(this.sim.pd().id);
      p.z += 3;
      this.sparks(p, 24);
    }
    this.beam(f);
    this.anim(dt);
    if (this.pts.visible) this.placeMarks();
  }
  used(id, slot) {
    const b = this.pv.get(id);
    return b.p.def.ports.some((q) => q.slot === slot && this.sim.wiresAt(id, q.id).length);
  }
  beam(f) {
    const tx = [...this.pv.values()].find((b) => b.p.type === 'beamTx'),
      rx = [...this.pv.values()].find((b) => b.p.type === 'beamRx');
    if (!tx || !rx) {
      this.beamL.visible = this.ball.visible = false;
      return;
    }
    const a = new V3(0, 0.66, 0.3).applyMatrix4(tx.group.matrixWorld),
      b = new V3(0, 0.66, 0.3).applyMatrix4(rx.group.matrixWorld),
      on = f.P[tx.p.id]?.on;
    const mid = a.clone().lerp(b, 0.5),
      e = f.blocked ? a.clone().lerp(b, 0.42) : b;
    if (this.beamL.visible !== !!on || this.ball.visible !== !!f.blocked) this.shadow();
    this.beamL.visible = !!on;
    this.beamL.position.copy(a).lerp(e, 0.5);
    this.beamL.scale.y = a.distanceTo(e);
    this.beamL.quaternion.setFromUnitVectors(new V3(0, 1, 0), e.clone().sub(a).normalize());
    this.ball.visible = !!f.blocked;
    this.ball.position.copy(mid);
  }
  anim(dt) {
    if (this.anims?.length) {
      this.anims = this.anims.filter((a) => {
        a.t += dt * 3.2;
        const k = Math.min(1, a.t);
        a.o.position.y = 1.6 * (1 - k) * (1 - k);
        return k < 1;
      });
      this.shadow();
    }
    for (const s of this.puffs) {
      const u = s.userData;
      if (u.l <= 0) continue;
      u.l -= dt;
      const k = 1 - u.l / u.L;
      s.position.x += u.v[0] * dt;
      s.position.y += u.v[1] * dt * (u.fire ? 1.4 : 1);
      s.position.z += u.v[2] * dt;
      s.scale.setScalar((u.fire ? 0.5 + k * 0.4 : 0.5 + k * 2.6) * u.k);
      s.material.opacity = (u.fire ? 0.9 : 0.62) * (1 - k) * Math.min(1, k * 8 + 0.2);
      if (u.l <= 0) s.visible = false;
      this.dirty = true;
    }
    const q = this.spk;
    let any = false;
    for (let i = 0; i < q.n; i++) {
      if (q.l[i] <= 0) continue;
      any = true;
      q.l[i] -= dt;
      q.v[i * 3 + 1] -= 26 * dt;
      for (let k = 0; k < 3; k++) q.p[i * 3 + k] += q.v[i * 3 + k] * dt;
      if (q.p[i * 3 + 1] < 0.05) {
        q.p[i * 3 + 1] = 0.05;
        q.v[i * 3 + 1] *= -0.4;
      }
      if (q.l[i] <= 0) q.p[i * 3 + 1] = -999;
    }
    if (any) {
      q.o.geometry.attributes.position.needsUpdate = true;
      this.dirty = true;
    }
    if (this.flash.intensity > 0) {
      this.flash.intensity = Math.max(0, this.flash.intensity - dt * 1500);
      this.dirty = true;
    }
    if (this.fl) {
      const l = this.fl;
      l.t = Math.min(1, l.t + dt * 1.7);
      const k = 1 - Math.pow(1 - l.t, 3);
      this.cam.position.lerpVectors(l.a, l.b, k);
      this.ctl.target.lerpVectors(l.c, l.d, k);
      if (l.t >= 1) this.fl = null;
      this.dirty = true;
    }
  }
  render(dt) {
    this.ctl.update();
    if (!this.dirty) return false;
    this.dirty = false;
    this.ins?.draw();
    this.useComp ? this.comp.render() : this.r.render(this.s, this.cam);
    // Auto quality: drop resolution when frames are slow
    if (this.quality === 'auto') {
      this.ft += dt;
      if (++this.fn >= 40) {
        const a = this.ft / this.fn;
        this.ft = this.fn = 0;
        if (a > 0.034 && this.useComp && this.dpr <= 1.25) {
          this.useComp = false;
          this.dirty = true;
        } else if (a > 0.034 && this.dpr > 0.85) {
          this.dpr = Math.max(0.8, this.dpr * 0.82);
          this.resize();
          if (this.dpr < 1.2 && this.key.shadow.mapSize.x > 1024) {
            this.key.shadow.mapSize.set(1024, 1024);
            this.key.shadow.map?.dispose();
            this.key.shadow.map = null;
            this.shadow();
          }
        }
      }
    }
    return true;
  }
}
