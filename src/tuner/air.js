// What the air and the lens add: thin fog lit by the ceiling lamps, and bloom on the status LEDs only.
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';

const vert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const mat = (fragmentShader, u) =>
  new THREE.ShaderMaterial({vertexShader: vert, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, {value}])), depthTest: false, depthWrite: false});

// March along each sight line and add the light the dust picks up under every lamp
const FOG = `uniform sampler2D tDepth; uniform mat4 invVP; uniform vec3 eye; uniform float t; varying vec2 vUv;
  float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.103, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main() {
    vec4 q = invVP * vec4(vec3(vUv, texture2D(tDepth, vUv).x) * 2.0 - 1.0, 1.0);
    vec3 d = q.xyz / q.w - eye; float len = min(length(d), 330.0); d = normalize(d);
    float s = len / float(STEPS), a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), sum = 0.0;
    for (int i = 0; i < STEPS; i++) {
      vec3 p = eye + d * (float(i) + a) * s;
      float drop = 109.0 - p.y; if (drop < 0.0) continue;
      vec2 c = vec2(p.x - 84.0 * clamp(floor(p.x / 84.0 + 0.5), -1.0, 1.0), p.z - 34.0 - 62.0 * clamp(floor((p.z - 34.0) / 62.0 + 0.5), -1.0, 1.0));
      float w = 0.2 * drop, bx = max(abs(c.x) - 23.0, 0.0) / (5.0 + w), bz = max(abs(c.y) - 3.0, 0.0) / (5.0 + w);
      float beam = exp(-(bx * bx + bz * bz) * 2.2) / (1.0 + drop * 0.022);
      sum += beam * mix(0.55, 1.45, n3(p * 0.045 + vec3(t * 0.05, -t * 0.03, 0.0)));
    }
    gl_FragColor = vec4(sum * s * 0.0011, 0.0, 0.0, 1.0);
  }`;
const BLUR = `uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
  void main() { vec3 c = vec3(0.0); float w = 0.0; for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 9.0); c += texture2D(src, vUv + dir * float(i)).rgb * k; w += k; } gl_FragColor = vec4(c / w, 1.0); }`;
const MIX = `uniform sampler2D tDiffuse, tFog, b0, b1, b2; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 q = vUv - 0.5;
    float f = texture2D(tFog, vUv).r;
    c = c * (1.0 - min(f * 0.8, 0.35)) + vec3(1.0, 0.965, 0.9) * f;
    c += texture2D(b0, vUv).rgb * 0.9 + texture2D(b1, vUv).rgb * 1.1 + texture2D(b2, vUv).rgb * 1.3;
    gl_FragColor = vec4(c * (1.0 - dot(q, q) * 0.4), 1.0);
  }`;

export class AirPass extends Pass {
  constructor(camera, depth, low) {
    super();
    this.cam = camera;
    this.t = 0;
    const rt = () => new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, depthBuffer: false});
    this.fogT = [rt(), rt(), rt()];
    this.src = rt();
    this.b = [0, 1, 2].map(() => [rt(), rt()]);
    this.fog = mat(FOG, {tDepth: depth, invVP: new THREE.Matrix4(), eye: new THREE.Vector3(), t: 0});
    this.fog.defines = {STEPS: low ? 10 : 18};
    this.blur = mat(BLUR, {src: null, dir: new THREE.Vector2()});
    this.mix = mat(MIX, {tDiffuse: null, tFog: this.fogT[0].texture, b0: this.b[0][0].texture, b1: this.b[1][0].texture, b2: this.b[2][0].texture});
    this.q = new FullScreenQuad(this.fog);
    // Every status LED is one point here, hidden where the picture's depth says something is in front of it
    this.g = new THREE.BufferGeometry();
    this.dots = new THREE.Points(
      this.g,
      new THREE.ShaderMaterial({
        uniforms: {tDepth: {value: depth}, h: {value: 1}},
        vertexShader: `attribute vec3 color; attribute float size; uniform sampler2D tDepth; uniform float h; varying vec3 vC;
          void main() { vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p;
            vec4 near = projectionMatrix * (modelViewMatrix * vec4(position, 1.0) + vec4(0.0, 0.0, size * 1.1, 0.0));
            float d = texture2D(tDepth, p.xy / p.w * 0.5 + 0.5).x, px = size * projectionMatrix[1][1] * h / p.w;
            vC = color * (near.z / near.w * 0.5 + 0.5 <= d + 1e-6 ? 1.0 : 0.0) * min(1.0, px * px * 0.35 + 0.12);
            gl_PointSize = max(px, 1.6); }`,
        fragmentShader: 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - 0.5; if (dot(q, q) > 0.25) discard; gl_FragColor = vec4(vC, 1.0); }',
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.dots.frustumCulled = false;
    this.scene = new THREE.Scene().add(this.dots);
  }
  // One radius per light, in inches
  setLeds(sizes) {
    const n = sizes.length;
    this.g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(sizes), 1));
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  }
  setSize(w, h) {
    const s = (t, k) => t.setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k)));
    this.fogT.forEach((t) => s(t, 4));
    s(this.src, 2);
    this.dots.material.uniforms.h.value = h / 2;
    this.b.forEach((p, i) => p.forEach((t) => s(t, 4 << i)));
  }
  draw(r, m, to) {
    this.q.material = m;
    r.setRenderTarget(to);
    this.q.render(r);
  }
  soften(r, from, [a, b], k = 1) {
    const u = this.blur.uniforms;
    u.src.value = from.texture;
    u.dir.value.set(k / a.width, 0);
    this.draw(r, this.blur, b);
    u.src.value = b.texture;
    u.dir.value.set(0, k / a.height);
    this.draw(r, this.blur, a);
  }
  render(r, write, read) {
    const f = this.fog.uniforms,
      auto = r.autoClear;
    f.invVP.value.multiplyMatrices(this.cam.matrixWorld, this.cam.projectionMatrixInverse);
    f.eye.value.copy(this.cam.position);
    f.t.value = this.t;
    this.draw(r, this.fog, this.fogT[1]);
    this.soften(r, this.fogT[1], [this.fogT[0], this.fogT[2]]);
    r.setRenderTarget(this.src);
    const c = r.getClearColor(new THREE.Color()),
      a = r.getClearAlpha();
    r.setClearColor(0, 1);
    r.clear();
    r.autoClear = false;
    if (this.g.attributes.position) r.render(this.scene, this.cam);
    r.autoClear = auto;
    r.setClearColor(c, a);
    let from = this.src;
    for (const p of this.b) {
      this.soften(r, from, p);
      from = p[0];
    }
    this.mix.uniforms.tDiffuse.value = read.texture;
    this.draw(r, this.mix, this.renderToScreen ? null : write);
  }
  dispose() {
    for (const t of [...this.fogT, this.src, ...this.b.flat()]) t.dispose();
    for (const m of [this.fog, this.blur, this.mix, this.dots.material, this.g, this.q]) m.dispose();
  }
}
