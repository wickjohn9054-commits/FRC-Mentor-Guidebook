// On-screen gamepad, laid out like a PowerA FUSION Pro 4 for Xbox: offset sticks, D-pad, ABXY, hall triggers with
// locks, a headset dial and textured grips. Drag or press it, or plug in a real one and watch it mirror your hands.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {workshopMap} from './env.js';

const V3 = THREE.Vector3;
export const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'view', 'menu', 'LS', 'RS', 'up', 'down', 'left', 'right', 'home'];
export const emptyPad = () => ({ax: [0, 0, 0, 0], b: Object.fromEntries(BUTTONS.map((k) => [k, 0]))});

// Real controllers report the browser's "standard" layout, which matches BUTTONS in order
export function readGamepad() {
  let list = [];
  try {
    list = navigator.getGamepads?.() || [];
  } catch {
    return null; // blocked inside some embedded pages
  }
  const g = [...list].find((x) => x?.connected && x.axes.length >= 4);
  if (!g) return null;
  const s = emptyPad();
  s.id = g.id;
  s.ax = g.axes.slice(0, 4).map((v) => (Math.abs(v) < 0.09 ? 0 : v));
  BUTTONS.forEach((k, i) => {
    s.b[k] = g.buttons[i]?.value || 0;
  });
  return s;
}

function texture(draw, w = 256, h = 256, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Pad {
  constructor(el, onChange) {
    this.el = el;
    this.onChange = onChange;
    this.touch = emptyPad();
    this.shown = emptyPad();
    this.held = new Map();
    const r = (this.r = new THREE.WebGLRenderer({antialias: true, alpha: true}));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.25;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    r.domElement.setAttribute('role', 'img');
    r.domElement.setAttribute('aria-label', 'On-screen gamepad. Drag the sticks or press the buttons.');
    el.append(r.domElement);
    const s = (this.s = new THREE.Scene());
    s.environment = workshopMap();
    s.environmentIntensity = 1.15;
    const key = new THREE.DirectionalLight('#fff4e2', 2.4);
    key.position.set(-4, 6, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, {left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20});
    s.add(key);
    this.cam = new THREE.PerspectiveCamera(24, 1.5, 1, 60);
    this.cam.position.set(0, 4.4, 12.6);
    this.cam.lookAt(0, -0.02, 0);
    this.ctl = {};
    this.hits = [];
    this.build();
    this.ray = new THREE.Raycaster();
    const c = r.domElement;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, (e) => this.up(e));
    this.ro = new ResizeObserver(() => this.size());
    this.ro.observe(el);
    this.size();
  }
  size() {
    const w = this.el.clientWidth,
      h = this.el.clientHeight;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    // Keep the whole controller in view whatever the panel shape
    this.cam.fov = w / h > 1.5 ? 24 : 2 * Math.atan(Math.tan((12 * Math.PI) / 180) * (1.5 / (w / h))) * (180 / Math.PI);
    this.cam.updateProjectionMatrix();
    this.render();
  }

  build() {
    const root = (this.root = new THREE.Group());
    this.s.add(root);
    let sd = 11;
    const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const grain = texture(
        (g, w, h) => {
          for (let i = 0; i < 26000; i++) {
            const v = 90 + rn() * 120;
            g.fillStyle = `rgb(${v},${v},${v})`;
            g.fillRect(rn() * w, rn() * h, 1.6, 1.6);
          }
        },
        256,
        256,
        false,
      ),
      grip = texture(
        (g, w, h) => {
          g.fillStyle = '#555';
          g.fillRect(0, 0, w, h);
          for (let y = 0; y < 16; y++)
            for (let x = 0; x < 16; x++) {
              const q = g.createRadialGradient(x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 0, x * 16 + 8 + (y % 2) * 8, y * 16 + 8, 7);
              q.addColorStop(0, '#fff');
              q.addColorStop(1, '#555');
              g.fillStyle = q;
              g.fillRect(x * 16 - 8, y * 16 - 1, 34, 18);
            }
        },
        256,
        256,
        false,
      );
    for (const t of [grain, grip]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const phy = (o) => new THREE.MeshPhysicalMaterial(o),
      mat = {
        shell: phy({color: '#191a1d', roughness: 0.58, bumpMap: grain, bumpScale: 0.35, clearcoat: 0.12, clearcoatRoughness: 0.6}),
        grip: phy({color: '#0d0e10', roughness: 0.86, bumpMap: grip, bumpScale: 2.4}),
        gloss: phy({color: '#0b0c0e', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.12}),
        rubber: phy({color: '#0c0d0f', roughness: 0.8, bumpMap: grain, bumpScale: 0.6}),
        metal: phy({color: '#8b8f96', roughness: 0.3, metalness: 1}),
        dark: phy({color: '#050607', roughness: 0.6}),
        seam: phy({color: '#030304', roughness: 1}),
      };
    this.mat = mat;
    const mesh = (geo, m, x = 0, y = 0, z = 0, p = root) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    };
    const cyl = (r, h, m, x, y, z, p, r2 = r, n = 56) => {
      const o = mesh(new THREE.CylinderGeometry(r, r2, h, n), m, x, y, z, p);
      o.rotation.x = Math.PI / 2;
      return o;
    };
    // Body outline, right half, then mirrored. Units are inches: about 6 wide and 4 tall.
    const R = [
      [0, 1.42],
      [0.95, 1.46, 1.35, 1.62, 1.85, 1.55],
      [2.4, 1.46, 2.62, 1.05, 2.78, 0.35],
      [2.98, -0.55, 3.12, -1.55, 2.86, -2.05],
      [2.62, -2.42, 2.12, -2.3, 1.86, -1.86],
      [1.6, -1.4, 1.38, -0.98, 0.95, -0.95],
      [0.6, -0.93, 0.3, -0.95, 0, -0.95],
    ];
    const sh = new THREE.Shape();
    sh.moveTo(...R[0]);
    for (const c of R.slice(1)) sh.bezierCurveTo(...c);
    for (let i = R.length - 1; i > 0; i--) {
      const c = R[i],
        e = R[i - 1].slice(-2);
      sh.bezierCurveTo(-c[2], c[3], -c[0], c[1], -e[0], e[1]);
    }
    const line = sh.getPoints(18).filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 1e-4);
    // Moulded surfaces: a fine grid whose height rises from the outline like a real shell
    const near = (poly, x, y) => {
      let d = 1e9,
        px = 0,
        py = 0,
        inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[j],
          b = poly[i],
          ex = b.x - a.x,
          ey = b.y - a.y,
          t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1))),
          qx = a.x + ex * t,
          qy = a.y + ey * t,
          q = Math.hypot(x - qx, y - qy);
        if (q < d) {
          d = q;
          px = qx;
          py = qy;
        }
        if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
      }
      return {d: inside ? d : -d, px, py};
    };
    const rise = (d, r, t) => t * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, Math.max(0, d) / r)) ** 2)),
      sink = (x, y) => -(Math.max(0, -y - 0.5) ** 1.5) * 0.36 - Math.max(0, Math.abs(x) - 1.9) ** 2 * 0.3,
      front = (x, y) => rise(near(line, x, y).d, 0.85, 0.44) + sink(x, y);
    const skin = (poly, z, step) => {
      const b = new THREE.Box2().setFromPoints(poly),
        nx = Math.ceil((b.max.x - b.min.x) / step) + 2,
        ny = Math.ceil((b.max.y - b.min.y) / step) + 2,
        pos = [],
        uv = [],
        ok = [],
        idx = [];
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          let x = b.min.x + (i - 1) * step,
            y = b.min.y + (j - 1) * step;
          const q = near(poly, x, y);
          ok.push(q.d > -step * 1.45);
          if (q.d < step * 0.3) {
            x = q.px;
            y = q.py;
          }
          pos.push(x, y, z(x, y, Math.max(0, q.d)));
          uv.push(x, y);
        }
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const a = j * (nx + 1) + i,
            c = a + nx + 1;
          if (ok[a] && ok[a + 1] && ok[c] && ok[c + 1]) idx.push(a, a + 1, c, a + 1, c + 1, c);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };
    mat.shell.side = mat.rubber.side = THREE.DoubleSide;
    mesh(
      skin(line, (x, y, d) => rise(d, 0.85, 0.44) + sink(x, y), 0.045),
      mat.shell,
    );
    mesh(
      skin(line, (x, y, d) => -rise(d, 0.7, 0.62) + sink(x, y), 0.09),
      mat.shell,
    ).castShadow = false;
    // Textured rubber grips follow the handles
    for (const s of [-1, 1]) {
      const g = new THREE.Shape();
      g.moveTo(s * 2.1, 0.12);
      g.bezierCurveTo(s * 2.5, 0.25, s * 2.72, -0.2, s * 2.8, -0.8);
      g.bezierCurveTo(s * 2.92, -1.5, s * 2.84, -2.0, s * 2.5, -2.08);
      g.bezierCurveTo(s * 2.08, -2.05, s * 1.96, -0.9, s * 2.1, 0.12);
      mesh(
        skin(g.getPoints(16), (x, y, d) => front(x, y) + rise(d, 0.06, 0.035) - 0.004, 0.045),
        Object.assign(mat.grip, {side: THREE.DoubleSide}),
      ).castShadow = false;
    }
    // Faceplate seam and gloss centre strip
    mesh(new RoundedBoxGeometry(1.24, 0.42, 0.1, 5, 0.05), mat.gloss, 0, 1.02, 0.4).rotation.x = -0.24;

    const label = (t, col, size = 150) =>
      new THREE.MeshPhysicalMaterial({
        map: texture((g, w, h) => {
          g.clearRect(0, 0, w, h);
          g.fillStyle = col;
          g.font = `800 ${size}px "Archivo","Segoe UI",Arial,sans-serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(t, w / 2, h / 2 + 8);
        }),
        transparent: true,
        roughness: 0.3,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
    const control = (name, x, y, z, hit) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      root.add(g);
      const m = new THREE.Mesh(hit, new THREE.MeshBasicMaterial({visible: false}));
      m.userData.ctl = name;
      g.add(m);
      this.hits.push(m);
      this.ctl[name] = {g, z, y};
      return g;
    };
    // Sticks: anti-friction ring, dish, ball socket, textured rubber cap
    for (const [k, x, y] of [
      ['LS', -1.62, 0.62],
      ['RS', 0.86, -0.42],
    ]) {
      const ring = mesh(new THREE.TorusGeometry(0.5, 0.055, 14, 64), mat.metal, x, y, 0.43);
      ring.receiveShadow = true;
      cyl(0.48, 0.05, mat.dark, x, y, 0.415);
      const g = control(k, x, y, 0.4, new THREE.SphereGeometry(0.66, 12, 10).translate(0, 0, 0.35));
      const ball = mesh(new THREE.SphereGeometry(0.4, 36, 20, 0, 6.3, 0, 1.6), mat.gloss, 0, 0, -0.1, g);
      ball.rotation.x = Math.PI / 2;
      cyl(0.17, 0.32, mat.metal, 0, 0, 0.28, g);
      const cap = new THREE.LatheGeometry(
        [
          [0, 0.02],
          [0.2, 0.03],
          [0.27, 0.07],
          [0.32, 0.085],
          [0.365, 0.06],
          [0.385, 0],
          [0.36, -0.07],
          [0.25, -0.1],
          [0, -0.1],
        ].map((p) => new THREE.Vector2(...p)),
        56,
      );
      const o = mesh(cap, mat.rubber, 0, 0, 0.6, g);
      o.rotation.x = Math.PI / 2;
      for (let i = 0; i < 44; i++) {
        const a = (i / 44) * Math.PI * 2,
          kn = mesh(new THREE.BoxGeometry(0.02, 0.03, 0.1), mat.rubber, Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.6, g);
        kn.rotation.z = a;
        kn.castShadow = false;
      }
    }
    // D-pad: faceted dish with a raised cross
    {
      cyl(0.47, 0.06, mat.gloss, -0.86, -0.42, 0.42);
      const g = control('dpad', -0.86, -0.42, 0.45, new THREE.CylinderGeometry(0.58, 0.58, 0.3, 20).rotateX(Math.PI / 2));
      const dish = mesh(
        new THREE.LatheGeometry(
          [
            [0, -0.02],
            [0.24, 0],
            [0.42, 0.07],
            [0.43, 0],
          ].map((p) => new THREE.Vector2(...p)),
          8,
        ),
        mat.gloss,
        0,
        0,
        0,
        g,
      );
      dish.rotation.x = Math.PI / 2;
      for (const v of [
        [0.82, 0.25],
        [0.25, 0.82],
      ])
        mesh(new RoundedBoxGeometry(v[0], v[1], 0.13, 4, 0.05), mat.shell, 0, 0, 0.05, g);
    }
    // Face buttons
    for (const [k, x, y, c] of [
      ['A', 1.62, 0.26, '#57c84d'],
      ['B', 2.0, 0.63, '#ea4335'],
      ['X', 1.24, 0.63, '#3b8ef0'],
      ['Y', 1.62, 1.0, '#f5c02c'],
    ]) {
      const z = front(x, y);
      cyl(0.215, 0.05, mat.seam, x, y, z - 0.012);
      const g = control(k, x, y, z, new THREE.CylinderGeometry(0.24, 0.24, 0.4, 14).rotateX(Math.PI / 2));
      cyl(0.18, 0.14, mat.gloss, 0, 0, 0.03, g, 0.195);
      const d = mesh(new THREE.SphereGeometry(0.42, 30, 10, 0, 6.3, 0, 0.44), mat.gloss, 0, 0, -0.28, g);
      d.rotation.x = Math.PI / 2;
      const l = mesh(new THREE.PlaneGeometry(0.27, 0.27), label(k, c), 0, 0, 0.145, g);
      l.castShadow = false;
    }
    // Centre buttons
    for (const [k, x] of [
      ['view', -0.36],
      ['menu', 0.36],
    ]) {
      const g = control(k, x, 0.62, 0.435, new THREE.CylinderGeometry(0.2, 0.2, 0.4, 14).rotateX(Math.PI / 2));
      cyl(0.115, 0.1, mat.gloss, 0, 0, 0.02, g);
      const l = mesh(new THREE.PlaneGeometry(0.15, 0.15), label(k === 'view' ? '❐' : '☰', '#dfe3ea', 170), 0, 0, 0.076, g);
      l.castShadow = false;
    }
    {
      const g = control('home', 0, 1.02, 0.45, new THREE.CylinderGeometry(0.22, 0.22, 0.3, 16).rotateX(Math.PI / 2));
      this.lamp = phy({color: '#dfe6ee', roughness: 0.25, emissive: '#e9f3ff', emissiveIntensity: 0.25});
      cyl(0.17, 0.08, mat.metal, 0, 0, 0.0, g);
      cyl(0.14, 0.09, this.lamp, 0, 0, 0.01, g);
      const s = mesh(new RoundedBoxGeometry(0.24, 0.09, 0.08, 3, 0.035), mat.gloss, 0, 0.34, 0.45);
      s.castShadow = false;
    }
    // Headset dial with mic-mute light
    {
      const d = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.44, 36), mat.rubber, 0, -0.92, 0.02);
      d.rotation.z = Math.PI / 2;
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2,
          b = mesh(new THREE.BoxGeometry(0.42, 0.018, 0.03), mat.metal, 0, -0.92 + Math.cos(a) * 0.2, 0.02 + Math.sin(a) * 0.2);
        b.rotation.x = -a;
        b.castShadow = false;
      }
    }
    // Bumpers follow the top edge; hall triggers sit behind them with a three-way travel lock
    for (const s of [-1, 1]) {
      const edge = line.filter((p) => p.x * s > 0.78 && p.x * s < 2.42 && p.y > 0.95).sort((a, b) => (a.x - b.x) * s);
      const shape = new THREE.Shape([
        ...edge.map((p) => new THREE.Vector2(p.x + s * 0.02, p.y + 0.1)),
        ...edge.reverse().map((p) => new THREE.Vector2(p.x - s * 0.05, p.y - 0.17)),
      ]);
      const b = control(s < 0 ? 'LB' : 'RB', 0, 0, 0, new THREE.BoxGeometry(1.6, 0.42, 0.6).translate(s * 1.62, 1.52, 0.06));
      mesh(
        new THREE.ExtrudeGeometry(shape, {
          depth: 0.3,
          bevelEnabled: true,
          bevelSize: 0.05,
          bevelThickness: 0.07,
          bevelSegments: 6,
        }).translate(0, 0, -0.18),
        mat.gloss,
        0,
        0,
        0,
        b,
      );
      const l = mesh(new THREE.PlaneGeometry(0.36, 0.36), label(s < 0 ? 'LB' : 'RB', '#8f98a8', 104), s * 1.6, 1.53, 0.196, b);
      l.castShadow = false;
      const t = control(s < 0 ? 'LT' : 'RT', s * 1.72, 1.45, -0.32, new THREE.BoxGeometry(1.1, 0.75, 0.7).translate(0, 0.4, 0));
      const g = new THREE.Shape();
      g.moveTo(-0.46, -0.2);
      g.bezierCurveTo(-0.5, 0.3, -0.36, 0.5, 0, 0.52);
      g.bezierCurveTo(0.36, 0.5, 0.5, 0.3, 0.46, -0.2);
      const tm = mesh(
        new THREE.ExtrudeGeometry(g, {
          depth: 0.22,
          bevelEnabled: true,
          bevelSize: 0.07,
          bevelThickness: 0.14,
          bevelSegments: 8,
          curveSegments: 28,
        }).translate(0, 0, -0.2),
        mat.rubber,
        0,
        0,
        0,
        t,
      );
      tm.rotation.set(-0.35, 0, s * -0.14);
      mesh(new RoundedBoxGeometry(0.3, 0.12, 0.12, 3, 0.04), mat.metal, s * 1.05, 1.62, -0.36);
    }
    // Braided USB-C lead leaving the back
    const cable = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new V3(0, 1.45, -0.2),
        new V3(0, 1.95, -0.25),
        new V3(0.15, 2.7, -0.7),
        new V3(0.7, 3.6, -1.8),
        new V3(1.8, 4.6, -4),
      ]),
      70,
      0.075,
      12,
    );
    const braid = grip.clone();
    braid.repeat.set(60, 1);
    mesh(cable, phy({color: '#1b1d22', roughness: 0.75, bumpMap: braid, bumpScale: 2}));
    mesh(new RoundedBoxGeometry(0.42, 0.42, 0.26, 4, 0.08), mat.rubber, 0, 1.6, -0.2);
    root.rotation.x = -0.12;
  }

  // ── input ───────────────────────────────────────────────────
  hit(e) {
    const b = this.r.domElement.getBoundingClientRect(),
      p = new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    this.ray.setFromCamera(p, this.cam);
    return this.ray.intersectObjects(this.hits)[0]?.object.userData.ctl;
  }
  down(e) {
    const k = this.hit(e);
    if (!k) return;
    e.preventDefault();
    try {
      this.r.domElement.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointer */
    }
    this.held.set(e.pointerId, {k, x: e.clientX, y: e.clientY});
    if (k !== 'LS' && k !== 'RS' && k !== 'dpad') this.touch.b[k] = 1;
    if (k === 'dpad') this.dpad(e);
    this.changed();
  }
  move(e) {
    const h = this.held.get(e.pointerId);
    if (!h) {
      this.r.domElement.style.cursor = e.pointerType === 'mouse' && this.hit(e) ? 'pointer' : 'grab';
      return;
    }
    if (h.k === 'LS' || h.k === 'RS') {
      const R = this.w * 0.085,
        d = Math.hypot(e.clientX - h.x, e.clientY - h.y),
        f = 1 / Math.max(R, d),
        i = h.k === 'LS' ? 0 : 2;
      this.touch.ax[i] = (e.clientX - h.x) * f;
      this.touch.ax[i + 1] = (e.clientY - h.y) * f;
    } else if (h.k === 'dpad') this.dpad(e);
    else return;
    this.changed();
  }
  dpad(e) {
    const c = new V3();
    this.ctl.dpad.g.getWorldPosition(c).project(this.cam);
    const b = this.r.domElement.getBoundingClientRect(),
      dx = e.clientX - b.left - (c.x * 0.5 + 0.5) * b.width,
      dy = e.clientY - b.top - (-c.y * 0.5 + 0.5) * b.height,
      side = Math.abs(dx) > Math.abs(dy);
    Object.assign(this.touch.b, {left: +(side && dx < 0), right: +(side && dx > 0), up: +(!side && dy < 0), down: +(!side && dy > 0)});
  }
  up(e) {
    const h = this.held.get(e.pointerId);
    if (!h) return;
    this.held.delete(e.pointerId);
    if (h.k === 'LS') this.touch.ax[0] = this.touch.ax[1] = 0;
    else if (h.k === 'RS') this.touch.ax[2] = this.touch.ax[3] = 0;
    else if (h.k === 'dpad') Object.assign(this.touch.b, {left: 0, right: 0, up: 0, down: 0});
    else this.touch.b[h.k] = 0;
    this.changed();
  }
  changed() {
    this.onChange?.(this.touch);
  }

  // Move the model to match a state, from the screen or a real controller
  show(s, enabled) {
    const key = JSON.stringify([s.ax.map((v) => v.toFixed(2)), s.b, enabled]);
    if (key === this.key) return;
    this.key = key;
    for (const [k, i] of [
      ['LS', 0],
      ['RS', 2],
    ]) {
      const g = this.ctl[k].g;
      g.rotation.set(s.ax[i + 1] * 0.42, s.ax[i] * 0.42, 0);
      g.position.z = this.ctl[k].z - s.b[k] * 0.06;
    }
    for (const k of ['A', 'B', 'X', 'Y', 'view', 'menu', 'home']) this.ctl[k].g.position.z = this.ctl[k].z - s.b[k] * 0.07;
    for (const k of ['LB', 'RB']) this.ctl[k].g.position.y = this.ctl[k].y - s.b[k] * 0.06;
    for (const k of ['LT', 'RT']) this.ctl[k].g.rotation.x = s.b[k] * -0.5;
    this.ctl.dpad.g.rotation.set((s.b.down - s.b.up) * 0.16, (s.b.right - s.b.left) * 0.16, 0);
    this.lamp.emissive.set(enabled ? '#37ff74' : '#e9f3ff');
    this.lamp.emissiveIntensity = enabled ? 1.3 : 0.25;
    this.render();
  }
  render() {
    if (this.w) this.r.render(this.s, this.cam);
  }
  dispose() {
    this.ro.disconnect();
    this.r.dispose();
    this.r.forceContextLoss?.();
    this.r.domElement.remove();
  }
}
