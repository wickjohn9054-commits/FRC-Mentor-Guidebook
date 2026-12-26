// Rebuilds static/ascope/app from AdvantageScope's published source and release.
//
//   node tools/ascope/build.mjs <work folder> [code] [docs] [assets]
//
// With no stage named, all three run. The work folder holds the source clone and
// the unpacked release; it is reused if it is already there. Needs git, npm, ar,
// tar and python3 with Pillow. See README.md in this folder.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

const VERSION = '27.0.0-beta-2';
const COMMIT = '4d3a53d138fb60f26f6543ca45bd9092c64a1147';
const REPO = 'https://github.com/Mechanical-Advantage/AdvantageScope';
const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../static/ascope/app');
const [work, ...named] = process.argv.slice(2);
if (!work) throw new Error('Give a work folder, for example /tmp/ascope');
const stages = named.length ? named : ['code', 'docs', 'assets'];
const src = process.env.ASCOPE_SRC ?? path.join(work, 'source');
const run = (cmd, args, cwd) => execFileSync(cmd, args, {cwd, stdio: 'inherit'});
fs.mkdirSync(work, {recursive: true});
fs.mkdirSync(out, {recursive: true});

/** The Lite package of the same release holds the compiled log indexer, the docs and the field models. */
function release() {
  const dir = path.join(work, 'release');
  const root = path.join(dir, 'usr/local/bin/advantagescope-lite/dist');
  if (!fs.existsSync(root)) {
    fs.mkdirSync(dir, {recursive: true});
    const file = `advantagescope-lite-v${VERSION}.ipk`;
    run('curl', ['-fL', '-o', file, `${REPO}/releases/download/v${VERSION}/${file}`], dir);
    run('ar', ['x', file], dir);
    run('tar', ['-xf', fs.readdirSync(dir).find((f) => f.startsWith('data.tar'))], dir);
  }
  const version = fs.readdirSync(path.join(root, 'v'))[0];
  return {assets: path.join(root, 'bundledAssets'), dist: path.join(root, 'v', version)};
}

/** Every change made to AdvantageScope's own code, as exact replacements that fail loudly. */
const PATCHES = [
  // Models are stored gzipped: 18 MB of field becomes 5 MB.
  ...['loadField', 'loadRobot'].map((name) => ({
    file: `src/shared/renderers/field3d/workers/${name}.ts`,
    edits: [
      ['gltfLoader.loadAsync(', 'loadGzipped(gltfLoader, '],
      [
        'self.onmessage = (event) => {\n  // WORKER',
        `async function loadGzipped(loader: GLTFLoader, path: string): Promise<GLTF> {
  const response = await fetch(path + ".bin");
  if (!response.ok) throw new Error("Could not load " + path);
  let data = await response.arrayBuffer();
  if (new Uint8Array(data)[0] === 0x1f) {
    data = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  return loader.parseAsync(data, "");
}

self.onmessage = (event) => {
  // WORKER`,
      ],
    ],
  })),
  // Video frames come from the page's memory instead of files written by FFmpeg.
  {
    file: 'src/shared/renderers/VideoRenderer.ts',
    edits: [['this.IMAGE.src = command;', 'this.IMAGE.src = (window as any).__videoFrame?.(command) ?? command;']],
  },
  // The phone reads tag pictures from this site instead of from the desktop program.
  {
    file: 'src/shared/renderers/field3d/objectManagers/AprilTagManager.ts',
    edits: [['`/apriltag?family=${object.variant.family}&name=${textureName}`', '`../www/textures/apriltag-${object.variant.family}/${textureName}.png`']],
  },
];

function code() {
  if (!fs.existsSync(src)) {
    run('git', ['init', '-q', src]);
    run('git', ['fetch', '-q', '--depth', '1', REPO, COMMIT], src);
    run('git', ['checkout', '-q', 'FETCH_HEAD'], src);
  }
  if (!fs.existsSync(path.join(src, 'node_modules'))) run('npm', ['ci', '--ignore-scripts'], src);
  if (!fs.existsSync(path.join(src, 'src/licenses.json'))) run('node', ['getLicenses.mjs'], src);
  for (const {file, edits} of PATCHES) {
    run('git', ['checkout', '-q', '--', file], src);
    let text = fs.readFileSync(path.join(src, file), 'utf8');
    for (const [from, to] of edits) {
      if (!text.includes(from)) throw new Error(`${file} no longer contains: ${from}`);
      text = text.replaceAll(from, to);
    }
    fs.writeFileSync(path.join(src, file), text);
  }
  fs.mkdirSync(path.join(src, 'src/practice'), {recursive: true});
  fs.copyFileSync(path.join(here, 'lib.ts'), path.join(src, 'src/practice/lib.ts'));
  fs.copyFileSync(path.join(here, 'rolldown.config.mjs'), path.join(src, 'rolldown.practice.mjs'));
  fs.rmSync(path.join(src, 'practice-bundles'), {recursive: true, force: true});
  run('npx', ['rolldown', '-c', 'rolldown.practice.mjs'], src);

  for (const dir of ['bundles', 'www', 'icons']) fs.rmSync(path.join(out, dir), {recursive: true, force: true});
  fs.cpSync(path.join(src, 'practice-bundles'), path.join(out, 'bundles'), {recursive: true});
  const {dist} = release();
  for (const f of ['wpilogIndexer.js', 'wpilogIndexer.wasm'])
    fs.copyFileSync(path.join(dist, 'bundles', f), path.join(out, 'bundles', f));
  fs.cpSync(path.join(src, 'www'), path.join(out, 'www'), {recursive: true});
  // The app's own policy blocks a page served over the web; ours allows this site and in-memory images only.
  for (const f of fs.readdirSync(path.join(out, 'www')).filter((n) => n.endsWith('.html'))) {
    const p = path.join(out, 'www', f);
    fs.writeFileSync(
      p,
      fs
        .readFileSync(p, 'utf8')
        // The phone's page is served under other names by the real program.
        .replace('href="index.css"', 'href="xrClient.css"')
        .replace('src="index.js"', 'src="../bundles/xrClient.js"')
        .replace(/ *<meta\s+http-equiv="X-Content-Security-Policy"[\s\S]*?\/>\n/, '')
        .replace(
          /content="default-src[^"]*"/,
          `content="default-src 'self' blob: data:; script-src 'self' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:"`
        )
    );
  }
  fs.mkdirSync(path.join(out, 'icons/download'), {recursive: true});
  fs.copyFileSync(path.join(src, 'icons/window-icon.png'), path.join(out, 'icons/window-icon.png'));
  for (const f of fs.readdirSync(path.join(src, 'icons/download')))
    if (!f.includes('-mac')) fs.copyFileSync(path.join(src, 'icons/download', f), path.join(out, 'icons/download', f));
  fs.copyFileSync(path.join(src, 'LICENSE'), path.join(out, 'LICENSE'));
  fs.copyFileSync(path.join(src, 'ThirdPartyLicenses.txt'), path.join(out, 'ThirdPartyLicenses.txt'));
}

/** AdvantageScope's own manual for the Documentation tab, in English, with smaller pictures. */
function docs() {
  const from = path.join(release().dist, 'docs/build');
  const to = path.join(out, 'docs/build');
  fs.rmSync(to, {recursive: true, force: true});
  fs.mkdirSync(to, {recursive: true});
  for (const f of ['index.html', 'assets', 'js', 'icons']) fs.cpSync(path.join(from, f), path.join(to, f), {recursive: true});
  run('python3', ['-I', path.join(here, 'images.py'), 'docs', path.join(from, 'img'), path.join(to, 'img')]);
  // The site is not at the top of its own server, so picture addresses must be relative.
  for (const f of fs.readdirSync(path.join(to, 'assets/js'))) {
    const file = path.join(to, 'assets/js', f);
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('"/img/', '"img/'));
  }
  // The Lite package leaves out the two big pictures of the front page.
  for (const shade of ['light', 'dark']) fs.copyFileSync(path.join(src, `docs/static/img/screenshot-${shade}.webp`), path.join(to, `img/screenshot-${shade}.webp`));
}

const ASSETS = [
  'Field2d_FRCEvergreen',
  'Field2d_FTCEvergreen',
  'Field2d_2026FRCFieldV2',
  'Field3d_2026FRCFieldV2',
  'Robot_FRCKitBot',
  'Joystick_XboxControllerWhiteV3',
  'Joystick_PS4ControllerV3',
];

function assets() {
  const from = release().assets;
  const to = path.join(out, 'assets');
  for (const name of ASSETS) {
    fs.rmSync(path.join(to, name), {recursive: true, force: true});
    fs.mkdirSync(path.join(to, name), {recursive: true});
    for (const f of fs.readdirSync(path.join(from, name))) {
      const a = path.join(from, name, f);
      const b = path.join(to, name, f);
      if (f.endsWith('.glb')) fs.writeFileSync(b + '.bin', gzipSync(fs.readFileSync(a), {level: 9}));
      else if (f.endsWith('.png')) run('python3', ['-I', path.join(here, 'images.py'), 'png', a, b]);
      else fs.copyFileSync(a, b);
    }
  }
  // Folders added by other tools here (the team robot) stay; index them all together.
  const names = fs.readdirSync(to).filter((n) => fs.existsSync(path.join(to, n, 'config.json')));
  const index = Object.fromEntries(names.map((n) => [n, JSON.parse(fs.readFileSync(path.join(to, n, 'config.json'), 'utf8'))]));
  fs.writeFileSync(path.join(to, 'index.json'), JSON.stringify(index));
}

for (const stage of stages) ({code, docs, assets})[stage]();
