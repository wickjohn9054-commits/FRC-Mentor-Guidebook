// CANivores, history, tools, profile, documentation and settings.
import {FIRMWARE, LATEST, TUNER} from './data.js';
import {h, icon} from './dom.js';

// A recorded match, so the log pages have something real to show: a shooter spins up while the robot drives
const LOG = (() => {
  const t = [],
    s = {'Flywheel - Velocity': [], 'Flywheel - StatorCurrent': [], 'Front Left Drive - Velocity': [], 'Front Left Drive - SupplyVoltage': [], 'Pigeon 2 - Yaw': [], 'RobotMode (enum)': []};
  let v = 0,
    d = 0,
    y = 0;
  for (let i = 0; i < 1500; i++) {
    const q = i / 10,
      want = q > 20 && q < 32 ? 62 : q > 58 && q < 90 ? 62 : 0,
      kick = [62, 66, 71, 80].some((k) => q > k && q < k + 0.3) ? -9 : 0;
    v += (want - v) * 0.16 + kick * 0.4;
    const go = q > 6 && q < 135 ? Math.sin(q * 0.7) * 48 + Math.sin(q * 1.9) * 18 : 0;
    d += (go - d) * 0.3;
    y += Math.sin(q * 0.31) * (go ? 2.2 : 0);
    t.push(q);
    s['Flywheel - Velocity'].push(v);
    s['Flywheel - StatorCurrent'].push(Math.min(118, Math.abs(want - v) * 5 + (want ? 9 : 0)));
    s['Front Left Drive - Velocity'].push(d);
    s['Front Left Drive - SupplyVoltage'].push(12.7 - Math.abs(go - d) * 0.05 - Math.abs(want - v) * 0.02 - (go ? 0.5 : 0));
    s['Pigeon 2 - Yaw'].push(y);
    s['RobotMode (enum)'].push(q < 3 ? 0 : q < 23 ? 1 : q < 26 ? 0 : q < 140 ? 2 : 0);
  }
  return {t, s};
})();
const FILES = [
  ['TX_2026-12-20_Practice1', 'Drivetrain_2026-12-20_15-02-11.hoot', 41.2, true],
  ['TX_2026-12-20_Practice1', 'can_s2_2026-12-20_15-02-11.hoot', 12.6, false],
  ['TX_2026-12-21_Match4', 'Drivetrain_2026-12-21_11-40-52.hoot', 55.8, true],
  ['TX_2026-12-21_Match4', 'can_s2_2026-12-21_11-40-52.hoot', 16.1, false],
];
export const TUNE = [[523, 0.18], [659, 0.18], [784, 0.18], [1047, 0.34], [784, 0.18], [1047, 0.6]];

export function toolPages(T) {
  const w = T.w,
    fresh = () => ({tool: 'extract', tab: 'usage', got: new Set(), del: false, sel: null, queue: [], deep: false, all: true, q: '', type: 'AdvantageScope (wpilog)', comp: '3 (Medium, Medium) - Recommended', clear: true, out: 'Documents\\Logs', prog: null, chirp: '', la: {on: new Set(), loaded: false, a: 0, b: 150}, doc: 'home'});
  T.tl = () => (T.to = fresh());
  T.to ||= fresh();

  // CANivores ----------------------------------------------------------------------------------------------
  const canivores = () => {
    if (!w.online) return T.offline();
    const c = w.canivores[0];
    return h('div', {}, h('div', {c: 'dbar'}, h('h1', {}, `CANivores (${w.canivores.length})`), h('i', {c: 'sp'}), T.ic('cv-refresh', 'refresh', () => (T.toast('Refreshed.'), T.draw()), 'Refresh', 'big')), h('div', {c: 'cards'}, h('article', {c: 'card green', t: 'cv-card', onclick: () => canivore(c)}, h('header', {}, `App Vers: ${c.fw}`, h('i', {c: 'sp'}), h('button', {c: 'ic', t: 'cv-blink', 'aria-label': 'Blink CANivore', onclick: (e) => (e.stopPropagation(), (c.blinkUntil = w.t + 2.2), T.log('cv-blink'), T.view('devices'), T.o.flash?.('canivore'))}, icon('bulb', 17))), h('div', {c: 'mid'}, T.img('CANivore', 74), h('div', {}, h('b', {}, c.name), h('span', {}, `CAN Bus Load: ${c.load} %`), T.text(() => `V+ Supply: ${w.bat.toFixed(2)} V`))), h('footer', {}, 'USB', h('i', {c: 'sp'}), T.chip(c.lic ? 'pro' : 'lic', c.lic ? 'PRO' : 'LIC', (e) => (e.stopPropagation(), T.license(c)), 'cv-lic')))));
  };
  const canivore = (c) => {
    T.log('cv-open');
    T.view('devices');
    let ver = '';
    T.pop(() =>
      h(
        'div',
        {c: 'dlg wide', role: 'dialog', 'aria-label': 'CANivore'},
        h('header', {}, h('b', {}, `CANivore "${c.name}"`), T.ic('cv-x', 'x', () => T.shut(), 'Close')),
        h('div', {c: 'two'}, h('table', {c: 'st'}, [['Serial No', c.serial], ['Firmware Version', c.fw], ['Hardware Version', c.hw], ['Bootloader Version', c.boot], ['5V Supply', '5.01 V'], ['V+ Supply', w.bat.toFixed(2) + ' V'], ['CAN Bus Load', c.load + ' %']].map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))), h('div', {}, h('div', {c: 'row'}, h('span', {c: 'lb'}, 'Name:'), T.input('cv-name', c.name, () => {}, {c: 'grow', label: 'CANivore name'}), T.btn('cv-set', 'Set', () => {
          const n = T.val('cv-name').trim();
          if (!n) return;
          for (const d of w.devices) if (d.bus === c.name) d.bus = n;
          c.name = n;
          T.log('cv-name', n);
          T.toast('Name saved. Use the same name in your robot code.');
          T.draw();
        })), h('div', {c: 'row'}, T.dd('cv-crf', ver, FIRMWARE[2027].map((v) => [v, `CANivore-v${v}.crf`]), (v) => ((ver = v), T.draw()), {ph: "Select CRF or press 'Browse'.", c: 'grow'}), T.btn('cv-fw', 'Update CANivore', () => (ver ? ((c.fw = ver), T.log('cv-fw'), T.toast('CANivore firmware is ' + LATEST), T.draw()) : T.toast('Select a firmware file first.', 1)))), h('label', {c: 'row'}, 'CAN Bus Termination', h('i', {c: 'sp'}), T.toggle('cv-term', c.term, (v) => ((c.term = v), T.log('cv-term'), T.toast(v ? '120 Ω resistor on.' : '120 Ω resistor off. The bus now needs a resistor at this end.', !v), T.draw()), 'CAN bus termination')), h('label', {c: 'row'}, 'ESP32 State', h('i', {c: 'sp'}), T.toggle('cv-esp', c.esp, (v) => ((c.esp = v), T.draw()), 'ESP32 state')), T.btn('cv-blink2', 'Blink', () => ((c.blinkUntil = w.t + 2.2), T.log('cv-blink')), 'full'))),
        h('small', {}, 'A license on the CANivore covers every device on its bus.'),
      ),
    );
  };

  // History --------------------------------------------------------------------------------------------------
  const history = () => {
    const seen = [...T.s.seen],
      d = T.s.hist && seen.includes(T.s.hist) ? T.s.hist : null;
    return h('div', {}, h('div', {c: 'dbar'}, h('h1', {}, 'Tuner History'), h('i', {c: 'sp'}), T.ic('hist-refresh', 'refresh', () => (T.log('hist-refresh'), T.toast('Refreshed.')), 'Refresh', 'big')), h('p', {c: 'dim'}, 'Devices this computer has seen. They stay here when the robot is off, so you can license them from home.'), h('div', {c: 'hist'}, h('table', {c: 'dg'}, h('tr', {}, ['Name', 'Model', 'FirmVer', 'Serial No', 'Last Connected'].map((q) => h('th', {}, q))), seen.map((q) => h('tr', {c: q === d ? 'on' : ''}, h('td', {}, h('button', {c: 'lk', t: 'hist-' + q.key, onclick: () => ((T.s.hist = q), T.log('hist', q.key), T.draw())}, q.name)), h('td', {}, q.model), h('td', {}, q.fw), h('td', {}, q.serial.slice(0, 14) + '…'), h('td', {}, 'Today'))), seen.length ? '' : h('tr', {}, h('td', {colspan: 5}, 'Nothing yet. Connect to a robot once.'))), d ? h('div', {c: 'panel'}, T.img(d.model, 80), h('h3', {}, d.name), h('p', {}, d.model, h('br'), 'Firmware ' + d.fw), h('small', {}, d.serial), h('div', {c: 'row'}, T.chip(d.pro ? 'pro' : 'lic', d.pro ? 'PRO' : 'LIC', () => T.license(d), 'hist-lic')), w.online ? '' : h('small', {c: 'warn'}, 'Offline: the license moves to the device the next time you connect.')) : ''), h('h3', {}, 'Network History'), T.s.target ? h('div', {c: 'li'}, T.s.target) : h('small', {}, 'None'));
  };

  // Tools ----------------------------------------------------------------------------------------------------
  const tools = () => {
    const o = T.to;
    return h('div', {}, T.tabs([['chirp', 'CHRP Generator', null, 'tool-chirp'], ['extract', 'Log Extractor', null, 'tool-extract'], ['analyze', 'Log Analyzer', null, 'tool-analyze']], o.tool, (k) => ((o.tool = k), T.log('tool', k), T.draw()), 'wide'), {chirp, extract, analyze}[o.tool]());
  };
  const extract = () => {
    const o = T.to,
      f = o.sel != null ? FILES[o.sel] : null,
      dirs = [...new Set(FILES.map((q) => q[0]))];
    const down = () => {
      if (!f) return T.toast('Pick a log on the left first.', 1);
      o.got.add(o.sel);
      T.log('log-down');
      T.toast(`${f[1]} saved to ${o.out}`);
      T.draw();
    };
    const usage = h(
      'div',
      {},
      h('p', {}, 'Download Directory: ', h('b', {}, o.out)),
      f ? h('p', {}, f[1], h('br'), h('small', {}, `${f[2]} MB. ${f[3] ? 'Pro-licensed: every signal can be extracted.' : 'Not licensed: a limited set of signals.'}`)) : h('p', {c: 'dim'}, 'Pick a log on the left.'),
      h('label', {c: 'row'}, T.check('log-del', o.del, (v) => ((o.del = v), T.draw()), 'Delete after download'), 'Delete after download'),
      h('div', {c: 'row'}, T.btn('log-down', 'Download', down, 'lime'), T.btn('log-wipe', 'Delete WITHOUT Downloading', () => T.toast('Not in this practice robot. On a real one there is no undo.', 1), 'red')),
      h('h4', {}, 'Downloaded'),
      [...o.got].map((i) => h('div', {c: 'li row'}, FILES[i][1], h('i', {c: 'sp'}), T.btn('log-q' + i, o.queue.includes(i) ? 'Remove from queue' : 'Add to queue', () => ((o.queue = o.queue.includes(i) ? o.queue.filter((q) => q !== i) : [...o.queue, i]), T.log('log-queue'), T.draw()), 'sm'))),
    );
    const names = Object.keys(LOG.s).filter((k) => k.toLowerCase().includes(o.q.toLowerCase()));
    const convert = h(
      'div',
      {},
      h('div', {c: 'row'}, h('b', {}, `Queue: ${o.queue.length} log${o.queue.length === 1 ? '' : 's'}`), h('i', {c: 'sp'}), T.btn('log-qclear', 'Remove all', () => ((o.queue = []), T.draw()), 'sm')),
      o.queue.map((i) => h('div', {c: 'li'}, FILES[i][1])),
      h('div', {c: 'row'}, T.btn('log-deep', 'Deep Scan', () => ((o.deep = true), T.log('log-deep'), T.toast('Deep scan reads the whole log to list free signals in unlicensed files.')), 'sm'), T.input('log-search', o.q, (v) => ((o.q = v), T.draw(), T.focus('log-search')), {now: 1, ph: 'Search signals or regex', w: 190, label: 'Search signals'}), h('label', {c: 'row'}, T.check('log-all', o.all, (v) => ((o.all = v), T.draw()), 'Select all'), 'Select all')),
      h('div', {c: 'names scroll'}, names.map((k) => h('div', {}, (o.all ? '☑ ' : '☐ ') + k))),
      h('div', {c: 'fl'}, h('label', {}, 'Output Directory'), h('span', {c: 'grow'}, o.out)),
      h('div', {c: 'fl'}, h('label', {}, 'Output Type'), T.dd('log-type', o.type, ['Foxglove (mcap)', 'AdvantageScope (wpilog)'], (v) => ((o.type = v), T.log('log-type', v), T.draw()), {w: 220})),
      h('div', {c: 'fl'}, h('label', {}, 'Compression'), T.dd('log-comp', o.comp, ['1 (Fastest, Largest)', '3 (Medium, Medium) - Recommended', '9 (Slowest, Smallest)'], (v) => ((o.comp = v), T.draw()), {w: 280})),
      h('label', {c: 'row'}, T.check('log-clear', o.clear, (v) => ((o.clear = v), T.draw()), 'Clear queue after conversion'), 'Clear queue after conversion'),
      T.btn('log-convert', 'Convert', () => {
        if (!o.queue.length) return T.toast('The queue is empty. Add a downloaded log in the Usage tab.', 1);
        const t0 = w.t;
        o.prog = () => Math.min(1, (w.t - t0) / 1.6);
        T.later(1.6, () => {
          o.prog = null;
          if (o.clear) o.queue = [];
          T.log('log-convert', o.type);
          T.toast(`Converted to ${/mcap/.test(o.type) ? '.mcap' : '.wpilog'} in ${o.out}`);
          T.draw();
        });
        T.draw();
      }, 'lime'),
      o.prog ? T.meter(() => o.prog?.() ?? 1) : '',
      h('p', {}, h('small', {}, 'Owlet Version: 27.0.0')),
    );
    return h('div', {c: 'ext'}, h('div', {c: 'panel'}, h('h3', {}, 'Robot logs'), !w.online ? h('p', {c: 'dim'}, 'Connect to a robot to list its logs.') : dirs.map((d) => h('div', {}, h('div', {c: 'dim row'}, icon('open', 14), d), FILES.map((q, i) => (q[0] === d ? h('button', {c: 'cg' + (o.sel === i ? ' on' : ''), t: 'log-' + i, onclick: () => ((o.sel = i), T.log('log-sel'), T.draw())}, icon('file', 13), ' ', q[1]) : ''))))), h('div', {c: 'panel'}, T.tabs([['usage', 'Usage', null, 'ext-usage'], ['convert', 'Convert', null, 'ext-convert']], o.tab, (k) => ((o.tab = k), T.draw())), o.tab === 'usage' ? usage : convert));
  };
  const COLS = ['#d147a3', '#f2a33a', '#4a9cf5', '#97d700', '#3ad6c5', '#a78bfa'];
  const analyze = () => {
    const l = T.to.la,
      cv = h('canvas', {t: 'la-plot', c: 'plotcv', 'aria-label': 'Log plot'}),
      names = Object.keys(LOG.s);
    let hover = null;
    cv.onpointermove = (e) => (hover = [e.offsetX, e.offsetY]);
    cv.onpointerleave = () => (hover = null);
    cv.onwheel = (e) => {
      e.preventDefault();
      const f = Math.max(0, Math.min(1, (e.offsetX - 12) / (cv.offsetWidth - 24))),
        c = l.a + (l.b - l.a) * f,
        k = Math.exp(Math.sign(e.deltaY) * 0.16);
      l.a = Math.max(0, c - (c - l.a) * k);
      l.b = Math.min(150, c + (l.b - c) * k);
      T.log('la-zoom');
    };
    T.live.push(() => {
      if (!cv.isConnected || !cv.offsetWidth) return;
      const W = cv.offsetWidth,
        H = cv.offsetHeight;
      if (cv.width !== W * 2 || cv.height !== H * 2) ((cv.width = W * 2), (cv.height = H * 2));
      const g = cv.getContext('2d');
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.fillStyle = '#1b1a1f';
      g.fillRect(0, 0, W, H);
      const X = (t) => 12 + ((t - l.a) / (l.b - l.a)) * (W - 24),
        on = names.filter((k) => l.on.has(k));
      g.font = '11px "Open Sans","Segoe UI",sans-serif';
      g.textAlign = 'center';
      const st = [1, 2, 5, 10, 20, 30].find((q) => (l.b - l.a) / q < 11) || 60;
      for (let t = Math.ceil(l.a / st) * st; t <= l.b; t += st) {
        g.strokeStyle = '#3c3b43';
        g.beginPath();
        g.moveTo(X(t), 0);
        g.lineTo(X(t), H - 20);
        g.stroke();
        g.fillStyle = '#d6d6da';
        g.fillText(t + ' s', X(t), H - 6);
      }
      on.forEach((k, n) => {
        const v = LOG.s[k],
          lo = Math.min(...v),
          hi = Math.max(...v) + 1e-6,
          h0 = (H - 26) / on.length,
          Y = (q) => 6 + n * h0 + (h0 - 12) * (1 - (q - lo) / (hi - lo));
        g.strokeStyle = COLS[names.indexOf(k) % 6];
        g.lineWidth = 1.5;
        g.beginPath();
        LOG.t.forEach((t, i) => t >= l.a - 0.2 && t <= l.b + 0.2 && g.lineTo(X(t), Y(v[i])));
        g.stroke();
        g.textAlign = 'left';
        g.fillStyle = COLS[names.indexOf(k) % 6];
        g.fillText(k, 16, 18 + n * h0);
        if (hover) {
          const i = Math.max(0, Math.min(1499, Math.round((l.a + ((hover[0] - 12) / (W - 24)) * (l.b - l.a)) * 10)));
          g.fillStyle = '#fff';
          g.fillText(k.startsWith('RobotMode') ? ['Disabled', 'Autonomous', 'Teleop'][v[i]] : v[i].toFixed(2), Math.min(W - 80, hover[0] + 8), Y(v[i]) - 5);
        }
      });
      if (!on.length) {
        g.fillStyle = '#8b8a92';
        g.fillText(l.loaded ? 'Tick a signal on the left.' : 'Import a hoot log to start.', W / 2, H / 2);
      }
    });
    return h('div', {c: 'la'}, h('div', {c: 'row'}, T.btn('la-import', 'Import Hoot', () => ((l.loaded = true), T.log('la-import'), T.toast('Loaded a sample match log.'), T.draw()), 'lime'), T.btn('la-reset', 'Reset', () => ((T.to.la = fresh().la), T.draw())), T.btn('la-export', 'Export', () => (l.on.size ? (T.log('la-export'), T.toast('Selected signals exported.')) : T.toast('Tick a signal first.', 1))), T.btn('la-zoom', 'Reset Zoom', () => (([l.a, l.b] = [0, 150]), T.log('la-unzoom'))), h('small', {c: 'dim'}, 'Scroll over the plot to zoom.')), h('div', {c: 'lap'}, h('div', {c: 'panel scroll'}, l.loaded ? names.map((k) => h('label', {c: 'row li'}, T.check('la-' + k, l.on.has(k), (v) => (v ? l.on.add(k) : l.on.delete(k), T.log('la-sig'), T.draw()), k), k)) : h('small', {}, 'No log loaded.')), cv));
  };
  const chirp = () => {
    const o = T.to;
    return h('div', {c: 'panel chirp'}, h('h2', {}, 'Music Chirp Generator'), h('p', {}, 'Turns a MIDI file into a .chrp file. A Kraken can play it by shaking its windings, with Orchestra in robot code.'), h('div', {c: 'row'}, T.btn('ch-import', 'Import MIDI', () => ((o.chirp = 'Robot_Jingle.mid'), T.log('ch-import'), T.draw()), 'lime'), o.chirp), o.chirp ? [h('div', {c: 'roll'}, TUNE.map(([f, s], i) => h('i', {style: {left: TUNE.slice(0, i).reduce((a, q) => a + q[1], 0) * 55 + '%', width: s * 52 + '%', bottom: ((f - 500) / 560) * 80 + 6 + '%'}}))), h('div', {c: 'row'}, T.btn('ch-play', 'Play it on the flywheel motor', () => ((T.tune = w.t), T.log('ch-play'), T.view('bench'), T.o.tune?.(TUNE))), T.btn('ch-save', 'Save .chrp', () => (T.log('ch-save'), T.toast('Saved. Put it in src/main/deploy.'))))] : '');
  };

  // Profile, docs, settings -----------------------------------------------------------------------------------
  const profile = () => {
    const s = T.s,
      li = s.license;
    return h('div', {c: 'prof'}, h('div', {c: 'panel row'}, icon('profile', 40), h('div', {}, h('b', {}, s.user ? 'Logged in as ' + s.user : 'Logged out'), h('br'), h('small', {}, 'Use your CTR Electronics store account.')), h('i', {c: 'sp'}), T.btn('pf-log', s.user ? 'Log out' : 'Log in', () => ((s.user = s.user ? '' : 'Mentor'), T.log('pf-log'), T.draw()))), s.user ? [h('div', {c: 'panel'}, h('h3', {}, 'Activation: Team Licensing'), li.team ? h('p', {c: 'good'}, `Season Pass 2027 is assigned to team ${li.team}.`) : [h('p', {}, 'A Season Pass turns into 100 seats for one team. Assigning it is permanent.'), h('div', {c: 'row'}, 'Team number to be assigned', T.input('pf-team', li.want || '', (v) => (li.want = v), {num: 1, w: 90, now: 1, label: 'Team number'}), T.btn('pf-go', 'Assign Team', () => (li.want ? ((li.team = li.want), T.log('pf-team', li.team), T.draw()) : T.toast('Type the team number.', 1)), 'lime'))]), h('div', {c: 'panel'}, h('h3', {}, 'Seat Information'), h('p', {}, `Available Seats: ${li.seats}   Activated Licenses: ${li.log.length}`), h('table', {c: 'dg'}, h('tr', {}, ['Year', 'Description', 'Assigned Team'].map((q) => h('th', {}, q))), h('tr', {}, h('td', {}, 2027), h('td', {}, 'FRC Season Pass'), h('td', {}, li.team || 'Not assigned'))), li.log.map((n) => h('div', {c: 'li'}, n)))] : '');
  };
  const DOC = {home: ['Phoenix 6 Documentation', 'Guides for the API, Tuner X and every device. The page you need most: Closed Loop Control.'], tuner: ['Phoenix Tuner', 'Every page of this app, with pictures.'], led: ['Status Light Reference', 'What each blink pattern means on each device.'], cli: ['Command line', 'Owlet converts hoot logs. Caniv sets up CANivores on Linux.']};
  const docs = () => h('div', {c: 'docp'}, h('div', {c: 'panel'}, Object.entries(DOC).map(([k, v]) => h('button', {c: 'cg' + (T.to.doc === k ? ' on' : ''), t: 'doc-' + k, onclick: () => ((T.to.doc = k), T.log('doc', k), T.draw())}, v[0]))), h('div', {c: 'panel'}, h('h2', {}, DOC[T.to.doc][0]), h('p', {}, DOC[T.to.doc][1]), h('a', {href: 'https://v6.docs.ctr-electronics.com/en/latest/', target: '_blank', rel: 'noopener'}, 'Open the real documentation')));
  const settings = () => {
    const p = T.s.opt,
      sec = (n, ...k) => h('div', {c: 'panel'}, h('h3', {}, n), ...k),
      tog = (k, l) => h('label', {c: 'row'}, l, h('i', {c: 'sp'}), T.toggle('set-' + k, p[k], (v) => ((p[k] = v), T.log('set-' + k), T.draw()), l));
    return h('div', {c: 'setp'}, h('div', {c: 'row'}, T.btn('set-diag', 'Diagnostic Log', () => (T.log('set-diag'), T.toast('Opens the log that CTRE support asks for.'))), T.btn('set-bare', 'What if Tuner will not open?', () => bare())), sec('App Settings', h('div', {c: 'fl'}, h('label', {}, 'Theme'), T.dd('set-theme', p.theme, ['Dark', 'Light', 'System'], (v) => ((p.theme = v), T.log('theme', v), T.root.classList.toggle('light', v === 'Light'), T.draw()), {w: 120}))), sec('Connection and Polling', tog('poll', 'Poll devices in the background'), h('div', {c: 'fl'}, h('label', {}, 'Diagnostics port'), T.input('set-port', p.port, (v) => ((p.port = v), T.log('port', v), T.draw()), {num: 1, w: 90, label: 'Port'})), h('small', {}, 'The default port is 1250.')), sec('FRC Advanced', tog('motioncore', 'Scan for Motioncore')), sec('Non-FRC Advanced', tog('net', 'Allow non-FRC targets')), sec('SSH Configuration', h('div', {c: 'fl'}, h('label', {}, 'Username'), T.input('ssh-u', p.ssh[0], (v) => ((p.ssh[0] = v), T.draw()), {w: 150, label: 'SSH username'})), h('div', {c: 'fl'}, h('label', {}, 'Password'), h('span', {c: 'in', style: {width: '150px'}}, 'systemcore')), h('small', {}, 'The factory login of a Systemcore. The password box is shown filled in here.'), T.btn('ssh-def', 'Default', () => ((p.ssh = ['systemcore', 'systemcore']), T.log('ssh-def'), T.toast('SSH login set back to the Systemcore default.'), T.draw()))), sec('Licensing and Firmware', T.btn('set-cache', 'Clear firmware cache', () => (T.log('set-cache'), T.toast('Firmware will download again next time.')))), sec('Pigeon 2 Workaround', h('small', {}, 'For early Pigeon 2 units only.')), h('small', {}, 'Phoenix Tuner X ' + TUNER));
  };
  // Tuner X Bare Essentials: a plain page served by the diagnostics program
  const bare = () => {
    T.log('bare');
    T.pop(() => h('div', {c: 'dlg wide web', role: 'dialog', 'aria-label': 'Bare Essentials'}, h('header', {}, h('span', {c: 'url'}, `http://${w.net.target || 'robot.local'}:1250/tuner`), T.ic('bare-x', 'x', () => T.shut(), 'Close')), h('h2', {}, 'Phoenix Tuner Bare Essentials'), h('p', {}, 'Any web browser on the robot network can open this page while diagnostics runs. It lists devices, blinks them, sets ID and name, runs a self test and updates firmware.'), w.online ? h('table', {c: 'dg'}, h('tr', {}, ['Name', 'Model', 'ID', 'CAN Bus', 'Firmware', ''].map((q) => h('th', {}, q))), w.devices.slice(0, 8).map((d) => h('tr', {}, h('td', {}, d.name), h('td', {}, d.model), h('td', {}, d.id), h('td', {}, d.bus), h('td', {}, d.fw), h('td', {}, T.btn('bare-' + d.key, 'Blink', () => T.blink(d), 'sm'))))) : h('p', {c: 'warn'}, 'Not reachable: diagnostics is not running.')));
  };
  return {canivores, history, tools, profile, docs, settings};
}
