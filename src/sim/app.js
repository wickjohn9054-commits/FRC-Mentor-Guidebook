// User interface and main loop. mount(el) starts the simulator inside any element and returns a dispose function.
import {Sim, inspect} from './engine.js';
import {View} from './view.js';
import {PARTS, CATS} from './parts.js';
import {REAL_LINKS, LINK_NAMES} from './links.js';
import {AWG, GAUGES, WIRE_TYPES, FUSES, FAMILIES, CONN, CABLES, CABLE_KINDS, MODULES, speed, fuseName, fuseKey, minGauge} from './data.js';
import {
  SCENES,
  EXPERIMENTS,
  DEFAULT_OPT,
  CAMS,
  load,
  allLinks,
  autoLink,
  autoAll,
  linkState,
  stepDone,
  targets,
  injectFaults,
  faultFixed,
} from './scenes.js';
import {Sound} from './sound.js';
import {Pad, emptyPad, readGamepad} from './pad.js';
import css from './style.js';

const h = (tag, a, ...kids) => {
  const e = document.createElement(tag);
  for (const k in a || {}) {
    const v = a[k];
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'cls') e.className = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(9)) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
};
const svg = (d) => {
  const s = document.createElement('span');
  s.style.display = 'contents';
  s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  return s;
};
const I = {
  look: 'M5 3l14 8-6 2-2 6z',
  wire: 'M4 5v4a5 5 0 0 0 5 5h6a5 5 0 0 1 5 5M2 5h4M18 19h4',
  cut: 'M8.5 8.5L20 19M8.5 15.5L20 5M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  meter: 'M5 3h14v18H5zM8 6h8v5H8zM12 17a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  heat: 'M12 3a2 2 0 0 0-2 2v9a4 4 0 1 0 4 0V5a2 2 0 0 0-2-2zM12 9v8',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  snd: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6',
  mute: 'M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.5 1.5M16.2 16.2l1.5 1.5M17.7 6.3l-1.5 1.5M7.8 16.2l-1.5 1.5',
  up: 'M6 15l6-6 6 6',
  pad: 'M7 7h10a5 5 0 0 1 4.6 7l-1.3 3.2a2 2 0 0 1-3.4.5L15 15H9l-1.9 2.7a2 2 0 0 1-3.4-.5L2.4 14A5 5 0 0 1 7 7zM7.5 9.5v3M6 11h3M15.5 10h.01M17.5 12h.01',
};
const KIND = {
  pair: '#ff5447',
  pos: '#ff5447',
  neg: '#9aa3b5',
  can: '#ffd21f',
  sig: '#f4f5f7',
  io: '#f4f5f7',
  led: '#4fe08a',
  eth: '#4fa3ff',
  usbh: '#b58cff',
  usbd: '#b58cff',
};
const store = {
  get() {
    try {
      return JSON.parse(localStorage.getItem('frc-wiring-sim') || '{}');
    } catch {
      return {};
    }
  },
  set(o) {
    try {
      localStorage.setItem('frc-wiring-sim', JSON.stringify({...this.get(), ...o}));
    } catch {
      /* private mode */
    }
  },
};
const f1 = (x) => (Math.abs(x) >= 100 ? Math.round(x) : x.toFixed(1));

export function mount(host, {start} = {}) {
  const sim = new Sim(),
    snd = new Sound(),
    saved = store.get();
  let view,
    scene = null,
    tab = 'learn',
    tool = 'look',
    sel = null,
    from = null,
    open = 0,
    flags = {},
    rec = [],
    play = null,
    labels = false,
    raf = 0,
    last = 0,
    acc = 0,
    dead = false,
    live = [],
    stepSig = '',
    lab = null,
    probe = null,
    meterTxt = null,
    drag = null,
    recT = 0;
  const opt = {...DEFAULT_OPT, ...(saved.opt || {})},
    wo = {awg: null, ins: 'pvc', slack: 'normal', swap: false, kind: {}};

  // ── shell ───────────────────────────────────────────────────
  const root = h('div', {cls: 'fs'}, h('style', {}, css));
  const picker = h('select', {cls: 'fs-scene', 'aria-label': 'Choose a lesson', onchange: () => go(picker.value)});
  for (const g of ['Start', 'Mechanisms', 'Systems'])
    picker.append(
      h(
        'optgroup',
        {label: g},
        Object.entries(SCENES)
          .filter(([, s]) => s.group === g)
          .map(([k, s]) => h('option', {value: k}, s.name)),
      ),
    );
  const rV = h('b'),
    rI = h('b'),
    rS = h('span', {cls: 'c'}),
    sndB = h(
      'button',
      {
        cls: 'fs-ic',
        'aria-label': 'Sound',
        title: 'Sound',
        onclick: () => {
          snd.toggle(!snd.on);
          sndB.replaceChildren(svg(snd.on ? I.snd : I.mute));
        },
      },
      svg(I.mute),
    );
  const top = h(
    'header',
    {cls: 'fs-top'},
    picker,
    h(
      'div',
      {cls: 'fs-read'},
      h('span', {title: 'Battery voltage'}, rV, h('i', {}, ' V')),
      h('span', {title: 'Total current'}, rI, h('i', {}, ' A')),
      rS,
    ),
    sndB,
    h(
      'button',
      {
        cls: 'fs-ic',
        'aria-label': 'Setup',
        title: 'Setup',
        onclick: () => {
          tab = 'setup';
          root.classList.remove('min');
          panel();
        },
      },
      svg(I.gear),
    ),
  );
  const tabs = h('div', {cls: 'fs-tabs', role: 'tablist'}),
    body = h('div', {cls: 'fs-body'}),
    side = h('section', {cls: 'fs-panel', 'aria-label': 'Lesson and tools'}, tabs, body);
  const gl = h('div', {cls: 'fs-gl'}),
    labs = h('div', {}),
    tray = h('div', {cls: 'fs-tray', hidden: true}),
    toasts = h('div', {cls: 'fs-toasts', 'aria-live': 'polite'}),
    drive = h('div', {cls: 'fs-drive'}),
    tools = h('div', {cls: 'fs-tools', role: 'toolbar', 'aria-label': 'Tools'}),
    heat = h('div', {cls: 'fs-heat', hidden: true}, h('div'), h('span', {}, h('i', {}, '25 °C'), h('i', {}, '105'), h('i', {}, '260+'))),
    padEl = h('div', {cls: 'fs-pad', hidden: true}),
    rp = h('div', {cls: 'fs-replay', hidden: true}, h('span', {}, 'Replay')),
    insEl = h('div', {cls: 'fs-tray fs-ins', hidden: true, role: 'group', 'aria-label': 'Close-up view'});
  const stage = h('div', {cls: 'fs-stage'}, gl, labs, rp, heat, drive, padEl, tray, insEl, toasts, tools);
  root.append(top, side, stage);
  host.append(root);
  try {
    view = new View(gl, sim);
  } catch (e) {
    root.replaceChildren(
      h(
        'div',
        {style: 'padding:24px'},
        h('h2', {}, 'This device cannot show 3D'),
        h(
          'p',
          {},
          'The simulator needs WebGL. Turn on hardware acceleration in your browser settings, or open this page on another device.',
        ),
      ),
    );
    return () => root.remove();
  }
  if (saved.q) view.setQuality(saved.q);

  // ── helpers ─────────────────────────────────────────────────
  const Live = (fn, tag = 'span') => {
    const e = h(tag, {}, fn());
    live.push([e, fn]);
    return e;
  };
  const btn = (t, on, c = '', x = {}) => h('button', {cls: 'fs-btn ' + c, onclick: on, type: 'button', ...x}, t);
  const chk = (t, v, on) =>
    h('label', {cls: 'fs-chk'}, h('input', {type: 'checkbox', checked: v, onchange: (e) => on(e.target.checked)}), t);
  const pick = (v, list, on, label) =>
    h(
      'select',
      {'aria-label': label, onchange: (e) => on(e.target.value)},
      list.map(([k, t]) => h('option', {value: k, selected: String(k) === String(v)}, t)),
    );
  const kv = (...rows) =>
    h(
      'dl',
      {cls: 'fs-kv'},
      rows.filter(Boolean).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]),
    );
  const main = () => [...sim.parts.values()].find((p) => p.type === 'breaker');
  function toast(e) {
    if (lab?.exp && tab === 'learn' && e.sev !== 'info') return; // the lab panel already lists it
    const id = e.ref,
      t = h(
        'div',
        {cls: 'fs-toast ' + e.sev},
        h('b', {}, e.title),
        h('p', {}, e.why),
        e.sev !== 'info' && h('p', {}, h('strong', {}, 'Fix: '), e.fix),
        h('button', {cls: 'x', 'aria-label': 'Dismiss', onclick: () => t.remove()}, '×'),
      );
    if (e.sev === 'bad' && rec.length)
      t.append(
        h(
          'div',
          {cls: 'fs-row', style: 'margin:8px 0 0'},
          btn('Replay it slowly', () => {
            t.remove();
            startReplay(e.t - 2.5, 0.25);
          }),
          id && btn('Show me', () => focusRef(id)),
        ),
      );
    while (toasts.children.length > (innerWidth < 861 ? 0 : 2)) toasts.firstChild.remove();
    toasts.append(t);
    setTimeout(() => t.remove(), 14000);
  }
  sim.onEvent = (e) => {
    if (e.kind === 'trip' || e.kind === 'blow') {
      snd.clunk();
      view.burst(e.ref, 14);
    } else if (e.kind === 'burn' || e.kind === 'snap') {
      snd.pop();
      view.burst(e.ref, 50);
    } else if (e.sev === 'bad') snd.bad();
    toast(e);
    if (tab === 'replay') panel();
  };
  const say = (title, why = '') => toast({sev: 'info', title, why});
  function focusRef(ref) {
    const w = sim.wires.get(ref);
    if (w) {
      select({wire: ref});
      view.focus([w.a.p, w.b.p]);
    } else if (sim.parts.has(ref)) {
      select({part: ref});
      view.focus(ref);
    }
  }
  function changed() {
    view.syncWires();
    marks();
    panel();
    if (scene?.id === 'sandbox')
      store.set({
        sandbox: sim.save((id) => {
          const g = view.pv.get(id).group;
          return {pos: g.position.toArray(), rot: [g.rotation.x, g.rotation.y, g.rotation.z]};
        }),
      });
  }

  // ── scenes ──────────────────────────────────────────────────
  function go(id, o = {}) {
    if (!SCENES[id]) id = 'basics';
    stopReplay();
    sim.events = [];
    toasts.replaceChildren();
    scene = load(sim, id, {...opt, ...o.opt});
    flags = {};
    rec = [];
    sel = null;
    from = null;
    probe = null;
    lab = o.lab || null;
    open = 0;
    picker.value = id;
    if (id === 'sandbox' && saved0()) restore(saved0());
    if (!padEl.hidden) togglePad(false);
    closeUp(null);
    view.load(scene);
    if (scene.guide && view.thermal) {
      view.setThermal(false);
      heat.hidden = true;
    }
    root.querySelector('.fs-read').style.visibility = scene.guide ? 'hidden' : '';
    setTool('look');
    tab = o.tab || (id === 'sandbox' ? 'part' : 'learn');
    driveBar();
    panel();
    if (!o.lab) {
      store.set({last: id});
      try {
        history.replaceState(null, '', '#' + id);
      } catch {
        /* sandboxed */
      }
    }
  }
  const saved0 = () => store.get().sandbox;
  function restore(s) {
    for (const p of s.parts) {
      if (!PARTS[p.type]) continue;
      const q = sim.addPart(p.type, p.id, p.o);
      Object.assign(q.st, {canId: p.canId, variant: p.variant, term: p.term});
      for (const k in p.fuses) sim.setFuse(p.id, k, p.fuses[k]);
    }
    for (const w of s.wires) if (sim.parts.has(w.a.p) && sim.parts.has(w.b.p)) sim.addWire(w.a, w.b, w);
    sim.uid = 1 + Math.max(0, ...[...sim.parts.keys(), ...sim.wires.keys()].map((k) => +k.replace(/\D/g, '') || 0));
  }

  // ── selection, terminals, tools ─────────────────────────────
  function select(s) {
    sel = s;
    view.select(s?.part);
    if (s && tool === 'look') {
      tab = 'part';
      root.classList.remove('min');
    }
    panel();
  }
  const TOOLS = [
    ['look', 'Select'],
    ['wire', 'Wire'],
    ['cut', 'Cut'],
    ['meter', 'Meter'],
    ['move', 'Move'],
  ];
  // Links to the maker's own pages for a part or swerve module
  function realPart(key) {
    const l = REAL_LINKS[key];
    if (!l) return [];
    return [
      h('h3', {style: 'margin-top:14px'}, 'See the real one'),
      h(
        'div',
        {cls: 'fs-row fs-links'},
        Object.entries(LINK_NAMES)
          .filter(([k]) => l[k])
          .map(([k, n]) => h('a', {href: l[k], target: '_blank', rel: 'noopener noreferrer'}, n + ' ↗')),
      ),
      l.from && h('p', {cls: 'fs-mu fs-sm'}, `This model was drawn to match the ${l.from}.`),
    ].filter(Boolean);
  }
  // Close-up of a part or a swerve module, away from the rest of the build
  function closeUp(t) {
    if (t) {
      setTool('look');
      root.classList.add('min');
      view.resize();
    }
    const was = view.inspect(t);
    labs.hidden = insEl.hidden = true;
    root.classList.toggle('ins', !!t);
    if (!t) {
      labs.hidden = false;
      if (was) was.mod ? view.frameAll() : view.focus(was.t.part);
      return;
    }
    insEl.hidden = false;
    const s = h('input', {
      type: 'range',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0,
      'aria-label': 'Take the module apart',
      oninput: (e) => view.ins?.apart(+e.target.value),
      onchange: () => view.ins?.fly(),
    });
    insEl.replaceChildren(
      ...[
        h('b', {}, view.ins.name),
        view.ins.mod && h('label', {cls: 'fs-apart'}, 'Take it apart', s),
        btn('Close', () => closeUp(null), 'p'),
      ].filter(Boolean),
    );
  }
  function setTool(t) {
    if (t !== 'look' && view.ins) closeUp(null);
    tool = t;
    from = null;
    probe = null;
    meterTxt = null;
    tools.replaceChildren(
      ...[
        ...TOOLS.filter(([k]) => (scene?.guide ? k === 'look' : k !== 'move' || scene?.id === 'sandbox')).map(([k, n]) =>
          h('button', {cls: 'fs-tool', 'aria-pressed': String(tool === k), onclick: () => setTool(k)}, svg(I[k]), n),
        ),
        !scene?.guide &&
          h(
            'button',
            {
              cls: 'fs-tool',
              'aria-pressed': String(view.thermal),
              onclick: () => {
                view.setThermal(!view.thermal);
                heat.hidden = !view.thermal;
                setTool(tool);
              },
            },
            svg(I.heat),
            'Heat',
          ),
        !scene?.guide &&
          h(
            'button',
            {
              cls: 'fs-tool',
              'aria-pressed': String(labels),
              onclick: () => {
                labels = !labels;
                setTool(tool);
              },
            },
            svg(I.tag),
            'Labels',
          ),
        h(
          'button',
          {
            cls: 'fs-tool',
            onclick: () => {
              select(null);
              view.frameAll();
            },
          },
          svg(I.fit),
          'Fit',
        ),
      ].filter(Boolean),
    );
    marks();
    trayUi();
  }
  function marks() {
    if (tool !== 'wire' && tool !== 'meter') {
      view.setMarks([]);
      return;
    }
    const want = new Set(),
      st = scene?.steps?.[open];
    if (tool === 'wire' && tab === 'learn' && st)
      for (const l of st.links) {
        if (linkState(sim, l).done) continue;
        const i = l.a.indexOf('.'),
          a = {p: l.a.slice(0, i), port: l.a.slice(i + 1)},
          ts = targets(sim, l.b).filter((r) => !sim.wiresAt(r.p, r.port).length);
        if (!from) want.add(a.p + '|' + a.port);
        if (!from && ts.length === 1) want.add(ts[0].p + '|' + ts[0].port);
        if (from && from.p === a.p && from.port === a.port && ts[0]) want.add(ts[0].p + '|' + ts[0].port);
        if (from && ts.some((t) => t.p === from.p && t.port === from.port)) want.add(a.p + '|' + a.port);
      }
    const out = [];
    for (const p of sim.parts.values())
      for (const q of p.def.ports) {
        const ref = {p: p.id, port: q.id},
          used = sim.wiresAt(p.id, q.id).length >= (q.multi || 1),
          isF = from && from.p === p.id && from.port === q.id;
        if (tool === 'meter') {
          if (['eth', 'usbh', 'usbd'].includes(q.kind)) continue;
          out.push({ref, c: probe && probe.p === p.id && probe.port === q.id ? '#fad117' : KIND[q.kind], s: 13});
          continue;
        }
        if (from && !isF && sim.suggest(from, ref).error) continue;
        const w = want.has(p.id + '|' + q.id);
        out.push({
          ref,
          c: isF ? '#fad117' : used ? '#5c667d' : KIND[q.kind],
          s: isF ? 22 : w ? 22 : used ? 8 : 13,
          pulse: w,
          off: used && !isF,
        });
      }
    view.setMarks(out);
  }
  function trayUi() {
    if (tool === 'look') {
      tray.hidden = true;
      return;
    }
    tray.hidden = false;
    const L = [];
    if (tool === 'wire') {
      if (!from)
        L.push(
          h(
            'div',
            {},
            'Tap a terminal to start a wire. ',
            h('span', {cls: 'fs-mu fs-key'}, 'Red dots are power, yellow is CAN, blue is Ethernet, purple is USB.'),
          ),
        );
      else {
        const q = sim.port(from),
          c = CONN[q.conn];
        L.push(h('div', {}, 'From ', h('b', {}, sim.label(from)), `, ${c.name}. Now tap the other end.`));
        if (['pair', 'pos', 'neg', 'led'].includes(q.kind))
          L.push(
            h(
              'div',
              {cls: 'r'},
              pick(
                wo.awg || '',
                [['', 'Suggested gauge'], ...GAUGES.map((g) => [g, `${g} AWG`])],
                (v) => {
                  wo.awg = +v || null;
                },
                'Wire gauge',
              ),
              pick(
                wo.ins,
                Object.entries(WIRE_TYPES).map(([k, t]) => [k, t.name]),
                (v) => {
                  wo.ins = v;
                },
                'Wire type',
              ),
            ),
          );
        const fam = q.kind === 'eth' ? 'eth' : q.kind === 'can' ? 'can' : q.kind.startsWith('usb') ? 'usb' : null;
        if (fam)
          L.push(
            h(
              'div',
              {cls: 'r'},
              pick(
                wo.kind[fam] || '',
                [['', 'Suggested cable'], ...Object.entries(CABLE_KINDS[fam]).map(([k, t]) => [k, t.name])],
                (v) => {
                  wo.kind[fam] = v;
                },
                'Cable type',
              ),
            ),
          );
        L.push(
          h(
            'div',
            {cls: 'r'},
            pick(
              wo.slack,
              [
                ['tight', 'Tight'],
                ['normal', 'Normal slack'],
                ['loop', 'Service loop'],
              ],
              (v) => {
                wo.slack = v;
              },
              'Slack',
            ),
            btn('Cancel', () => {
              from = null;
              marks();
              trayUi();
            }),
          ),
        );
      }
    } else if (tool === 'cut') L.push('Tap a wire to remove it, or a fuse to pull it out.');
    else if (tool === 'move') L.push('Drag a part to move it. Its wires follow.');
    else if (tool === 'meter') {
      L.push(
        h(
          'div',
          {},
          probe
            ? ['Probe on ', h('b', {}, sim.label(probe)), '. Tap another terminal to measure between them.']
            : 'Tap a terminal pair. With power on it reads volts. With the main breaker off it reads ohms.',
        ),
      );
      if (probe)
        L.push(
          h(
            'div',
            {style: 'font:700 1.5rem JetBrains Mono,monospace;margin-top:6px'},
            Live(() => meter()),
          ),
        );
    }
    tray.replaceChildren(...L);
  }
  function meter() {
    if (!probe || !sim.parts.has(probe.p)) return '';
    const q = sim.port(probe),
      on = sim.Vbat > 1 && (!main() || main().st.lever);
    let a, b;
    if (probe.b) {
      a = [probe, q.pins[0]];
      b = [probe.b, sim.port(probe.b).pins[0]];
    } else if (q.pins.length > 1) {
      a = [probe, q.kind === 'io' ? 'S' : q.pins[0]];
      b = [probe, q.kind === 'io' ? 'G' : q.pins[1]];
    } else {
      const n = [...sim.parts.values()].find((p) => p.type === 'battery');
      if (!n) return 'No battery';
      a = [probe, q.pins[0]];
      b = [{p: n.id, port: '-'}, '-'];
    }
    if (on) return `${(sim.volts(a[0], a[1]) - sim.volts(b[0], b[1])).toFixed(2)} V`;
    const r = sim.ohms(a[0], a[1], b[0], b[1]);
    return r === Infinity ? 'OL (open)' : r < 5 ? `${r.toFixed(1)} Ω, connected` : `${Math.round(r)} Ω`;
  }
  function onPort(ref) {
    if (tool === 'meter') {
      if (probe && !(probe.p === ref.p && probe.port === ref.port) && !probe.b) probe.b = ref;
      else probe = {...ref};
      marks();
      trayUi();
      snd.click();
      return;
    }
    if (!from) {
      from = ref;
      snd.click();
      if (sim.wiresAt(ref.p, ref.port).length >= (sim.port(ref).multi || 1)) {
        from = null;
        say('That terminal is full', 'Remove its wire first.');
      }
      marks();
      trayUi();
      return;
    }
    if (from.p === ref.p && from.port === ref.port) {
      from = null;
      marks();
      trayUi();
      return;
    }
    const s = sim.suggest(from, ref),
      awg = wo.awg || s.awg,
      err = s.error || sim.canConnect(from, ref, awg);
    if (err) {
      snd.bad();
      say('That will not fit', err);
      return;
    }
    const kind = wo.kind[s.cable];
    if (kind && !sim.kinds(s.cable, from, ref).includes(kind)) {
      snd.bad();
      say('That will not fit', `The plugs on “${CABLE_KINDS[s.cable][kind].name}” do not match these two ports. Pick another cable type.`);
      return;
    }
    const w = sim.addWire(from, ref, {
      awg: ['can', 'sig'].includes(s.cable) ? s.awg : awg,
      ins: wo.ins,
      slack: wo.slack,
      kind,
    });
    from = null;
    snd.click();
    if (w) sel = {wire: w.id};
    changed();
    trayUi();
    if (w) {
      const slot = [w.a, w.b].map((r) => [r.p, sim.port(r).slot]).find((x) => x[1]);
      if (slot && !sim.parts.get(slot[0]).st.slots[slot[1]].fuse)
        say(
          'Now fit a fuse or breaker',
          `${sim.parts.get(slot[0]).name} ${slot[1].slice(1)} is empty, so this wire has no power yet. Tap its slot to choose one.`,
        );
    }
  }
  // Answer to a “find this cable” step. Returns true when the tap was used up by the question
  function found(s, id) {
    const ok = s.find.includes(id),
      d = sim.parts.get(id).def;
    if (!ok) {
      snd.bad();
      say(`Not that one: ${d.name}`, `${d.about} Try another one.`);
      return;
    }
    flags.found = {...flags.found, [s.t]: true};
    snd.click();
    say(`Yes: ${d.name}`, s.yes);
    changed();
  }
  function tap(x, y) {
    if (play) return;
    if (tool === 'wire' || tool === 'meter') {
      const r = view.pickPort(x, y);
      if (r) return onPort(r);
    }
    const p = view.pick(x, y);
    if (tool === 'cut') {
      if (p?.wire) {
        sim.removeWire(p.wire);
        sel = null;
        snd.click();
        changed();
      } else if (p?.slot) {
        sim.setFuse(p.part, p.slot, null);
        view.syncFuses(sim.parts.get(p.part));
        snd.click();
        sel = {part: p.part, slot: p.slot};
        changed();
      }
      return;
    }
    if (tool === 'wire' && p?.part && !p.slot) {
      view.focus(p.part);
      return;
    }
    if (tool === 'meter') return;
    if (!p) {
      select(null);
      return;
    }
    const q = tab === 'learn' && scene.steps?.[open];
    if (q?.find && p.part && !stepDone(sim, q, flags)) {
      view.select(p.part);
      found(q, p.part);
      return;
    }
    select(p.slot ? {part: p.part, slot: p.slot} : p.wire ? {wire: p.wire} : {part: p.part});
  }
  let dn = null;
  const cv = view.r.domElement,
    xy = (e) => {
      const b = cv.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    };
  cv.addEventListener(
    'pointerdown',
    (e) => {
      if (!e.isPrimary) {
        dn = null;
        return;
      }
      const [x, y] = xy(e);
      dn = {x, y, t: performance.now()};
      if (tool === 'move') {
        const p = view.pick(x, y);
        if (p?.part) {
          view.ctl.enabled = false;
          const g = view.pv.get(p.part).group,
            q = view.plane(x, y);
          drag = {id: p.part, g, dx: g.position.x - q.x, dz: g.position.z - q.z};
          view.select(p.part);
        }
      }
    },
    true,
  );
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const [x, y] = xy(e),
      q = view.plane(x, y);
    if (!q) return;
    const sn = (v) => Math.round(v * 4) / 4;
    drag.g.position.x = Math.max(-21, Math.min(21, sn(q.x + drag.dx)));
    drag.g.position.z = Math.max(-12, Math.min(12, sn(q.z + drag.dz)));
    view.placeSel();
    view.dirty = true;
  });
  cv.addEventListener('pointerup', (e) => {
    if (drag) {
      view.moved(drag.id);
      drag = null;
      view.ctl.enabled = true;
      changed();
      dn = null;
      return;
    }
    if (!dn || !e.isPrimary) return;
    const [x, y] = xy(e);
    if (Math.hypot(x - dn.x, y - dn.y) < 8 && performance.now() - dn.t < 600) tap(x, y);
    dn = null;
  });
  cv.addEventListener('dblclick', (e) => {
    const p = view.pick(...xy(e));
    if (p?.part) view.focus(p.part);
    else if (p?.wire) focusRef(p.wire);
  });
  const key = (e) => {
    if (e.target.closest?.('input,select,textarea') || !root.isConnected || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = {v: 'look', w: 'wire', x: 'cut', m: 'meter'}[e.key.toLowerCase()];
    if (k && (k === 'look' || !scene.guide)) setTool(k);
    else if (e.key === 'Escape') {
      if (view.ins) return closeUp(null);
      from = null;
      setTool('look');
    }
  };
  addEventListener('keydown', key);

  // ── gamepad ─────────────────────────────────────────────────
  let pad = null,
    padIdle = true,
    padWas = emptyPad().b,
    sticks = [];
  const isSwerve = () => sim.mechs.some((x) => x.type === 'swerveDrive');
  function padHelp(real) {
    const map = isSwerve()
      ? ['Left stick: drive', 'Right stick: turn', 'RT: full speed', 'Y: back to start']
      : ['Left stick', 'Right stick', 'Triggers'].flatMap((n, i) =>
          sticks[i] ? [`${n}: ${sticks[i].name.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`] : [],
        );
    return h(
      'div',
      {cls: 'fs-padtx'},
      h('b', {}, real ? 'Your controller is connected' : 'Drag the sticks, or plug in a USB controller'),
      h('span', {}, [...map, 'Menu: enable', 'View: disable'].join(' · ')),
    );
  }
  let padTx = null;
  function togglePad(on = padEl.hidden) {
    padEl.hidden = !on;
    root.classList.toggle('padon', on);
    if (on && !pad) {
      const v = h('div', {cls: 'fs-padv'});
      padEl.append(
        v,
        btn('×', () => togglePad(false), 'fs-padx', {'aria-label': 'Close the gamepad'}),
      );
      pad = new Pad(v);
    }
    if (on) {
      padTx?.remove();
      padEl.append((padTx = padHelp(!!readGamepad())));
      pad.size();
    } else if (pad) {
      pad.touch = emptyPad();
      padStep(emptyPad());
    }
    driveBar();
  }
  // Join the on-screen pad with a real one, then drive whatever this robot has
  function padRead() {
    const real = readGamepad(),
      t = pad && !padEl.hidden ? pad.touch : null;
    if (!real && !t) return null;
    const s = emptyPad();
    for (let i = 0; i < 4; i++) s.ax[i] = Math.abs(real?.ax[i] || 0) > Math.abs(t?.ax[i] || 0) ? real.ax[i] : t?.ax[i] || 0;
    for (const k in s.b) s.b[k] = Math.max(real?.b[k] || 0, t?.b[k] || 0);
    s.real = !!real;
    return s;
  }
  let padReal = false;
  function padStep(s) {
    if (!s) return;
    if (s.real !== undefined && s.real !== padReal) {
      padReal = s.real;
      if (padReal && padEl.hidden) togglePad(true);
      else if (padTx) {
        const n = padHelp(padReal);
        padTx.replaceWith(n);
        padTx = n;
      }
    }
    const hit = (k) => s.b[k] > 0.5 && !(padWas[k] > 0.5);
    if (hit('menu') && !sim.enabled) enable(true);
    if (hit('view') && sim.enabled) enable(false);
    if (hit('Y') && isSwerve()) sim.pose = [0, 0, 0];
    if (hit('B') && [...sim.parts.values()].some((p) => p.def.beam || p.type === 'canrange')) {
      sim.blocked = !sim.blocked;
      driveBar();
    }
    padWas = s.b;
    // Squared response gives fine control near the centre
    const soft = (v) => Math.sign(v) * v * v,
      ax = s.ax.map((v) => (Math.abs(v) < 0.06 ? 0 : v)),
      trig = s.b.RT - s.b.LT,
      active = ax.some(Boolean) || Math.abs(trig) > 0.05;
    if (active && !sim.enabled && !flags.hint) {
      flags.hint = true;
      say('The robot is disabled', 'Press Menu on the gamepad or tap Enable first.');
    }
    if (isSwerve()) {
      const move = ax.some(Boolean),
        m = Math.hypot(ax[0], ax[1]),
        g = 0.55 + 0.45 * s.b.RT;
      if (move) sim.stick = {x: ax[0] * m * g, z: ax[1] * m * g, w: -soft(ax[2]) * 0.7 * g};
      else if (sim.stick) {
        sim.stick = null;
        for (const {d, s: t} of sim.modules()) for (const id of [...d.motors, ...t.motors]) sim.cmd[id] = 0;
      }
    } else if (active || !padIdle) {
      [-soft(ax[1]), -soft(ax[3]), trig].forEach((v, i) => sticks[i]?.set(v));
    }
    padIdle = !active;
    if (pad && !padEl.hidden) pad.show(s, sim.enabled);
  }

  // ── driver controls ─────────────────────────────────────────
  let mainB, enB, spd;
  function power(on) {
    const b = main();
    if (!b) return;
    b.st.lever = on;
    if (on) {
      b.st.th = 0;
    } else {
      sim.short = null;
    }
    snd.clunk();
    driveBar();
  }
  function enable(on) {
    if (on) {
      sim.links();
      const why = sim.enableBlock();
      if (why) {
        snd.bad();
        say('Cannot enable yet', why);
        return;
      }
    }
    sim.enabled = on;
    sim.wantEnable = false;
    if (!on) for (const k in sim.cmd) sim.cmd[k] = 0;
    driveBar();
  }
  function driveBar() {
    const m = main();
    mainB = h('button', {cls: 'fs-sw main', onclick: () => power(!main().st.lever)});
    enB = h('button', {cls: 'fs-sw en', onclick: () => enable(!sim.enabled)});
    const motors = [...sim.parts.values()].some((p) => p.def.motor);
    const out = [
      m && mainB,
      sim.ctrl() && enB,
      motors &&
        h(
          'button',
          {cls: 'fs-sw pad' + (padEl.hidden ? '' : ' on'), 'aria-pressed': String(!padEl.hidden), onclick: () => togglePad()},
          svg(I.pad),
          'Gamepad',
        ),
    ];
    sticks = [];
    const slider = (name, ids, max = 1) => {
      const o = h('output', {}, '0%'),
        i = h('input', {
          type: 'range',
          min: -100,
          max: 100,
          step: 5,
          value: Math.round(((sim.cmd[ids[0]] || 0) / max) * 100),
          'aria-label': name,
          oninput: () => {
            let v = +i.value;
            if (Math.abs(v) < 8) v = 0;
            ids.forEach((id) => {
              sim.cmd[id] = (v / 100) * max;
            });
            o.textContent = v + '%';
            if (v && !sim.enabled && !flags.hint) {
              flags.hint = true;
              say('The robot is disabled', 'Motors ignore commands until you press Enable.');
            }
          },
          ondblclick: () => {
            i.value = 0;
            i.dispatchEvent(new Event('input'));
          },
        });
      o.textContent = i.value + '%';
      sticks.push({
        name,
        set: (v) => {
          ids.forEach((id) => {
            sim.cmd[id] = v * max;
          });
          i.value = Math.round(v * 100);
          o.textContent = i.value + '%';
        },
      });
      return h('label', {cls: 'fs-sl'}, name, i, o);
    };
    if (sim.mechs.some((x) => x.type === 'swerveDrive'))
      out.push(
        slider(
          'Drive',
          sim.mechs.filter((x) => x.type === 'swerveDrive').flatMap((x) => x.motors),
        ),
        slider(
          'Steer',
          sim.mechs.filter((x) => x.type === 'swerveSteer').flatMap((x) => x.motors),
          0.2,
        ),
      );
    else {
      sim.mechs.forEach((x) => out.push(slider(x.name, x.motors, x.type === 'turret' ? 0.35 : 1)));
      const free = [...sim.parts.values()].filter((p) => p.def.motor && !sim.mechs.some((x) => x.motors.includes(p.id))).map((p) => p.id);
      if (free.length) out.push(slider(free.length > 1 ? 'Motors' : sim.parts.get(free[0]).name, free));
    }
    if ([...sim.parts.values()].some((p) => p.def.beam || p.type === 'canrange'))
      out.push(
        h(
          'button',
          {
            cls: 'fs-sw' + (sim.blocked ? ' on' : ''),
            onclick: (e) => {
              sim.blocked = !sim.blocked;
              if (sim.blocked && sim.ctrl()?.st.on) flags.beam = true;
              e.currentTarget.classList.toggle('on', sim.blocked);
            },
          },
          h('span', {cls: 'd'}),
          'Block beam',
        ),
      );
    if (isSwerve()) out.push(h('span', {cls: 'fs-sl'}, 'Speed ', (spd = h('output', {cls: 'spd'}, '0.0 ft/s'))));
    drive.replaceChildren(...out.filter(Boolean));
    swUi();
  }
  let swS = '';
  function swUi() {
    const on = main()?.st.lever,
      k = `${on}|${sim.enabled}`;
    mainB?.classList.toggle('on', !!on);
    enB?.classList.toggle('on', sim.enabled);
    if (k === swS && mainB?.childNodes.length) return;
    swS = k;
    mainB?.replaceChildren(h('span', {cls: 'd'}), on ? 'Main on' : 'Main off');
    enB?.replaceChildren(h('span', {cls: 'd'}), sim.enabled ? 'Disable' : 'Enable');
  }

  // ── panel ───────────────────────────────────────────────────
  const TABS = [
    ['learn', 'Lesson'],
    ['part', 'Part'],
    ['check', 'Check'],
    ['labs', 'Labs'],
    ['replay', 'Replay'],
  ];
  function panel() {
    const keep = body.scrollTop,
      same = body.dataset.t === tab + (sel?.part || sel?.wire || '') + (sel?.slot || '');
    live = [];
    const n = lab?.faults ? 0 : issues().filter((i) => i.sev === 'bad').length;
    tabs.replaceChildren(
      ...TABS.map(([k, t]) =>
        h(
          'button',
          {
            role: 'tab',
            'aria-selected': String(tab === k),
            onclick: () => {
              if (tab === k && innerWidth < 861) root.classList.toggle('min');
              else root.classList.remove('min');
              tab = k;
              panel();
              marks();
            },
          },
          k === 'learn' && scene?.id === 'sandbox' ? 'Build' : t,
          k === 'check' && n ? h('span', {cls: 'fs-badge'}, String(n)) : null,
        ),
      ),
    );
    body.replaceChildren(...[{learn, part, check, labs: labsUi, replay, setup}[tab]()].flat(9).filter(Boolean));
    body.dataset.t = tab + (sel?.part || sel?.wire || '') + (sel?.slot || '');
    body.scrollTop = same ? keep : 0;
    if (tool === 'meter') trayUi();
    stepSig = sigNow();
  }
  const issues = () => inspect(sim).filter((i) => i.sev !== 'hidden');
  const sigNow = () =>
    (scene?.steps || []).map((s) => +stepDone(sim, s, flags)).join('') +
    issues().length +
    sim.buses.map((b) => b.state + b.devs.length).join();

  function learn() {
    if (lab?.exp) return expUi();
    if (lab?.faults) return faultUi();
    if (scene.id === 'sandbox') return catalog();
    const S = SCENES[scene.id],
      done = scene.steps.map((s) => stepDone(sim, s, flags)),
      all = done.every(Boolean);
    if (done[open]) {
      const n = done.findIndex((d) => !d);
      if (n >= 0) open = n;
    }
    if (all) {
      const d = store.get().done || {};
      if (!d[scene.id]) store.set({done: {...d, [scene.id]: true}});
    }
    const out = [h('h2', {}, S.name), h('p', {cls: 'fs-mu', style: 'margin-top:6px'}, S.blurb)];
    if (isSwerve()) out.push(moduleUi());
    if (['vision', 'turret'].includes(scene.id)) out.push(camUi());
    if (all)
      out.push(
        h(
          'p',
          {},
          h('strong', {}, 'Lesson complete. '),
          scene.guide
            ? 'Now pick your cables in the vision lesson, or try the wrong one and see what the Check tab says.'
            : 'Now try breaking it in Labs, or change the power hub in Setup and wire it again.',
        ),
      );
    scene.steps.forEach((s, i) => {
      const cur = i === open,
        st = h(
          'div',
          {cls: 'fs-step'},
          h(
            'button',
            {
              onclick: () => {
                open = i;
                panel();
                marks();
              },
              'aria-expanded': String(cur),
            },
            h('span', {cls: 'fs-tick' + (done[i] ? ' ok' : '')}, done[i] ? '✓' : String(i + 1)),
            h('span', {}, s.t),
          ),
        );
      if (cur) {
        const b = h('div', {cls: 'in'}, s.why && h('p', {}, s.why));
        if (s.links.length) {
          b.append(h('ul', {cls: 'fs-links'}, s.links.map(linkUi)));
          const left = s.links.filter((l) => !linkState(sim, l).done);
          if (left.length)
            b.append(
              h(
                'div',
                {cls: 'fs-row'},
                btn('Wire it myself', () => setTool('wire'), tool === 'wire' ? '' : 'p'),
                btn('Show me one', () => auto([left[0]])),
                left.length > 1 && btn(`Wire all ${left.length}`, () => auto(left)),
              ),
            );
        }
        if (s.find)
          b.append(
            h('p', {cls: 'fs-mu fs-sm'}, 'Tap the right cable on the board.'),
            h(
              'div',
              {cls: 'fs-row'},
              btn('Show me', () => {
                view.focus(s.find[0]);
                view.select(s.find[0]);
                found(s, s.find[0]);
              }),
            ),
          );
        if (s.act === 'inspect')
          b.append(
            h(
              'div',
              {cls: 'fs-row'},
              btn(
                'Run the inspection',
                () => {
                  flags.inspected = true;
                  const n = issues().filter((x) => x.sev === 'bad' || x.sev === 'todo').length;
                  tab = n ? 'check' : 'learn';
                  panel();
                  if (!n) say('Inspection passed', 'Every wire, fuse and CAN chain checks out.');
                },
                'p',
              ),
            ),
          );
        if (s.act === 'power')
          b.append(
            h(
              'div',
              {cls: 'fs-row'},
              btn(
                main()?.st.lever ? 'Booting…' : 'Turn on the main breaker',
                () => {
                  power(true);
                  panel();
                },
                'p',
                {disabled: main()?.st.lever},
              ),
            ),
          );
        if (s.act === 'move')
          b.append(
            h(
              'div',
              {cls: 'fs-row'},
              btn(
                sim.enabled ? 'Enabled' : 'Enable',
                () => {
                  enable(true);
                  panel();
                },
                'p',
                {disabled: sim.enabled},
              ),
            ),
          );
        st.append(b);
      }
      out.push(st);
    });
    out.push(
      h(
        'div',
        {cls: 'fs-row'},
        btn('Wire the whole thing', () => auto(allLinks(scene))),
        btn('Start over', () => go(scene.id)),
      ),
    );
    return out;
  }
  function auto(links) {
    let w;
    links.forEach((l) => {
      w = autoLink(sim, l) || w;
    });
    for (const p of sim.parts.values()) if (p.def.slots.length) view.syncFuses(p);
    if (w && links.length === 1) view.focus([w.a.p, w.b.p]);
    snd.click();
    from = null;
    changed();
  }
  function linkUi(l) {
    const st = linkState(sim, l),
      i = l.a.indexOf('.'),
      a = {p: l.a.slice(0, i), port: l.a.slice(i + 1)},
      tt = targets(sim, l.b)[0],
      hub = l.b.startsWith('PD.') && sim.pd(),
      to = hub ? `${hub.name}, ${l.b === 'PD.hi' ? 'any 40 A channel' : 'a small-device channel'}` : sim.label(tt),
      s = sim.suggest(a, tt),
      bits = [];
    if (s.cable === 'pair' || s.cable === 'red' || s.cable === 'black' || s.cable === 'led') bits.push(`${l.awg || s.awg} AWG`);
    else bits.push(CABLE_KINDS[s.cable]?.[sim.kinds(s.cable, a, tt)[0]]?.name || CABLES[s.cable]?.name || '');
    if (l.fuse) bits.push(`${l.fuse} A protection`);
    return h(
      'li',
      {},
      h('span', {cls: 'fs-tick' + (st.done ? ' ok' : st.w ? ' no' : '')}, st.done ? '✓' : st.w ? '!' : ''),
      h(
        'button',
        {
          onclick: () => {
            if (st.slot) {
              select({part: st.slot[0], slot: st.slot[1]});
              tab = 'part';
              panel();
            } else if (st.w && !st.hidden) {
              select({wire: st.w.id});
              tab = 'part';
              panel();
            } else view.focus([a.p, tt.p]);
          },
        },
        `${sim.label(a)} → ${to}`,
        h('em', {cls: st.why && !st.hidden ? 'w' : ''}, st.why && !st.hidden ? st.why : bits.filter(Boolean).join(', ')),
      ),
    );
  }

  function part() {
    if (sel?.wire && sim.wires.has(sel.wire)) return wireUi(sim.wires.get(sel.wire));
    const p = sel?.part && sim.parts.get(sel.part);
    if (!p)
      return scene.id === 'sandbox'
        ? catalog()
        : [
            h('h2', {}, 'Tap any part, wire or fuse'),
            h(
              'p',
              {cls: 'fs-mu', style: 'margin-top:8px'},
              'You will see what it does, its live voltage and current, and what you can change. Double-tap to zoom in.',
            ),
            h(
              'ul',
              {cls: 'fs-list'},
              [...sim.parts.values()].map((q) =>
                h(
                  'li',
                  {},
                  h(
                    'button',
                    {
                      onclick: () => {
                        select({part: q.id});
                        view.focus(q.id);
                      },
                    },
                    q.name,
                  ),
                ),
              ),
            ),
          ];
    if (sel.slot) return fuseUi(p, sel.slot);
    const d = p.def,
      s = p.st,
      out = [
        h('h2', {}, p.name),
        p.name !== d.name && h('p', {cls: 'fs-mu fs-sm', style: 'margin:2px 0 8px'}, d.name),
        !s.alive && h('p', {}, h('span', {cls: 'fs-s bad'}, 'This part ' + s.dead)),
        h('p', {style: 'margin-top:8px'}, d.about),
      ];
    if (d.sample) {
      out.push(kv(['Use it for', d.use], d.spec && d.spec));
      if (d.tips) out.push(h('h3', {style: 'margin-top:14px'}, 'Remember'), tipList(d.tips));
      out.push(
        ...realPart(d.type),
        h(
          'div',
          {cls: 'fs-row'},
          btn('Look closely', () => closeUp({part: p.id}), 'p'),
        ),
      );
      return out;
    }
    out.push(
      kv(
        ['Voltage', Live(() => `${f1(p.st.V)} V`)],
        (d.dev || p.type === 'battery' || p.type === 'breaker') && ['Current', Live(() => `${f1(p.st.I)} A`)],
        ['Temperature', Live(() => `${Math.round(p.st.T)} °C`)],
        d.motor && ['Speed', Live(() => `${Math.round(p.st.w)} rpm`)],
        d.can && ['CAN', Live(() => canTxt(p))],
        d.dev && ['Works from', `${d.dev.vmin} V, damaged above ${d.dev.vabs} V`],
        p.type === 'battery' && ['Charge', Live(() => `${Math.round(sim.batt.soc * 100)}%`)],
        d.beam && [
          'Signal',
          Live(() => {
            const r = sim.readSignal(p);
            return r.ok ? (r.high ? 'high' : 'low') + (s.sees ? ', sees the beam' : ', beam blocked') : r.why;
          }),
        ],
        d.dev && ['Lights', Live(() => ledTxt(p))],
      ),
    );
    if (!s.alive)
      out.push(
        h(
          'div',
          {cls: 'fs-row'},
          btn(
            'Fit a new part',
            () => {
              sim.replacePart(p.id);
              view.rebuildPart(p.id);
              changed();
            },
            'p',
          ),
        ),
      );
    if (d.motor)
      out.push(
        chk('Jam it (stall the output)', !!sim.jam[p.id], (v) => {
          sim.jam[p.id] = v;
        }),
      );
    if (d.term && p.type !== 'term')
      out.push(
        chk('120 Ω termination on', s.term, (v) => {
          s.term = v;
          panel();
        }),
      );
    if (p.type === 'term')
      out.push(
        chk('Resistor fitted', s.term, (v) => {
          s.term = v;
          panel();
        }),
      );
    if (d.can && !d.pd)
      out.push(
        h(
          'label',
          {cls: 'fs-chk'},
          'CAN ID ',
          h('input', {
            type: 'number',
            min: 0,
            max: 62,
            value: s.canId ?? 0,
            style: 'width:84px',
            onchange: (e) => {
              s.canId = Math.max(0, Math.min(62, +e.target.value || 0));
            },
          }),
        ),
      );
    if (d.beam)
      out.push(
        h(
          'label',
          {cls: 'fs-chk'},
          'Output type ',
          pick(
            s.variant,
            [
              ['PNP', 'PNP (drives high)'],
              ['NPN', 'NPN (pulls low)'],
            ],
            (v) => {
              s.variant = v;
              sim.topo = true;
              panel();
            },
            'Output type',
          ),
        ),
      );
    if (p.type === 'battery')
      out.push(
        pick(
          sim.batt.R > 0.03 ? 'old' : sim.batt.soc < 0.6 ? 'low' : 'good',
          [
            ['good', 'Fresh battery'],
            ['low', 'Half-empty battery'],
            ['old', 'Worn-out battery'],
          ],
          (v) => {
            sim.batt = {good: {R: 0.018, soc: 1}, low: {R: 0.02, soc: 0.4}, old: {R: 0.05, soc: 0.6}}[v];
          },
          'Battery condition',
        ),
        chk('Battery plugged in', s.plug, (v) => {
          s.plug = v;
          snd.clunk();
        }),
      );
    if (p.type === 'breaker')
      out.push(
        h(
          'div',
          {cls: 'fs-row'},
          btn(
            s.lever ? 'Push the red button (off)' : 'Swing the lever in (on)',
            () => {
              power(!s.lever);
              panel();
            },
            'p',
          ),
        ),
      );
    out.push(
      h('h3', {style: 'margin-top:14px'}, 'Terminals'),
      h(
        'ul',
        {cls: 'fs-list'},
        d.ports.map((q) => {
          const w = sim.wiresAt(p.id, q.id)[0],
            sl = q.slot && s.slots[q.slot];
          return h(
            'li',
            {},
            h(
              'button',
              {
                onclick: () => {
                  if (w) {
                    select({wire: w.id});
                    tab = 'part';
                    panel();
                  } else {
                    setTool('wire');
                    onPort({p: p.id, port: q.id});
                    view.focus(p.id);
                  }
                },
              },
              h('span', {cls: 'fs-s'}, q.label, sl && h('span', {cls: 'fs-tag'}, fuseName(sl.fuse))),
              h('span', {cls: 'fs-mu fs-sm'}, w ? sim.wname(w) : `Free. ${CONN[q.conn].name}. Tap to wire it.`),
            ),
          );
        }),
      ),
    );
    if (d.tips) out.push(h('h3', {style: 'margin-top:14px'}, 'Remember'), tipList(d.tips));
    out.push(...realPart(d.type));
    out.push(
      h(
        'div',
        {cls: 'fs-row'},
        btn('Look closely', () => closeUp({part: p.id}), 'p'),
        btn('Zoom to it', () => view.focus(p.id)),
        scene.id === 'sandbox' &&
          btn('Turn 90°', () => {
            const g = view.pv.get(p.id).group;
            g.rotation.y += Math.PI / 2;
            view.moved(p.id);
            changed();
          }),
        scene.id === 'sandbox' &&
          btn(
            'Delete',
            () => {
              sim.removePart(p.id);
              view.removePart(p.id);
              sel = null;
              view.select(null);
              driveBar();
              changed();
            },
            'x',
          ),
      ),
    );
    return out;
  }
  const tipList = (t) =>
    h(
      'ul',
      {style: 'padding-left:18px;margin:6px 0'},
      t.map((x) => h('li', {}, x)),
    );
  function canTxt(p) {
    const s = p.st;
    if (!s.on) return 'no power';
    if (s.canOk) return `good on ${s.bus.name}`;
    return (
      {
        open: 'not connected to a bus',
        swap: 'yellow and green swapped',
        half: 'only one wire connected',
        short: 'CANH and CANL shorted',
        hot: 'battery voltage on the bus',
        dup: 'duplicate ID',
        '': 'dropping out: check termination',
      }[s.canWhy] || 'no signal'
    );
  }
  function ledTxt(p) {
    return {
      off: 'Off',
      nocan: p.type === 'cancoder' ? 'Slow red: no CAN' : 'Alternating red: no CAN',
      nocan1: 'Blinking red: no CAN',
      dis: 'Both blinking orange: CAN good, disabled',
      dis1: 'Blinking orange: not controlled',
      dis2: 'Alternating orange: nothing in range',
      neutral: 'Solid orange: enabled, no output',
      fwd: 'Blinking green: forward',
      rev: 'Blinking red together: reverse',
      limit: 'Offset red: at a soft limit',
      thermal: 'Offset orange: too hot',
      good: 'Blinking green: good',
      good1: 'Blinking green: controlled',
      dbl: 'Red double-blink: no USB',
      green: 'Green: talking to the controller',
      blue: 'Blue: on, no CAN',
      boot: 'Booting',
      disabled: 'Ready, disabled',
      en: 'Enabled',
      on: 'On',
    }[p.st.led];
  }

  function wireUi(w) {
    const c = CABLES[w.cable],
      ck = CABLE_KINDS[w.cable]?.[w.kind],
      pw = c.kind === 'power',
      ch = [w.a, w.b].map((r) => [sim.parts.get(r.p), sim.port(r)]).find(([, q]) => q.slot),
      fu = ch && ch[0].st.slots[ch[1].slot].fuse,
      set = (k, v) => {
        w[k] = v;
        if (k === 'awg' || k === 'ins') sim.freshWire(w);
        sim.topo = true;
        sel = {wire: w.id};
        changed();
      };
    const lim = [w.a, w.b]
        .map((r) => sim.port(r))
        .map((q) => q.awg || CONN[q.conn].awg)
        .filter(Boolean),
      okG = GAUGES.filter((g) => lim.every(([t, k]) => g <= t && g >= k)),
      bad = w.st.cut || w.st.melt || w.st.cond.some((x) => !x.ok);
    return [
      h('h2', {}, c.name),
      h('p', {cls: 'fs-mu', style: 'margin-top:4px'}, `${sim.label(w.a)} → ${sim.label(w.b)}`),
      bad && h('p', {}, h('span', {cls: 'fs-s bad'}, w.st.cut ? 'Broken' : 'Burned')),
      kv(
        pw && ['Current', Live(() => `${f1(w.st.I)} A`)],
        pw && ['Wire temperature', Live(() => `${Math.round(w.st.T)} °C`)],
        pw && ['Rated for about', `${AWG[w.awg].amp} A in free air`],
        pw && [
          'Voltage lost',
          Live(
            () =>
              `${(w.st.I * AWG[w.awg].r * WIRE_TYPES[w.ins].k * w.len * (w.cable === 'pair' ? 2 : 1)).toFixed(2)} V over ${w.len.toFixed(1)} ft`,
          ),
        ],
        fu && ['Protected by', fuseName(fu)],
        ck && w.cable !== 'can' && ['Data speed', ck.gbps ? `Up to ${speed(ck.gbps)}` : 'None, power only'],
        ck?.lock && ['Plug', 'Locked with thumb screws'],
      ),
      pw &&
        h(
          'div',
          {cls: 'fs-row'},
          pick(
            w.awg,
            (okG.includes(w.awg) ? okG : [w.awg, ...okG]).map((g) => [g, `${g} AWG`]),
            (v) => set('awg', +v),
            'Gauge',
          ),
          pick(
            w.ins,
            Object.entries(WIRE_TYPES).map(([k, t]) => [k, t.name]),
            (v) => set('ins', v),
            'Wire type',
          ),
        ),
      pw && h('p', {cls: 'fs-mu fs-sm'}, WIRE_TYPES[w.ins].note),
      ck &&
        h(
          'div',
          {cls: 'fs-row'},
          pick(
            w.kind,
            sim.kinds(w.cable, w.a, w.b).map((k) => [k, CABLE_KINDS[w.cable][k].name]),
            (v) => set('kind', v),
            'Cable type',
          ),
        ),
      ck && h('p', {cls: 'fs-mu fs-sm'}, ck.note),
      fu && minGauge(fu) < w.awg && h('p', {}, h('span', {cls: 'fs-s warn'}, `A ${fuseName(fu)} needs ${minGauge(fu)} AWG or thicker`)),
      h(
        'div',
        {cls: 'fs-row'},
        pick(
          w.slack,
          [
            ['tight', 'Tight'],
            ['normal', 'Normal slack'],
            ['loop', 'Service loop'],
          ],
          (v) => set('slack', v),
          'Slack',
        ),
      ),
      c.colors.length > 1 &&
        chk(w.cable === 'can' ? 'Swap yellow and green at one end' : 'Swap red and black at one end', w.swap, (v) => set('swap', v)),
      h(
        'div',
        {cls: 'fs-row'},
        btn('Tug test', () => {
          snd.click();
          if (w.loose) {
            flags.tug = true;
            toast({
              sev: 'warn',
              title: 'It pulled out: the connection is loose',
              why: 'A loose joint overheats and drops out when the robot shakes.',
              fix: 'Press “Reseat” to redo the termination.',
            });
          } else say('Solid', 'Both ends held.');
        }),
        btn('Reseat', () => {
          w.loose = false;
          sim.topo = true;
          sim.forget(w.id);
          snd.click();
          changed();
        }),
        bad &&
          btn(
            'Replace wire',
            () => {
              sim.freshWire(w);
              w.loose = false;
              view.wv.get(w.id) && (view.wv.get(w.id).sig = '');
              changed();
            },
            'p',
          ),
        btn(
          'Remove',
          () => {
            sim.removeWire(w.id);
            sel = null;
            changed();
          },
          'x',
        ),
      ),
      h('h3', {style: 'margin-top:12px'}, 'How to terminate it'),
      h(
        'ul',
        {cls: 'fs-list'},
        [w.a, w.b].map((r) => {
          const q = sim.port(r),
            k = CONN[q.conn];
          return h(
            'li',
            {},
            h(
              'div',
              {},
              h('span', {cls: 'fs-s'}, k.name),
              h('span', {cls: 'fs-mu fs-sm'}, `${k.how}${k.strip ? ` Strip: ${k.strip}.` : ''}`),
            ),
          );
        }),
      ),
    ];
  }
  function fuseUi(p, slot) {
    const sl = p.def.slots.find((x) => x.id === slot),
      q = p.st.slots[slot],
      out = [
        h('h2', {}, `${p.name}, ${sl.label.toLowerCase()}`),
        h(
          'p',
          {cls: 'fs-mu', style: 'margin-top:4px'},
          sim.fed(p.id, slot) ? `Feeds ${sim.fed(p.id, slot)}.` : 'No wire on this channel yet.',
        ),
        kv(
          ['Fitted', fuseName(q.fuse)],
          ['State', Live(() => (!q.fuse ? 'open circuit' : q.out ? (FAMILIES[q.fuse.fam].reset ? 'tripped, cooling' : 'blown') : 'good'))],
          ['Current', Live(() => `${f1(Math.abs(q.I))} A`)],
          ['Slot limit', `${sl.max} A`],
        ),
      ];
    const put = (f) => {
      sim.setFuse(p.id, slot, f);
      view.syncFuses(p);
      snd.click();
      changed();
    };
    for (const fam of Object.keys(FAMILIES).filter((k) => FAMILIES[k].slot === sl.type))
      out.push(
        h('h3', {}, FAMILIES[fam].name),
        h('p', {cls: 'fs-mu fs-sm', style: 'margin:2px 0'}, FAMILIES[fam].note),
        h(
          'div',
          {cls: 'fs-fuses'},
          FUSES.filter((f) => f.fam === fam).map((f) =>
            h(
              'button',
              {
                cls: 'fs-fuse',
                style: `background:${f.color}`,
                'aria-pressed': String(fuseKey(q.fuse) === fuseKey(f)),
                'aria-label': fuseName(f),
                onclick: () => put(f),
              },
              `${f.amps} A`,
            ),
          ),
        ),
      );
    out.push(
      h(
        'p',
        {cls: 'fs-sm fs-mu'},
        'Colours follow the standard blade-fuse code. The simulator lets you fit the wrong size, because finding out here is cheaper.',
      ),
      h(
        'div',
        {cls: 'fs-row'},
        q.fuse && btn('Pull it out', () => put(null)),
        btn(`Back to ${p.name}`, () => {
          sel = {part: p.id};
          panel();
        }),
      ),
    );
    return out;
  }
  function catalog() {
    return [
      h('h2', {}, 'Add parts'),
      h('p', {cls: 'fs-mu', style: 'margin-top:6px'}, 'Tap to place one on the board. Use Move to arrange them and Wire to connect them.'),
      CATS.map((c) => [
        h('h3', {}, c),
        h(
          'div',
          {cls: 'fs-cat'},
          Object.values(PARTS)
            .filter((d) => d.cat === c)
            .map((d) => h('button', {cls: 'fs-btn', onclick: () => addFree(d)}, d.short)),
        ),
      ]),
      h(
        'div',
        {cls: 'fs-row'},
        btn('Add a starter robot', starter),
        btn(
          'Clear the board',
          () => {
            store.set({sandbox: null});
            go('sandbox');
          },
          'x',
        ),
      ),
    ];
  }
  function addFree(d, pos, o = {}) {
    if (['battery', 'breaker'].includes(d.type) || d.pd || d.ctrl || d.type === 'radio') {
      if ([...sim.parts.values()].some((p) => p.type === d.type || (d.pd && p.def.pd) || (d.ctrl && p.def.ctrl))) {
        say(
          'One is enough',
          d.pd
            ? 'A robot has a single power distribution device (R613).'
            : `This build already has a ${d.ctrl ? 'controller' : d.short.toLowerCase()}.`,
        );
        return;
      }
    }
    if (!pos) {
      const R = Math.max(d.size[0], d.size[2]) / 2 + 0.6;
      outer: for (let r = 0; r < 26; r += 1.5)
        for (let a = 0; a < 6.28; a += 0.5) {
          const x = Math.cos(a) * r * 1.4,
            z = Math.sin(a) * r * 0.8;
          if (Math.abs(x) > 20 - R || Math.abs(z) > 12 - R) continue;
          if (
            ![...view.pv.values()].some(
              (b) =>
                Math.abs(b.group.position.x - x) < R + b.p.def.size[0] / 2 + 0.3 &&
                Math.abs(b.group.position.z - z) < R + b.p.def.size[2] / 2 + 0.3,
            )
          ) {
            pos = [x, 0, z];
            break outer;
          }
        }
      pos ||= [0, 0, 0];
    }
    const ids = [...sim.parts.values()].filter((p) => p.type === d.type).length + 1,
      p = sim.addPart(d.type, null, {
        pos,
        canId: d.can ? ids : undefined,
        ...o,
        name: o.name || (ids > 1 ? `${d.short} ${ids}` : undefined),
      });
    view.addPart(p);
    view.root.updateMatrixWorld(true);
    view.obs = null;
    view.shadow();
    driveBar();
    changed();
    return p;
  }
  function starter() {
    const P = [
      ['battery', [-15, 0, -6]],
      ['breaker', [-9.6, 0, 3.6]],
      [opt.pd, [-3.6, 0, 0]],
      [opt.ctrl, [5, 0, -7]],
      ['radio', [12.6, 0, -7]],
    ];
    go('sandbox');
    store.set({sandbox: null});
    [...sim.parts.keys()].forEach((k) => {
      sim.removePart(k);
      view.removePart(k);
    });
    P.forEach(([t, pos]) => addFree(PARTS[t], pos));
  }

  function check() {
    if (scene.guide)
      return [
        h('h2', {}, 'Nothing to inspect here'),
        h(
          'p',
          {style: 'margin-top:8px'},
          'This board only shows samples. In every other lesson, this tab checks your wiring and tells you what to fix.',
        ),
      ];
    if (lab?.faults)
      return [
        h('h2', {}, 'No inspector in the fault lab'),
        h(
          'p',
          {style: 'margin-top:8px'},
          'Find the faults the way you would in the pit: read the status lights, measure with the meter, tug-test wires and look at the heat view.',
        ),
        busUi(),
      ];
    const all = issues(),
      g = {bad: all.filter((i) => i.sev === 'bad'), warn: all.filter((i) => i.sev === 'warn'), todo: all.filter((i) => i.sev === 'todo')},
      list = (a, s) =>
        h(
          'ul',
          {cls: 'fs-list'},
          a.map((i) =>
            h(
              'li',
              {},
              h(
                'button',
                {onclick: () => focusRef(i.ref)},
                h('span', {cls: 'fs-s ' + s}, i.title, i.rule && h('span', {cls: 'fs-tag'}, i.rule)),
                h('span', {cls: 'fs-mu fs-sm'}, i.fix),
              ),
            ),
          ),
        );
    return [
      h(
        'h2',
        {},
        g.bad.length
          ? `${g.bad.length} problem${g.bad.length > 1 ? 's' : ''} to fix`
          : all.length
            ? 'No faults, some jobs left'
            : 'Everything checks out',
      ),
      g.bad.length ? list(g.bad, 'bad') : null,
      g.warn.length ? [h('h3', {style: 'margin-top:12px'}, 'Worth fixing'), list(g.warn, 'warn')] : null,
      g.todo.length ? [h('h3', {style: 'margin-top:12px'}, 'Not wired yet'), list(g.todo, 'todo')] : null,
      busUi(),
      h(
        'p',
        {cls: 'fs-mu fs-sm', style: 'margin-top:14px'},
        'Rule numbers are from the 2026 FRC inspection checklist. Check the 2027 manual after kickoff.',
      ),
    ];
  }
  function busUi() {
    const b = sim.buses.filter((x) => x.devs.length || x.swapped.length || x.term > 1);
    const T = {
      ok: 'Healthy',
      noterm: 'Missing a terminator',
      overterm: 'Too many terminators',
      short: 'CANH and CANL shorted',
      hot: 'Battery voltage on the bus',
      swap: 'A device is wired backwards',
      idle: 'Nothing on it',
    };
    return [
      h('h3', {style: 'margin-top:16px'}, 'CAN buses'),
      b.length
        ? h(
            'ul',
            {cls: 'fs-list'},
            b.map((x) =>
              h(
                'li',
                {},
                h(
                  'div',
                  {},
                  h('span', {cls: 'fs-s ' + (lab?.faults ? '' : x.state === 'ok' || x.state === 'idle' ? 'ok' : 'bad')}, x.name),
                  h(
                    'span',
                    {cls: 'fs-mu fs-sm'},
                    Live(() => {
                      const y = sim.buses.find((k) => k.id === x.id) || x;
                      return `${lab?.faults ? '' : T[y.state] + '. '}${y.devs.filter((d) => d.st.canOk).length} of ${y.devs.length + y.swapped.length} devices answering${lab?.faults ? '' : `, about ${Math.round(y.R)} Ω across the pair`}.`;
                    }),
                  ),
                ),
              ),
            ),
          )
        : h('p', {cls: 'fs-mu'}, 'No CAN chains yet.'),
    ];
  }

  // ── labs ────────────────────────────────────────────────────
  function labsUi() {
    return [
      h('h2', {}, 'Burn lab'),
      h('p', {cls: 'fs-mu', style: 'margin-top:6px'}, 'Predict what fails, run it, then replay it in slow motion. No real parts harmed.'),
      h(
        'ul',
        {cls: 'fs-list'},
        EXPERIMENTS.map((e) =>
          h(
            'li',
            {},
            h('button', {onclick: () => exp(e)}, h('span', {cls: 'fs-s'}, e.name), h('span', {cls: 'fs-mu fs-sm'}, SCENES[e.scene].name)),
          ),
        ),
      ),
      h('h2', {style: 'margin-top:20px'}, 'Fault lab'),
      h(
        'p',
        {cls: 'fs-mu', style: 'margin-top:6px'},
        'A finished robot with hidden faults. Find and fix them with the lights, the meter and your hands.',
      ),
      h(
        'div',
        {cls: 'fs-row'},
        btn('Easy: 1 fault', () => fault('basics', 1)),
        btn('Medium: 2 faults', () => fault(['elevator', 'pivot', 'rack', 'vision'][Math.floor(Math.random() * 4)], 2)),
        btn('Hard: 4 faults', () => fault('swerve', 4)),
      ),
    ];
  }
  function exp(e) {
    go(e.scene, {lab: {exp: e}, opt: {pd: 'pdh', ctrl: 'systemcore', cam: 'thriftiest', ncam: 2}});
    autoAll(sim, scene);
    e.set(sim);
    for (const p of [...sim.parts.values()]) view.syncFuses(p);
    for (const k of [...view.pv.keys()]) if (!sim.parts.has(k)) view.removePart(k);
    view.syncWires();
    view.focus(e.focus, Array.isArray(e.focus) ? 0.85 : 2.1);
    panel();
  }
  function expUi() {
    const e = lab.exp,
      ev = sim.events.filter((x) => x.sev !== 'info');
    return [
      h('h2', {}, e.name),
      h('p', {style: 'margin-top:8px'}, e.q),
      !lab.ran
        ? h(
            'div',
            {cls: 'fs-row'},
            btn(
              'Run it',
              () => {
                lab.ran = true;
                lab.t0 = sim.t;
                snd.clunk();
                e.run(sim);
                driveBar();
                panel();
              },
              'p',
            ),
            btn('Look at the wiring', () => view.focus(e.focus)),
          )
        : [
            h('h3', {}, 'What happened'),
            ev.length ? h('ul', {cls: 'fs-list'}, ev.slice(0, 7).map(evUi)) : h('p', {cls: 'fs-mu'}, 'Running. Watch the part…'),
            ev.length ? [h('h3', {style: 'margin-top:12px'}, 'Why'), h('p', {}, e.why)] : null,
            h(
              'div',
              {cls: 'fs-row'},
              ev.length ? btn('Replay slowly', () => startReplay(ev[0].t - 1.5, 0.25), 'p') : null,
              btn('Reset and run again', () => exp(e)),
            ),
          ],
      h(
        'div',
        {cls: 'fs-row'},
        btn('All labs', () => {
          const id = e.scene;
          go(id, {tab: 'labs'});
        }),
      ),
    ];
  }
  function fault(id, n) {
    go(id, {lab: {faults: []}});
    autoAll(sim, scene);
    lab.faults = injectFaults(sim, n);
    lab.t0 = performance.now();
    lab.hints = 0;
    for (const p of sim.parts.values()) view.syncFuses(p);
    view.syncWires();
    panel();
  }
  function faultUi() {
    const F = lab.faults,
      left = F.filter((f) => !faultFixed(sim, f));
    if (lab.done)
      return [
        h('h2', {}, lab.gave ? 'Here is what was wrong' : 'All faults fixed'),
        h(
          'p',
          {style: 'margin-top:8px'},
          lab.gave
            ? 'Look at each one, then try another robot.'
            : `You took ${lab.time} with ${lab.hints} hint${lab.hints === 1 ? '' : 's'}.`,
        ),
        h(
          'ul',
          {cls: 'fs-list'},
          F.map((f) =>
            h(
              'li',
              {},
              h(
                'button',
                {onclick: () => focusRef(f.ref.split('/')[0])},
                h('span', {cls: 'fs-s'}, f.d),
                h(
                  'span',
                  {cls: 'fs-mu fs-sm'},
                  sim.wires.has(f.ref) ? sim.wname(sim.wires.get(f.ref)) : sim.parts.get(f.ref.split('/')[0])?.name || '',
                ),
              ),
            ),
          ),
        ),
        h(
          'div',
          {cls: 'fs-row'},
          btn('Another robot', () => fault(scene.id, F.length), 'p'),
          btn('All labs', () => go(scene.id, {tab: 'labs'})),
        ),
      ];
    const finish = (g) => {
      const s = Math.round((performance.now() - lab.t0) / 1000);
      lab.time = `${Math.floor(s / 60)} min ${s % 60} s`;
      lab.done = true;
      lab.gave = g;
      panel();
    };
    return [
      h('h2', {}, `${F.length} hidden fault${F.length > 1 ? 's' : ''}`),
      h(
        'p',
        {style: 'margin-top:8px'},
        'The robot is wired but something is wrong. Turn it on, read the lights, then find and fix each fault.',
      ),
      h(
        'ul',
        {style: 'padding-left:18px'},
        h('li', {}, 'No lights at all points to power.'),
        h('li', {}, 'Red lights on several devices points to CAN.'),
        h('li', {}, 'With the main breaker off, a healthy CAN pair reads about 60 Ω.'),
        h('li', {}, 'A motor that works but runs a hot wire points to gauge or a loose joint.'),
      ),
      h(
        'p',
        {cls: 'fs-mu'},
        'Time ',
        Live(() => {
          const s = Math.round((performance.now() - lab.t0) / 1000);
          return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        }),
      ),
      lab.hint && h('p', {}, h('strong', {}, 'Hint: '), lab.hint),
      h(
        'div',
        {cls: 'fs-row'},
        btn(
          'Check my work',
          () => {
            if (!left.length) {
              finish(false);
              snd.click();
            } else say(`${F.length - left.length} of ${F.length} fixed`, 'Keep looking.');
          },
          'p',
        ),
        btn('Hint', () => {
          const f = left[lab.hints % left.length];
          if (!f) return;
          lab.hints++;
          lab.hint = {
            swapcan: 'Look closely at the yellow and green wires at each connector.',
            fuse: 'Something has a wire but no lights. Follow it back to its channel.',
            loose: 'Tug-test the power wires.',
            cut: 'Follow the CAN chain. Where do the red lights start?',
            thin: 'Compare the thickness of the motor wires.',
            term: 'Measure a CAN pair with the power off.',
            dup: 'Compare the CAN IDs of the motors.',
          }[f.k];
          panel();
        }),
        btn('Give up', () => finish(true)),
      ),
    ];
  }

  // ── replay ──────────────────────────────────────────────────
  const evUi = (e) =>
    h(
      'li',
      {},
      h(
        'button',
        {onclick: () => startReplay(e.t - 1.5, 0.25)},
        h('span', {cls: 'fs-s ' + e.sev}, e.title, h('span', {cls: 'fs-tag'}, `${e.t.toFixed(1)} s`)),
        h('span', {cls: 'fs-mu fs-sm'}, e.why, h('br'), h('strong', {}, 'Fix: '), e.fix),
      ),
    );
  function startReplay(t, sp = 1) {
    if (rec.length < 2) return;
    play = {t: Math.max(rec[0].t, Math.min(t, rec[rec.length - 1].t)), sp, run: true};
    rp.hidden = false;
    view.smokeClear();
    toasts.replaceChildren();
    tab = 'replay';
    root.classList.remove('min');
    panel();
  }
  function stopReplay() {
    if (!play) return;
    play = null;
    rp.hidden = true;
    view.smokeClear();
    if (scene) panel();
  }
  function replay() {
    if (rec.length < 5)
      return [
        h('h2', {}, 'Replay'),
        h(
          'p',
          {style: 'margin-top:8px'},
          'The last 90 seconds are always recorded. Turn the power on, make something happen, then come back to step through it.',
        ),
      ];
    const a = rec[0].t,
      b = rec[rec.length - 1].t,
      ev = sim.events.filter((e) => e.t >= a && e.sev !== 'info'),
      rng = h('input', {
        type: 'range',
        min: a,
        max: b,
        step: 0.05,
        value: play?.t ?? b,
        'aria-label': 'Replay time',
        oninput: () => {
          if (!play) startReplay(+rng.value);
          else {
            play.t = +rng.value;
            play.run = false;
          }
        },
      });
    if (play)
      live.push([
        rng,
        () => {
          if (document.activeElement !== rng || play?.run) rng.value = play?.t ?? b;
          return null;
        },
      ]);
    return [
      h('h2', {}, 'Replay'),
      h(
        'div',
        {cls: 'fs-time'},
        ev.map((e) => h('i', {cls: e.sev, title: e.title, style: `left:${((e.t - a) / (b - a)) * 100}%`})),
        rng,
      ),
      h(
        'div',
        {cls: 'fs-row'},
        btn(
          play?.run ? 'Pause' : 'Play',
          () => {
            if (!play) startReplay(a);
            else {
              if (play.t >= b - 0.1) play.t = a;
              play.run = !play.run;
              panel();
            }
          },
          'p',
        ),
        pick(
          play?.sp ?? 1,
          [
            [0.1, '0.1× speed'],
            [0.25, '0.25× speed'],
            [1, 'Normal speed'],
            [3, '3× speed'],
          ],
          (v) => {
            if (play) play.sp = +v;
            else startReplay(a, +v);
          },
          'Speed',
        ),
        play && btn('Back to live', stopReplay),
      ),
      play &&
        kv(
          ['Time', Live(() => `${(play?.t ?? 0).toFixed(1)} s`)],
          ['Battery', Live(() => `${f1(cur?.V || 0)} V`)],
          ['Total current', Live(() => `${f1(cur?.I || 0)} A`)],
        ),
      h('h3', {style: 'margin-top:8px'}, 'Events'),
      ev.length ? h('ul', {cls: 'fs-list'}, ev.map(evUi)) : h('p', {cls: 'fs-mu'}, 'Nothing went wrong in this recording.'),
    ];
  }

  // Change a build option and keep the robot wired if it was
  function rebuild(k, v) {
    opt[k] = v;
    store.set({opt});
    const id = scene.id,
      full = sim.wires.size > 0 && allLinks(scene).every((l) => linkState(sim, l).done);
    go(id);
    if (full) {
      autoAll(sim, scene);
      for (const p of sim.parts.values()) view.syncFuses(p);
      changed();
    }
  }
  function camUi() {
    const row = (t, e) => h('label', {cls: 'fs-opt'}, h('span', {}, t), e),
      tur = scene.id === 'turret',
      cur = tur && opt.cam === 'mix' ? 'thriftiest' : opt.cam;
    return h(
      'div',
      {cls: 'fs-mod'},
      row(
        'Camera',
        pick(
          cur,
          Object.entries(CAMS)
            .filter(([k]) => !tur || k !== 'mix')
            .map(([k, c]) => [k, c.name]),
          (v) => rebuild('cam', v),
          'Camera',
        ),
      ),
      !tur &&
        cur !== 'limelight' &&
        row(
          'How many',
          pick(
            opt.ncam,
            [2, 3, 4].map((n) => [n, `${n} USB cameras`]),
            (v) => rebuild('ncam', +v),
            'Number of USB cameras',
          ),
        ),
      h('p', {cls: 'fs-mu fs-sm'}, CAMS[cur].note),
    );
  }
  // Swerve module, gearing and motor choices
  function moduleUi() {
    const m = MODULES[opt.module] || MODULES.mk5n,
      keys = Object.keys(m.drive),
      set = rebuild,
      ratio = m.drive[keys[opt.ratio]] || m.drive[keys[1]],
      rpm = PARTS[opt.dm].motor.rpm,
      row = (t, e) => h('label', {cls: 'fs-opt'}, h('span', {}, t), e);
    return h(
      'div',
      {cls: 'fs-mod'},
      row(
        'Module',
        pick(
          opt.module,
          Object.entries(MODULES).map(([k, v]) => [k, v.name]),
          (v) => set('module', v),
          'Swerve module',
        ),
      ),
      row(
        'Drive ratio',
        pick(
          opt.ratio,
          keys.map((k, i) => [i, `${k}, ${m.drive[k].toFixed(2)}:1`]),
          (v) => set('ratio', +v),
          'Drive ratio',
        ),
      ),
      row(
        'Drive motor',
        pick(
          opt.dm,
          [
            ['x60', 'Kraken X60'],
            ['x44', 'Kraken X44'],
          ],
          (v) => set('dm', v),
          'Drive motor',
        ),
      ),
      row(
        'Steer motor',
        pick(
          m.sm.includes(opt.sm) ? opt.sm : m.sm[0],
          m.sm.map((k) => [k, PARTS[k].short]),
          (v) => set('sm', v),
          'Steer motor',
        ),
      ),
      h(
        'p',
        {cls: 'fs-mu fs-sm'},
        `${m.note} Steering ${m.steer.toFixed(1)}:1. Free speed ${((rpm / ratio / 60) * Math.PI * (4 / 12)).toFixed(1)} ft/s.`,
      ),
      btn('Look inside this module', () => closeUp({module: 'FR'}), 'p'),
      ...realPart(opt.module),
    );
  }

  function setup() {
    return [
      h('h2', {}, 'Setup'),
      h('h3', {style: 'margin-top:14px'}, 'Power hub'),
      pick(
        opt.pd,
        [
          ['pdh', 'REV PDH'],
          ['pdp', 'CTRE PDP'],
          ['pdp2', 'CTRE PDP 2.0'],
        ],
        (v) => {
          opt.pd = v;
          store.set({opt});
          go(scene.id, {tab: 'setup'});
        },
        'Power hub',
      ),
      h('h3', {style: 'margin-top:14px'}, 'Robot controller'),
      pick(
        opt.ctrl,
        [
          ['systemcore', 'SystemCore (2027)'],
          ['roborio', 'roboRIO 2.0 (2026)'],
        ],
        (v) => {
          opt.ctrl = v;
          store.set({opt});
          go(scene.id, {tab: 'setup'});
        },
        'Controller',
      ),
      h('p', {cls: 'fs-mu fs-sm', style: 'margin-top:6px'}, 'Changing either one restarts the lesson.'),
      h('h3', {style: 'margin-top:14px'}, 'Motors'),
      chk('Current limits set in code', sim.limits, (v) => {
        sim.limits = v;
      }),
      h('p', {cls: 'fs-mu fs-sm'}, 'On: 40 A supply and 100 A stator per motor. Off: only the breaker stands between a stall and smoke.'),
      h('h3', {style: 'margin-top:14px'}, 'Picture quality'),
      pick(
        view.quality,
        [
          ['auto', 'Automatic'],
          ['low', 'Low (older phones)'],
          ['high', 'High (full resolution)'],
          ['ultra', 'Ultra (fast graphics card)'],
        ],
        (v) => {
          view.setQuality(v);
          store.set({q: v});
        },
        'Quality',
      ),
      h('h3', {style: 'margin-top:18px'}, 'How accurate is it?'),
      h(
        'p',
        {cls: 'fs-sm fs-mu', style: 'margin-top:6px'},
        'Voltages, currents, wire resistance and snap-action breaker timing follow published data. Heating speed, fuse curves, boot times and damage limits are simplified. Where a maker does not state reverse-polarity protection, the simulator assumes the part burns. Every part is redrawn by hand to match the maker’s own CAD, drawings and product photos. No maker files are copied, so small details can differ. Motor wiring covers are left off so you can see the terminals. Open any part to find links to the real one. Swerve modules use the real sizes and gear ratios, but the gear trains are simplified and the robot has no mass or wheel slip. The workshop photo is a CC0 image from Poly Haven. Always check the real manual before you wire a robot.',
      ),
    ];
  }

  // ── loop ────────────────────────────────────────────────────
  let cur = null,
    uiT = 0;
  const labEl = new Map();
  function frameAt(t) {
    let lo = 0,
      hi = rec.length - 1;
    while (lo < hi) {
      const m = (lo + hi + 1) >> 1;
      if (rec[m].t <= t) lo = m;
      else hi = m - 1;
    }
    const a = rec[lo],
      b = rec[lo + 1];
    if (!b) return a;
    const k = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))),
      P = {};
    for (const id in a.P) {
      const x = a.P[id],
        y = b.P[id];
      P[id] = y ? {...x, ang: x.ang + (y.ang - x.ang) * k, T: x.T + (y.T - x.T) * k} : x;
    }
    return {...a, P, M: a.M.map((v, i) => v + ((b.M[i] ?? v) - v) * k), C: a.C && a.C.map((v, i) => v + ((b.C?.[i] ?? v) - v) * k)};
  }
  function tick(now) {
    if (dead) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    last = now;
    if (document.hidden) return;
    if (!play) padStep(padRead());
    if (play) {
      if (play.run) {
        play.t += dt * play.sp;
        const e = rec[rec.length - 1].t;
        if (play.t >= e) {
          play.t = e;
          play.run = false;
          if (tab === 'replay') panel();
        }
      }
      cur = frameAt(play.t);
      view.apply(cur, dt * Math.min(1, play.run ? Math.max(play.sp, 0.3) : 0.02));
    } else {
      acc = Math.min(acc + dt, 0.12);
      while (acc >= 0.02) {
        sim.step(0.02);
        acc -= 0.02;
        if (sim.after && sim.t - (lab?.t0 || 0) > sim.after.t) {
          const a = sim.after;
          sim.after = null;
          a.fn();
        }
        if (sim.wantEnable && !sim.enableBlock()) {
          sim.links();
          if (sim.comms) enable(true);
        }
        if (sim.t - recT >= 0.1 || sim.t < recT) {
          recT = sim.t;
          rec.push(sim.frame());
          if (rec.length > 900) rec.shift();
        }
      }
      cur = sim.frame();
      view.apply(cur, dt);
      if (sim.enabled && !flags.moved && [...sim.parts.values()].some((p) => p.def.motor && Math.abs(p.st.w) > 200)) {
        flags.moved = true;
      }
      let w = 0,
        z = false;
      for (const p of sim.parts.values()) if (p.def.motor) w = Math.max(w, Math.abs(p.st.w));
      for (const k in cur.W) if (cur.W[k].T > 200 && !cur.W[k].cut) z = true;
      snd.update(w, z);
    }
    view.render(dt);
    placeLabels();
    uiT += dt;
    if (uiT > 0.16 && spd) spd.textContent = `${(cur?.v || 0).toFixed(1)} ft/s`;
    if (uiT > 0.16) {
      uiT = 0;
      rV.textContent = f1(cur?.V || 0);
      rI.textContent = f1(Math.abs(cur?.I || 0));
      rV.style.color = cur?.V && cur.V < 8 ? 'var(--bad)' : '';
      rS.textContent = play ? 'REPLAY' : sim.enabled ? 'ENABLED' : main()?.st.lever ? 'DISABLED' : 'OFF';
      swUi();
      for (const [e, fn] of live) {
        const t = fn();
        if (t !== null && e.textContent !== t) e.textContent = t;
      }
      if (
        !play &&
        ['learn', 'check'].includes(tab) &&
        sigNow() !== stepSig &&
        !body.contains(document.activeElement?.closest?.('select,input'))
      )
        panel();
      if (lab?.exp && lab.ran && lab.n !== sim.events.length && tab === 'learn') {
        lab.n = sim.events.length;
        panel();
      }
    }
  }
  function placeLabels() {
    const want = labels ? [...view.pv.keys()] : sel?.part ? [sel.part] : [];
    for (const [k, e] of labEl)
      if (!want.includes(k)) {
        e.remove();
        labEl.delete(k);
      }
    for (const k of want) {
      const p = view.screen(k);
      let e = labEl.get(k);
      if (!e) {
        e = h('div', {cls: 'fs-lab'});
        labs.append(e);
        labEl.set(k, e);
      }
      if (!p) {
        e.style.display = 'none';
        continue;
      }
      e.style.display = '';
      e.textContent = sim.parts.get(k)?.name || '';
      e.classList.toggle('on', sel?.part === k);
      e.style.transform = `translate(-50%,-100%) translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
    }
  }

  go(start || location.hash.slice(1) || saved.last || 'basics');
  raf = requestAnimationFrame(tick);
  const api = {
    sim,
    view,
    go,
    exp,
    fault,
    auto,
    setTool,
    EXPERIMENTS,
    get scene() {
      return scene;
    },
    tick: (n = 1, dt = 0.02) => {
      for (let i = 0; i < n; i++) {
        sim.step(dt);
        if (sim.after && sim.t - (lab?.t0 || 0) > sim.after.t) {
          const a = sim.after;
          sim.after = null;
          a.fn();
        }
        if (sim.wantEnable && !sim.enableBlock()) {
          sim.links();
          if (sim.comms) enable(true);
        }
        if (sim.t - recT >= 0.1) {
          recT = sim.t;
          rec.push(sim.frame());
        }
      }
      cur = sim.frame();
    },
    power,
    enable,
    togglePad,
    closeUp,
    padStep: () => padStep(padRead()),
    get pad() {
      return pad;
    },
    startReplay,
    stop: () => cancelAnimationFrame(raf),
    panel,
  };
  root.__sim = api;
  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    removeEventListener('keydown', key);
    snd.toggle(false);
    snd.ac?.close?.();
    pad?.dispose();
    view.dispose();
    root.remove();
  };
}
