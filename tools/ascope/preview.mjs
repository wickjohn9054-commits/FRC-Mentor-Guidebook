// Makes a copy of the walkthrough for a private preview on claude.ai:
//
//   node tools/ascope/preview.mjs <new empty folder>
//
// That host does not serve .bin files, so the 3D models become base64 in .json.
// It also takes a limited number of files, so tag pictures that no lesson shows are left out.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const from = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../static/ascope');
const to = path.resolve(process.argv[2]);
fs.cpSync(from, to, {
  recursive: true,
  filter: (f) => !/README\.md$|banner.*-rtl-|apriltag-16h5/.test(f) && !(Number(/apriltag-36h11.(\d+)\.png$/.exec(f)?.[1] ?? 0) > 32),
});

for (const dir of fs.readdirSync(path.join(to, 'app/assets'), {withFileTypes: true})) {
  if (!dir.isDirectory()) continue;
  for (const name of fs.readdirSync(path.join(to, 'app/assets', dir.name))) {
    if (!name.endsWith('.bin')) continue;
    const file = path.join(to, 'app/assets', dir.name, name);
    fs.writeFileSync(file.replace(/\.bin$/, '.json'), JSON.stringify([fs.readFileSync(file).toString('base64')]));
    fs.rmSync(file);
  }
}

function edit(name, before, after) {
  const file = path.join(to, name);
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(before)) throw new Error(`${name} has changed: "${before}" is not in it`);
  fs.writeFileSync(file, text.replace(before, () => after));
}
// A fetch of a data: address is blocked there, so the text is decoded by hand.
const decode = (answer) => `Uint8Array.from(atob((await ${answer}.json())[0]), (c) => c.charCodeAt(0)).buffer`;
for (const worker of ['loadField', 'loadRobot']) {
  edit(`app/bundles/${worker}.js`, 'fetch(t+`.bin`)', 'fetch(t+`.json`)');
  edit(`app/bundles/${worker}.js`, 'await n.arrayBuffer()', decode('n'));
}
edit('js/net.js', "get(path + '.bin')", "get(path + '.json')");
edit('js/net.js', 'await r.arrayBuffer()', decode('r'));
edit(
  'index.html',
  '</title>',
  `</title>
    <meta name="claude:search" content="Interactive AdvantageScope walkthrough: the real program runs on a practice computer beside 33 chapters of click-by-click lessons, with a simulated FRC robot, 3D field, swerve, video, live data, tuning and log export. Each step can be shown by a moving cursor or done by hand. Also called an AdvantageScope simulator, tutorial or course." />`
);
