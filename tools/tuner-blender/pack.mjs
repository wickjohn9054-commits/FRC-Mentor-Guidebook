// node pack.mjs <glb folder> <output folder> [name...]
// Welds, simplifies and compresses models for the web. Needs @gltf-transform/{core,extensions,functions}, meshoptimizer and sharp.
import fs from 'node:fs';
import path from 'node:path';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup, meshopt, prune, simplify, textureCompress, weld} from '@gltf-transform/functions';
import {MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';

const [src, out, ...only] = process.argv.slice(2);
// Share of triangles to keep at most, and the error allowed as a share of the model's size
const KEEP = {module: [0.2, 0.004], x60: [0.5, 0.002], elevator: [0.3, 0.0012], chassis: [0.3, 0.0015], systemcore: [0.3, 0.003], pdh: [0.3, 0.003], battery: [0.5, 0.001], 'shop-near': [1, 0], 'shop-far': [1, 0], 'shop-floor': [1, 0]};
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder});
const tris = (d) => d.getRoot().listMeshes().reduce((n, m) => n + m.listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);
fs.mkdirSync(out, {recursive: true});
for (const f of fs.readdirSync(src).filter((q) => q.endsWith('.glb') && (!only.length || only.includes(q.slice(0, -4))))) {
  const name = f.slice(0, -4),
    d = await io.read(path.join(src, f)),
    a = tris(d),
    [ratio, error] = KEEP[name] || [0.5, 0.001],
    baked = name.startsWith('shop-'), // keeps its texture coordinates and needs no normals: the page adds the baked picture
    clean = () => prune({keepLeaves: true, keepAttributes: baked});
  // The simulator's own notes travel along as extras. The page does not need them
  const r = d.getRoot();
  for (const q of [r, ...r.listNodes(), ...r.listMeshes(), ...r.listMaterials(), ...r.listScenes(), ...r.listMeshes().flatMap((m) => m.listPrimitives())]) q.setExtras({});
  // Materials are matched by name on the page, so only printed labels keep their picture
  for (const m of d.getRoot().listMaterials()) {
    if (m.getName() === 'print') continue;
    m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null).setBaseColorTexture(null);
  }
  for (const m of d.getRoot().listMeshes())
    for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (/TEXCOORD_[1-9]|COLOR|TANGENT/.test(s) || (baked && s === 'NORMAL')) p.setAttribute(s, null);
  await d.transform(dedup(), clean(), weld());
  if (ratio < 1) await d.transform(simplify({simplifier: MeshoptSimplifier, ratio, error, lockBorder: false}));
  await d.transform(textureCompress({encoder: sharp, targetFormat: 'webp', quality: 82, resize: [1024, 1024]}), clean(), meshopt({encoder: MeshoptEncoder, level: 'high'}));
  await io.write(path.join(out, f), d);
  console.log(name, Math.round(a), '->', Math.round(tris(d)), 'triangles', (fs.statSync(path.join(out, f)).size / 1024).toFixed(0), 'KB');
}
