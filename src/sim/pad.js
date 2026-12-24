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
    grip.repeat.set(1.7, 1.7);
    const phy = (o) => new THREE.MeshPhysicalMaterial(o),
      mat = {
        shell: phy({color: '#191a1d', roughness: 0.58, bumpMap: grain, bumpScale: 0.35, clearcoat: 0.12, clearcoatRoughness: 0.6}),
        grip: phy({color: '#0d0e10', roughness: 0.86, bumpMap: grip, bumpScale: 2.4}),
        key: phy({color: '#121316', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3}),
        gloss: phy({color: '#0b0c0e', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.12}),
        rubber: phy({color: '#1c1d20', roughness: 0.74, bumpMap: grain, bumpScale: 0.6}),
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
    // Outline and control positions traced from the maker's front view. Units are inches: 5.7 wide, 4 tall.
    const R = [
      [0.6, 1.555],
      [1.11, 1.51],
      [1.52, 1.43],
      [1.86, 1.31],
      [2.04, 1.17],
      [2.2, 0.92],
      [2.34, 0.6],
      [2.44, 0.33],
      [2.54, 0.05],
      [2.64, -0.26],
      [2.73, -0.58],
      [2.8, -0.95],
      [2.845, -1.4],
      [2.83, -1.85],
      [2.71, -2.11],
      [2.5, -2.24],
      [2.28, -2.27],
      [2.08, -2.19],
      [1.93, -2.03],
      [1.79, -1.82],
      [1.65, -1.58],
      [1.49, -1.32],
      [1.37, -1.17],
      [1.2, -1.08],
      [0.9, -1.045],
      [0.45, -1.05],
    ].map((p) => new THREE.Vector2(...p));
    const ring = [new THREE.Vector2(0, 1.56), ...R, new THREE.Vector2(0, -1.06), ...R.map((p) => new THREE.Vector2(-p.x, p.y)).reverse()],
      line = new THREE.SplineCurve([...ring, ring[0]]).getPoints(170);
    const STICKS = {LS: [-1.46, 0.76], RS: [0.74, -0.1]},
      WELL = 0.395;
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
      sink = (x, y) => -(Math.max(0, -y - 0.55) ** 1.5) * 0.34 - Math.max(0, Math.abs(x) - 1.9) ** 2 * 0.28,
      face = (x, y, d) => {
        let z = rise(d, 0.62, 0.42) + sink(x, y);
        // A raised collar around each stick
        for (const [a, b] of Object.values(STICKS)) {
          const t = Math.max(0, Math.min(1, 1 - (Math.hypot(x - a, y - b) - 0.43) / 0.2));
          z += (0.5 - z) * t * t * (3 - 2 * t);
        }
        return z;
      },
      front = (x, y) => face(x, y, near(line, x, y).d);
    const skin = (poly, z, step, holes = []) => {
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
          let use = q.d > -step * 1.45;
          if (q.d < step * 0.3) {
            x = q.px;
            y = q.py;
          }
          for (const [hx, hy] of holes) {
            const r = Math.hypot(x - hx, y - hy) || 1e-6;
            if (r > WELL + step * 0.3) continue;
            if (r < WELL - step * 1.45) use = false;
            x = hx + ((x - hx) / r) * WELL;
            y = hy + ((y - hy) / r) * WELL;
          }
          ok.push(use);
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
    mesh(skin(line, face, 0.045, Object.values(STICKS)), mat.shell);
    mesh(
      skin(line, (x, y, d) => -rise(d, 0.7, 0.62) + sink(x, y), 0.09),
      mat.shell,
    ).castShadow = false;
    // Textured handles below a diagonal seam
    for (const s of [-1, 1]) {
      const A = [2.535, 0.06],
        B = [1.42, -1.23],
        below = (p) => (p.x * s - A[0]) * (B[1] - A[1]) - (p.y - A[1]) * (B[0] - A[0]) < 0 && p.x * s > 1.3,
        part = line.filter(below).sort((p, q) => Math.atan2(p.y + 1.2, p.x * s - 2.2) - Math.atan2(q.y + 1.2, q.x * s - 2.2)),
        cut = part.findIndex((p, i) => p.distanceTo(part[(i + 1) % part.length]) > 0.9),
        poly = [...part.slice(cut + 1), ...part.slice(0, cut + 1)];
      const pad = mesh(
        skin(poly, (x, y) => front(x, y) + 0.008, 0.045),
        Object.assign(mat.grip, {side: THREE.DoubleSide}),
      );
      pad.castShadow = false;
      const a = poly[0],
        b = poly[poly.length - 1],
        seam = Array.from({length: 24}, (_, i) => {
          const x = a.x + ((b.x - a.x) * i) / 23,
            y = a.y + ((b.y - a.y) * i) / 23;
          return new V3(x, y, front(x, y) + 0.004);
        });
      mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam), 40, 0.014, 6), mat.seam).castShadow = false;
    }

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
    const lathe = (pts, m, x, y, z, p, n = 56) => {
      const o = mesh(
        new THREE.LatheGeometry(
          pts.map((q) => new THREE.Vector2(...q)),
          n,
        ),
        m,
        x,
        y,
        z,
        p,
      );
      o.rotation.x = Math.PI / 2;
      return o;
    };
    // Sticks: a dark well, black dome and post, and a short cap with a dished top
    for (const [k, [x, y]] of Object.entries(STICKS)) {
      const bowl = [
        [0, -0.3],
        [0.3, -0.28],
        [0.385, -0.12],
        [0.39, 0],
        [0.405, 0.012],
        [0.42, 0.002],
      ];
      lathe(bowl, Object.assign(mat.gloss, {side: THREE.DoubleSide}), x, y, 0.5);
      const g = control(k, x, y, 0.4, new THREE.SphereGeometry(0.6, 12, 10).translate(0, 0, 0.3));
      const dome = [
        [0.36, -0.12],
        [0.31, 0],
        [0.25, 0.1],
        [0.2, 0.17],
        [0.17, 0.36],
        [0, 0.36],
      ];
      lathe(dome, mat.gloss, 0, 0, 0, g);
      const cap = [
        [0, 0.005],
        [0.12, 0.012],
        [0.19, 0.035],
        [0.225, 0.07],
        [0.25, 0.078],
        [0.285, 0.055],
        [0.3, 0.02],
        [0.3, -0.1],
        [0.27, -0.14],
        [0.16, -0.15],
        [0, -0.15],
      ];
      lathe(cap, mat.rubber, 0, 0, 0.5, g);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2,
          kn = mesh(new THREE.BoxGeometry(0.012, 0.018, 0.1), mat.rubber, Math.cos(a) * 0.302, Math.sin(a) * 0.302, 0.465, g);
        kn.rotation.z = a;
        kn.castShadow = false;
      }
    }
    // D-pad: a soft cornered cross in a black recess
    {
      const cross = (L, w, f) => {
        const s = new THREE.Shape(),
          c = 0.05;
        [0, 1, 2, 3].forEach((q) => {
          const at = (x, y) => (q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x]);
          s[q ? 'lineTo' : 'moveTo'](...at(L, -w + c));
          s.lineTo(...at(L, w - c));
          s.quadraticCurveTo(...at(L, w), ...at(L - c, w));
          s.lineTo(...at(w + f, w));
          s.quadraticCurveTo(...at(w, w), ...at(w, w + f));
          s.lineTo(...at(w, L - c));
          s.quadraticCurveTo(...at(w, L), ...at(w - c, L));
        });
        return s;
      };
      const [x, y] = [-0.77, -0.18],
        z = front(x, y);
      mesh(
        new THREE.ExtrudeGeometry(cross(0.475, 0.175, 0.09), {depth: 0.02, bevelEnabled: false, curveSegments: 10}),
        mat.dark,
        x,
        y,
        z - 0.012,
      );
      const g = control('dpad', x, y, z, new THREE.CylinderGeometry(0.56, 0.56, 0.3, 20).rotateX(Math.PI / 2));
      const o = {
        depth: 0.05,
        bevelEnabled: true,
        bevelSize: 0.035,
        bevelOffset: -0.035,
        bevelThickness: 0.035,
        bevelSegments: 5,
        curveSegments: 10,
      };
      mesh(new THREE.ExtrudeGeometry(cross(0.445, 0.148, 0.09), o), mat.key, 0, 0, 0, g);
    }
    // Face buttons: black domes with plain white letters
    for (const [k, x, y] of [
      ['A', 1.52, 0.28],
      ['B', 1.9, 0.64],
      ['X', 1.12, 0.67],
      ['Y', 1.5, 1.04],
    ]) {
      const z = front(x, y);
      cyl(0.2, 0.05, mat.seam, x, y, z - 0.01);
      const g = control(k, x, y, z, new THREE.CylinderGeometry(0.22, 0.22, 0.4, 14).rotateX(Math.PI / 2));
      cyl(0.17, 0.12, mat.key, 0, 0, 0.03, g, 0.18);
      const d = mesh(new THREE.SphereGeometry(0.42, 30, 10, 0, 6.3, 0, 0.42), mat.key, 0, 0, -0.293, g);
      d.rotation.x = Math.PI / 2;
      mesh(new THREE.PlaneGeometry(0.27, 0.27), label(k, '#f1f3f5'), 0, 0, 0.135, g).castShadow = false;
    }
    // Small centre buttons. Share is there on the real pad, but the simulator does not use it
    for (const [k, x, y, t] of [
      ['view', -0.42, 0.73, '❐'],
      ['menu', 0.42, 0.73, '☰'],
      ['', 0, 0.51, '↥'],
    ]) {
      const z = front(x, y);
      cyl(0.135, 0.03, mat.seam, x, y, z - 0.004);
      const g = k ? control(k, x, y, z, new THREE.CylinderGeometry(0.2, 0.2, 0.4, 14).rotateX(Math.PI / 2)) : new THREE.Group();
      if (!k) {
        g.position.set(x, y, z);
        root.add(g);
      }
      lathe(
        [
          [0, 0.075],
          [0.07, 0.07],
          [0.105, 0.05],
          [0.118, 0],
        ],
        mat.key,
        0,
        0,
        0,
        g,
        32,
      );
      mesh(new THREE.PlaneGeometry(0.15, 0.15), label(t, '#8d929a', 170), 0, 0, 0.08, g).castShadow = false;
    }
    // Lit home button in a dark ring
    {
      const g = control('home', 0, 1.18, 0.42, new THREE.CylinderGeometry(0.26, 0.26, 0.3, 16).rotateX(Math.PI / 2));
      this.lamp = phy({color: '#dfe6ee', roughness: 0.25, emissive: '#e9f3ff', emissiveIntensity: 0.25});
      cyl(0.245, 0.05, mat.metal, 0, 0, 0, g);
      const d = mesh(new THREE.SphereGeometry(0.6, 36, 8, 0, 6.3, 0, 0.37), this.lamp, 0, 0, -0.52, g);
      d.rotation.x = Math.PI / 2;
    }
    // Clear headset dial with its volume marks, and the headphone socket on the lower edge
    {
      mesh(new RoundedBoxGeometry(0.53, 0.3, 0.06, 4, 0.03), mat.dark, 0, -0.6, 0.405);
      const clear = phy({color: '#c9ced6', roughness: 0.22, emissive: '#dfe8f5', emissiveIntensity: 0.18, clearcoat: 1}),
        d = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.45, 40), clear, 0, -0.6, 0.36);
      d.rotation.z = Math.PI / 2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 13 - 0.5) * 2.4,
          b = mesh(new THREE.BoxGeometry(0.45, 0.008, 0.012), mat.metal, 0, -0.6 + Math.sin(a) * 0.15, 0.36 + Math.cos(a) * 0.15);
        b.rotation.x = -a;
        b.castShadow = false;
      }
      for (const [t, x, y, h] of [
        ['−', -0.38, -0.68, 0.17],
        ['+', 0.38, -0.68, 0.17],
      ])
        mesh(new THREE.PlaneGeometry(h, h), label(t, '#c9cdd3', 200), x, y, front(x, y) + 0.012).castShadow = false;
      const jack = mesh(new RoundedBoxGeometry(0.42, 0.16, 0.3, 4, 0.07), mat.key, 0, -1.05, -0.06);
      jack.castShadow = false;
      mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 24), mat.seam, 0, -1.128, -0.06);
    }
    // Top edge: a centre bar with a bumper on each side, triggers behind them
    const outer = [
        [0.71, 1.725],
        [1.1, 1.715],
        [1.42, 1.665],
        [1.68, 1.565],
        [1.86, 1.43],
        [1.97, 1.27],
      ],
      inner = [
        [1.88, 1.23],
        [1.5, 1.37],
        [1.1, 1.45],
        [0.71, 1.48],
      ],
      strip = (pts, m, p) => {
        const o = {depth: 0.34, bevelEnabled: true, bevelSize: 0.025, bevelOffset: -0.025, bevelThickness: 0.035, bevelSegments: 5};
        return mesh(
          new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(...q))), o).translate(0, 0, -0.26),
          m,
          0,
          0,
          0,
          p,
        );
      };
    strip(
      [
        [-0.685, 1.48],
        [0.685, 1.48],
        [0.685, 1.725],
        [-0.685, 1.725],
      ],
      mat.shell,
    );
    for (const s of [-1, 1]) {
      const b = control(s < 0 ? 'LB' : 'RB', 0, 0, 0, new THREE.BoxGeometry(1.35, 0.4, 0.6).translate(s * 1.36, 1.6, 0.06)),
        top = new THREE.SplineCurve(outer.map((q) => new THREE.Vector2(...q))).getPoints(24).map((q) => [q.x * s, q.y]);
      strip([...top, ...inner.map(([x, y]) => [x * s, y])], mat.key, b);
      const l = mesh(new THREE.PlaneGeometry(0.3, 0.3), label(s < 0 ? 'LB' : 'RB', '#7d838c', 84), s * 1.2, 1.585, 0.12, b);
      l.castShadow = false;
      const t = control(s < 0 ? 'LT' : 'RT', s * 1.36, 1.17, -0.42, new THREE.BoxGeometry(1.1, 0.75, 0.7).translate(0, 0.45, 0));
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
        mat.key,
        0,
        0,
        0,
        t,
      );
      tm.rotation.set(-0.35, 0, s * -0.14);
    }
    // Braided lead: out of the top edge, over and away behind
    const cable = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new V3(0.04, 1.6, -0.2),
        new V3(0.05, 1.98, -0.24),
        new V3(-0.03, 2.26, -0.34),
        new V3(-0.3, 2.42, -0.6),
        new V3(-0.7, 2.24, -0.95),
        new V3(-1.02, 1.8, -1.3),
        new V3(-1.25, 1.1, -1.7),
      ]),
      80,
      0.062,
      12,
    );
    const braid = grip.clone();
    braid.repeat.set(50, 1);
    mesh(cable, phy({color: '#26282c', roughness: 0.75, bumpMap: braid, bumpScale: 2}));
    const boot = mesh(new THREE.CylinderGeometry(0.085, 0.125, 0.24, 28), mat.key, 0.04, 1.82, -0.21);
    boot.scale.z = 0.8;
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
