// Materials and the small modelling kit every part is built from. Units are inches. No vendor CAD or logos are used.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const cv = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
export let M = null;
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
    abs: std({color: '#222428', roughness: 0.66, bumpMap: grain, bumpScale: 0.35}),
    abs2: std({color: '#2a2d33', roughness: 0.55, bumpMap: grain, bumpScale: 0.3}),
    nylon: std({color: '#17181a', roughness: 0.5, bumpMap: grain, bumpScale: 0.22}),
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
    jet: phy({color: '#0d0e10', roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.2}), // glossy moulded black
    flag: std({color: '#e3c414', roughness: 0.42}),
    motor: phy({color: '#131416', roughness: 0.46, metalness: 0.35, roughnessMap: wear, clearcoat: 0.2, clearcoatRoughness: 0.5}), // anodised motor can
    pipe: std({color: '#4fd14a', roughness: 0.4, emissive: '#1f7a1c', emissiveIntensity: 0.35}),
    // Moulded black plastic with a fine satin texture
    shellK: std({color: '#17181a', roughness: 0.58, bumpMap: grain, bumpScale: 0.45}),
    satin: phy({color: '#1b1d21', roughness: 0.5, metalness: 0.55, roughnessMap: wear, clearcoat: 0.25, clearcoatRoughness: 0.45}),
    deck: std({color: '#26272a', roughness: 0.62, bumpMap: grain, bumpScale: 0.3}),
    slate: std({color: '#59636c', roughness: 0.55, bumpMap: grain, bumpScale: 0.25}),
    bone: std({color: '#a3a6a9', roughness: 0.55, bumpMap: grain, bumpScale: 0.4}),
    lever: phy({color: '#ef7a1c', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    wred: phy({color: '#c9211f', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    lime: phy({color: '#d9e021', roughness: 0.45}),
    wblk: phy({color: '#151618', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    wyel: phy({color: '#e8b90e', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    wgrn: phy({color: '#1c7f3a', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5}),
    tin: std({color: '#c4c7cb', roughness: 0.3, metalness: 0.88}),
    sensor: std({color: '#a06b9c', roughness: 0.35}),
    blade: std({color: '#1c1d20', roughness: 0.5, side: THREE.DoubleSide}),
    wellIn: std({color: '#101113', roughness: 0.6, side: THREE.BackSide}),
    sock: std({color: '#e9ebe6', roughness: 0.6}),
    nickel: std({color: '#b9b8b3', roughness: 0.42, metalness: 0.8}),
    amber: std({color: '#c89a1e', roughness: 0.45}),
    blueUsb: std({color: '#1457b8', roughness: 0.45}),
    ruby: phy({color: '#b3140f', roughness: 0.12, transparent: true, opacity: 0.8, clearcoat: 1, side: THREE.DoubleSide}),
    smoke: phy({color: '#3a3c36', roughness: 0.22, clearcoat: 0.6}), // smoked window over a segment display
    glass: phy({color: '#05070a', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03}),
    chip: std({color: '#111317', roughness: 0.35}),
    anod: phy({color: '#1a1b1e', roughness: 0.62, roughnessMap: wear, metalness: 0.82, clearcoat: 0.18, clearcoatRoughness: 0.5}),
    alu: std({color: '#b9bdc3', roughness: 0.6, metalness: 1, roughnessMap: wear, bumpMap: brush, bumpScale: 0.12}),
    steel: std({color: '#9b9fa6', roughness: 0.55, metalness: 1, roughnessMap: wear}),
    bright: phy({color: '#d3d6da', roughness: 0.3, metalness: 1, roughnessMap: wear, clearcoat: 0.15}),
    gear: std({color: '#2a2b2e', roughness: 0.42, metalness: 0.85, roughnessMap: wear}),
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
    shell: phy({
      color: '#d5dee3',
      roughness: 0.16,
      transparent: true,
      opacity: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    }),
    frost: phy({
      color: '#f1f4f5',
      roughness: 0.5,
      transparent: true,
      opacity: 0.5,
      clearcoat: 0.4,
      clearcoatRoughness: 0.4,
      depthWrite: false,
    }),
    haze: phy({
      color: '#c9d1d6',
      roughness: 0.3,
      transparent: true,
      opacity: 0.32,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
      depthWrite: false,
    }),
    smoked: phy({color: '#c01820', roughness: 0.15, transparent: true, opacity: 0.72, clearcoat: 1}),
    lens: phy({color: '#0a0d18', roughness: 0.03, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02}),
    violet: phy({
      color: '#1c1238',
      roughness: 0.04,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      sheen: 1,
      sheenColor: '#6a3fd0',
    }),
    screen: std({color: '#0b1a2b', emissive: '#7cc4ff', emissiveIntensity: 0, roughness: 0.2}),
    rubber: std({color: '#0f1012', roughness: 0.92}),
    tread: std({color: '#1d4b9c', roughness: 0.8}),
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
// Rounded rectangle, centred on cx, cy
export function rr(w, h, r = 0.1, cx = 0, cy = 0, hole = false) {
  const s = hole ? new THREE.Path() : new THREE.Shape(),
    a = cx - w / 2,
    b = cy - h / 2,
    q = Math.min(r, w / 2.01, h / 2.01);
  s.moveTo(a + q, b);
  s.lineTo(a + w - q, b);
  s.absarc(a + w - q, b + q, q, -HALF, 0, false);
  s.lineTo(a + w, b + h - q);
  s.absarc(a + w - q, b + h - q, q, 0, HALF, false);
  s.lineTo(a + q, b + h);
  s.absarc(a + q, b + h - q, q, HALF, Math.PI, false);
  s.lineTo(a, b + q);
  s.absarc(a + q, b + q, q, Math.PI, Math.PI * 1.5, false);
  return s;
}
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
  // Turned part. pts are [radius, height] from the bottom up the outside; each edge stays crisp
  lathe(pts, mat, x = 0, y = 0, z = 0, ax = 'y', seg = 56) {
    for (let i = 1; i < pts.length; i++)
      this.add(
        new THREE.LatheGeometry([new THREE.Vector2(...pts[i - 1]), new THREE.Vector2(...pts[i])], seg),
        mat,
        x,
        y,
        z,
        ax === 'z' ? HALF : 0,
        0,
        ax === 'x' ? -HALF : 0,
      );
    return this;
  }
  // Extruded outline standing along +z. pts is a list of [x, y], or a Shape
  ext(pts, h, mat, x = 0, y = 0, z = 0, o = {}) {
    const s = !Array.isArray(pts) ? pts : new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))),
      b = Math.min(o.b ?? 0.02, h / 2.2);
    for (const q of o.holes || [])
      s.holes.push(
        q instanceof THREE.Path
          ? q
          : q.length === 3
            ? new THREE.Path().absarc(q[0], q[1], q[2], 0, Math.PI * 2, true)
            : rr(q[2], q[3], q[4] ?? 0.03, q[0], q[1], true),
      );
    const g = new THREE.ExtrudeGeometry(s, {
        depth: h - 2 * b,
        bevelEnabled: b > 0,
        bevelSize: b,
        bevelOffset: -b,
        bevelThickness: b,
        bevelSegments: 2,
        curveSegments: o.seg || 10,
      }).translate(0, 0, b),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4);
    return this.add(g, mat, x, y, z, o.rx || 0, o.ry || 0, o.rz || 0);
  }
  // The same, lying flat: pts are [x, z], the underside is at y
  slab(pts, h, mat, x = 0, y = 0, z = 0, o = {}) {
    const f = ([a, b, ...r]) => [a, -b, ...r];
    return this.ext(Array.isArray(pts) ? pts.map(f) : pts, h, mat, x, y, z, {...o, holes: (o.holes || []).map(f), rx: -HALF + (o.rx || 0)});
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
export function print(w, d, draw, res = 110) {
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
export const flat = (m, x, y, z) => {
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

export function weid(k, x, y, z, sz, n = 2, dir = 'z', m = M.grey) {
  const w = n * 0.18 + 0.06,
    q = dir === 'z';
  k.box(q ? w : 0.42, 0.36, q ? 0.42 : w, m, x, y, z, 0.02);
  for (let i = 0; i < n; i++) {
    const o = (i - (n - 1) / 2) * 0.18;
    k.box(q ? 0.1 : 0.12, 0.05, q ? 0.12 : 0.1, M.orange, q ? x + o : x - sz * 0.05, y + 0.2, q ? z - sz * 0.05 : z + o, 0.01);
    k.cyl(0.05, 0.02, M.hole, q ? x + o : x + sz * 0.21, y, q ? z + sz * 0.21 : z + o, q ? 'z' : 'x', 0.05, 12);
  }
}
export function rj45(k, x, y, z, s, m = M.steel) {
  k.box(0.6, 0.52, 0.55, m, x, y, z - s * 0.24, 0.02);
  k.box(0.46, 0.34, 0.02, M.hole, x, y - 0.02, z + s * 0.045, 0);
  for (let i = 0; i < 8; i++) k.box(0.025, 0.02, 0.1, M.gold, x - 0.16 + i * 0.046, y + 0.13, z + s * 0.01, 0);
}
export function usba(k, x, y, z, s, m = M.steel) {
  k.box(0.56, 0.24, 0.5, m, x, y, z - s * 0.22, 0.02);
  k.box(0.48, 0.16, 0.02, M.hole, x, y, z + s * 0.035, 0);
  k.box(0.42, 0.06, 0.03, M.blue, x, y + 0.03, z + s * 0.04, 0);
}
