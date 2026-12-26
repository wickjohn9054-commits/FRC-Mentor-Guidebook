// node tools/tuner-blender/standalone.mjs <out.html> <path to esbuild>
// Packs the walkthrough and all its models into one HTML file that opens without a server.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';

const [out, esbuild = 'esbuild'] = process.argv.slice(2);
const dir = new URL('../../static/tuner/', import.meta.url);
const entry = new URL('../../src/tuner/standalone.js', import.meta.url).pathname;
const js = execFileSync(esbuild, [entry, '--bundle', '--minify', '--format=iife', '--legal-comments=inline'], {maxBuffer: 5e7}).toString().replaceAll('</script', '<\\/script');
const pack = Object.fromEntries(fs.readdirSync(dir).map((n) => [n, fs.readFileSync(new URL(n, dir)).toString('base64')]));
fs.writeFileSync(
  out,
  `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Phoenix Tuner X walkthrough</title>
<meta name="claude:search" content="A click-by-click walkthrough of Phoenix Tuner X for FRC teams. A drawn copy of the Tuner window sits beside a 3D workshop with a swerve robot, an elevator and a flywheel that move with a physics simulation. 18 guided chapters cover devices, plots, PID tuning, the swerve and elevator generators, licensing and logs. An interactive simulator and tutorial.">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;height:100%;background:#0e1116}#app{height:100vh;height:100dvh}</style></head>
<body><div id="app"></div><script>window.TUNER_ASSETS=${JSON.stringify(pack)}</script><script>${js}</script></body></html>
`,
);
console.log(out, (fs.statSync(out).size / 1048576).toFixed(1), 'MB');
