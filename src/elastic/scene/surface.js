// Procedural surfaces. Each one is noise turned into a normal map plus a roughness map, laid on by position,
// so any model gets the same grain size in inches without needing its own texture coordinates.
import * as THREE from 'three';

const N = 256;
// Repeating value noise: gx and gy are cells per tile, so stretching one of them gives brushing or weave
function noise(seed) {
  const t = new Float32Array(65536);
  let s = seed;
  for (let i = 0; i < t.length; i++) t[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  return (x, y, gx, gy) => {
    const u = (x / N) * gx,
      v = (y / N) * gy,
      i = Math.floor(u),
      j = Math.floor(v),
      f = u - i,
      g = v - j,
      a = f * f * (3 - 2 * f),
      b = g * g * (3 - 2 * g),
      q = (p, r) => t[(((p % gx) + gx) % gx) + (((r % gy) + gy) % gy) * 256];
    return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
  };
}
const n1 = noise(9609),
  n2 = noise(271),
  octaves = (n, x, y, gx, gy, k) => {
    let v = 0,
      a = 0.5;
    for (let i = 0; i < k; i++, a /= 2, gx = Math.min(256, gx * 2), gy = Math.min(256, gy * 2)) v += a * n(x, y, gx, gy);
    return v;
  };
const scratches = (count, len, seed, dir) => {
  const h = new Float32Array(N * N);
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    let x = r() * N,
      y = r() * N;
    const a = dir == null ? r() * 6.283 : dir + (r() - 0.5) * 0.5,
      d = 0.3 + r() * 0.7,
      L = len * (0.3 + r());
    for (let k = 0; k < L; k++) {
      const p = (((y | 0) + N) % N) * N + (((x | 0) + N) % N);
      h[p] = Math.max(h[p], d * Math.sin((k / L) * Math.PI));
      x = (x + Math.cos(a) + N) % N;
      y = (y + Math.sin(a) + N) % N;
    }
  }
  return h;
};
// height(x, y) and rough(x, y), both 0 to 1
const RECIPES = {
  // Long fine streaks along u, with a few handling marks
  brushed() {
    const s = scratches(60, 90, 3);
    return [(x, y) => octaves(n1, x, y, 2, 128, 2) * 0.8 - s[y * N + x] * 0.25, (x, y) => 0.25 + octaves(n1, x, y, 3, 96, 2) * 0.4 + octaves(n2, x, y, 4, 4, 3) * 0.35 + s[y * N + x] * 0.2];
  },
  // Twisted loops standing up in slightly wandering rows
  carpet() {
    return [
      (x, y) => {
        const w = octaves(n2, x, y, 8, 8, 2) * 9,
          row = 0.5 + 0.5 * Math.sin(((x + w) / N) * 6.283 * 30),
          loop = 0.5 + 0.5 * Math.sin(((y + w * 0.7) / N) * 6.283 * 26 + (Math.floor(((x + w) / N) * 30) % 2) * 3.1);
        return row * loop * 0.65 + n1(x, y, 180, 180) * 0.35;
      },
      (x, y) => 0.55 + octaves(n2, x, y, 6, 6, 3) * 0.45,
    ];
  },
  // Tight Cordura weave, creased, with rub marks from other robots
  fabric() {
    const s = scratches(120, 60, 11, 0.12);
    return [
      (x, y) => (0.5 + 0.25 * (Math.sin((x / N) * 6.283 * 64) + Math.sin((y / N) * 6.283 * 64))) * 0.16 + octaves(n2, x, y, 5, 3, 3) * 1.6 - s[y * N + x] * 0.12,
      (x, y) => 0.75 - s[y * N + x] * 0.6 - Math.max(0, octaves(n1, x, y, 5, 5, 3) - 0.5) * 0.7,
    ];
  },
  // Moulded plastic: fine even grain
  plastic: () => [(x, y) => octaves(n1, x, y, 90, 90, 2), (x, y) => 0.35 + octaves(n2, x, y, 7, 7, 3) * 0.4],
  // Rubber: coarser pebbles and dusty patches
  rubber: () => [(x, y) => octaves(n2, x, y, 48, 48, 3), (x, y) => 0.4 + octaves(n1, x, y, 6, 6, 3) * 0.6],
  // Machined and polished parts: almost flat, with fingerprints that only change the shine
  polished() {
    const s = scratches(40, 50, 5);
    return [(x, y) => 0.5 - s[y * N + x] * 0.2, (x, y) => 0.2 + octaves(n2, x, y, 5, 5, 4) * 0.6 + s[y * N + x] * 0.3];
  },
  concrete: () => [(x, y) => octaves(n1, x, y, 6, 6, 5), (x, y) => octaves(n2, x, y, 4, 4, 5)],
};
const made = {};
export function detail(kind) {
  if (made[kind]) return made[kind];
  const [height, rough] = RECIPES[kind](),
    h = new Float32Array(N * N),
    d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = height(x, y);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const at = (a, b) => h[((b + N) % N) * N + ((a + N) % N)],
        dx = (at(x - 1, y) - at(x + 1, y)) * 1.6,
        dy = (at(x, y - 1) - at(x, y + 1)) * 1.6,
        l = 1 / Math.hypot(dx, dy, 1),
        i = (y * N + x) * 4;
      d[i] = 127.5 + dx * l * 127.5;
      d[i + 1] = 127.5 + dy * l * 127.5;
      d[i + 2] = Math.max(0, Math.min(1, rough(x, y))) * 255;
      d[i + 3] = Math.max(0, Math.min(1, h[y * N + x])) * 255;
    }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return (made[kind] = t);
}

// kind, inches per tile, bump strength, base roughness, how far the map moves it, and how much it stains the colour
const LOOK = {
  alu: ['brushed', 3, 0.3, 0.36, 0.3, 0.1],
  steel: ['brushed', 2, 0.2, 0.3, 0.26, 0.08],
  tin: ['polished', 3, 0.15, 0.24, 0.2, 0.05],
  bright: ['polished', 3, 0.12, 0.14, 0.2, 0.04],
  brass: ['brushed', 3, 0.16, 0.24, 0.2, 0.08],
  gear: ['polished', 2, 0.2, 0.36, 0.25, 0.1],
  anod: ['polished', 3, 0.14, 0.5, 0.2, 0.08],
  motor: ['polished', 2.5, 0.12, 0.42, 0.2, 0.05],
  satin: ['polished', 2.5, 0.12, 0.46, 0.18, 0.05],
  abs: ['plastic', 1.6, 0.3, 0.68, 0.14, 0.06],
  abs2: ['plastic', 1.6, 0.3, 0.6, 0.14, 0.06],
  nylon: ['plastic', 1.6, 0.26, 0.6, 0.14, 0.06],
  shellK: ['plastic', 1.6, 0.3, 0.62, 0.14, 0.06],
  deck: ['plastic', 1.6, 0.3, 0.64, 0.14, 0.06],
  grey: ['plastic', 1.6, 0.3, 0.62, 0.14, 0.06],
  slate: ['plastic', 1.6, 0.3, 0.6, 0.14, 0.06],
  bone: ['plastic', 1.6, 0.3, 0.6, 0.14, 0.06],
  orange: ['rubber', 2, 0.35, 0.72, 0.16, 0.14],
  rubber: ['rubber', 1.6, 0.5, 0.9, 0.12, 0.3],
  tread: ['rubber', 1.6, 0.5, 0.88, 0.14, 0.25],
  ball: ['rubber', 2, 0.4, 0.78, 0.1, 0.1],
  pine: ['brushed', 5, 0.35, 0.75, 0.2, 0.7],
  bumper: ['fabric', 9, 0.9, 0.76, 0.4, -0.7],
};
export const RIM = {value: new THREE.Color('#9fc4ff').multiplyScalar(0.34)};
// Adds the surface and a Fresnel rim light to a standard three.js material. `along` is the brushing direction
export function surface(m, name, along) {
  const L = LOOK[name];
  if (L) {
    m.roughness = L[3];
    m.roughnessMap = m.bumpMap = null;
  }
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = RIM;
    if (L) Object.assign(s.uniforms, {uDet: {value: detail(L[0])}, uLook: {value: new THREE.Vector4(1 / L[1], L[2], L[4], L[5])}});
    const V = 'varying vec3 vP3, vN3;\n';
    if (L)
      s.vertexShader = (V + s.vertexShader).replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        // Compressed models store scaled positions, so bring them back to inches
        vP3 = position * length(modelMatrix[0].xyz); vN3 = normal;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uRim;${L ? `\n${V}uniform sampler2D uDet; uniform vec4 uLook; vec4 det; mat2x3 detF;` : ''}`)
      .replace('#include <opaque_fragment>', `outgoingLight += uRim * pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.5) * (0.35 + 0.65 * smoothstep(-0.3, 0.8, (vec4(normal, 0.0) * viewMatrix).y));\n#include <opaque_fragment>`);
    if (!L) return;
    const pick = {
      x: 'a.x > a.y && a.x > a.z ? mat2x3(vec3(0,0,1), vec3(0,1,0)) : a.y > a.z ? mat2x3(vec3(1,0,0), vec3(0,0,1)) : mat2x3(vec3(1,0,0), vec3(0,1,0))',
      y: 'a.x > a.y && a.x > a.z ? mat2x3(vec3(0,1,0), vec3(0,0,1)) : a.y > a.z ? mat2x3(vec3(1,0,0), vec3(0,0,1)) : mat2x3(vec3(0,1,0), vec3(1,0,0))',
    }[along || 'x'];
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 a = abs(vN3); detF = ${pick}; det = texture2D(uDet, vec2(dot(vP3, detF[0]), dot(vP3, detF[1])) * uLook.x); }
        diffuseColor.rgb *= 1.0 + (det.b - 0.5) * uLook.w;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (det.b - 0.5) * uLook.z, 0.06, 1.0);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 q = (det.rg * 2.0 - 1.0) * uLook.y; vec3 k = normalMatrix * (detF[0] * q.x + detF[1] * q.y);
          normal = normalize(normal + k * inversesqrt(max(dot(normalMatrix[0], normalMatrix[0]), 1e-9))); }`)
      .replace('uniform vec3 uRim;', 'uniform vec3 uRim; uniform mat3 normalMatrix;');
  };
  m.customProgramCacheKey = () => 'ex' + (L ? along || 'x' : '-');
  return m;
}

// Event carpet with the taped lines of the 2026 field, the cable protector across it, and a faint planar reflection
export const FLOOR = {
  name: 'FieldFloor',
  uniforms: {
    color: {value: null},
    tDiffuse: {value: null},
    textureMatrix: {value: null},
    uCarpet: {value: null},
    uConc: {value: null},
    uHalf: {value: new THREE.Vector2(325.5, 158.85)},
    uMirror: {value: 1},
  },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vM; varying vec3 vW;
    void main() { vec4 p = vec4(position, 1.0); vM = textureMatrix * p; vW = (modelMatrix * p).xyz; gl_Position = projectionMatrix * modelViewMatrix * p; }`,
  fragmentShader: `uniform sampler2D tDiffuse, uCarpet, uConc; uniform vec2 uHalf; uniform float uMirror; varying vec4 vM; varying vec3 vW;
    float band(float d, float w) { float a = fwidth(d) + 1e-4; return 1.0 - smoothstep(w - a, w + a, abs(d)); }
    void main() {
      vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
      vec2 e = uHalf + vec2(118.0, 60.0) - abs(vW.xz);
      float carpet = smoothstep(0.0, 0.3, min(e.x, e.y)), play = step(abs(vW.x), uHalf.x) * step(abs(vW.z), uHalf.y);
      vec4 c = texture2D(uCarpet, vW.xz / 7.0), c2 = texture2D(uCarpet, vW.xz / 83.0), g = texture2D(uConc, vW.xz / 60.0);
      // The weave is finer than a pixel from far away, so let it fade
      float near = 1.0 - smoothstep(120.0, 420.0, dist);
      vec3 L = normalize(vec3(-0.32, 0.82, 0.48)), n = normalize(vec3((c.r * 2.0 - 1.0) * 0.7 * near, 1.0, (c.g * 2.0 - 1.0) * 0.7 * near));
      float fibre = mix(0.96, mix(0.62, 1.3, c.a), near) * (0.55 + 0.55 * dot(n, L)) * mix(0.88, 1.1, c2.b);
      // Lamps make pools of light down the middle of the hall
      vec2 q = vW.xz / vec2(520.0, 330.0); float pool = mix(0.18, 1.0, exp(-dot(q, q) * 1.15));
      vec3 rug = vec3(0.092, 0.095, 0.102) * fibre + vec3(0.03) * pow(1.0 - max(V.y, 0.0), 3.0);
      vec3 tape = vec3(0.0); float t = 0.0;
      float w = band(vW.x, 1.0) * play; tape = mix(tape, vec3(0.74), w); t = max(t, w);
      w = band(vW.x + 168.6, 1.0) * play; tape = mix(tape, vec3(0.72, 0.035, 0.035), w); t = max(t, w);
      w = band(vW.x - 168.6, 1.0) * play; tape = mix(tape, vec3(0.03, 0.05, 0.6), w); t = max(t, w);
      rug = mix(rug, tape * mix(0.75, 1.0, c.b), t * 0.94);
      rug = mix(rug, vec3(0.012), band(vW.z, 1.9) * (1.0 - t));
      vec3 conc = vec3(0.05, 0.052, 0.058) * mix(0.8, 1.2, g.b);
      vec2 uv = vM.xy / vM.w, wob = (g.rg * 2.0 - 1.0) * 0.004 + (c.rg * 2.0 - 1.0) * 0.012 * carpet * near;
      vec3 r = vec3(0.0); float s = 0.0028 + 0.004 * carpet;
      for (int i = 0; i < 9; i++) { float a = float(i) * 2.4, k = sqrt(float(i) / 9.0) * s; r += min(texture2D(tDiffuse, uv + wob + vec2(cos(a), sin(a)) * k).rgb, vec3(1.6)); }
      float F = 0.04 + 0.7 * pow(1.0 - max(V.y, 0.0), 4.0);
      vec3 col = mix(conc, rug, carpet) * 1.25 * pool + r / 9.0 * F * mix(0.9, 0.16, carpet) * uMirror;
      gl_FragColor = vec4(col, 1.0);
    }`,
};
