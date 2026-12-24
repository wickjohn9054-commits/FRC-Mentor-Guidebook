// Scene pass with ambient occlusion: darkens creases and contact points the way real rooms do.
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js';

const vert = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const view = `
  uniform sampler2D tDepth; uniform mat4 invP; varying vec2 vUv;
  vec3 posAt(vec2 uv) { vec4 p = invP * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }`;

const AO = `${view}
  uniform vec2 px; uniform float radius, scale;
  float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
  void main() {
    if (texture2D(tDepth, vUv).x >= 0.99999) { gl_FragColor = vec4(1.0); return; }
    vec3 P = posAt(vUv);
    vec3 r = posAt(vUv + vec2(px.x, 0.0)) - P, l = P - posAt(vUv - vec2(px.x, 0.0));
    vec3 u = posAt(vUv + vec2(0.0, px.y)) - P, d = P - posAt(vUv - vec2(0.0, px.y));
    vec3 N = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float a0 = ign(gl_FragCoord.xy) * 6.2831853, occ = 0.0, wide = 0.0;
    float rs = clamp(radius * scale / -P.z, 3.0 * px.y, 0.16);
    for (int i = 0; i < SAMPLES; i++) {
      float t = (float(i) + 0.5) / float(SAMPLES), a = a0 + float(i) * 2.3999632;
      vec2 o = vec2(cos(a) * px.x / px.y, sin(a)) * rs * t;
      vec3 v = posAt(vUv + o) - P;
      float len = length(v), c = max(dot(N, v / max(len, 1e-4)) - 0.08, 0.0);
      occ += c / (1.0 + len * len / (radius * radius * 0.35));
    }
    float ao = clamp(1.0 - occ * 2.6 / float(SAMPLES), 0.0, 1.0);
    gl_FragColor = vec4(vec3(ao * ao), 1.0);
  }`;

const MIX = `${view}
  uniform sampler2D tColor, tAO; uniform vec2 apx; uniform float strength;
  void main() {
    vec4 col = texture2D(tColor, vUv);
    // Windows in the backdrop stay bright without glaring into the lens
    if (texture2D(tDepth, vUv).x >= 0.99999) { gl_FragColor = vec4(min(col.rgb, vec3(0.8)), 1.0); return; }
    float z = posAt(vUv).z, s = 0.0, w = 0.0;
    for (int y = -2; y < 2; y++) for (int x = -2; x < 2; x++) {
      vec2 q = vUv + (vec2(float(x), float(y)) + 0.5) * apx;
      float k = max(1e-3, 1.0 - abs(posAt(q).z - z) * 2.0);
      s += texture2D(tAO, q).x * k; w += k;
    }
    float ao = mix(1.0, s / w, strength);
    // Occlusion hides ambient light first, so bright highlights keep some of theirs
    float lum = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
    vec3 c = col.rgb * mix(ao, 1.0, clamp(lum - 1.0, 0.0, 0.7));
    // Cap glints so a lamp reflected in steel sparkles without flooding the picture
    gl_FragColor = vec4(c * min(1.0, 2.4 / max(max(c.r, max(c.g, c.b)), 1e-4)), 1.0);
  }`;

const GRADE = `
  uniform sampler2D tDiffuse; varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 q = vUv - 0.5;
    c *= 1.0 - dot(q, q) * 0.55;
    gl_FragColor = vec4(c, 1.0);
  }`;

const quadMat = (fragmentShader, uniforms, defines) =>
  new THREE.ShaderMaterial({vertexShader: vert, fragmentShader, uniforms, defines: defines || {}, depthTest: false, depthWrite: false});
const U = (o) => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, {value}]));

export class ScenePass extends Pass {
  constructor(scene, camera, samples = 14) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.needsSwap = true;
    this.rt = new THREE.WebGLRenderTarget(4, 4, {samples: 4, type: THREE.HalfFloatType});
    this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.art = new THREE.WebGLRenderTarget(4, 4, {depthBuffer: false});
    this.ao = quadMat(AO, U({tDepth: this.rt.depthTexture, invP: new THREE.Matrix4(), px: new THREE.Vector2(), radius: 1.3, scale: 1}), {
      SAMPLES: samples,
    });
    this.mix = quadMat(
      MIX,
      U({
        tDepth: this.rt.depthTexture,
        invP: new THREE.Matrix4(),
        tColor: this.rt.texture,
        tAO: this.art.texture,
        apx: new THREE.Vector2(),
        strength: 0.9,
      }),
    );
    this.q = new FullScreenQuad(this.ao);
  }
  setSize(w, h) {
    const a = Math.max(1, Math.round(w / 2)),
      b = Math.max(1, Math.round(h / 2));
    this.rt.setSize(w, h);
    this.art.setSize(a, b);
    this.ao.uniforms.px.value.set(1 / a, 1 / b);
    this.mix.uniforms.apx.value.set(1 / a, 1 / b);
  }
  draw(r, mat, target) {
    this.q.material = mat;
    r.setRenderTarget(target);
    this.q.render(r);
  }
  render(r, write) {
    r.setRenderTarget(this.rt);
    r.clear();
    r.render(this.scene, this.camera);
    for (const m of [this.ao, this.mix]) m.uniforms.invP.value.copy(this.camera.projectionMatrixInverse);
    this.ao.uniforms.scale.value = this.camera.projectionMatrix.elements[5] * 0.5;
    this.draw(r, this.ao, this.art);
    this.draw(r, this.mix, this.renderToScreen ? null : write);
  }
  dispose() {
    this.rt.depthTexture.dispose();
    this.rt.dispose();
    this.art.dispose();
    this.ao.dispose();
    this.mix.dispose();
    this.q.dispose();
  }
}
export const gradeShader = {uniforms: U({tDiffuse: null}), vertexShader: vert, fragmentShader: GRADE};
