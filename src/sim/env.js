// Photographed workshop lighting. The panorama is CC0 (Poly Haven, packaged by @pmndrs/assets).
import * as THREE from 'three';
import {EXRLoader} from 'three/examples/jsm/loaders/EXRLoader.js';
import workshop from '@pmndrs/assets/hdri/workshop.exr.js';

let tex = null;
export function workshopMap() {
  if (tex) return tex;
  // Decoded here instead of fetched, so it also works offline and inside a sandboxed page
  const bin = atob(workshop.slice(workshop.indexOf(',') + 1)),
    bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const d = new EXRLoader().setDataType(THREE.HalfFloatType).parse(bytes.buffer);
  // Windows in the photo are hundreds of times brighter than the room. Cap them so metal does not blow out.
  const cap = THREE.DataUtils.toHalfFloat(9);
  for (let i = 0; i < d.data.length; i++) if (d.data[i] > cap && d.data[i] < 0x8000) d.data[i] = cap;
  // The room has olive walls. Ease the colour back so bare aluminium reflects as silver, as it does in product photos.
  const {fromHalfFloat: f, toHalfFloat: t} = THREE.DataUtils,
    keep = 0.22;
  for (let i = 0; i < d.data.length; i += 4) {
    const [r, g, b] = [f(d.data[i]), f(d.data[i + 1]), f(d.data[i + 2])],
      l = (0.2126 * r + 0.7152 * g + 0.0722 * b) * (1 - keep);
    d.data[i] = t(l + r * keep);
    d.data[i + 1] = t(l + g * keep);
    d.data[i + 2] = t(l + b * keep);
  }
  tex = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type);
  tex.colorSpace = d.colorSpace || THREE.LinearSRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.flipY = !!d.flipY;
  tex.needsUpdate = true;
  return tex;
}
