// Turns the team's 2026 robot (glTF files stored as base64 text in the vision
// walkthrough's assets/models.json) into an AdvantageScope robot folder with
// three moving parts: intake, hood and hopper.
//
//   npm install @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   (in any folder)
//   NODE_PATH=... node tools/ascope/robot.mjs <models.json> <folder with those packages>
//
// Afterwards run `build.mjs <work> assets` to add it to the list of assets.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';

const [models, packages] = process.argv.slice(2);
if (!packages) throw new Error('Usage: robot.mjs <models.json> <folder with the packages>');
const load = (name) => import(pathToFileURL(createRequire(path.join(path.resolve(packages), 'x.js')).resolve(name)));
const {NodeIO} = await load('@gltf-transform/core');
const {ALL_EXTENSIONS} = await load('@gltf-transform/extensions');
const {dequantize, mergeDocuments, unpartition, weld} = await load('@gltf-transform/functions');
const {MeshoptDecoder} = await load('meshoptimizer');
await MeshoptDecoder.ready;

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder': MeshoptDecoder});
const text = JSON.parse(fs.readFileSync(models, 'utf8'));
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../static/ascope/app/assets/Robot_9609');
fs.rmSync(out, {recursive: true, force: true});
fs.mkdirSync(out, {recursive: true});

const read = (name) => io.readBinary(Buffer.from(text['robot-' + name], 'base64'));
const BUMPER = [0.012, 0.09, 0.52, 1];

/** AdvantageScope skips meshes without normals, and these have none. Edges sharper than 40 degrees stay sharp. */
function addNormals(doc, primitive) {
  const at = primitive.getAttribute('POSITION').getArray();
  const index = primitive.getIndices().getArray();
  const count = index.length / 3;
  const faces = new Float32Array(index.length); // area-weighted
  const units = new Float32Array(index.length);
  const corners = new Map();
  const keys = Array.from(index, (i) => [0, 1, 2].map((k) => Math.round(at[i * 3 + k] * 1e4)).join());
  for (let f = 0; f < count; f++) {
    const [a, b, c] = [0, 1, 2].map((k) => index[f * 3 + k] * 3);
    const u = [0, 1, 2].map((k) => at[b + k] - at[a + k]);
    const v = [0, 1, 2].map((k) => at[c + k] - at[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    faces.set(n, f * 3);
    units.set(n.map((x) => x / (Math.hypot(...n) || 1)), f * 3);
    for (let k = 0; k < 3; k++) {
      const key = keys[f * 3 + k];
      if (!corners.has(key)) corners.set(key, []);
      corners.get(key).push(f);
    }
  }
  const position = new Float32Array(index.length * 3);
  const normal = new Float32Array(index.length * 3);
  const sharp = Math.cos((40 * Math.PI) / 180);
  for (let i = 0; i < index.length; i++) {
    const f = Math.floor(i / 3) * 3;
    const sum = [0, 0, 0];
    for (const g of corners.get(keys[i])) {
      const dot = units[f] * units[g * 3] + units[f + 1] * units[g * 3 + 1] + units[f + 2] * units[g * 3 + 2];
      if (dot >= sharp) for (let k = 0; k < 3; k++) sum[k] += faces[g * 3 + k];
    }
    const size = Math.hypot(...sum) || 1;
    for (let k = 0; k < 3; k++) {
      position[i * 3 + k] = Math.round(at[index[i] * 3 + k] * 1e4) / 1e4;
      normal[i * 3 + k] = Math.round((sum[k] / size) * 50) / 50;
    }
  }
  const buffer = doc.getRoot().listBuffers()[0];
  const make = (array) => doc.createAccessor().setType('VEC3').setArray(array).setBuffer(buffer);
  primitive.setIndices(null).setAttribute('POSITION', make(position)).setAttribute('NORMAL', make(normal));
}

async function write(file, names) {
  const doc = await read(names[0]);
  for (const name of names.slice(1)) mergeDocuments(doc, await read(name));
  const root = doc.getRoot();
  const [scene, ...others] = root.listScenes();
  for (const s of others) {
    for (const child of s.listChildren()) scene.addChild(child);
    s.dispose();
  }
  await doc.transform(dequantize({pattern: /.*/}), unpartition());
  for (const m of root.listMaterials()) {
    const c = m.getBaseColorFactor();
    // The bumper cloth is the only rough near-black material; this robot plays for the blue alliance.
    if (c.slice(0, 3).every((v) => Math.abs(v - 0.03) < 0.006) && Math.abs(m.getRoughnessFactor() - 0.85) < 0.03) m.setBaseColorFactor(BUMPER);
  }
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) addNormals(doc, p);
  await doc.transform(weld());
  for (const e of root.listExtensionsUsed()) if (/meshopt|quantization/.test(e.extensionName)) e.dispose();
  const bytes = await io.writeBinary(doc);
  fs.writeFileSync(path.join(out, file + '.bin'), gzipSync(bytes, {level: 9}));
}

await write('model.glb', ['body', 'sh1', 'sh2']);
await write('model_0.glb', ['intake', 'roller']);
await write('model_1.glb', ['hood']);
await write('model_2.glb', ['hopper']);

// In the CAD the intake points along +x. In the robot code the shooter is the front.
const turned = [{axis: 'z', degrees: 180}];
const camera = (name, yaw, pitch, position) => ({name, rotations: [{axis: 'y', degrees: -pitch}, {axis: 'z', degrees: yaw}], position, resolution: [1280, 960], fov: 82});
const config = {
  name: 'Team 9609 2026',
  isFTC: false,
  disableSimplification: true,
  rotations: turned,
  position: [0, 0, 0],
  cameras: [camera('Limelight Front', 0, 28, [0.314, 0, 0.401]), camera('Limelight Left', 90, 5, [0.145, 0.35, 0.215]), camera('Limelight Right', -90, 5, [0.145, -0.35, 0.215])],
  components: [
    {zeroedRotations: turned, zeroedPosition: [0.2539, 0, -0.1776]},
    {zeroedRotations: turned, zeroedPosition: [-0.267, 0, -0.4849]},
    {zeroedRotations: turned, zeroedPosition: [0, 0, 0]},
  ],
};
fs.writeFileSync(path.join(out, 'config.json'), JSON.stringify(config, null, 2) + '\n');
