// Procedural 3D models, sized from published dimensions (inches). No vendor CAD or logos are used.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {fuseColor, FERRULE, AWG} from './data.js';

const cv = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
let M = null;
export function materials(aniso = 8) {
  if (M) return M;
  const tex = (c, rep, srgb = true) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rep) t.repeat.set(rep, rep);
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // moulded plastic grain
  const n = cv(256, 256),
    x = n.getContext('2d'),
    im = x.createImageData(256, 256);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < im.data.length; i += 4) {
    const v = 118 + rnd() * 60;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
    im.data[i + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const grain = tex(n, 3, false);
  // brushed metal
  const b = cv(256, 256),
    y = b.getContext('2d');
  y.fillStyle = '#999';
  y.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    y.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},.05)`;
    y.fillRect(0, rnd() * 256, 256, 1);
  }
  const brush = tex(b, 1, false);
  // 0.5 in hole grid for belly pans and frame tube, one tile per inch
  const hole = (bg, dark, r, two) => {
    const c = cv(128, 128),
      g = c.getContext('2d');
    g.fillStyle = bg;
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd() * 0.03})`;
      g.fillRect(0, rnd() * 128, 128, 1);
    }
    const dots = two
      ? [
          [32, 32],
          [96, 32],
          [32, 96],
          [96, 96],
        ]
      : [[64, 64]];
    dots.forEach(([a, d]) => {
      const q = g.createRadialGradient(a, d - 2, r * 0.6, a, d, r * 1.15);
      q.addColorStop(0, dark);
      q.addColorStop(0.8, dark);
      q.addColorStop(0.9, '#fff');
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.beginPath();
      g.arc(a, d, r * 1.15, 0, 7);
      g.fill();
    });
    return tex(c);
  };
  // Matching height map, so each hole has a rim that catches light
  const rim = (r, two) => {
    const c = cv(128, 128),
      g = c.getContext('2d');
    g.fillStyle = '#d0d0d0';
    g.fillRect(0, 0, 128, 128);
    for (const [a, d] of two
      ? [
          [32, 32],
          [96, 32],
          [32, 96],
          [96, 96],
        ]
      : [[64, 64]]) {
      const q = g.createRadialGradient(a, d, r * 0.7, a, d, r * 1.25);
      q.addColorStop(0, '#000');
      q.addColorStop(1, '#d0d0d0');
      g.fillStyle = q;
      g.beginPath();
      g.arc(a, d, r * 1.25, 0, 7);
      g.fill();
    }
    return tex(c, 0, false);
  };
  // Handling marks: soft smudges and fine scratches that only show in reflections
  const wear = (() => {
    const c = cv(512, 512),
      g = c.getContext('2d');
    g.fillStyle = '#8c8c8c';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 46; i++) {
      const a = rnd() * 512,
        d = rnd() * 512,
        R = 20 + rnd() * 90,
        q = g.createRadialGradient(a, d, 0, a, d, R),
        v = rnd() > 0.5 ? 255 : 40;
      q.addColorStop(0, `rgba(${v},${v},${v},.16)`);
      q.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = q;
      g.fillRect(a - R, d - R, R * 2, R * 2);
    }
    for (let i = 0; i < 1400; i++) {
      g.strokeStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '20,20,20'},${0.05 + rnd() * 0.12})`;
      g.lineWidth = 0.5 + rnd() * 0.6;
      const a = rnd() * 512,
        d = rnd() * 512,
        l = 6 + rnd() * 46,
        k = (rnd() - 0.5) * 0.5;
      g.beginPath();
      g.moveTo(a, d);
      g.lineTo(a + l, d + l * k);
      g.stroke();
    }
    return tex(c, 1, false);
  })();
  const std = (o) => new THREE.MeshStandardMaterial(o),
    phy = (o) => new THREE.MeshPhysicalMaterial(o);
  M = {
    abs: std({color: '#17181b', roughness: 0.7, bumpMap: grain, bumpScale: 0.35}),
    abs2: std({color: '#2a2d33', roughness: 0.55, bumpMap: grain, bumpScale: 0.3}),
    hole: std({color: '#050608', roughness: 0.95}),
    grey: std({color: '#565c66', roughness: 0.6, bumpMap: grain, bumpScale: 0.3}),
    light: std({color: '#c9cdd3', roughness: 0.5}),
    white: std({color: '#eef0f2', roughness: 0.5}),
    orange: phy({color: '#f0641a', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.35}),
    red: phy({color: '#c4181c', roughness: 0.35, clearcoat: 0.4}),
    blue: phy({color: '#2b7fd4', roughness: 0.4, clearcoat: 0.3}),
    yellow: phy({color: '#f2c71b', roughness: 0.4}),
    green: phy({color: '#2c9a52', roughness: 0.4}),
    pcb: std({color: '#0f5132', roughness: 0.42, metalness: 0.1}),
    pcbK: std({color: '#14171c', roughness: 0.4, metalness: 0.15}),
    chip: std({color: '#111317', roughness: 0.35}),
    anod: phy({color: '#1a1b1e', roughness: 0.62, roughnessMap: wear, metalness: 0.82, clearcoat: 0.18, clearcoatRoughness: 0.5}),
    alu: std({color: '#b9bdc3', roughness: 0.6, metalness: 1, roughnessMap: wear, bumpMap: brush, bumpScale: 0.12}),
    steel: std({color: '#9b9fa6', roughness: 0.55, metalness: 1, roughnessMap: wear}),
    brass: std({color: '#d8b25a', roughness: 0.28, metalness: 1}),
    copper: std({color: '#c97b4a', roughness: 0.3, metalness: 1}),
    gold: std({color: '#e3b341', roughness: 0.22, metalness: 1}),
    clear: phy({
      color: '#dfe9f2',
      roughness: 0.12,
      transparent: true,
      opacity: 0.26,
      clearcoat: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    smoked: phy({color: '#c01820', roughness: 0.15, transparent: true, opacity: 0.72, clearcoat: 1}),
    lens: phy({color: '#0a0d18', roughness: 0.03, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02}),
    screen: std({color: '#0b1a2b', emissive: '#7cc4ff', emissiveIntensity: 0, roughness: 0.2}),
    rubber: std({color: '#0f1012', roughness: 0.92}),
    tread: std({color: '#2f6fd0', roughness: 0.85}),
    foam: std({color: '#1d9b57', roughness: 0.95}),
    pan: std({map: hole('#a3a7ad', '#0b0c0e', 13, true), bumpMap: rim(13, true), bumpScale: 2.2, roughness: 0.46, metalness: 0.85}),
    tube: std({map: hole('#b4b8be', '#08090b', 19, false), bumpMap: rim(19, false), bumpScale: 2.6, roughness: 0.42, metalness: 0.9}),
    poly: phy({
      color: '#bcd2e6',
      roughness: 0.08,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    char: std({color: '#0c0a09', roughness: 1, bumpMap: grain, bumpScale: 2.5}),
  };
  return M;
}

const HALF = Math.PI / 2;
export class Kit {
  constructor() {
    this.g = new THREE.Group();
    this.b = new Map();
    this.o = new THREE.Object3D();
  }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    this.o.position.set(x, y, z);
    this.o.rotation.set(rx, ry, rz);
    this.o.updateMatrix();
    g.applyMatrix4(this.o.matrix);
    if (!this.b.has(mat)) this.b.set(mat, []);
    this.b.get(mat).push(g);
    return this;
  }
  box(w, h, d, mat, x, y, z, r = 0.04, rx, ry, rz) {
    return this.add(
      r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)) : new THREE.BoxGeometry(w, h, d),
      mat,
      x,
      y,
      z,
      rx,
      ry,
      rz,
    );
  }
  // box whose texture tiles once per inch
  tile(w, h, d, mat, x, y, z, rx, ry, rz) {
    const g = new THREE.BoxGeometry(w, h, d),
      uv = g.attributes.uv,
      S = [
        [d, h],
        [d, h],
        [w, d],
        [w, d],
        [w, h],
        [w, h],
      ];
    for (let f = 0; f < 6; f++)
      for (let i = 0; i < 4; i++) {
        const k = f * 4 + i;
        uv.setXY(k, uv.getX(k) * S[f][0], uv.getY(k) * S[f][1]);
      }
    return this.add(g, mat, x, y, z, rx, ry, rz);
  }
  cyl(r, h, mat, x, y, z, ax = 'y', r2 = r, seg = 32) {
    const g = new THREE.CylinderGeometry(r2, r, h, seg);
    return this.add(g, mat, x, y, z, ax === 'z' ? HALF : 0, 0, ax === 'x' ? -HALF : 0);
  }
  ring(r, t, mat, x, y, z, ax = 'z', seg = 32) {
    return this.add(new THREE.TorusGeometry(r, t, 10, seg), mat, x, y, z, ax === 'y' ? HALF : 0, ax === 'x' ? HALF : 0);
  }
  screw(x, y, z, r = 0.09, ax = 'y') {
    this.cyl(r, 0.06, M.steel, x, y, z, ax, r * 0.9, 16);
    const o = {x: [0.032, 0, 0], y: [0, 0.032, 0], z: [0, 0, 0.032]}[ax];
    return this.cyl(r * 0.45, 0.01, M.hole, x + o[0], y + o[1], z + o[2], ax, r * 0.45, 6);
  }
  tube(pts, r, mat, seg = 24) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 8), mat);
  }
  done() {
    for (const [m, gs] of this.b) {
      const me = new THREE.Mesh(mergeGeometries(gs), m);
      me.castShadow = !m.transparent;
      me.receiveShadow = true;
      this.g.add(me);
    }
    this.b.clear();
    return this.g;
  }
}

// Printed text layer. draw(ctx) works in inches with the origin at the centre.
function print(w, d, draw, res = 110) {
  const s = Math.min(res, 1400 / Math.max(w, d)),
    c = cv(Math.ceil(w * s), Math.ceil(d * s)),
    g = c.getContext('2d');
  g.translate(c.width / 2, c.height / 2);
  g.scale(s, s);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#cfd2d6';
  g.strokeStyle = '#cfd2d6';
  g.lineWidth = 0.02;
  const T = (t, x, y, h = 0.16, o = {}) => {
    g.save();
    g.translate(x, y);
    if (o.r) g.rotate(o.r);
    g.font = `${o.w || 600} ${h}px "Archivo","Segoe UI",Roboto,Arial,sans-serif`;
    g.fillStyle = o.c || '#cfd2d6';
    g.textAlign = o.a || 'center';
    g.fillText(t, 0, 0);
    g.restore();
  };
  draw(g, T);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({
      map: t,
      transparent: true,
      roughness: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      depthWrite: false,
    }),
  );
  m.userData.print = true;
  return m;
}
const flat = (m, x, y, z) => {
  m.rotation.x = -HALF;
  m.position.set(x, y, z);
  return m;
};

const ledG = new THREE.SphereGeometry(0.055, 12, 8),
  ledB = new THREE.BoxGeometry(0.1, 0.03, 0.06);
export function led(x, y, z, box) {
  const m = new THREE.Mesh(box ? ledB : ledG, new THREE.MeshStandardMaterial({color: '#20242a', roughness: 0.3, emissive: '#000'}));
  m.position.set(x, y, z);
  m.userData.led = true;
  return m;
}

// Lever terminal pair block, facing +x or -x (s) or +z
function wago(k, x, y, z, s, w, scale = 1, m1 = M.orange) {
  const L = 0.95 * scale;
  k.box(L, 0.62 * scale, w, M.abs2, x, y, z, 0.03);
  for (const o of [-w / 4, w / 4]) {
    k.box(L * 0.62, 0.1 * scale, w * 0.4, m1, x + s * 0.02, y + 0.35 * scale, z + o, 0.03, 0, 0, s * -0.07);
    k.box(0.12 * scale, 0.17 * scale, w * 0.4, m1, x + s * L * 0.36, y + 0.36 * scale, z + o, 0.03);
    k.cyl(0.08 * scale, 0.03, M.hole, x + s * L * 0.505, y, z + o, 'x', 0.08 * scale, 14);
  }
}
function weid(k, x, y, z, sz, n = 2, dir = 'z', m = M.grey) {
  const w = n * 0.18 + 0.06,
    q = dir === 'z';
  k.box(q ? w : 0.42, 0.36, q ? 0.42 : w, m, x, y, z, 0.02);
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * 0.18;
    k.box(q ? 0.1 : 0.12, 0.05, q ? 0.12 : 0.1, M.orange, q ? x + o : x - sz * 0.05, y + 0.2, q ? z - sz * 0.05 : z + o, 0.01);
    k.cyl(0.05, 0.02, M.hole, q ? x + o : x + sz * 0.21, y, q ? z + sz * 0.21 : z + o, q ? 'z' : 'x', 0.05, 12);
  }
}
function rj45(k, x, y, z, s, m = M.steel) {
  k.box(0.6, 0.52, 0.55, m, x, y, z - s * 0.24, 0.02);
  k.box(0.46, 0.34, 0.02, M.hole, x, y - 0.02, z + s * 0.045, 0);
  for (let i = 0; i < 8; i++) k.box(0.025, 0.02, 0.1, M.gold, x - 0.16 + i * 0.046, y + 0.13, z + s * 0.01, 0);
}
function usba(k, x, y, z, s, m = M.steel) {
  k.box(0.56, 0.24, 0.5, m, x, y, z - s * 0.22, 0.02);
  k.box(0.48, 0.16, 0.02, M.hole, x, y, z + s * 0.035, 0);
  k.box(0.42, 0.06, 0.03, M.blue, x, y + 0.03, z + s * 0.04, 0);
}

function hub(def, k, out, style) {
  const [W, H, D] = def.size;
  if (style === 'pdh') {
    k.box(W, 0.42, D, M.abs, 0, 0.21, 0, 0.12);
    k.box(1.9, 1.05, 6.05, M.abs2, 0, 0.72, -1.24, 0.06);
    k.box(W - 0.5, 0.62, 2.45, M.abs, 0, 0.6, 3.05, 0.1);
    for (const p of def.ports) {
      if (p.cls === 'hi') wago(k, p.pos[0] - Math.sign(p.pos[0]) * 0.5, 0.72, p.pos[2], Math.sign(p.pos[0]), 0.52);
      if (p.cls === 'lo') wago(k, p.pos[0] + 0.32, 0.62, p.pos[2], -1, 0.38, 0.72);
    }
    for (const x of [1.0, 1.7]) {
      k.box(0.62, 0.95, 1.35, M.abs2, x, 0.82, 3.7, 0.05);
      k.box(0.5, 0.14, 1.0, M.orange, x, 1.36, 3.6, 0.05, 0.06);
      k.box(0.5, 0.24, 0.16, M.orange, x, 1.38, 4.12, 0.04);
      k.cyl(0.17, 0.04, M.hole, x, 0.8, 4.37, 'z', 0.17, 20);
    }
    for (const x of [-1.15, -0.6]) {
      k.box(0.42, 0.4, 0.6, M.abs2, x, 0.5, 4.1, 0.03);
      for (const o of [-0.09, 0.09]) k.box(0.13, 0.07, 0.36, o < 0 ? M.yellow : M.green, x + o, 0.73, 4.02, 0.02);
    }
    k.box(1.15, 0.12, 0.62, M.hole, 0.1, 0.92, 2.35, 0.03);
    k.box(0.36, 0.14, 0.2, M.steel, -1.8, 0.42, 4.4, 0.05);
    out.disp = {w: 1.0, h: 0.46, pos: [0.1, 0.99, 2.35]};
    for (const s of def.slots) {
      const o = s.type === 'ato';
      if (o) k.box(0.84, 0.03, 0.24, M.hole, s.pos[0], 1.255, s.pos[2], 0);
      else k.box(0.5, 0.05, 0.2, M.hole, s.pos[0], 0.93, s.pos[2], 0);
    }
    k.g.add(
      flat(
        print(W, D, (g, T) => {
          T('POWER DISTRIBUTION HUB', 0, -4.28, 0.15);
          for (const p of def.ports) if (p.cls === 'hi') T(p.id.slice(1), Math.sign(p.pos[0]) * 0.12, p.pos[2], 0.17, {c: '#ffb27a'});
        }),
        0,
        1.262,
        0,
      ),
    );
    k.g.add(
      flat(
        print(W, D, (g, T) => {
          for (const p of def.ports) if (p.cls === 'lo') T(p.id.slice(1), -0.62, p.pos[2], 0.15, {c: '#ffb27a'});
          T('CAN', -0.88, 3.62, 0.13);
          T('H L  H L', -0.88, 3.76, 0.1, {c: '#ffe27a'});
          T('+', 1.0, 2.82, 0.32, {c: '#ff6a5e'});
          T('−', 1.7, 2.82, 0.32);
          T('TERM', -0.1, 3.55, 0.1);
        }),
        0,
        0.918,
        0,
      ),
    );
    for (const s of def.slots) {
      const l = led(
        s.type === 'ato' ? s.pos[0] * 0.42 : -1.52,
        s.type === 'ato' ? 1.27 : 0.93,
        s.pos[2] + (s.type === 'ato' ? 0.18 : 0),
        true,
      );
      l.scale.set(0.8, 1, 0.8);
      out.slotLed[s.id] = l;
      k.g.add(l);
    }
    out.leds.push(led(0.95, 0.95, 2.2));
    k.g.add(out.leds[0]);
    return;
  }
  const v2 = style === 'pdp2',
    zE = def.ports.find((p) => p.id === 'in+').pos[2];
  k.box(W, 0.5, D, M.abs, 0, 0.25, 0, 0.1);
  k.box(1.9, 0.85, v2 ? 6.9 : 5.4, M.abs2, 0, 0.62, v2 ? 0.32 : 0.05, 0.05);
  for (const p of def.ports)
    if (p.slot && p.pos[0] && Math.abs(p.pos[0]) > 1.9) {
      const s = Math.sign(p.pos[0]);
      if (v2) wago(k, p.pos[0] - s * 0.45, 0.66, p.pos[2], s, 0.5, 0.92, M.light);
      else {
        k.box(0.95, 0.75, 0.58, p.cls === 'hi' ? M.grey : M.abs2, p.pos[0] - s * 0.45, 0.66, p.pos[2], 0.03);
        for (const o of [-0.13, 0.13]) {
          k.box(0.3, 0.02, 0.09, M.hole, p.pos[0] - s * 0.4, 1.04, p.pos[2] + o, 0);
          k.box(0.02, 0.2, 0.16, M.hole, p.pos[0] + s * 0.03, 0.7, p.pos[2] + o, 0);
          k.box(0.2, 0.03, 0.16, o < 0 ? M.red : M.chip, p.pos[0] - s * 0.72, 1.04, p.pos[2] + o, 0);
        }
      }
    }
  for (const x of [0.7, -0.7]) {
    k.box(0.95, 0.5, 0.9, M.abs2, x, 0.6, zE + 0.25, 0.05);
    k.cyl(0.24, 0.1, M.brass, x, 0.9, zE + 0.2, 'y', 0.24, 6);
    k.cyl(0.14, 0.3, M.brass, x, 1.0, zE + 0.2);
    k.box(0.7, 0.04, 0.05, x > 0 ? M.red : M.chip, x, 0.88, zE - 0.12, 0);
  }
  if (!v2)
    for (const p of def.ports)
      if (['ctl', 'vrm1', 'vrm2', 'can1', 'can2'].includes(p.id))
        weid(k, p.pos[0], 0.62, p.pos[2] - 0.2, 1, 2, 'z', p.kind === 'can' ? M.green : M.light);
  for (const s of def.slots)
    k.box(
      s.type === 'ato' ? 0.84 : 0.5,
      0.03,
      s.type === 'ato' ? 0.24 : 0.2,
      M.hole,
      s.pos[0],
      1.05,
      s.pos[2],
      0,
      0,
      s.type === 'atm' ? HALF : 0,
    );
  k.g.add(
    flat(
      print(W, D, (g, T) => {
        const y = v2 ? -3.35 : -2.75;
        T(v2 ? 'PDP 2.0' : 'POWER DISTRIBUTION PANEL', 0, y, v2 ? 0.24 : 0.125);
        for (const p of def.ports) if (/^c\d/.test(p.id)) T(p.id.slice(1), Math.sign(p.pos[0]) * 0.1, p.pos[2], 0.16, {c: '#9fe0b4'});
      }),
      0,
      1.052,
      0,
    ),
  );
  if (!v2)
    k.g.add(
      flat(
        print(W, 0.4, (g, T) => {
          T('CTRL', -1.3, 0, 0.12);
          T('VRM  PCM', 0, 0, 0.12);
          T('CAN', 1.4, 0, 0.12);
        }),
        0,
        0.51,
        3.0,
      ),
    );
  if (!v2) {
    out.leds.push(led(1.7, 0.56, 2.9));
    k.g.add(out.leds[0]);
  }
}

const B = {
  battery(k, out) {
    k.box(7.1, 6.2, 3.0, M.abs2, 0, 3.1, 0, 0.12);
    k.box(7.0, 0.35, 2.9, M.abs, 0, 6.3, 0, 0.08);
    for (let i = 0; i < 9; i++) k.box(0.05, 5.4, 0.04, M.abs, -3.1 + i * 0.775, 3.0, 1.505, 0);
    for (const s of [-1, 1]) {
      k.box(0.5, 0.12, 0.62, M.steel, s * 2.8, 6.52, 0.85, 0.02);
      k.cyl(0.16, 0.3, M.steel, s * 2.8, 6.6, 0.85, 'y', 0.16, 6);
      k.box(0.75, 0.2, 0.85, s < 0 ? M.red : M.abs, s * 2.8, 6.7, 0.85, 0.08);
    }
    k.tube(
      [
        [-2.8, 6.7, 1.0],
        [-2.7, 6.6, 1.9],
        [-1.4, 3.4, 2.3],
        [-0.5, 0.8, 2.4],
        [-0.32, 0.45, 2.8],
      ],
      0.14,
      M.red,
    );
    k.tube(
      [
        [2.8, 6.7, 1.0],
        [2.7, 6.6, 1.9],
        [1.4, 3.2, 2.35],
        [0.5, 0.8, 2.4],
        [0.32, 0.45, 2.8],
      ],
      0.14,
      M.rubber,
    );
    k.box(1.42, 0.68, 1.0, M.blue, 0, 0.45, 3.0, 0.08);
    k.box(1.3, 0.1, 0.5, M.blue, 0, 0.82, 3.0, 0.03);
    for (const x of [-0.32, 0.32]) k.box(0.36, 0.36, 0.04, M.hole, x, 0.45, 3.5, 0.02);
    const m = print(
      5.6,
      3.4,
      (g, T) => {
        g.fillStyle = '#23407f';
        g.fillRect(-2.8, -1.7, 5.6, 3.4);
        g.fillStyle = '#fad117';
        g.fillRect(-2.8, -1.7, 5.6, 0.32);
        T('12V 18Ah', 0, -0.55, 0.85, {w: 800});
        T('Sealed lead-acid · AGM', 0, 0.3, 0.32);
        T('ROBOT BATTERY 04 · charged', 0, 0.85, 0.26, {c: '#fad117'});
        T('Do not short the terminals', 0, 1.3, 0.22);
      },
      90,
    );
    m.position.set(0, 3.2, 1.535);
    k.g.add(m);
  },
  breaker(k, out) {
    k.box(2.0, 0.85, 3.1, M.abs, 0, 0.5, 0, 0.14);
    k.box(1.9, 0.5, 1.55, M.abs2, 0, 1.1, 0, 0.14);
    for (const z of [-1.2, 1.2]) {
      k.cyl(0.42, 0.06, M.steel, 0, 0.94, z);
      k.cyl(0.22, 0.2, M.steel, 0, 1.05, z, 'y', 0.22, 6);
      k.cyl(0.11, 0.42, M.steel, 0, 1.12, z);
    }
    for (const x of [-0.75, 0.75]) k.cyl(0.13, 0.02, M.hole, x, 0.94, x > 0 ? 1.2 : -1.2);
    k.g.add(
      flat(
        print(1.9, 1.5, (g, T) => {
          const y = '#e7c94a';
          T('120 A', 0.28, -0.46, 0.26, {c: y, w: 800});
          T('THERMAL CIRCUIT BREAKER', 0, 0.36, 0.1, {c: y});
          T('42 V DC MAX', 0, 0.52, 0.1, {c: y});
          T('RESET', -0.45, 0.14, 0.11, {c: y});
        }),
        0,
        1.352,
        0,
      ),
    );
    const btn = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.24, 0.34, 2, 0.05), M.red);
    btn.position.set(0.62, 1.45, -0.05);
    btn.castShadow = true;
    k.g.add(btn);
    const pv = new THREE.Group();
    pv.position.set(-0.55, 1.4, 0.1);
    const k2 = new Kit();
    k2.cyl(0.2, 0.14, M.abs2, 0, 0, 0);
    k2.box(0.26, 0.1, 1.05, M.abs2, 0, 0.03, 0.42, 0.05);
    k2.box(0.32, 0.18, 0.24, M.abs2, 0, 0.05, 0.92, 0.05);
    pv.add(k2.done());
    k.g.add(pv);
    out.lever = pv;
    out.btn = btn;
    k.g.add(
      ...['BAT', 'AUX'].map((t, i) => {
        const m = flat(
          print(0.8, 0.3, (g, T) => T(t, 0, 0, 0.2, {w: 800, c: '#e7c94a'})),
          0.62,
          0.935,
          i ? 1.3 : -1.3,
        );
        return m;
      }),
    );
  },
  pdh(k, o, d) {
    hub(d, k, o, 'pdh');
  },
  pdp(k, o, d) {
    hub(d, k, o, 'pdp');
  },
  pdp2(k, o, d) {
    hub(d, k, o, 'pdp2');
  },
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
  vrm(k, out, d) {
    k.box(2.03, 0.08, 2.22, M.pcb, 0, 0.16, 0, 0.02);
    k.box(2.03, 0.62, 2.22, M.clear, 0, 0.45, 0, 0.1);
    k.box(0.55, 0.3, 0.55, M.chip, -0.5, 0.35, -0.2, 0.05);
    k.box(0.55, 0.3, 0.55, M.chip, 0.5, 0.35, -0.2, 0.05);
    for (const x of [-0.8, 0, 0.8]) k.cyl(0.12, 0.36, M.alu, x, 0.38, 0.35);
    for (const p of d.ports) weid(k, p.pos[0], 0.42, p.pos[2] - Math.sign(p.pos[2]) * 0.18, Math.sign(p.pos[2]), 2, 'z', M.light);
    k.g.add(
      flat(
        print(2, 2.2, (g, T) => {
          T('VOLTAGE REGULATOR', 0, -0.52, 0.14);
          T('12V', -0.48, 0.52, 0.16, {c: '#ffd15c'});
          T('5V', 0.48, 0.52, 0.16, {c: '#ffd15c'});
          T('.5A   2A   .5A   2A', 0, 0.68, 0.11);
        }),
        0,
        0.77,
        0,
      ),
    );
    out.leds.push(led(-0.3, 0.76, -0.75), led(0.3, 0.76, -0.75));
    k.g.add(...out.leds);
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
  systemcore(k, out, d) {
    k.box(5.33, 0.8, 2.82, M.abs, 0, 0.42, 0, 0.16);
    k.box(5.2, 0.2, 2.68, M.abs, 0, 0.86, 0, 0.1);
    for (const x of [-2.5, 2.5]) for (const z of [-1.24, 1.24]) k.cyl(0.13, 0.04, M.rubber, x, 0.96, z);
    k.box(0.62, 0.16, 0.56, M.abs2, -1.55, 1.0, -1.0, 0.04);
    for (const [a, b] of [
      [-0.12, -0.11],
      [0.12, -0.11],
      [-0.12, 0.11],
      [0.12, 0.11],
    ])
      k.box(0.17, 0.02, 0.17, M.hole, -1.55 + a, 1.085, -1.0 + b, 0);
    k.box(0.6, 0.06, 0.34, M.hole, -0.75, 0.96, -1.1, 0.04);
    k.box(0.34, 0.04, 0.12, M.steel, -0.75, 1.0, -1.1, 0.04);
    k.cyl(0.13, 0.05, M.rubber, -2.15, 0.98, -1.0);
    const jack = (x, z, w, h) => {
      k.box(w, 0.14, h, M.abs2, x, 0.99, z, 0.03);
      k.box(w - 0.09, 0.02, h - 0.09, M.hole, x, 1.066, z, 0);
    };
    for (const p of d.ports) {
      if (p.kind === 'can') {
        jack(p.pos[0], -1.1, 0.33, 0.32);
        for (const o of [-0.05, 0.05]) k.box(0.03, 0.03, 0.03, M.gold, p.pos[0] + o, 1.075, -1.1, 0);
      }
      if (p.kind === 'io') {
        jack(p.pos[0], 1.02, 0.3, 0.46);
        for (const o of [-0.1, 0, 0.1]) k.box(0.03, 0.03, 0.03, M.gold, p.pos[0], 1.075, 1.02 + o, 0);
      }
      if (p.kind === 'usbh') {
        k.box(0.3, 0.18, 0.62, M.steel, p.pos[0], 1.0, 0.78, 0.02);
        k.box(0.2, 0.02, 0.5, M.hole, p.pos[0], 1.095, 0.78, 0);
        k.box(0.07, 0.03, 0.42, M.blue, p.pos[0] - 0.04, 1.1, 0.78, 0);
      }
    }
    k.box(0.72, 0.26, 0.68, M.light, 2.2, 1.02, -0.45, 0.03);
    k.box(0.48, 0.02, 0.5, M.hole, 2.2, 1.155, -0.45, 0);
    for (let i = 0; i < 8; i++) k.box(0.02, 0.03, 0.16, M.gold, 2.04 + i * 0.045, 1.16, -0.32, 0);
    jack(-2.2, 1.02, 0.33, 0.33);
    for (const x of [2.32]) jack(x, 0.45, 0.42, 0.3);
    k.box(1.62, 0.05, 0.74, M.hole, -0.55, 0.97, -0.12, 0.06);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.55), M.screen.clone());
    flat(sc, -0.35, 1.0, -0.12);
    k.g.add(sc);
    out.screen = sc;
    k.g.add(
      flat(
        print(5.33, 2.82, (g, T) => {
          T('SYSTEMCORE', 1.0, -0.24, 0.2, {w: 700});
          T('FRC ROBOT CONTROLLER', 1.0, -0.04, 0.085);
          T('PWR/BRIDGE', -1.55, -0.6, 0.1);
          T('LINK', -0.75, -0.78, 0.1);
          T('CONF', -2.15, -0.74, 0.09);
          for (let i = 0; i < 5; i++) T('S' + i, 0.05 + i * 0.44, -0.8, 0.1);
          T('CAN BUS', 0.93, -0.64, 0.1);
          T('SMART I/O', -0.72, 0.52, 0.11);
          for (let i = 0; i < 6; i++) T('' + i, -1.55 + i * 0.33, 0.68, 0.11);
          for (let i = 0; i < 4; i++) T('' + i, 0.75 + i * 0.4, 0.38, 0.11);
          T('RSL', -2.2, 0.74, 0.1);
          T('PWR', -1.62, -0.32, 0.09);
          T('MODE', -1.62, -0.12, 0.09);
          T('STATUS', -1.62, 0.08, 0.09);
        }),
        0,
        0.963,
        0,
      ),
    );
    for (let i = 0; i < 3; i++) {
      const l = led(-1.18, 1.0, -0.32 + i * 0.2, true);
      l.scale.set(1.8, 1, 1.8);
      out.leds.push(l);
      k.g.add(l);
    }
  },
  roborio(k, out, d) {
    k.box(5.75, 1.0, 5.63, M.grey, 0, 0.5, 0, 0.2);
    k.box(4.2, 0.3, 4.0, M.abs2, 0, 1.12, 0, 0.12);
    k.box(4.9, 0.1, 5.0, M.abs, 0, 1.02, 0, 0.1);
    k.box(1.0, 0.5, 0.5, M.abs, -2.0, 0.8, -2.6, 0.03);
    for (const x of [-0.12, 0.12]) k.cyl(0.07, 0.03, M.steel, -2 + x, 1.06, -2.6, 'y', 0.07, 12);
    weid(k, -0.9, 0.8, -2.6, -1, 2, 'z', M.green);
    usba(k, 0.5, 0.8, -2.8, -1);
    usba(k, 1.2, 0.8, -2.8, -1);
    rj45(k, 2.1, 0.86, -2.8, -1);
    k.box(0.36, 0.42, 4.0, M.abs, -2.62, 1.06, 0.2, 0.02);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 3; j++) k.cyl(0.02, 0.26, M.gold, -2.86, 0.92 + j * 0.1, -0.9 + i * 0.36 * 1.11, 'x', 0.02, 6);
    k.box(0.4, 0.4, 4.0, M.abs, 2.62, 1.06, 0.2, 0.02);
    k.box(2.4, 0.18, 0.4, M.chip, 0, 1.3, 2.3, 0.03);
    k.g.add(
      flat(
        print(4.2, 4.0, (g, T) => {
          T('roboRIO 2.0', 0, 0.1, 0.42, {w: 700});
          T('DIO', -1.75, 0, 0.16, {r: -HALF});
          T('PWM', 1.75, 0, 0.16, {r: HALF});
          T('PWR   CAN        USB    ETH', 0, -1.75, 0.15);
        }),
        0,
        1.274,
        0,
      ),
    );
    for (let i = 0; i < 3; i++) {
      out.leds.push(led(-1.2 + i * 0.35, 1.28, -1.1));
    }
    k.g.add(...out.leds);
  },
  radio(k, out) {
    k.box(3.03, 1.18, 4.52, M.abs, 0, 0.61, 0, 0.12);
    k.box(3.06, 0.03, 4.55, M.hole, 0, 0.5, 0, 0.01);
    for (const x of [-1.3, 1.3]) for (const z of [-2.02, 2.02]) k.screw(x, 1.19, z, 0.08);
    for (let i = 0; i < 9; i++) k.box(2.0, 0.03, 0.07, M.hole, 0, 1.19, 0.1 + i * 0.2, 0);
    rj45(k, -0.25, 0.55, 2.3, 1, M.abs2);
    rj45(k, 0.42, 0.55, 2.3, 1, M.abs2);
    rj45(k, -0.4, 0.55, -2.3, -1, M.abs2);
    rj45(k, 0.4, 0.55, -2.3, -1, M.abs2);
    weid(k, -0.95, 0.5, 2.15, 1, 2, 'z', M.green);
    k.box(0.4, 0.14, 0.03, M.red, 1.0, 0.5, 2.3, 0);
    for (let i = 0; i < 4; i++) k.box(0.05, 0.08, 0.03, M.white, 0.88 + i * 0.08, 0.48, 2.32, 0);
    k.g.add(
      flat(
        print(2.7, 4.4, (g, T) => {
          T('VH-109', 0, -0.62, 0.42, {w: 800});
          T('ROBOT RADIO', 0, -0.3, 0.15);
          ['PWR', 'SYS', '2.4G', '6G', 'ETH'].forEach((t, i) => T(t, -0.72 + i * 0.36, -1.55, 0.1));
          T('12V   RIO   DS   DIP', 0, 2.08, 0.13);
          T('AUX1  AUX2', 0, -2.1, 0.13);
        }),
        0,
        1.206,
        0,
      ),
    );
    for (let i = 0; i < 5; i++) out.leds.push(led(-0.72 + i * 0.36, 1.2, -1.75));
    k.g.add(...out.leds);
  },
  canivore(k, out) {
    k.box(1.7, 0.55, 1.4, M.abs, 0, 0.29, 0, 0.1);
    k.box(0.06, 0.13, 0.36, M.steel, -0.86, 0.3, 0, 0.03);
    weid(k, 0.75, 0.34, -0.35, 1, 2, 'x', M.light);
    weid(k, 0.75, 0.34, 0.35, 1, 2, 'x', M.green);
    k.g.add(
      flat(
        print(1.7, 1.4, (g, T) => {
          T('CANivore', -0.15, 0, 0.27, {w: 800});
          T('CAN FD', -0.15, 0.25, 0.13, {c: '#9be37f'});
        }),
        0,
        0.57,
        0,
      ),
    );
    for (let i = 0; i < 4; i++) out.leds.push(led(-0.55 + i * 0.26, 0.57, -0.48));
    k.g.add(...out.leds);
  },
  x60(k, o) {
    kraken(k, o, 1.18, 'X60');
  },
  x44(k, o) {
    kraken(k, o, 0.865, 'X44');
  },
  cancoder(k, out) {
    k.cyl(0.52, 0.34, M.abs, 0, 0.17, 0, 'y', 0.48);
    for (const s of [-1, 1]) {
      k.box(0.34, 0.12, 0.4, M.abs, s * 0.6, 0.06, 0, 0.04);
      k.screw(s * 0.62, 0.14, 0, 0.09);
    }
    k.cyl(0.26, 0.02, M.pcbK, 0, 0.35, 0);
    k.cyl(0.125, 0.12, M.steel, 0, 0.4, 0);
    k.box(0.36, 0.12, 0.2, M.rubber, 0, 0.18, -0.5, 0.03);
    for (const x of [-0.28, 0.28]) k.box(0.3, 0.12, 0.2, M.rubber, x, 0.18, 0.5, 0.03);
    out.leds.push(led(0.3, 0.35, 0.18));
    k.g.add(out.leds[0]);
  },
  canrange(k, out) {
    sensor(k, out, 1.25, 1.25, 'CANrange', M.pcbK);
    k.box(0.3, 0.08, 0.16, M.gold, 0, 0.3, 0.05, 0.01);
    k.cyl(0.05, 0.02, M.lens, -0.07, 0.345, 0.05);
    k.cyl(0.05, 0.02, M.lens, 0.07, 0.345, 0.05);
  },
  candi(k, out) {
    sensor(k, out, 1.45, 1.25, 'CANdi', M.pcb);
    weid(k, 0.58, 0.28, 0, 1, 4, 'x', M.light);
  },
  candle(k, out) {
    sensor(k, out, 1.8, 1.45, 'CANdle', M.pcbK, 0.35);
    k.box(1.7, 0.1, 0.5, M.anod, 0, 0.05, -0.3, 0.02);
    out.pix = [];
    for (let i = 0; i < 8; i++) {
      const l = led(-0.6 + (i % 4) * 0.4, 0.33, i < 4 ? -0.2 : 0.2, true);
      l.scale.set(1.6, 1.4, 2.6);
      out.pix.push(l);
      k.g.add(l);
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
  beamTx(k, o) {
    beam(k, o, false);
  },
  beamRx(k, o) {
    beam(k, o, true);
  },
  limelight(k, out) {
    k.box(3.15, 1.85, 0.5, M.anod, 0, 0.98, -0.2, 0.08);
    k.box(3.15, 1.85, 0.42, M.abs, 0, 0.98, 0.24, 0.12);
    for (let i = 0; i < 13; i++) k.box(0.07, 1.6, 0.2, M.anod, -1.2 + i * 0.2, 0.98, -0.5, 0);
    k.cyl(0.46, 0.22, M.anod, 0, 0.98, 0.5, 'z', 0.42);
    k.cyl(0.3, 0.05, M.lens, 0, 0.98, 0.62, 'z');
    k.ring(0.34, 0.035, M.steel, 0, 0.98, 0.61);
    weid(k, -1.0, 0.45, -0.5, -1, 2);
    k.box(0.6, 0.5, 0.35, M.steel, 0.9, 0.5, -0.5, 0.02);
    const m = print(3.0, 1.7, (g, T) => {
      T('LIMELIGHT', -0.95, -0.68, 0.16, {w: 800, c: '#8df25a'});
      T('4', 1.28, -0.62, 0.3, {w: 800, c: '#8df25a'});
    });
    m.position.set(0, 0.98, 0.456);
    k.g.add(m);
    for (let i = 0; i < 7; i++) {
      const l = led(-0.9 + i * 0.3, 0.2, 0.46);
      out.leds.push(l);
      k.g.add(l);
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
function sensor(k, out, w, d, name, pcb, h = 0.4) {
  k.box(w, 0.07, d, pcb, 0, 0.12, 0, 0.02);
  k.box(w, h, d, M.clear, 0, h / 2 + 0.02, 0, 0.12);
  k.box(0.26, 0.05, 0.26, M.chip, -w * 0.25, 0.18, 0.1, 0.01);
  k.box(0.14, 0.05, 0.2, M.chip, w * 0.18, 0.18, -0.3, 0.01);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.screw(x * (w / 2 - 0.13), h + 0.03, z * (d / 2 - 0.13), 0.07);
  k.box(0.3, 0.12, 0.2, M.rubber, 0, 0.18, -d / 2 + 0.05, 0.03);
  if (name !== 'CANdle') {
    out.leds.push(led(-0.12, h + 0.03, d * 0.28), led(0.12, h + 0.03, d * 0.28));
    k.g.add(...out.leds);
  } else {
    out.leds.push(led(0, h + 0.03, 0.55));
    k.g.add(out.leds[0]);
  }
  k.g.add(
    flat(
      print(w, d, (g, T) => T(name, 0, -d * 0.32, 0.17, {w: 800})),
      0,
      h + 0.026,
      0,
    ),
  );
}
function beam(k, out, rx) {
  k.box(0.3, 0.62, 0.5, M.smoked, 0, 0.62, 0, 0.05);
  k.box(0.31, 0.34, 0.52, M.abs, 0, 0.18, 0, 0.04);
  k.cyl(0.11, 0.03, M.lens, 0, 0.66, 0.25, 'z');
  k.cyl(0.05, 0.02, M.hole, 0.155, 0.84, 0, 'x');
  k.cyl(0.07, 0.2, M.rubber, 0, 0.12, -0.3, 'z');
  out.leds.push(led(0, 0.95, 0));
  k.g.add(out.leds[0]);
  const m = print(0.5, 0.24, (g, T) => T(rx ? 'RECV' : 'EMIT', 0, 0, 0.13));
  m.rotation.y = HALF;
  m.position.set(0.158, 0.18, 0);
  k.g.add(m);
}
function kraken(k, out, r, name) {
  k.cyl(r, 2.5, M.anod, 0, 0, -0.05, 'z', r, 56);
  for (let i = 0; i < 5; i++) k.ring(r, 0.022, M.anod, 0, 0, -0.9 + i * 0.24, 'z', 56);
  k.cyl(r * 0.99, 0.1, M.alu, 0, 0, -1.33, 'z', r * 0.99, 56);
  k.cyl(0.375, 0.19, M.alu, 0, 0, -1.46, 'z');
  const bc = name === 'X60' ? 1 : 0.6875;
  for (let i = 0; i < 11; i++) {
    const a = (i * Math.PI) / 6 + Math.PI / 6 + HALF;
    k.cyl(0.085, 0.02, M.hole, Math.cos(a) * bc, Math.sin(a) * bc, -1.385, 'z', 0.085, 14);
  }
  k.cyl(r * 0.97, 0.36, M.abs, 0, 0, 1.33, 'z', r * 0.99, 56);
  k.box(r * 0.9, 0.3, 1.8, M.abs, 0, r * 0.95, 0.45, 0.08);
  // power and CAN terminals on the back cap
  for (const s of [-1, 1]) {
    k.box(0.5, 0.5, 0.12, M.abs2, s * 0.31, r * 0.45, 1.5, 0.05);
    k.cyl(0.14, 0.12, s < 0 ? M.red : M.chip, s * 0.31, r * 0.45, 1.56, 'z', 0.14, 20);
    k.screw(s * 0.31, r * 0.45, 1.64, 0.1, 'z');
    for (const q of [-1, 1]) k.screw(s * r * 0.5 + q * 0.11, -r * 0.38, 1.55, 0.06, 'z');
    k.box(0.42, 0.24, 0.06, s < 0 ? M.abs2 : M.abs2, s * r * 0.5, -r * 0.38, 1.51, 0.03);
  }
  const m = print(r * 1.9, r * 0.36, (g, T) => {
    T('KRAKEN ' + name, 0, 0, r * 0.23, {w: 800});
  });
  m.position.set(0, -r * 0.04, 1.515);
  k.g.add(m);
  const s2 = print(1.7, 0.5, (g, T) => T('KRAKEN ' + name, 0, 0, 0.26, {w: 800}));
  s2.rotation.set(-HALF, 0, HALF);
  s2.position.set(0, r * 0.95 + 0.153, 0.45);
  k.g.add(s2);
  out.leds.push(led(-0.14, -r * 0.68, 1.52), led(0.14, -r * 0.68, 1.52));
  k.g.add(...out.leds);
  const sh = new THREE.Group(),
    q = new Kit();
  q.cyl(0.18, 0.75, M.steel, 0, 0, -0.36, 'z', 0.18, 20);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    q.box(0.05, 0.05, 0.7, M.steel, Math.cos(a) * 0.185, Math.sin(a) * 0.185, -0.36, 0, 0, 0, a);
  }
  q.box(0.05, 0.12, 0.02, M.red, 0, 0.1, -0.74, 0);
  sh.add(q.done());
  sh.position.z = -1.5;
  k.g.add(sh);
  out.shaft = sh;
}

export function buildPart(def) {
  materials();
  const k = new Kit(),
    out = {leds: [], slotLed: {}};
  B[def.type](k, out, def);
  out.group = k.done();
  out.group.traverse((m) => {
    if (m.isMesh && !m.userData.led) m.userData.mat0 = m.material;
  });
  return out;
}

// Plug-in breaker or fuse
const fcache = new Map();
export function fuseMesh(f) {
  const key = f.fam + f.amps;
  if (!fcache.has(key)) {
    const k = new Kit(),
      mini = f.fam === 'atm-f',
      br = f.fam === 'ato-b',
      c = fuseColor(f),
      w = mini ? 0.43 : 0.75,
      h = mini ? 0.32 : br ? 0.5 : 0.38,
      d = mini ? 0.15 : br ? 0.3 : 0.2;
    const mat = new THREE.MeshPhysicalMaterial({color: c, roughness: 0.28, clearcoat: 0.6, transparent: !br, opacity: br ? 1 : 0.86});
    k.box(w, h, d, mat, 0, h / 2 + 0.05, 0, 0.05);
    k.box(w * 1.04, 0.09, d * 1.15, mat, 0, h + 0.02, 0, 0.03);
    for (const s of [-1, 1]) k.box(w * 0.26, 0.3, 0.035, M.steel, s * w * 0.32, -0.08, 0, 0);
    if (!br)
      k.tube(
        [
          [-w * 0.3, 0.05, 0],
          [-w * 0.15, h * 0.7, 0],
          [w * 0.15, h * 0.7, 0],
          [w * 0.3, 0.05, 0],
        ],
        0.014,
        M.steel,
        10,
      );
    const lab = print(
      w,
      d,
      (g, T) => T('' + f.amps, 0, 0.005, d * 0.86, {w: 800, c: ['#f0cf24', '#e9eef2'].includes(c) ? '#1a1a1a' : '#fff'}),
      220,
    );
    flat(lab, 0, h + 0.068, 0);
    k.g.add(lab);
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
