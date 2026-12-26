// The Robot Signal Light every FRC robot must show. Sized from the maker's figures for the 855PB beacon: 45 mm wide, 72 mm tall.
import * as THREE from 'three';

const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);

// Returns the light on its post, standing on the belly pan. `port` is where the wires enter, under the light
export function signalLight(M) {
  const g = new THREE.Group(),
    top = 7.6,
    add = (geo, m, y = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    };
  // Aluminium post with a foot, and a plate with the light clamped through it
  add(new THREE.BoxGeometry(1.9, 0.125, 1.9), M.alu, 0.16);
  const post = add(new THREE.BoxGeometry(0.75, top - 0.3, 0.75), M.up, top / 2 + 0.06);
  post.position.z = 0.75;
  add(new THREE.BoxGeometry(2.2, 0.125, 2.3), M.alu, top - 0.06);
  for (const x of [-0.72, 0.72]) for (const z of [-0.72, 0.72]) add(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 6), M.abs, 0.27).position.set(x, 0.27, z);
  add(new THREE.CylinderGeometry(0.44, 0.44, 0.4, 32), M.abs, top - 0.3);
  add(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 6), M.abs, top - 0.2);
  // Housing, then the ribbed lens
  add(lathe([[0, 0], [0.86, 0], [0.885, 0.04], [0.885, 0.78], [0.84, 0.86], [0.8, 0.88], [0, 0.88]]), M.abs, top);
  const p = [[0.78, 0]];
  for (let i = 0; i < 9; i++) p.push([0.79, 0.04 + i * 0.12], [0.755, 0.1 + i * 0.12]);
  for (let i = 0; i <= 12; i++) p.push([0.77 * Math.cos((i / 12) * Math.PI * 0.5), 1.14 + 0.81 * Math.sin((i / 12) * Math.PI * 0.5)]);
  const lens = new THREE.MeshPhysicalMaterial({color: '#c75a06', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#ff7a08', emissiveIntensity: 0});
  const lamp = add(lathe(p), lens, top + 0.88);
  const glow = new THREE.Object3D();
  glow.position.y = top + 1.75;
  g.add(glow);
  g.userData.port = new THREE.Vector3(0, top - 0.5, 0);
  return {g, lens, lamp, glow};
}
