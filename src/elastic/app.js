// The walkthrough page: a robot in 3D, a Driver Station, the guide, and a practice laptop that runs the real Elastic.
import {App, sleep} from './drive.js';
import {h, java} from './dom.js';
import {Host} from './host.js';
import {CHAPTERS} from './lessons.js';
import {Robot, TEAM} from './robot.js';
import {css} from './style.js';

const KEY = 'elastic-walkthrough';
const TASK = 38;
const POINTER = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2v21l5.4-5 3.4 8.2 4-1.7-3.4-8H20z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const read = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k)) || {};
  } catch {
    return {};
  }
};

export function mount(el, {base = '/', Stage = null, load = null} = {}) {
  const store = read(KEY);
  const robot = new Robot(),
    host = new Host(robot, {base});
  const G = {ch: 0, st: 0, done: new Set(store.done || []), token: 0, ok: false, k: 0, auto: false, free: false, busy: false};
  let app = null,
    stage = null,
    S = null, // Elastic's own state, refreshed several times a second
    ev = {}; // what happened since this step began
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Page ----------------------------------------------------------------------------------------------------
  const glb = h('div', {c: 'glb'}),
    views = h('div', {c: 'views'}),
    hands = h('div', {c: 'hands'}),
    bar = h('i'),
    loading = h('div', {c: 'loading'}, h('b', {}, 'Building the robot…'), h('div', {c: 'prog'}, bar)),
    scene = h('div', {c: 'scene'}, glb, views, hands, loading),
    ds = h('div', {c: 'ds'}),
    guide = h('section', {c: 'guide', 'aria-label': 'Guide', 'aria-live': 'polite'}),
    frameBox = h('div', {c: 'app'}),
    veil = h('div', {c: 'veil'}, 'Starting Elastic…'),
    dock = h('div', {c: 'dock'}),
    task = h('div', {c: 'task'}),
    lap = h('div', {c: 'lap'}, frameBox, dock, task),
    right = h('div', {c: 'right'}, lap),
    ring = h('div', {c: 'ring'}, h('b')),
    cur = h('div', {c: 'cur', html: POINTER}),
    root = h('div', {c: 'exa'}, h('style', {}, css), h('div', {c: 'left'}, scene, ds, guide), right, ring, cur);
  el.append(root);

  // The laptop ----------------------------------------------------------------------------------------------
  const lapState = {w: 1030, h: 900, scale: 1, max: true, mini: false, open: true, docked: false, sheet: null};
  const dockH = () => (lapState.docked ? 190 : 0);
  function size() {
    const box = right.getBoundingClientRect(),
      narrow = innerWidth <= 1080,
      W = Math.max(200, box.width - (narrow ? 10 : 20)),
      H = narrow ? 0 : Math.max(200, box.height - 20);
    lapState.scale = narrow ? Math.max(0.5, W / lapState.w) : Math.min(1.25, W / lapState.w, H / 730);
    lapState.w = narrow ? 1030 : Math.max(1030, Math.round(W / lapState.scale));
    lapState.h = narrow ? 800 : Math.round(H / lapState.scale);
    lap.style.width = lapState.w + 'px';
    lap.style.height = lapState.h + 'px';
    lap.style.transform = `scale(${lapState.scale})`;
    right.style.height = narrow ? lapState.h * lapState.scale + 12 + 'px' : '';
    place();
  }
  function place() {
    const l = lapState,
      full = l.max || l.docked,
      H = l.h - TASK - (l.snapped ? dockH() : 0);
    Object.assign(frameBox.style, full ? {left: 0, top: 0, width: l.w + 'px', height: H + 'px'} : {left: '46px', top: '34px', width: l.w - 92 + 'px', height: Math.min(l.h - TASK - 60, 700) + 'px'});
    frameBox.classList.toggle('small', !full);
    frameBox.classList.toggle('gone', l.mini || !l.open);
    Object.assign(dock.style, {display: l.docked ? '' : 'none', height: '190px', bottom: TASK + 'px'});
    robot.dock = dockH();
    if (app) win().dispatchEvent(new (win().Event)('resize'));
    drawTask();
  }
  const ro = new ResizeObserver(size);
  ro.observe(right);
  const win = () => frame?.contentWindow;
  let frame = null;

  function drawTask() {
    const l = lapState;
    task.replaceChildren(
      h('button', {t: 'open-elastic', c: l.open && !l.mini ? 'on' : '', title: 'Elastic', onclick: () => (l.open ? ((l.mini = !l.mini), place()) : boot({keep: true}))}, 'Elastic'),
      h('button', {t: 'dock', c: l.docked ? 'on' : '', title: 'Dock the Driver Station to the bottom of the screen', onclick: () => setDock(!l.docked)}, l.docked ? 'Undock Driver Station' : 'Dock Driver Station'),
      h('button', {t: 'sim', c: robot.simOn ? 'on' : '', title: 'Run the robot code on this laptop instead of on the robot', onclick: () => setSim(!robot.simOn)}, h('i', {c: 'dot'}), 'Robot simulation'),
      h('span', {c: 'sp'}),
      h('button', {t: 'power', c: robot.power ? 'on' : '', title: 'The robot’s main breaker', onclick: () => setPower(!robot.power)}, h('i', {c: 'dot'}), robot.power ? 'Robot is on' : 'Robot is off'),
    );
  }
  function setDock(on) {
    lapState.docked = on;
    if (!on) lapState.snapped = false;
    ev.dock = on;
    place();
    host.refresh();
  }
  function setSim(on) {
    robot.simOn = on;
    ev.sim = on;
    robot.boot();
    host.refresh();
    drawTask();
  }
  function setPower(on) {
    robot.power = on;
    ev.power = on;
    if (!on) robot.enable(false);
    else robot.boot();
    host.refresh();
    drawTask();
  }
  // Elastic asking its window to move
  host.win = (what) => {
    const l = lapState;
    ev['win-' + what] = true;
    if (what === 'maximize') l.max = true;
    if (what === 'unmaximize') l.max = false;
    if (what === 'minimize') l.mini = true;
    if (what === 'dock') l.snapped = true;
    if (what === 'undock') l.snapped = false;
    if (what === 'close') {
      l.open = false;
      shut();
      lap.append((l.gone = h('div', {c: 'closed'}, 'Elastic is closed.', h('button', {c: 'gbn go', t: 'reopen', onclick: () => boot({keep: true})}, 'Open Elastic again'))));
    }
    place();
  };
  host.openAssets = () => {
    ev.assets = true;
    sheet(
      'assets',
      h('div', {c: 'in'}, h('p', {}, 'On your computer this opens Elastic’s assets folder, where extra field pictures live. The practice laptop has these:'), ['fields', 'logos'].map((n) => h('div', {c: 'file'}, n))),
      [h('button', {t: 'sheet-ok', c: 'go', onclick: () => unsheet()}, 'Close')],
    );
  };
  // Open and Save windows of the practice laptop
  function sheet(title, body, buttons) {
    lapState.sheet?.remove();
    lap.append((lapState.sheet = h('div', {c: 'osw', role: 'dialog', 'aria-label': title}, h('h4', {}, title), body, h('footer', {}, buttons))));
  }
  function unsheet() {
    lapState.sheet?.remove();
    lapState.sheet = null;
  }
  host.askSave = (name) =>
    new (win().Promise)((ok) => {
      const box = h('input', {type: 'text', value: name, t: 'file-name', 'aria-label': 'File name'}),
        end = (v) => (unsheet(), ok(v));
      sheet('Save As', h('div', {c: 'in'}, h('div', {}, 'Documents'), Object.keys(host.files).map((n) => h('button', {c: 'file', onclick: () => (box.value = n)}, n)), h('label', {}, 'File name', box)), [
        h('i', {c: 'sp'}),
        h('button', {t: 'file-cancel', onclick: () => end(null)}, 'Cancel'),
        h('button', {t: 'file-save', c: 'go', onclick: () => end('C:\\Users\\Driver\\Documents\\' + (box.value || name))}, 'Save'),
      ]);
    });
  host.saveFile = (path, text) => {
    const name = path.split('\\').pop();
    host.files[name] = text;
    ev.saved = name;
  };
  host.askOpen = () =>
    new (win().Promise)((ok) => {
      const end = (v) => (unsheet(), ok(v));
      const mine = h('input', {type: 'file', accept: '.json', hidden: true, onchange: async (e) => end(await e.target.files[0].text())});
      sheet(
        'Open',
        h('div', {c: 'in'}, h('div', {}, 'Documents'), Object.keys(host.files).length ? Object.keys(host.files).map((n) => h('button', {c: 'file', t: 'file-' + n, onclick: () => ((ev.opened = n), end(host.files[n]))}, n, h('small', {}, Math.ceil(host.files[n].length / 1024) + ' KB'))) : h('p', {}, 'No layouts saved yet.')),
        [
          h('button', {c: 'lnk', onclick: () => mine.click()}, 'Use a layout from my own computer'),
          mine,
          h('i', {c: 'sp'}),
          h('button', {t: 'file-cancel', onclick: () => end(null)}, 'Cancel'),
        ],
      );
    });
  function takeHome() {
    const text = JSON.stringify(S?.layout || {}, null, 2),
      a = h('a', {href: URL.createObjectURL(new Blob([text], {type: 'application/json'})), download: 'elastic-layout.json'});
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // Starting Elastic ----------------------------------------------------------------------------------------
  function shut() {
    app = null;
    S = null;
    host.close();
    host.streams?.forEach((f) => f());
    frame?.remove();
    frame = null;
  }
  // prefs: what Elastic has stored. layout: tabs to begin with. keep: whatever it stored last time
  async function boot({prefs = {}, layout = null, keep = false, tab = 0} = {}) {
    shut();
    unsheet();
    lapState.gone?.remove();
    Object.assign(lapState, {open: true, mini: false});
    if (!keep) {
      for (const k of Object.keys(localStorage)) if (k.startsWith('flutter.')) localStorage.removeItem(k);
      const p = {ip_address: '127.0.0.1', ...prefs};
      if (layout) p.layout = JSON.stringify(layout);
      for (const [k, v] of Object.entries(p)) localStorage.setItem('flutter.' + k, JSON.stringify(v));
    }
    veil.classList.remove('off');
    const f = (frame = h('iframe', {title: 'Elastic dashboard, practice copy', src: base + 'elastic/index.html'}));
    await new Promise((ok, bad) => {
      const late = setTimeout(() => bad(new Error('Elastic did not start')), 45000);
      window.elasticBoot = (w) => {
        host.attach(w);
        // Draw at the size it is shown, so text stays sharp when the laptop is scaled
        Object.defineProperty(w, 'devicePixelRatio', {configurable: true, get: () => Math.min(3, Math.max(0.75, (window.devicePixelRatio || 1) * lapState.scale))});
      };
      host.ready = () => {
        clearTimeout(late);
        ok();
      };
      frameBox.replaceChildren(f, veil);
      place();
    }).catch((e) => {
      veil.textContent = 'Elastic could not start in this browser. It needs WebAssembly and WebGL. Reload the page to try again.';
      throw e;
    });
    if (f !== frame) return;
    app = new App(f.contentWindow);
    listen(f.contentWindow);
    if (tab) app.g.goTab(tab);
    S = app.state();
    // Let the first values arrive, so widgets are ready to be used
    if (robot.power && !keep && prefs.ip_address === '10.96.9.2') {
      for (let i = 0; i < 40 && !app.state().connected; i++) await sleep(0.05);
      await sleep(0.45);
      if (f !== frame) return;
    }
    veil.classList.add('off');
  }

  // What lessons can ask --------------------------------------------------------------------------------------
  const T = {
    robot,
    host,
    lap: lapState,
    get s() {
      return S;
    },
    get ev() {
      return ev;
    },
    get tab() {
      return S?.layout.tabs[S.tab]?.name;
    },
    tabs: () => S?.layout.tabs.map((t) => t.name) || [],
    // Widgets of the open tab, or of a named one
    all: (tab) => {
      const t = tab ? S?.layout.tabs.find((x) => x.name === tab) : S?.layout.tabs[S.tab];
      return t ? [...t.grid_layout.containers, ...t.grid_layout.layouts] : [];
    },
    w: (title, tab) => T.all(tab).find((c) => c.title === title),
    on: (topic, type) => T.all().find((c) => c.properties?.topic === topic && (!type || c.type === type)),
    pref: (k) => S?.prefs[k],
    sees: (q) => !!app?.find(q),
    where: (q) => app?.find(q)?.r,
    // What a text box holds, and whether a switch is on
    val: (label) => {
      const f = app?.find(label.replace(/[^>]*$/, (m) => ' field:' + m.trim()).trim());
      return f && (app.nodes().find((n) => n.k === 'edit' && n.i > f.i && n.r[1] >= f.r[1] - 2 && n.r[1] + n.r[3] <= f.r[1] + f.r[3] + 2)?.t ?? f.n.v);
    },
    flip: (label) => `${app?.find('toggle:' + label)?.n.v}` === 'true',
    nt: (n) => robot.nt.get(n),
    tune: robot.tune,
  };

  // Mouse and keyboard, done by the guide ---------------------------------------------------------------------
  const at = {x: 300, y: 300};
  const onPage = (t) => [...root.querySelectorAll(`[data-t="${CSS.escape(t)}"]`)].find((e) => e.getClientRects().length) || null;
  // A place in the app, in this page's own pixels
  const toRoot = (x, y) => {
    const a = frameBox.getBoundingClientRect(),
      b = root.getBoundingClientRect(),
      k = lapState.scale;
    return [a.left - b.left + x * k, a.top - b.top + y * k];
  };
  const rectOf = (f) => {
    const [x, y] = toRoot(f.r[0], f.r[1]);
    return {left: x, top: y, width: f.r[2] * lapState.scale, height: f.r[3] * lapState.scale};
  };
  async function glide(x, y, onMove, pace = 1) {
    const d = Math.hypot(x - at.x, y - at.y),
      ms = reduced ? 1 : Math.min(900, 230 + d * 0.9) * pace,
      a = {...at},
      t0 = performance.now();
    cur.classList.add('on');
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / ms),
        q = k * k * (3 - 2 * k);
      at.x = a.x + (x - a.x) * q;
      at.y = a.y + (y - a.y) * q - Math.sin(q * Math.PI) * d * 0.04;
      cur.style.transform = `translate(${at.x}px, ${at.y}px)`;
      onMove?.(q);
      if (k >= 1) return;
      await new Promise(requestAnimationFrame);
    }
  }
  const tap = async (quick, rightBtn) => {
    if (quick) return;
    cur.classList.toggle('r', !!rightBtn);
    cur.classList.add('tap');
    await sleep(0.14);
    cur.classList.remove('tap');
  };
  const toApp = async (f, quick) => {
    if (quick) return void app.pointer('move', f.x, f.y);
    const from = [...app.at],
      [x, y] = toRoot(f.x, f.y);
    await glide(x, y, (q) => app.pointer('move', from[0] + (f.x - from[0]) * q, from[1] + (f.y - from[1]) * q));
  };
  // Remember which widget is picked up, so a lesson can tell that a drag was tried
  let held = null;
  const grab = (x, y) => {
    const n = app && [...app.nodes()].reverse().find((n) => n.k === 'widget' && x >= n.r[0] && y >= n.r[1] && x <= n.r[0] + n.r[2] && y <= n.r[1] + n.r[3]);
    held = n && {t: n.t, x, y};
  };
  const letGo = (x, y) => {
    if (held && Math.hypot(x - held.x, y - held.y) > 50) (ev.dragged ||= {})[held.t] = true;
    held = null;
  };
  const press = async (f, quick, buttons = 1) => {
    await toApp(f, quick);
    await tap(quick, buttons === 2);
    app.pointer('down', f.x, f.y, buttons);
    await sleep(0.05);
    app.pointer('up', f.x, f.y, buttons);
    await sleep(quick ? 0.06 : 0.16);
    cur.classList.remove('r');
  };
  const miss = (a) => {
    (G.misses ||= []).push(`${CHAPTERS[G.ch].id} ${G.st + 1}: ${JSON.stringify(a)}`);
    return false;
  };
  const nearX = (q, f) => {
    const g = app.find(q);
    return !g || Math.abs(g.x - f.x) >= Math.abs(g.y - f.y);
  };
  const near = (q) => (Array.isArray(q) ? app.find(q) : app.wait(q, 4));
  async function act(a, quick) {
    const [k, q, v] = a;
    if (k === 'wait') {
      if (!quick) return void (await sleep(q));
      for (let t = 0; t < q; t += 0.02) robot.step(0.02);
      robot.publish();
      return void (await sleep(Math.min(q, 0.35)));
    }
    // Wait for something to happen on the robot, for at most v seconds
    if (k === 'until') {
      for (let t = 0; t < v && !q(T); t += 0.1) {
        if (quick) {
          for (let i = 0; i < 25; i++) robot.step(0.02);
          robot.publish();
          t += 0.4;
        }
        await sleep(quick ? 0.03 : 0.1);
      }
      return;
    }
    if (k === 'key') {
      const e = onPage('key-' + q);
      if (e && !quick) await toPage(e, quick);
      app.key(q);
      ev['key-' + q] = true;
      return void (await sleep(quick ? 0.12 : 0.35));
    }
    if (typeof q === 'string' && q[0] === '#') {
      const e = onPage(q.slice(1));
      if (!e) return miss(q);
      await toPage(e, quick);
      if (k === 'type') {
        e.focus();
        e.value = v;
        e.dispatchEvent(new Event('input', {bubbles: true}));
      } else e.click();
      return void (await sleep(quick ? 0.08 : 0.25));
    }
    if (!app) return miss(a);
    const f = await near(q);
    if (!f) return miss(q);
    if (k === 'click') await press(f, quick);
    else if (k === 'right') await press(f, quick, 2);
    else if (k === 'dbl') {
      await press(f, quick);
      app.pointer('down', f.x, f.y);
      app.pointer('up', f.x, f.y);
      await sleep(0.1);
    } else if (k === 'hover') {
      await toApp(f, quick);
      await sleep(quick ? 0.2 : 1.2);
    } else if (k === 'type') {
      await press(f, quick);
      const s = String(v);
      if (!quick) for (let i = 1; i <= s.length; i++) (app.g.type(s.slice(0, i)), await sleep(0.055));
      app.g.type(s);
      if (a[3] !== 'stay') app.g.submit();
      await sleep(quick ? 0.08 : 0.25);
    } else if (k === 'pick') {
      await press(f, quick);
      await sleep(0.35);
      const o = await near(v);
      if (!o) return miss(v);
      await press(o, quick);
      await sleep(quick ? 0.25 : 0.35);
    } else if (k === 'drag') {
      await toApp(f, quick);
      await tap(quick);
      cur.classList.add('tap');
      grab(f.x, f.y);
      app.pointer('down', f.x, f.y);
      await sleep(0.05);
      // A hand starts slowly. Without this a slider under the mouse would lose to the widget around it
      app.pointer('move', f.x + (nearX(v, f) ? 1.6 : 0), f.y + (nearX(v, f) ? 0 : 1.6));
      const g = Array.isArray(v) ? app.find(v) : app.find(v) || (await near(v));
      if (!g) return (app.pointer('up', f.x, f.y), miss(v));
      const go = (t) => app.pointer('move', f.x + (g.x - f.x) * t, f.y + (g.y - f.y) * t);
      if (quick) for (let i = 1; i <= 12; i++) (go(i / 12), await sleep(0.016));
      else await glide(...toRoot(g.x, g.y), go, 1.5);
      await sleep(quick ? 0.05 : 0.25);
      go(1);
      app.pointer('up', g.x, g.y);
      letGo(g.x, g.y);
      cur.classList.remove('tap');
      await sleep(quick ? 0.12 : 0.3);
    } else if (k === 'scroll') {
      await toApp(f, quick);
      for (let i = 0; i < 6; i++) (app.pointer('scroll', f.x, f.y, 0, v / 6), await sleep(0.03));
      await sleep(0.1);
    }
  }
  async function toPage(e, quick) {
    if (quick) return;
    e.scrollIntoView({block: 'nearest', inline: 'nearest'});
    await sleep(0.05);
    const r = e.getBoundingClientRect(),
      R = root.getBoundingClientRect();
    await glide(r.left - R.left + r.width / 2, r.top - R.top + r.height / 2);
    await tap();
  }
  async function perform(list, quick) {
    const tok = G.token;
    for (const a of list) {
      if (tok !== G.token) return false;
      if ((await act(a, quick)) === false) return false;
    }
    return true;
  }

  // What the learner does ---------------------------------------------------------------------------------------
  const nextAct = () => {
    const s = step();
    return s && !G.ok && !G.busy && !G.end ? s.do[G.k] : null;
  };
  const inR = (p, r, m = 8) => r && p[0] >= r[0] - m && p[1] >= r[1] - m && p[0] <= r[0] + r[2] + m && p[1] <= r[1] + r[3] + m;
  function listen(w) {
    let from = null;
    w.addEventListener(
      'pointerdown',
      (e) => {
        const p = [e.clientX, e.clientY],
          a = nextAct();
        from = null;
        grab(...p);
        if (!a || !G.aim) return;
        if (!inR(p, G.aim.r)) return;
        if (a[0] === 'drag') {
          from = a;
          G.phase = 1;
        } else if (a[0] === 'right' ? e.button === 2 : e.button === 0) from = a;
      },
      true,
    );
    w.addEventListener(
      'pointerup',
      (e) => {
        const a = nextAct();
        letGo(e.clientX, e.clientY);
        if (!a || from !== a) return void (G.phase = a?.[0] === 'pick' ? G.phase : 0);
        if (a[0] === 'drag') {
          G.phase = 0;
          const g = app.find(a[2]);
          if (inR([e.clientX, e.clientY], g?.r, 90)) G.k++;
        } else if (a[0] === 'pick') {
          if (G.phase) (G.phase = 0), G.k++;
          else G.phase = 1;
        } else if (a[0] !== 'type') G.k++;
        G.moved = performance.now();
      },
      true,
    );
  }
  root.addEventListener(
    'click',
    (e) => {
      const t = e.target.closest?.('[data-t]')?.dataset.t,
        a = nextAct();
      if (a && a[1] === '#' + t && e.isTrusted) G.k++;
    },
    true,
  );
  // The ring sits on the next thing to press. If that is not on screen, on whatever later step already is
  function aim() {
    const s = step();
    G.aim = null;
    if (!s || G.ok || G.busy || G.end || !s.do.length) return null;
    const look = (i) => {
      const a = s.do[i];
      if (!a || a[0] === 'wait' || a[0] === 'until') return null;
      if (a[0] === 'key') {
        const e = onPage('key-' + a[1]);
        return e && {e, hint: ''};
      }
      if (a[1][0] === '#' && typeof a[1] === 'string') {
        const e = onPage(a[1].slice(1));
        return e && {e, hint: a[0] === 'type' ? 'Type ' + a[2] : ''};
      }
      if (!app || lapState.mini) return null;
      const second = (a[0] === 'drag' || a[0] === 'pick') && G.phase && i === G.k,
        q = second ? a[2] : a[1],
        f = a[0] === 'drag' && second ? app.find(q) : app.ready(q);
      if (!f) {
        const t = i === G.k && !second && app.tree(q);
        return t ? {f: t, hint: 'Scroll to find ' + q.split('/').pop()} : null;
      }
      if (a[0] === 'type') {
        const n = f.n && app.nodes().find((x) => x.k === 'edit' && x.i > f.i && x.r[1] >= f.r[1] - 2 && x.r[1] + x.r[3] <= f.r[1] + f.r[3] + 2 && x.r[0] >= f.r[0] - 2);
        if (n && n.t === String(a[2]) && !n.on) return 'done';
      }
      return {f, hint: {right: 'Right-click', drag: second ? 'Drop here' : 'Drag this', dbl: 'Double-click', type: 'Type ' + a[2] + ', then Enter', hover: 'Point here', scroll: 'Scroll here'}[a[0]] || ''};
    };
    while (/^(wait|until)$/.test(s.do[G.k]?.[0])) G.k++;
    let r = look(G.k);
    if (r === 'done') {
      G.k++;
      G.phase = 0;
      return aim();
    }
    if (r) G.lost = 0;
    else if (G.k < s.do.length || !G.ok) {
      const now = performance.now();
      G.lost ||= now;
      if (now - G.lost > (G.k >= s.do.length ? 2500 : 700)) {
        const order = [...s.do.keys()].slice(G.k + 1).concat([...s.do.keys()].slice(0, G.k + 1));
        for (const i of order) {
          const x = look(i);
          if (x && x !== 'done') {
            G.k = i;
            G.phase = 0;
            G.lost = 0;
            r = x;
            break;
          }
        }
      }
    }
    G.aim = r?.f || null;
    return r;
  }
  function drawRing() {
    const a = aim();
    if (!a) return void (ring.className = 'ring');
    let r;
    if (a.e) {
      const b = a.e.getBoundingClientRect(),
        R = root.getBoundingClientRect();
      r = {left: b.left - R.left, top: b.top - R.top, width: b.width, height: b.height};
    } else r = rectOf(a.f);
    const p = 4;
    ring.className = 'ring on' + (r.top + r.height + 40 > root.clientHeight ? ' top' : '');
    if (ring.firstChild.textContent !== a.hint) ring.firstChild.textContent = a.hint;
    Object.assign(ring.style, {left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + p * 2 + 'px', height: r.height + p * 2 + 'px'});
  }

  // Guide -----------------------------------------------------------------------------------------------------
  const chapter = () => CHAPTERS[G.ch],
    step = () => (G.free ? null : chapter().steps[G.st]);
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ch: G.ch, st: G.st, done: [...G.done]}));
    } catch {}
  };
  const start = async (c) => {
    robot.reset({...c.robot});
    T.tune = robot.tune;
    Object.assign(lapState, {docked: false, snapped: false, max: true});
    host.files = Object.fromEntries(Object.entries(c.files || {}).map(([k, v]) => [k, JSON.stringify(v, null, 2)]));
    host.latest = c.latest || null;
    if (c.enable) (robot.mode = c.enable), robot.enable(true);
    for (let t = 0; t < 3; t += 0.02) robot.step(0.02);
    setView(c.view || 'field');
    await boot({prefs: c.prefs, layout: c.layout, tab: c.tab});
    c.after?.(T);
  };
  async function open(ch, st = 0) {
    const tok = ++G.token;
    Object.assign(G, {ch, busy: true, end: false, st});
    cur.classList.remove('on');
    drawGuide();
    try {
      await start(chapter());
    } catch (e) {
      console.error(e);
      return;
    }
    if (tok !== G.token) return;
    // Earlier steps are done out of sight, so everything is as it would be
    if (st) {
      veil.textContent = 'Getting to that step…';
      veil.classList.remove('off');
      for (let i = 0; i < st; i++) {
        ev = {};
        G.st = i;
        await perform(step().do, true);
        if (tok !== G.token) return;
      }
      veil.classList.add('off');
      setTimeout(() => (veil.textContent = 'Starting Elastic…'), 300);
    }
    G.busy = false;
    enter(st);
  }
  function enter(i) {
    Object.assign(G, {st: i, ok: false, k: 0, phase: 0, lost: 0});
    ev = {};
    const s = step();
    if (s?.view) setView(s.view);
    s?.begin?.(T);
    drawGuide();
    save();
  }
  function next() {
    const c = chapter();
    if (G.st < c.steps.length - 1) return enter(G.st + 1);
    G.done.add(c.id);
    G.end = true;
    G.auto = false;
    save();
    drawGuide();
  }
  const btn = (t, l, f, cl = '') => h('button', {c: 'gbn ' + cl, t, onclick: f}, l);
  function drawGuide() {
    const c = chapter(),
      s = step();
    const sel = h(
      'select',
      {t: 'g-chapter', 'aria-label': 'Chapter', onchange: (e) => ((G.auto = false), e.target.value === 'free' ? freePlay() : ((G.free = false), open(+e.target.value)))},
      CHAPTERS.map((q, i) => h('option', {value: i, selected: !G.free && i === G.ch}, `${G.done.has(q.id) ? '✓ ' : ''}${i + 1}. ${q.name}`)),
      h('option', {value: 'free', selected: G.free}, 'Free play: use everything'),
    );
    const head = h('header', {}, sel, s && !G.end ? h('span', {}, `Step ${G.st + 1} of ${c.steps.length}`, G.ok ? h('b', {c: 'okc'}, '  ✓ Done') : '') : '');
    if (G.free)
      return guide.replaceChildren(
        head,
        h('div', {c: 'say'}, h('p', {}, 'Everything works here. Build the dashboard you want, then take the layout file home and open it in the real Elastic with <b>File, Open Layout</b>.'.replace(/<\/?b>/g, '')), h('p', {c: 'why'}, 'The topic names in it belong to this practice robot. Change them to your own robot’s names in Edit Properties.')),
        h('footer', {}, btn('fp-home', 'Download my layout', takeHome, 'go'), btn('fp-reset', 'Start again', () => freePlay())),
      );
    if (G.end)
      return guide.replaceChildren(
        head,
        h('div', {c: 'say'}, h('p', {}, h('b', {c: 'okc'}, '✓ Chapter finished. '), G.ch + 1 < CHAPTERS.length ? `Next: ${CHAPTERS[G.ch + 1].name}. ${CHAPTERS[G.ch + 1].goal}` : 'That was the last chapter. Try free play and build your own dashboard.')),
        h(
          'footer',
          {},
          btn('g-again', 'Do it again', () => open(G.ch)),
          h('i', {c: 'sp'}),
          G.ch + 1 < CHAPTERS.length ? btn('g-nextch', 'Next chapter', () => open(G.ch + 1), 'go') : btn('g-free', 'Free play', () => freePlay(), 'go'),
        ),
      );
    const keys = s.do.filter((a) => a[0] === 'key').map((a) => a[1]);
    guide.replaceChildren(
      head,
      h('div', {c: 'bar'}, h('i', {style: {width: ((G.st + (G.ok ? 1 : 0)) / c.steps.length) * 100 + '%'}})),
      h(
        'div',
        {c: 'say'},
        G.st === 0 && !G.ok ? h('small', {c: 'goal'}, c.goal) : '',
        h('p', {html: s.say}),
        keys.length
          ? h('div', {}, [...new Set(keys)].map((q) => h('button', {c: 'kb', t: 'key-' + q, title: 'Press these keys for me', onclick: () => ((ev['key-' + q] = true), app?.key(q), nextAct()?.[1] === q && G.k++)}, q.split('+').map((x) => h('kbd', {}, {Control: 'Ctrl', ArrowLeft: '←', ArrowRight: '→'}[x] || (x.length === 1 ? x.toUpperCase() : x))))))
          : '',
        s.run ? h('div', {c: 'runs'}, Object.entries(s.run).map(([q, d]) => h('button', {c: 'gbn', t: 'run-' + q, onclick: () => (d.tab ? robot.selectTab(d.tab) : robot.notify(d))}, '▶ ' + (d.tab ? `selectTab("${d.tab}")` : `${d.level}: ${d.title}`)))) : '',
        s.code ? h('pre', {html: java(s.code)}) : '',
        s.why ? h('p', {c: 'why', html: s.why}) : '',
      ),
      h(
        'footer',
        {},
        btn('g-back', 'Back', () => (G.st ? open(G.ch, G.st - 1) : 0), G.st && !G.busy ? '' : 'off'),
        s.do.length && !G.ok ? btn('g-show', G.busy ? 'Showing…' : 'Show me', () => show(), G.busy ? 'off' : '') : '',
        btn('g-auto', G.auto ? 'Stop playing' : 'Play it all', () => ((G.auto = !G.auto), drawGuide(), G.auto && runAuto()), G.auto ? 'on' : ''),
        h('i', {c: 'sp'}),
        btn('g-next', s.done && !G.ok ? 'Skip' : 'Next', () => (s.done && !G.ok ? skip() : next()), (!s.done || G.ok ? 'go' : '') + (G.busy ? ' off' : '')),
      ),
    );
  }
  async function skip() {
    if (G.busy) return;
    const tok = G.token;
    G.busy = true;
    drawGuide();
    await perform(step().do.slice(0), true);
    if (tok !== G.token) return;
    G.busy = false;
    next();
  }
  async function show() {
    if (G.busy) return;
    G.busy = true;
    drawGuide();
    const tok = G.token,
      from = G.k && step().do[G.k] ? G.k : 0;
    await perform(step().do.slice(from));
    if (tok !== G.token) return;
    await sleep(0.35);
    G.busy = false;
    cur.classList.remove('on');
    refresh();
    check();
    if (!G.ok) drawGuide();
  }
  async function runAuto() {
    const tok = G.token;
    while (G.auto && tok === G.token && !G.end) {
      const s = step();
      if (s.do.length && !G.ok) {
        await sleep(Math.min(5.2, 0.9 + s.say.length * 0.017));
        if (!G.auto || tok !== G.token) return;
        await show();
        await sleep(1.4);
      } else await sleep(1.6 + s.say.length * 0.026);
      if (!G.auto || tok !== G.token) return;
      next();
    }
  }
  function check() {
    const s = step();
    if (!s?.done || G.ok || G.end || !S) return;
    let ok = false;
    try {
      s.watch?.(T);
      ok = !!s.done(T);
    } catch {}
    if (!ok) return;
    G.ok = true;
    drawGuide();
  }
  async function freePlay() {
    const last = CHAPTERS[CHAPTERS.length - 1];
    Object.assign(G, {free: true, auto: false, end: false});
    G.token++;
    drawGuide();
    await start({...last.free, view: 'field'});
    drawGuide();
  }

  // Driver Station ------------------------------------------------------------------------------------------------
  const DS = {
    enable: () => robot.enable(true),
    disable: () => ((robot.armed = null), robot.enable(false)),
  };
  let dsKey = '';
  function drawDs() {
    const r = robot,
      k = [r.enabled, r.mode, r.alliance, r.estop, r.power, r.simOn, r.fms, lapState.docked, r.station, S?.connected, r.camera].join();
    const volts = r.power ? r.volts.toFixed(2) + ' V' : '--';
    if (k !== dsKey) {
      dsKey = k;
      const b = (t, l, on, f, cl = '') => h('button', {t, c: (on ? 'on ' : '') + cl, 'aria-pressed': String(!!on), onclick: () => ((ev[t] = true), f())}, l);
      ds.replaceChildren(
        h('b', {}, 'Driver Station'),
        h('div', {c: 'seg'}, b('ds-enable', 'Enable', r.enabled, DS.enable, 'g'), b('ds-disable', 'Disable', !r.enabled, DS.disable, 'r')),
        h('div', {c: 'seg'}, b('ds-auto', 'Auto', r.mode === 'auto', () => r.setMode('auto')), b('ds-teleop', 'Teleop', r.mode === 'teleop', () => r.setMode('teleop')), b('ds-utility', 'Utility', r.mode === 'utility', () => r.setMode('utility'))),
        h('div', {c: 'seg'}, b('ds-red', 'Red', r.alliance === 'red', () => r.setAlliance('red'), 'r'), b('ds-blue', 'Blue', r.alliance === 'blue', () => r.setAlliance('blue'), 'b')),
        h('div', {c: 'seg'}, b('ds-match', 'Practice match', false, () => ((r.estop = false), r.startMatch())), r.estop ? b('ds-clear', 'Clear E-stop', false, () => (r.estop = false)) : b('ds-estop', 'E-stop', false, () => r.eStop())),
        h('span', {c: 'lamp' + (r.power ? ' ok' : '')}, h('i'), 'Robot code'),
        h('span', {c: 'volt'}, volts),
      );
      dock.replaceChildren(
        h('div', {c: 'en'}, b('dk-enable', 'Enable', r.enabled, DS.enable, 'g'), b('dk-disable', 'Disable', !r.enabled, DS.disable, 'r')),
        h('div', {}, h('small', {}, 'Team'), h('div', {c: 'big'}, TEAM)),
        h('div', {}, h('div', {c: 'st'}, r.estop ? 'Emergency Stopped' : `${{auto: 'Autonomous', teleop: 'Teleoperated', utility: 'Utility'}[r.mode]} ${r.enabled ? 'Enabled' : 'Disabled'}`), h('small', {}, `${r.alliance === 'red' ? 'Red' : 'Blue'} ${r.station}`)),
        h('div', {}, h('small', {}, 'Battery'), h('div', {c: 'big dv'}, volts)),
      );
      drawHands();
    }
    for (const e of root.querySelectorAll('.volt,.dv')) if (e.textContent !== volts) e.textContent = volts;
  }

  // Beside the robot: camera angle, driving, and things that go wrong
  const VIEWS = {field: 'Field', robot: 'Robot', drive: 'Chase', top: 'Top'};
  let view = 'field';
  function setView(v) {
    view = v;
    stage?.view(v);
    drawViews();
  }
  function drawViews() {
    views.replaceChildren(
      ...Object.entries(VIEWS).map(([k, l]) => h('button', {t: 'view-' + k, c: k === view ? 'on' : '', onclick: () => setView(k)}, l)),
      h('i', {c: 'sp'}),
      h('button', {t: 'wide', title: 'Make the Elastic window larger or smaller', onclick: () => (root.classList.toggle('wide'), size())}, root.classList.contains('wide') ? 'Smaller laptop' : 'Bigger laptop'),
    );
  }
  function drawHands() {
    const mine = robot.driver === 'me',
      pad = h('div', {c: 'pad', role: 'application', 'aria-label': 'Drive stick'}, h('i'));
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId);
      const move = (q) => {
        const r = pad.getBoundingClientRect(),
          x = Math.max(-1, Math.min(1, ((q.clientX - r.left) / r.width) * 2 - 1)),
          y = Math.max(-1, Math.min(1, ((q.clientY - r.top) / r.height) * 2 - 1));
        pad.firstChild.style.transform = `translate(${x * 22}px, ${y * 22}px)`;
        stick.pad = [-y, -x, 0];
      };
      move(e);
      pad.onpointermove = move;
      pad.onpointerup = pad.onpointercancel = () => {
        pad.onpointermove = null;
        pad.firstChild.style.transform = '';
        stick.pad = null;
      };
    };
    hands.replaceChildren(
      ...[
        h('button', {t: 'drive-me', c: mine ? 'on' : '', onclick: () => ((robot.driver = mine ? 'demo' : 'me'), (ev.drive = true), drawHands())}, mine ? 'You are driving' : 'Drive it myself'),
        mine ? pad : null,
        mine ? h('span', {}, 'W A S D to drive, Q E to turn') : null,
        h('button', {t: 'cam-plug', c: robot.camera ? '' : 'bad', onclick: () => ((robot.camera = !robot.camera), (ev.camera = true), drawHands())}, robot.camera ? 'Unplug cameras' : 'Plug cameras in'),
        h('button', {t: 'fault', c: robot.faults.has('can') ? 'bad' : '', onclick: () => (robot.faults.has('can') ? robot.faults.delete('can') : robot.faults.add('can'), (ev.fault = true), drawHands())}, robot.faults.has('can') ? 'Reconnect CAN wire' : 'Pull a CAN wire'),
      ].filter(Boolean),
    );
  }
  const stick = {keys: new Set(), pad: null};
  const key = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (robot.driver !== 'me' || !'wasdqe'.includes(k) || k.length > 1) return;
    e.preventDefault();
    e.type === 'keydown' ? stick.keys.add(k) : stick.keys.delete(k);
  };
  addEventListener('keydown', key);
  addEventListener('keyup', key);
  const readStick = () => {
    if (robot.driver !== 'me') return null;
    if (stick.pad) return stick.pad;
    const a = (p, n) => (stick.keys.has(p) ? 1 : 0) - (stick.keys.has(n) ? 1 : 0);
    return [a('w', 's'), a('a', 'd'), a('q', 'e')];
  };

  robot.onEvent((kind, d) => {
    ev['r-' + kind] = d ?? true;
    if (kind === 'note') (ev.levels ||= {})[d.level] = true;
    if (kind === 'command') (ev.commands ||= {})[d] = true;
  });

  // Frame loop ------------------------------------------------------------------------------------------------------
  let last = performance.now(),
    ui = 0,
    alive = true,
    raf = 0;
  function refresh() {
    if (!app) return;
    try {
      S = app.state();
    } catch {}
  }
  function pulse(now) {
    const dt = Math.min(0.2, (now - last) / 1000);
    last = now;
    robot.stick = readStick();
    robot.run(dt);
    if (now - ui > 130) {
      ui = now;
      refresh();
      drawDs();
      check();
      drawRing();
    }
    return dt;
  }
  function loop(now) {
    if (!alive) return;
    raf = requestAnimationFrame(loop);
    const dt = pulse(now);
    stage?.tick(dt);
  }
  raf = requestAnimationFrame(loop);
  // Keep answering Elastic when this tab is in the background, or it would think the robot was lost
  const slow = setInterval(() => document.hidden && pulse(performance.now()), 500);

  // The 3D scene comes in when it is ready. Everything else works without it
  drawViews();
  drawHands();
  if (Stage)
    (async () => {
      try {
        stage = new Stage(glb, robot, load);
        await stage.build((p) => (bar.style.width = p * 100 + '%'));
        if (!alive) return stage.dispose();
        loading.remove();
        stage.view(view, 0);
        host.picture = (...a) => stage.picture(...a);
        host.video = () => stage.video();
      } catch (e) {
        console.error(e);
        loading.replaceChildren(h('b', {}, 'The 3D view could not start here.'), h('span', {}, 'It needs WebGL. The rest of the walkthrough still works.'));
        stage = null;
      }
    })();
  else loading.remove();
  host.picture ||= flat();

  const hash = /chapter=([\w-]+)/.exec(location.hash)?.[1],
    want = CHAPTERS.findIndex((c) => c.id === hash);
  size();
  open(want >= 0 ? want : Math.min(store.ch || 0, CHAPTERS.length - 1));

  const api = {T, G, robot, host, open, enter, perform, step, check, refresh, show, next, skip, freePlay, boot, size, CHAPTERS, get app() { return app; }, get stage() { return stage; }, get ev() { return ev; }};
  root.elastic = api;
  const stop = () => {
    alive = false;
    G.token++;
    G.auto = false;
    cancelAnimationFrame(raf);
    clearInterval(slow);
    ro.disconnect();
    removeEventListener('keydown', key);
    removeEventListener('keyup', key);
    shut();
    stage?.dispose();
    delete window.elasticBoot;
    root.remove();
  };
  stop.api = api;
  return stop;
}

// A plain test card, for when there is no 3D scene to film
function flat() {
  const c = document.createElement('canvas');
  return async (cam, w, hgt, q) => {
    c.width = w;
    c.height = hgt;
    const g = c.getContext('2d');
    g.fillStyle = '#1d3350';
    g.fillRect(0, 0, w, hgt);
    g.fillStyle = '#ffc83d';
    g.font = `600 ${hgt / 9}px sans-serif`;
    g.fillText(cam === 'hopper' ? 'Hopper camera' : 'Front camera', w * 0.08, hgt * 0.5);
    g.fillRect(((performance.now() / 12) % w) | 0, hgt * 0.7, w / 14, hgt / 14);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', q));
    return new Uint8Array(await b.arrayBuffer());
  };
}
