// The phone of the AdvantageScope XR lesson. The field and the robot are drawn by
// AdvantageScope's own XR client (xrClient.js), exactly as on an iPhone. What an
// iPhone adds is pretended here: the camera picture, the tracking and the buttons.
import * as lib from '../app/bundles/lib.js';
import {desk, el} from './desktop.js';

const TABLE = {w: 1.7, d: 0.9, h: 0.74};
const WALL = -3; // where the blue alliance wall of the full-size practice field stands, in metres
const HALF = 4.03;
const FOV = (60 * Math.PI) / 180;
const SPOTS = {
  desk: {target: [-0.45, 0, 0.02], yaw: 0, pitch: 0.75, far: 0.95},
  gym: {target: [WALL, 0, 1.6], yaw: Math.PI / 2, pitch: 0.5, far: 3.6},
};

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / Math.hypot(...a));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function openPhone(app, onClose) {
  const view = el('canvas', {class: 'ph-view'});
  const banner = el('div', {class: 'ph-banner', hidden: true});
  const record = el('button', {class: 'ph-btn ph-record', type: 'button', onclick: () => tapRecord()}, el('i', {}, '⏺'), 'Record');
  const calibrate = el('button', {class: 'ph-btn ph-calibrate', type: 'button', onclick: () => win()?.requestCalibration()}, el('i', {}, '⌖'), 'Calibrate');
  const controls = el('div', {class: 'ph-controls', hidden: true}, record, calibrate);
  const sheet = el('div', {class: 'ph-sheet'});
  const screen = el('div', {class: 'ph-screen'}, view, sheet, controls, banner);
  const away = el('button', {class: 'ph-away', type: 'button', title: 'Put the phone away', 'aria-label': 'Put the phone away', onclick: () => phone.close()}, '✕');
  const root = el('div', {class: 'phone', role: 'group', 'aria-label': 'Practice phone'}, screen, away);
  desk.root.append(root);
  const w = app.xr.window;
  if (w) {
    w.x = desk.width - w.w - 20;
    w.y = 90;
    w.place();
  }

  let frame = null;
  let closed = false;
  let settings = app.xr.settings;
  let command = null;
  let sentAt = 0;
  let trackingFrom = Infinity;
  let text = '';
  let calibrating = false;
  const camera = structuredClone(SPOTS.desk);
  const win = () => frame?.contentWindow;

  const phone = {
    stage: 'scan',
    marks: 0,
    recording: false,
    recorded: 0,
    get calibrating() {
      return calibrating;
    },
    settings(s) {
      const changed = s.calibration !== settings?.calibration;
      settings = s;
      send('settings', s);
      if (changed) aim(s.calibration ? 'gym' : 'desk');
    },
    command(c) {
      command = c;
    },
    /** Moves the phone smoothly, for "Show me". */
    async turn(to, ms = 900) {
      const from = structuredClone(camera);
      const begin = performance.now();
      for (;;) {
        const k = Math.min(1, (performance.now() - begin) / ms);
        const s = k * k * (3 - 2 * k);
        for (const n of ['yaw', 'pitch', 'far']) if (to[n] !== undefined) camera[n] = from[n] + (to[n] - from[n]) * s;
        if (to.target) camera.target = from.target.map((v, i) => v + (to.target[i] - v) * s);
        if (k === 1 || closed) return;
        await sleep(16);
      }
    },
    close() {
      if (closed) return;
      closed = true;
      root.remove();
      onClose?.();
    },
  };

  // -------------------------------------------------------- before the app opens

  function scan() {
    const code = w?.doc?.querySelector('.qr svg, .qr canvas')?.cloneNode(true) ?? el('span');
    sheet.className = 'ph-sheet ph-camera';
    sheet.replaceChildren(
      el('div', {class: 'ph-code'}, code),
      el('button', {class: 'ph-chip', type: 'button', onclick: card}, '⌗ AdvantageScope XR'),
      el('div', {class: 'ph-modes'}, el('span', {}, 'VIDEO'), el('b', {}, 'PHOTO'), el('span', {}, 'PORTRAIT')),
      el('div', {class: 'ph-shutter'})
    );
  }
  function card() {
    sheet.append(
      el('div', {class: 'ph-card'}, el('div', {class: 'ph-art'}, '🥽'), el('b', {}, 'AdvantageScope XR'), el('small', {}, 'No installation needed'), el('button', {class: 'ph-open', type: 'button', onclick: () => ask('Camera', () => ask('Local Network', start))}, 'Open'))
    );
    phone.stage = 'card';
  }
  function ask(what, then) {
    phone.stage = what;
    sheet.className = 'ph-sheet ph-dark';
    const reason = what === 'Camera' ? 'The camera shows the room behind the field.' : 'This lets the app find AdvantageScope on your computer.';
    sheet.replaceChildren(
      el(
        'div',
        {class: 'ph-ask', role: 'dialog'},
        el('b', {}, what === 'Camera' ? '“AdvantageScope XR” Would Like to Access the Camera' : '“AdvantageScope XR” would like to find devices on your local network'),
        el('p', {}, reason),
        el('div', {}, el('button', {type: 'button', onclick: () => ((banner.hidden = false), (banner.textContent = 'Without this permission it can not work. Try the other button.'))}, 'Don’t Allow'), el('button', {type: 'button', class: 'ph-allow', onclick: () => ((banner.hidden = true), then())}, 'Allow'))
      )
    );
  }

  // -------------------------------------------------------- the app

  function start() {
    phone.stage = 'app';
    sheet.remove();
    controls.hidden = false;
    aim(settings?.calibration ? 'gym' : 'desk');
    say('Searching for server...');
    frame = el('iframe', {class: 'ph-ar', title: 'AdvantageScope XR', src: 'app/www/xrClient.html', tabindex: '-1'});
    view.after(frame);
    frame.addEventListener('load', async () => {
      const x = win();
      x.webkit = {messageHandlers: {asxr: {postMessage: hear}}};
      for (let i = 0; i < 100 && !x.setCommand; i++) await sleep(50);
      await sleep(500);
      send('assets', app.assets);
      send('settings', settings);
      trackingFrom = performance.now() + 1500;
      phone.stage = 'connected';
    });
  }
  function send(type, value) {
    if (!win()?.setCommand || !value) return;
    const bytes = new lib.MsgpackEncoder({ignoreUndefined: true}).encode({type, time: Date.now(), value});
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    win().setCommand(btoa(s), false);
  }
  function hear({name, data}) {
    if (name === 'setCalibrationText') text = data;
    if (name === 'setIsCalibrating') calibrating = data;
    if (name === 'recalibrate') phone.marks = 0;
    if (name === 'showControls') {
      controls.classList.toggle('off', !data);
      // The field is in place: step back and look at all of it.
      if (!data) phone.turn(settings.calibration ? {target: [2.5, 0, 0], far: 7.5, pitch: 0.42, yaw: 0.5} : {target: [0, 0, 0], far: 1.15, pitch: 0.7}, 1200);
    }
  }
  const say = (s) => {
    banner.hidden = !s;
    if (s) banner.textContent = s;
  };
  const aim = (name) => Object.assign(camera, structuredClone(SPOTS[name]));

  async function tapRecord() {
    phone.recording = !phone.recording;
    record.classList.toggle('on', phone.recording);
    record.firstChild.textContent = phone.recording ? '⏹' : '⏺';
    if (phone.recording) return void setTimeout(() => phone.recording && controls.classList.add('off'), 300);
    phone.recorded++;
    say('Video ready. On a real iPhone you can now edit, save or share it.');
    text = '';
    await sleep(2500);
  }

  // Dragging turns or walks with the phone; a tap is a tap.
  let held = null;
  screen.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, .ph-sheet')) return;
    held = {x: e.clientX, y: e.clientY, moved: 0};
    try {
      screen.setPointerCapture(e.pointerId);
    } catch {
      // The pointer of "Show me" is not a real one.
    }
  });
  screen.addEventListener('pointermove', (e) => {
    if (!held) return;
    const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
    held.moved += Math.abs(dx) + Math.abs(dy);
    Object.assign(held, {x: e.clientX, y: e.clientY});
    if (held.moved < 5) return;
    const placing = phone.marks < (settings?.calibration ? 3 : 2);
    if (placing) {
      const k = (camera.far * 1.3) / screen.getBoundingClientRect().height;
      const [c, s] = [Math.cos(camera.yaw), Math.sin(camera.yaw)];
      const t = camera.target;
      t[0] += -dx * k * c - dy * k * 1.4 * s;
      t[2] += dx * k * s - dy * k * 1.4 * c;
      const [mx, mz] = settings?.calibration ? [16, 9] : [TABLE.w / 2, TABLE.d / 2];
      t[0] = Math.max(-mx, Math.min(mx, t[0]));
      t[2] = Math.max(-mz, Math.min(mz, t[2]));
    } else {
      camera.yaw -= dx * 0.008;
      camera.pitch = Math.max(0.12, Math.min(1.45, camera.pitch + dy * 0.006));
    }
  });
  screen.addEventListener('pointerup', () => {
    const tap = held && held.moved < 5;
    held = null;
    if (!tap || phone.stage !== 'connected') return;
    if (calibrating || text.startsWith('Tap')) {
      win().userTap();
      phone.marks++;
    } else controls.classList.toggle('off');
  });
  screen.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      camera.far = Math.max(0.35, Math.min(settings?.calibration ? 14 : 2.2, camera.far * (1 + Math.sign(e.deltaY) * 0.08)));
    },
    {passive: false}
  );

  // -------------------------------------------------------- every picture

  function eye() {
    // A hand is never perfectly still.
    const t = performance.now() / 1000;
    const yaw = camera.yaw + Math.sin(t * 0.7) * 0.006;
    const pitch = camera.pitch + Math.sin(t * 0.9 + 1) * 0.004;
    const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const at = add(camera.target, back, camera.far);
    const f = back.map((v) => -v);
    const r = unit(cross(f, [0, 1, 0]));
    return {at, f, r, u: cross(r, f)};
  }

  /** Where the middle of the picture meets the table or the floor. Edges of the real field are easy to hit. */
  function hit() {
    const p = [...camera.target];
    if (settings?.calibration) {
      if (Math.abs(p[0] - WALL) < 0.3) p[0] = WALL;
      if (Math.abs(Math.abs(p[2]) - HALF) < 0.3) p[2] = Math.sign(p[2]) * HALF;
    }
    return p;
  }

  function draw() {
    if (closed) return;
    requestAnimationFrame(draw);
    const now = performance.now();
    const [W, H] = [screen.clientWidth, screen.clientHeight];
    if (!W) return;
    const {at, f, r, u} = eye();
    if (view.width !== W * 2) Object.assign(view, {width: W * 2, height: H * 2});
    if (phone.stage === 'connected' || phone.stage === 'app') {
      const g = view.getContext('2d');
      g.setTransform(2, 0, 0, 2, 0, 0);
      (settings?.calibration ? gym : room)(g, W, H, {at, f, r, u});
    }
    if (phone.stage !== 'connected' || !command || !win()?.render) return;
    if (now - sentAt > 45) {
      sentAt = now;
      send('command', command);
    }
    const tracking = now > trackingFrom;
    const e = 1 / Math.tan(FOV / 2);
    const [near, far] = [0.05, 60];
    win().render({
      camera: {
        projection: [e / (W / H), 0, 0, 0, 0, e, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0],
        worldInverse: [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, at), -dot(u, at), dot(f, at), 1],
        position: at,
      },
      frameSize: [1920, 1440],
      lighting: {grain: 0.12, intensity: 1.05, temperature: 5200},
      raycast: tracking ? {isValid: true, position: hit(), anchorId: 'floor'} : {isValid: false},
      anchors: {floor: [0, 0, 0]},
    });
    if (!phone.recording && !banner.textContent.startsWith('Video ready')) say(!tracking || text === '$TRACKING_WARNING' ? 'Move iPhone to detect environment.' : text);
    else if (banner.textContent.startsWith('Video ready')) setTimeout(() => (banner.textContent = ''), 2500);
  }

  scan();
  draw();
  return phone;
}

// ---------------------------------------------------------------- the pretend camera picture

/** Fills a flat shape in the room, cut off where it passes behind the camera. */
function shape(g, W, H, eye, points, colour, line) {
  const e = H / 2 / Math.tan(FOV / 2);
  let list = points.map((p) => {
    const d = add(p, eye.at, -1);
    return [dot(d, eye.r), dot(d, eye.u), dot(d, eye.f)];
  });
  const cut = [];
  list.forEach((a, i) => {
    const b = list[(i + 1) % list.length];
    if (a[2] > 0.05) cut.push(a);
    if (a[2] > 0.05 !== b[2] > 0.05) {
      const k = (0.05 - a[2]) / (b[2] - a[2]);
      cut.push(a.map((v, j) => v + (b[j] - v) * k));
    }
  });
  if (cut.length < 2) return;
  g.beginPath();
  cut.forEach(([x, y, z], i) => g[i ? 'lineTo' : 'moveTo'](W / 2 + (x / z) * e, H / 2 - (y / z) * e));
  g.closePath();
  if (colour) ((g.fillStyle = colour), g.fill());
  if (line) ((g.strokeStyle = line), g.stroke());
}
const flat = (x0, z0, x1, z1, y = 0) => [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
const upright = (a, b, y0, y1) => [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]];
/** A box, far sides first. */
function box(g, W, H, eye, [x0, y0, z0], [x1, y1, z1], [top, light, dark]) {
  const sides = [
    [upright([x0, z0], [x1, z0], y0, y1), light, [(x0 + x1) / 2, z0]],
    [upright([x0, z1], [x1, z1], y0, y1), light, [(x0 + x1) / 2, z1]],
    [upright([x0, z0], [x0, z1], y0, y1), dark, [x0, (z0 + z1) / 2]],
    [upright([x1, z0], [x1, z1], y0, y1), dark, [x1, (z0 + z1) / 2]],
  ].sort((a, b) => Math.hypot(b[2][0] - eye.at[0], b[2][1] - eye.at[2]) - Math.hypot(a[2][0] - eye.at[0], a[2][1] - eye.at[2]));
  for (const [p, c] of sides) shape(g, W, H, eye, p, c);
  if (eye.at[1] > y1) shape(g, W, H, eye, flat(x0, z0, x1, z1, y1), top);
}

/** A workshop with a wooden table. */
function room(g, W, H, eye) {
  const s = (p, c, l) => shape(g, W, H, eye, p, c, l);
  g.fillStyle = '#cfc9bf';
  g.fillRect(0, 0, W, H);
  const y = -TABLE.h;
  s(flat(-3, -3, 3, 3, y), '#8b8f93');
  g.lineWidth = 1;
  for (let i = -3; i < 3; i += 0.6) (s([[i, y, -3], [i, y, 3]], null, '#7e8286'), s([[-3, y, i], [3, y, i]], null, '#7e8286'));
  const walls = [[[-3, -3], [3, -3], '#d9d4ca'], [[3, -3], [3, 3], '#cdc7bc'], [[3, 3], [-3, 3], '#d5d0c5'], [[-3, 3], [-3, -3], '#c8c2b7']];
  for (const [a, b, c] of walls) (s(upright(a, b, y, 2), c), s(upright(a, b, y, y + 0.09), '#6f6a62'));
  s([[-1.6, 0.35, -2.98], [0.3, 0.35, -2.98], [0.3, 1.55, -2.98], [-1.6, 1.55, -2.98]], '#e9f3fb', '#ffffff'); // window
  s([[0.9, 0.3, -2.98], [2.1, 0.3, -2.98], [2.1, 1.3, -2.98], [0.9, 1.3, -2.98]], '#f7f7f4', '#9aa0a6'); // whiteboard
  box(g, W, H, eye, [-2.95, y, -1.6], [-2.4, y + 0.9, 1.4], ['#a8322d', '#8f2a26', '#7a2320']); // tool chest
  const [a, b] = [TABLE.w / 2, TABLE.d / 2];
  s(flat(-a + 0.08, -b + 0.08, a + 0.15, b + 0.15, y + 0.002), 'rgba(0,0,0,.18)');
  for (const [x, z] of [[-a + 0.05, -b + 0.05], [a - 0.1, -b + 0.05], [-a + 0.05, b - 0.1], [a - 0.1, b - 0.1]]) box(g, W, H, eye, [x, y, z], [x + 0.05, -0.04, z + 0.05], ['#444', '#3c3f43', '#2f3236']);
  box(g, W, H, eye, [-a, -0.04, -b], [a, -0.002, b], ['#b98a57', '#8d6438', '#7c5730']);
  for (let i = 1; i < 6; i++) {
    const z = -b + (i * TABLE.d) / 6;
    s(flat(-a, z - TABLE.d / 6, a, z, -0.002), i % 2 ? '#bd8e5b' : '#b48551');
    s([[-a, -0.002, z], [a, -0.002, z]], null, 'rgba(80,50,20,.35)');
  }
}

/** The real field in a gym: only the blue wall and the barriers are set up. */
function gym(g, W, H, eye) {
  const s = (p, c, l) => shape(g, W, H, eye, p, c, l);
  g.fillStyle = '#b9bec4';
  g.fillRect(0, 0, W, H);
  for (const [a, b, c] of [[[-9, -11], [22, -11], '#c9cdd2'], [[22, -11], [22, 11], '#bfc4ca'], [[22, 11], [-9, 11], '#c5c9ce'], [[-9, 11], [-9, -11], '#b7bcc2']]) (s(upright(a, b, 0, 7), c), s(upright(a, b, 0, 1.6), 'rgba(40,60,90,.18)'));
  s(flat(-9, -11, 22, 11), '#c69c67');
  g.lineWidth = 0.6;
  for (let i = -11; i <= 11; i += 0.8) s([[-9, 0, i], [22, 0, i]], null, 'rgba(110,70,30,.28)');
  s(flat(WALL, -HALF, WALL + 16.54, HALF, 0.003), '#6d7075');
  const rail = (z) => {
    s(upright([WALL, z], [WALL + 16.54, z], 0, 0.5), 'rgba(215,228,238,.45)', '#9aa1a8');
    for (let x = WALL; x <= WALL + 16.6; x += 1.65) box(g, W, H, eye, [x - 0.02, 0, z - 0.02], [x + 0.02, 0.52, z + 0.02], ['#c4c9ce', '#aeb4ba', '#989ea5']);
  };
  const parts = [
    [HALF, () => rail(HALF)],
    [-HALF, () => rail(-HALF)],
  ].sort((a, b) => Math.abs(b[0] - eye.at[2]) - Math.abs(a[0] - eye.at[2]));
  parts[0][1]();
  s(upright([WALL, -HALF], [WALL, HALF], 0, 0.95), '#23519f');
  s(upright([WALL, -HALF], [WALL, HALF], 0.95, 2), 'rgba(205,222,238,.55)', '#c6ccd2');
  for (let i = 0; i <= 3; i++) box(g, W, H, eye, [WALL - 0.04, 0, -HALF + (i * HALF * 2) / 3 - 0.03], [WALL + 0.02, 2, -HALF + (i * HALF * 2) / 3 + 0.03], ['#d5dade', '#b7bdc3', '#a3a9b0']);
  parts[1][1]();
}
