// Films static/ascope/media/match.mp4: the practice match, seen from the stands.
// The pictures come from the walkthrough's own 3D Field tab, so the video and the
// log always tell the same story. Needs Playwright and ffmpeg.
//
//   node tools/ascope/video.mjs http://localhost:8123/ascope/ <work folder> [part of] [parts]
//   node tools/ascope/video.mjs join <work folder>
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const FPS = 10;
const FIRST = 8; // log time of the first picture; auto ends at 32, so 24 s into the video (AUTO_ENDS in js/video.js)
const SECONDS = 104;
const [address, work, part = '0', parts = '1'] = process.argv.slice(2);
fs.mkdirSync(work, {recursive: true});

if (address === 'join') {
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../static/ascope/media/match.mp4');
  fs.mkdirSync(path.dirname(out), {recursive: true});
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(work, '%04d.jpg'), '-vf', 'scale=854:480', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-g', '10', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
  console.log(out, fs.statSync(out).size);
} else {
  const {chromium} = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const page = await browser.newPage({viewport: {width: 1700, height: 800}});
  await page.goto(address + '#tour/1');
  await page.waitForFunction(() => window.walkthrough && !walkthrough.state.busy && document.querySelector('.loading').hidden, null, {timeout: 60000});
  const clip = await page.evaluate(async () => {
    const scene = await import('./js/scene.js');
    const {CUSTOM} = await import('./js/disk.js');
    const {pageRect} = await import('./js/driver.js');
    const from = (type, key, logType, options) => ({...scene.item(type, 'NT:' + key, logType, options)});
    await scene.setScene({
      logs: ['match'],
      prefs: {userAssetsFolder: CUSTOM, field3dAntialiasing: true},
      time: 8,
      tabs: [['Field3d', {game: 'FRC:2026 Field', sources: [
        from('robot', '/Drive/Pose3d', 'Pose3d', {model: 'Team 9609 2026'}),
        from('component', '/Robot/ComponentPoses', 'Pose3d[]', {}),
        from('gamePiece', '/Field/FuelOnFloor', 'Translation3d[]', {variant: 'Fuel'}),
        from('gamePiece', '/Field/FuelInAir', 'Translation3d[]', {variant: 'Fuel'}),
      ]}, '', {cameraIndex: -1, orbitFov: 42, cameraPosition: [-3.2, 4.6, 8.6], cameraTarget: [-3.4, 0.2, 0.6]}]],
    });
    const w = scene.hubWin();
    const canvas = [...w.document.querySelectorAll('canvas')].find((c) => c.getBoundingClientRect().width > 300);
    canvas.parentElement.style.cssText = 'position:fixed;left:0;top:0;width:960px;height:602px;z-index:99999;background:#1d2230';
    // Only the field itself stays visible.
    const style = w.document.createElement('style');
    style.textContent = 'body * {visibility: hidden} .film, .film * {visibility: visible !important}';
    w.document.head.append(style);
    canvas.parentElement.classList.add('film');
    const {Robot} = await import('./js/robot.js');
    window.film = {w, robot: new Robot('match')};
    const box = pageRect(canvas.parentElement);
    const k = box.w / 960;
    const r = {x: box.x, y: box.y + 62 * k, width: box.w, height: 540 * k}; // the top strip stays free for the timeline
    const bar = document.createElement('div');
    bar.style.cssText = `position:fixed;z-index:2147483647;left:${r.x}px;top:${r.y + r.height * 0.885}px;width:${r.width}px;height:${r.height * 0.115}px;display:flex;align-items:stretch;font:600 ${r.height * 0.045}px Inter,sans-serif;color:#fff;background:#10131a`;
    bar.innerHTML = '<div style="flex:1;display:grid;place-items:center;background:#1a4fc4"><span><small style="opacity:.8">BLUE </small><b id="f-blue">0</b></span></div><div style="width:34%;display:grid;place-items:center;text-align:center;line-height:1.1"><span id="f-time" style="font-size:1.25em"></span><small id="f-phase" style="opacity:.8;font-size:.62em"></small></div><div style="flex:1;display:grid;place-items:center;background:#b3232b"><span><small style="opacity:.8">PRACTICE </small><b>Q14</b></span></div>';
    document.body.append(bar);
    return r;
  });
  await page.waitForTimeout(9000); // models
  const total = SECONDS * FPS;
  const [a, b] = [Math.floor((total * part) / parts), Math.floor((total * (Number(part) + 1)) / parts)];
  const only = process.env.ONLY?.split(',').map(Number);
  for (let i = a; i < b; i++) {
    if (only && !only.includes(i)) continue;
    const file = path.join(work, String(i).padStart(4, '0') + '.jpg');
    if (fs.existsSync(file)) continue;
    await page.evaluate(async (t) => {
      const {w, robot} = window.film;
      w.selection.setSelectedTime(t);
      while (robot.t < t) robot.step();
      const [phase, left] = t < 12 ? ['Get ready', 20] : t < 32 ? ['Autonomous', 32 - t] : t < 35 ? ['Change over', 140] : ['Teleoperated', 175 - t];
      const s = Math.ceil(left);
      document.getElementById('f-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      document.getElementById('f-phase').textContent = phase;
      document.getElementById('f-blue').textContent = robot.scored;
      for (let k = 0; k < 3; k++) await new Promise((r) => w.requestAnimationFrame(r));
    }, FIRST + i / FPS);
    await page.screenshot({path: file, type: 'jpeg', quality: 88, clip});
  }
  await browser.close();
}
