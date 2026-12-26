// Puts the pieces on the page: 3D workshop, Tuner window, Driver Station, hands-on controls and the guide.
import {h, icon} from './dom.js';
import {CHAPTERS} from './lessons.js';
import {MODS, MOD_NAME, World} from './sim.js';
import {Stage, VIEWS, ledAt} from './stage.js';
import {css} from './style.js';
import {Tuner} from './ui.js';
import {WIRES} from './loom.js';

const KEY = 'tuner-walkthrough';
const VIEW_OF = (k) => (k === 'fly' ? 'bench' : /^elev/.test(k) ? 'gearbox' : k === 'range' ? 'carriage' : /^[dsc](FL|FR|BL|BR)$/.test(k) ? 'm' + k.slice(1) : k === 'candle' ? 'candle' : 'devices');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function mount(host, {load, pic, fast = false, low} = {}) {
  const small = Math.min(innerWidth, innerHeight) < 560 || matchMedia('(pointer: coarse)').matches,
    world = new World();
  let store = {};
  try {
    store = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {}
  for (const m of MODS) {
    if (/^(side|front)$/.test(store.place?.way?.[m])) world.place.way[m] = store.place.way[m];
    if (Number.isFinite(store.place?.angle?.[m])) world.place.angle[m] = store.place.angle[m];
  }
  const G = {hits: {}, hitAt: 0, ch: 0, st: 0, ok: false, busy: false, auto: false, free: false, done: new Set(store.done || []), sound: false, big: false};
  const root = h('div', {c: 'txa'});
  if (!document.getElementById('txa-css')) document.head.append(h('style', {id: 'txa-css'}, css));
  const glBox = h('div', {c: 'glb'}),
    labels = h('div', {c: 'labels'}),
    loading = h('div', {c: 'loading'}, h('b', {}, 'Building the workshop'), h('div', {c: 'prog'}, h('i')), h('small', {}, 'Loading the 3D models')),
    hands = h('div', {c: 'hands off'}),
    ds = h('div', {c: 'ds'}),
    guide = h('section', {c: 'guide', 'aria-live': 'polite'}),
    winBox = h('div', {c: 'win'}),
    winIn = h('div', {c: 'win-in'}),
    ring = h('div', {c: 'ring'}),
    cur = h('div', {c: 'cur', html: '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2l19 13-8.5 1.5L18 26l-4 2-4.5-9.5L3 24z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>'});
  const tools3 = h('div', {c: 'tools3'});
  winBox.append(winIn);
  const left = h('div', {c: 'left'}, h('div', {c: 'scene'}, glBox, labels, tools3, hands, loading), ds, guide);
  root.append(left, h('div', {c: 'right'}, winBox), ring, cur);
  host.append(root);

  // What this person has pressed in this step, so the ring can move on to the next thing
  const note = (e) => {
    const t = e.target.closest?.('[data-t]')?.dataset.t;
    if (!t) return;
    // The page is redrawn between press and release on the elevator track, so that one counts from the press
    if ((e.type === 'pointerdown') !== (t === 'ev-track')) return;
    if (e.type !== 'input') G.hits[t] = (G.hits[t] || 0) + 1;
    G.hitAt = world.t;
  };
  for (const k of ['click', 'wheel', 'input', 'pointerdown']) root.addEventListener(k, note, {capture: true, passive: true});

  // Tuner window ------------------------------------------------------------------------------------------
  let scale = 1,
    flash = null,
    hover = null;
  const T = new Tuner(winIn, world, {
    fast,
    pic,
    ledAt,
    viewOf: VIEW_OF,
    scale: () => scale,
    view: (v) => go(v),
    hover: (k) => (hover = k),
    flash: (k) => (flash = {k, t: world.t + 2.4}),
    tune: (notes) => sing(notes),
  });
  const fit = () => {
    const w = winBox.clientWidth,
      hh = winBox.clientHeight;
    if (!w) return;
    const tight = w < 700 || matchMedia('(max-width: 1080px)').matches;
    scale = tight ? Math.max(0.56, Math.min(1, w / 1120)) : Math.min(1.35, w / 1120, hh / 700);
    const H = tight ? 740 : Math.max(640, hh / scale);
    Object.assign(winIn.style, {width: (tight ? Math.max(1120, w / scale) : w / scale) + 'px', height: H + 'px', transform: `scale(${scale})`});
    winBox.classList.toggle('tight', tight);
    winBox.style.minHeight = tight ? Math.ceil(H * scale) + 'px' : '';
  };
  const ro = new ResizeObserver(fit);
  ro.observe(winBox);
  fit();

  // 3D --------------------------------------------------------------------------------------------------
  let stage = null,
    manual = false;
  const go = (v) => {
    if (v && !manual) stage?.view(v, fast ? 0 : 1.3);
  };
  try {
    stage = new Stage(glBox, world, load, {low: low ?? small});
    stage
      .build((p) => (loading.querySelector('i').style.width = p * 100 + '%'))
      .then(() => {
        loading.remove();
        const s = step();
        if (s?.view) stage.view(s.view, fast ? 0 : 2);
      })
      .catch((e) => fail(e));
  } catch (e) {
    fail(e);
  }
  function fail(e) {
    console.error(e);
    loading.replaceChildren(h('b', {}, 'The 3D view could not start'), h('small', {}, 'It needs WebGL 2. The Tuner window and the lessons still work.'));
  }
  glBox.addEventListener('pointermove', (e) => {
    if (e.buttons || e.pointerType === 'touch') return;
    const n = performance.now();
    if (n - (G.pickAt || 0) < 90) return;
    G.pickAt = n;
    G.over = stage?.pick(e) || null;
    glBox.style.cursor = G.over ? 'pointer' : '';
  });
  glBox.addEventListener('pointerleave', () => (G.over = null));
  let downAt = null;
  glBox.addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
  glBox.addEventListener('click', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
    const k = stage?.pick(e),
      d = k && world.get(k);
    if (d && world.online && !T.dialog && !G.busy) T.showDevice(d);
  });
  const EXTRA = {systemcore: 'Systemcore', pdh: 'Power Distribution Hub', breaker: '120 A main breaker', radio: 'Radio', battery: '12 V battery', rsl: 'Robot Signal Light (RSL)', canivore: 'CANivore'};
  const nameOf = (k) => world.get(k)?.name || EXTRA[k] || '';
  const tags = new Map();
  function drawTags() {
    const want = new Map();
    if (stage?.ready) {
      if (G.labels) for (const k of [...Object.keys(EXTRA), ...world.devices.map((d) => d.key)]) want.set(k, '');
      if (flash && flash.t > world.t) want.set(flash.k, 'hot');
      for (const k of [hover, G.over]) if (k) want.set(k, want.get(k) || 'on');
    }
    for (const [k, e] of tags) if (!want.has(k)) (e.remove(), tags.delete(k));
    for (const [k, c] of want) {
      let e = tags.get(k);
      if (!e) {
        e = h('span', {c: 'tag'});
        labels.append(e);
        tags.set(k, e);
      }
      const p = stage.screen(k);
      if (!p) {
        e.style.display = 'none';
        continue;
      }
      const n = nameOf(k),
        d = world.get(k),
        t = d ? `${n}  ·  ID ${d.id}` : n;
      if (e.textContent !== t) e.textContent = t;
      e.className = 'tag ' + c;
      e.style.display = '';
      e.style.transform = `translate(${p[0]}px, ${p[1]}px) translate(-50%, -130%)`;
    }
  }
  function drawTools3() {
    const b = (t, ic, label, on, f) => h('button', {c: 'ic' + (on ? ' on' : ''), t, title: label, 'aria-label': label, 'aria-pressed': String(!!on), onclick: f}, ic);
    tools3.replaceChildren(
      ...[
        ['shop', 'Shop'],
        ['devices', 'Robot'],
        ['bench', 'Wheel'],
        ['lift', 'Elevator'],
      ].map(([v, l]) => h('button', {c: 'vb', t: 'view-' + v, onclick: () => (stage && (stage.viewName = ''), stage?.view(v, 1.1))}, l)),
      h('button', {c: 'vb' + (G.place ? ' on' : ''), t: 'view-place', title: 'Choose how the swerve modules sit and where each wheel points', 'aria-pressed': String(!!G.place), onclick: () => {
        G.place = !G.place;
        if (G.place) (stage && (stage.viewName = ''), go('place'));
        drawHands(handsNow());
        drawTools3();
      }}, 'Modules'),
      h('i', {c: 'sp'}),
      b('names', icon('info', 17), 'Show part names and wire colours', G.labels, () => ((G.labels = !G.labels), drawTools3())),
      b('bumpers', icon('grid', 17), 'Bumpers on or off', stage?.bumpersOn, () => (stage && (stage.bumpersOn = stage.bumpersOn == null ? true : stage.bumpersOn ? false : undefined), drawTools3())),
      b('sound', icon('bell', 17), 'Motor sound', G.sound, () => ((G.sound = !G.sound), G.sound ? audio() : hush(), drawTools3())),
      b('big', icon('open', 17), 'Larger 3D view', G.big, () => ((G.big = !G.big), root.classList.toggle('big', G.big), drawTools3())),
    );
    labels.querySelector('.wkey')?.remove();
    if (G.labels)
      labels.append(
        h(
          'div',
          {c: 'wkey'},
          WIRES.map(([, c, n, use]) => h('div', {}, h('i', {style: {background: c}}), h('b', {}, n), ' ' + use)),
        ),
      );
  }
  drawTools3();

  // Hands: what you would do to the real robot ---------------------------------------------------------------
  let handKind = null;
  const stick = [0, 0, 0],
    keys = {};
  const handsNow = () => (G.place ? 'place' : step()?.hands || (G.free ? G.freeHands : null));
  function drawHands(kind) {
    if (stage) stage.placing = kind === 'place';
    root.classList.toggle('placing', kind === 'place');
    if (kind === handKind) return;
    handKind = kind;
    const b = (t, l, f) => h('button', {c: 'hb', t, onclick: f}, l),
      rng = (t, l, max, v, f, u, min = 0) => {
        const o = h('b', {}, v + u);
        return h('label', {c: 'hr'}, l, h('input', {type: 'range', t, min, max, step: 0.5, value: v, 'aria-label': l, oninput: (e) => (f(+e.target.value), (o.textContent = (+e.target.value).toFixed(0) + u))}), o);
      };
    const m = () => T.sw.sel;
    const set = {
      fly: () => [b('h-shot', 'Shoot a ball', () => world.shot()), b('h-drag', 'Drag on the wheel', (e) => ((world.fly.drag = world.fly.drag ? 0 : 0.35), e.currentTarget.classList.toggle('on', !!world.fly.drag)))],
      lift: () => [
        rng('h-lift', 'Lift the carriage by hand', 42, Math.round(world.elev.y), (v) => (world.elev.hand = v), ' in'),
        b('h-drop', 'Let go', () => (world.elev.hand = null)),
        b('h-ball', 'Game piece', (e) => ((world.elev.ball = !world.elev.ball), e.currentTarget.classList.toggle('on', world.elev.ball))),
      ],
      tilt: () => [rng('h-tilt', 'Tilt the robot to its right', 35, 0, (v) => (world.get('pigeon').tilt = v), '°')],
      wheel: () => [
        b('h-turn', 'Turn the wheel', () => {
          world.swerve.turn('FL', world.swerve.angle('FL') + 0.3);
          T.log('turned');
        }),
      ],
      // Set up the modules: which way each one is bolted in, and where its wheel points
      place: () => {
        const {way, angle} = world.place,
          k = G.placing || 'FL',
          sw = world.swerve,
          again = () => ((handKind = null), drawHands('place')),
          act = (f) => () => {
            if (sw.mode === 'drive') return T.toast('Put the robot back on its blocks first: start the chapter again.', 1);
            f();
            T.log('placed');
            save();
            again();
          },
          point = (m, to) => {
            angle[m] = to - Math.round(to);
            sw.turn(m, angle[m]);
          },
          all = (v) => act(() => MODS.forEach((m) => (way[m] = v))),
          pick = (t, l, on, f) => h('button', {c: 'hb' + (on ? ' on' : ''), t, 'aria-pressed': String(on), onclick: f}, l),
          off = angle[k] - sw.bevel(k);
        return [
          h('div', {c: 'hg'}, 'Motors along the', pick('pl-side', 'sides', MODS.every((m) => way[m] === 'side'), all('side')), pick('pl-front', 'front and back', MODS.every((m) => way[m] === 'front'), () => ((G.hits['pl-side'] = 1), all('front')()))),
          h('div', {c: 'hg'}, MODS.map((m) => h('button', {c: 'hb' + (m === k ? ' on' : ''), t: 'pl-' + m, title: MOD_NAME[m], 'aria-label': MOD_NAME[m], 'aria-pressed': String(m === k), onclick: () => ((G.placing = m), again())}, m)), b('pl-turn', 'Turn ' + k + ' module', act(() => (way[k] = way[k] === 'side' ? 'front' : 'side')))),
          rng('pl-angle', k + ' wheel', 180, Math.round((off - Math.round(off)) * 360), (v) => {
            if (sw.mode === 'drive') return;
            point(k, sw.bevel(k) + v / 360);
            T.log('placed');
            save();
          }, '°', -180),
          b('pl-straight', 'All wheels straight', act(() => MODS.forEach((m) => point(m, sw.bevel(m))))),
          h('small', {}, 'Green: the wheel. Yellow dot: its bevel gear, which must face the centre.'),
        ];
      },
      align: () => [b('h-straight', 'Wheel straight, bevel to centre', () => world.swerve.turn(m(), world.swerve.bevel(m()))), b('h-flip', 'Wheel straight, bevel facing out', () => world.swerve.turn(m(), world.swerve.bevel(m()) + 0.5))],
      drive: () => {
        if (world.swerve.mode !== 'drive')
          return [
            b('h-floor', 'Put it on the floor', () => {
              if (T.sw.drive !== 'ok') return T.toast('Pass both verification tests first.', 1);
              world.swerve.start();
              T.log('floor');
              stage && (stage.viewName = '');
              go('drive');
              handKind = null;
            }),
          ];
        const knob = h('i'),
          pad = h('div', {c: 'pad', t: 'h-pad', role: 'application', 'aria-label': 'Drive stick'}, knob),
          mv = (e) => {
            const r = pad.getBoundingClientRect(),
              x = ((e.clientX - r.left) / r.width) * 2 - 1,
              y = 1 - ((e.clientY - r.top) / r.height) * 2,
              l = Math.max(1, Math.hypot(x, y));
            stick[0] = x / l;
            stick[1] = y / l;
            knob.style.transform = `translate(${stick[0] * 26}px, ${-stick[1] * 26}px)`;
          },
          up = () => ((stick[0] = stick[1] = 0), (knob.style.transform = ''));
        pad.onpointerdown = (e) => (pad.setPointerCapture?.(e.pointerId), (pad.on = 1), mv(e));
        pad.onpointermove = (e) => pad.on && mv(e);
        pad.onpointerup = pad.onpointercancel = () => ((pad.on = 0), up());
        const hold = (t, l, v) => {
          const e = b(t, l);
          e.onpointerdown = () => (stick[2] = v);
          e.onpointerup = e.onpointerleave = () => (stick[2] = 0);
          return e;
        };
        return [pad, hold('h-left', '⟲ Turn', 0.6), hold('h-right', 'Turn ⟳', -0.6), h('small', {}, 'W A S D, Q E, or a controller')];
      },
    }[kind];
    hands.replaceChildren(...(set ? [h('span', {c: 'hl'}, icon('hand', 16), 'Your hands'), ...set()] : []));
    hands.classList.toggle('off', !set);
  }
  const key = (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if ('wasdqe'.includes(k) && world.swerve.mode === 'drive') ((keys[k] = e.type === 'keydown'), e.preventDefault());
    if (e.type !== 'keydown') return;
    if (k === 'enter' && world.ds.enabled && e.target === document.body) world.enable(false);
    if (k === 'escape') (T.menu ? T.closeMenu() : T.dialog && T.shut(), (G.auto = false));
  };
  addEventListener('keydown', key);
  addEventListener('keyup', key);
  function readSticks() {
    const c = [stick[0] + (keys.d ? 0.7 : 0) - (keys.a ? 0.7 : 0), stick[1] + (keys.w ? 0.7 : 0) - (keys.s ? 0.7 : 0), stick[2] + (keys.q ? 0.6 : 0) - (keys.e ? 0.6 : 0)],
      g = [...(navigator.getGamepads?.() || [])].find((q) => q?.connected),
      dz = (v) => (Math.abs(v) < 0.12 ? 0 : v);
    if (g) ((c[0] += dz(g.axes[0] || 0)), (c[1] -= dz(g.axes[1] || 0)), (c[2] -= dz(g.axes[2] || 0) * 0.8));
    world.swerve.cmd = c.map((v) => Math.max(-1, Math.min(1, v)));
  }

  // Driver Station ---------------------------------------------------------------------------------------------
  let dsKey = '';
  function drawDs() {
    const w = world,
      code = !!w.server,
      k = [w.ds.enabled, w.net.link, code].join();
    if (k !== dsKey) {
      dsKey = k;
      const lamp = (l, ok) => h('span', {c: 'lamp ' + (ok ? 'ok' : '')}, h('i'), l);
      ds.replaceChildren(
        h('b', {c: 'dsn'}, 'Driver Station'),
        h('button', {c: 'de' + (w.ds.enabled ? ' on' : ''), t: 'ds-enable', onclick: () => (w.server ? w.enable(true) : T.toast('Connect and start diagnostics first.', 1))}, 'Enable'),
        h('button', {c: 'dd2' + (w.ds.enabled ? '' : ' on'), t: 'ds-disable', onclick: () => w.enable(false)}, 'Disable'),
        lamp('Comms', w.net.link),
        lamp('Code', code),
        h('span', {c: 'volt'}),
      );
    }
    const v = w.bat.toFixed(1) + ' V',
      e = ds.querySelector('.volt');
    if (e.textContent !== v) e.textContent = v;
  }

  // Guide --------------------------------------------------------------------------------------------------------
  const chapter = () => CHAPTERS[G.ch],
    step = () => (G.free ? null : chapter().steps[G.st]);
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ch: G.ch, st: G.st, done: [...G.done], place: world.place}));
    } catch {}
  };
  function open(ch, st = 0) {
    G.token = (G.token || 0) + 1;
    G.ch = ch;
    G.busy = false;
    world.reset();
    T.jobs = [];
    T.shots0 = 0;
    T.reset();
    CHAPTERS[ch].set(T);
    T.draw();
    handKind = null;
    if (stage?.ready) stage.viewName = '';
    enter(st);
  }
  function enter(i) {
    G.st = i;
    G.ok = false;
    if (G.place) ((G.place = false), drawTools3());
    T.events = {};
    G.hits = {};
    T.shots0 = world.shots || 0;
    const s = step();
    if (s) {
      go(s.view);
      if (s.scroll) setTimeout(() => find(s.scroll)?.scrollIntoView?.({block: 'nearest', behavior: 'smooth'}), 60);
    }
    drawHands(handsNow());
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
  function drawGuide() {
    const c = chapter(),
      s = step(),
      btn = (t, l, f, cl = '') => h('button', {c: 'gbn ' + cl, t, onclick: f}, l);
    const sel = h(
      'select',
      {t: 'g-chapter', 'aria-label': 'Chapter', onchange: (e) => ((G.end = false), e.target.value === 'free' ? freePlay() : ((G.free = false), open(+e.target.value)))},
      CHAPTERS.map((q, i) => h('option', {value: i, selected: !G.free && i === G.ch}, `${G.done.has(q.id) ? '✓ ' : ''}${i + 1}. ${q.name}`)),
      h('option', {value: 'free', selected: G.free}, 'Free play: use everything'),
    );
    const head = h('header', {}, sel, s && !G.end ? h('span', {}, `Step ${G.st + 1} of ${c.steps.length}`, G.ok ? h('b', {c: 'okc'}, '  ✓ Done') : '') : '');
    if (G.free) {
      const kinds = [
        ['fly', 'Flywheel'],
        ['lift', 'Elevator'],
        ['tilt', 'Tilt'],
        ['align', 'Swerve wheel'],
        ['drive', 'Drive'],
      ];
      return guide.replaceChildren(
        head,
        h('p', {}, 'The robot is connected and every page works. Pick what your hands do below the 3D view, and try things.'),
        h(
          'footer',
          {},
          kinds.map(([k, l]) => btn('fp-' + k, l, () => ((G.freeHands = k), (handKind = null), drawHands(k), drawGuide()), G.freeHands === k ? 'on' : '')),
        ),
      );
    }
    if (G.end)
      return guide.replaceChildren(
        head,
        h(
          'p',
          {},
          h('b', {c: 'okc'}, '✓ Chapter finished. '),
          G.ch + 1 < CHAPTERS.length ? `Next: ${CHAPTERS[G.ch + 1].name}. ${CHAPTERS[G.ch + 1].goal}` : 'That was the last chapter. Try free play, or repeat one you want to know better.',
        ),
        h(
          'footer',
          {},
          btn('g-again', 'Do it again', () => ((G.end = false), open(G.ch))),
          h('i', {c: 'sp'}),
          G.ch + 1 < CHAPTERS.length ? btn('g-nextch', 'Next chapter', () => ((G.end = false), open(G.ch + 1)), 'go') : btn('g-free', 'Free play', () => ((G.end = false), freePlay()), 'go'),
        ),
      );
    guide.replaceChildren(
      head,
      h('div', {c: 'bar'}, h('i', {style: {width: ((G.st + (G.ok ? 1 : 0)) / c.steps.length) * 100 + '%'}})),
      h('div', {c: 'say'}, G.st === 0 && !G.ok ? h('small', {c: 'goal'}, c.goal) : '', h('p', {html: s.say}), s.why ? h('p', {c: 'why', html: s.why}) : ''),
      h(
        'footer',
        {},
        btn(
          'g-back',
          'Back',
          () => {
            const to = G.st - 1;
            if (to < 0 || G.busy) return;
            open(G.ch, 0);
            replay(to);
          },
          G.st ? '' : 'off',
        ),
        s.do.length && !G.ok ? btn('g-show', G.busy ? 'Showing…' : 'Show me', () => show()) : '',
        btn('g-auto', G.auto ? 'Stop playing' : 'Play it all', () => ((G.auto = !G.auto), drawGuide(), G.auto && runAuto()), G.auto ? 'on' : ''),
        h('i', {c: 'sp'}),
        btn('g-next', s.done && !G.ok ? 'Skip' : 'Next', () => (s.done && !G.ok ? skip() : next()), !s.done || G.ok ? 'go' : ''),
      ),
    );
  }
  // Going back or skipping replays the earlier steps out of sight, so the robot is in the right state
  async function replay(to) {
    const was = T.o.fast;
    T.o.fast = true;
    for (let i = 0; i < to; i++) {
      enter(i);
      await perform(step().do, true);
    }
    T.o.fast = was;
    T.tw?.remove();
    enter(to);
  }
  async function skip() {
    if (G.busy) return;
    G.busy = true;
    const was = T.o.fast;
    T.o.fast = true;
    await perform(step().do, true);
    T.o.fast = was;
    G.busy = false;
    next();
  }
  function freePlay() {
    G.free = true;
    G.auto = false;
    open(1);
    CHAPTERS[2].set(T);
    T.sw.steer = null;
    G.freeHands = 'fly';
    handKind = null;
    drawHands('fly');
    T.draw();
    drawGuide();
    manual = false;
    stage?.view('shop');
  }

  // The moving cursor -----------------------------------------------------------------------------------------------
  const find = (t) => [...root.querySelectorAll(`[data-t="${CSS.escape(t)}"]`)].find((e) => e.offsetParent !== null || e.getClientRects().length) || null;
  const advance = (sec) => {
    for (let t = 0; t < sec; t += 0.05) (world.step(0.05, (q) => T.plot.sample(q)), T.tick());
  };
  const at = {x: 0, y: 0};
  async function moveTo(e, quick, fx = 0.5, fy = 0.5) {
    if (quick) return;
    e.scrollIntoView({block: 'nearest', inline: 'nearest'});
    await sleep(60);
    const r = e.getBoundingClientRect(),
      R = root.getBoundingClientRect(),
      x = r.left - R.left + r.width * fx,
      y = r.top - R.top + r.height * fy,
      d = Math.hypot(x - at.x, y - at.y),
      ms = Math.min(850, 240 + d * 0.9),
      a = {...at},
      t0 = performance.now();
    cur.classList.add('on');
    while (performance.now() - t0 < ms) {
      const k = (performance.now() - t0) / ms,
        q = k * k * (3 - 2 * k);
      at.x = a.x + (x - a.x) * q;
      at.y = a.y + (y - a.y) * q - Math.sin(q * Math.PI) * d * 0.05;
      cur.style.transform = `translate(${at.x}px, ${at.y}px)`;
      await new Promise(requestAnimationFrame);
    }
    Object.assign(at, {x, y});
    cur.style.transform = `translate(${x}px, ${y}px)`;
  }
  const tap = async (quick) => {
    if (quick) return;
    cur.classList.add('tap');
    await sleep(150);
    cur.classList.remove('tap');
  };
  const fire = (e, t, o = {}) => e.dispatchEvent(new (/^pointer/.test(t) ? PointerEvent : t === 'wheel' ? WheelEvent : Event)(t, {bubbles: true, cancelable: true, ...o}));
  async function perform(list, quick) {
    const tok = G.token;
    for (const [k, a, b] of list) {
      if (tok !== G.token) return;
      if (k === 'wait') {
        if (quick) advance(a);
        else {
          const t = world.t + a,
            limit = performance.now() + a * 4000 + 1500;
          while (world.t < t && tok === G.token && performance.now() < limit) await sleep(40);
        }
        continue;
      }
      if (k === 'drive') {
        for (const [c, n] of [
          [[0.2, 0.6, 0], 0.9],
          [[-0.5, 0.1, 0.35], 0.7],
        ]) {
          G.script = c;
          if (quick) ((world.swerve.cmd = c), advance(n));
          else await sleep(n * 1000);
        }
        G.script = null;
        world.swerve.cmd = [0, 0, 0];
        continue;
      }
      const e = find(a);
      if (!e) {
        G.miss = a;
        (G.misses ||= []).push(`${chapter().id} ${G.st + 1}: ${a}`);
        return;
      }
      if (k === 'click') {
        await moveTo(e, quick);
        await tap(quick);
        e.click();
      } else if (k === 'type') {
        await moveTo(e, quick);
        await tap(quick);
        e.focus({preventScroll: true});
        if (!quick) for (let i = 1; i <= b.length; i++) ((e.value = b.slice(0, i)), await sleep(55));
        e.value = b;
        if (e.oninput) fire(e, 'input');
        if (e.isConnected) fire(e, 'change');
      } else if (k === 'pick') {
        if (T.menu?.t !== a) {
          await moveTo(e, quick);
          await tap(quick);
          e.click();
          if (!quick) await sleep(260);
        }
        const o = find(`${a}=${b}`);
        if (!o) {
          (G.misses ||= []).push(`${chapter().id} ${G.st + 1}: ${a}=${b}`);
          return;
        }
        await moveTo(o, quick);
        await tap(quick);
        o.click();
      } else if (k === 'slide') {
        const lo = +e.min,
          hi = +e.max,
          from = +e.value,
          fx = (v) => 0.02 + 0.96 * ((v - lo) / (hi - lo));
        await moveTo(e, quick, fx(from));
        if (!quick) {
          const t0 = performance.now(),
            r = e.getBoundingClientRect(),
            R = root.getBoundingClientRect();
          cur.classList.add('tap');
          for (let q = 0; q < 1;) {
            q = Math.min(1, (performance.now() - t0) / 900);
            e.value = from + (b - from) * q;
            fire(e, 'input');
            at.x = r.left - R.left + r.width * fx(+e.value);
            cur.style.transform = `translate(${at.x}px, ${at.y}px)`;
            await new Promise(requestAnimationFrame);
          }
          cur.classList.remove('tap');
        }
        e.value = b;
        fire(e, 'input');
      } else if (k === 'zoom') {
        await moveTo(e, quick, 0.6);
        const r = e.getBoundingClientRect();
        for (let i = 0; i < 6; i++) {
          fire(e, 'wheel', {deltaY: -100, clientX: r.left + r.width * 0.6, clientY: r.top + r.height * 0.5});
          if (!quick) await sleep(90);
        }
      } else if (k === 'track') {
        await moveTo(e, quick, 0.5, 1 - b);
        await tap(quick);
        const r = e.getBoundingClientRect();
        fire(e, 'pointerdown', {clientX: r.left + r.width / 2, clientY: r.top + r.height * (1 - b)});
      }
      if (quick) advance(0.05);
      else await sleep(200);
      drawHands(handsNow());
    }
  }
  async function show() {
    if (G.busy) return;
    G.busy = true;
    drawGuide();
    const tok = G.token;
    await perform(step().do);
    if (tok !== G.token) return;
    G.busy = false;
    cur.classList.remove('on');
    check();
    if (!G.ok) drawGuide();
  }
  async function runAuto() {
    const tok = G.token;
    while (G.auto && tok === G.token && !G.end) {
      const s = step();
      if (s.do.length && !G.ok) {
        await sleep(Math.min(5200, 900 + s.say.length * 17));
        if (!G.auto || tok !== G.token) return;
        await show();
        await sleep(1300);
      } else await sleep(1600 + s.say.length * 26);
      if (!G.auto || tok !== G.token) return;
      next();
    }
  }
  function check() {
    const s = step();
    if (!s?.done || G.ok || G.end) return;
    let ok = false;
    try {
      ok = !!s.done(T);
    } catch {}
    if (!ok) return;
    G.ok = true;
    drawGuide();
  }
  // The green ring points at the next thing to press
  const hit = (e, act) => e && {e, act};
  function target() {
    const s = step();
    if (!s || G.ok || G.busy || G.end) return null;
    if (s.hover && !s.do.length) return hit(find(s.hover), ['hover']);
    const left = {...G.hits},
      idle = world.t - G.hitAt;
    for (const [k, a, b] of s.do) {
      if (k === 'wait') {
        // Something is still moving. Point at the next thing once it has arrived
        if (Object.keys(G.hits).length && idle < a) return null;
        continue;
      }
      if (k === 'drive') {
        if (find('h-pad')) return hit(find('h-pad'), [k]);
        continue;
      }
      const e = find(k === 'pick' && T.menu?.t === a ? `${a}=${b}` : a);
      if (!e) continue;
      const same = {
        type: () => e.value === String(b) || (/^-?[\d.]+$/.test(b) && parseFloat(e.value) === parseFloat(b)),
        pick: () => e.dataset.v === String(b) || (e.getAttribute('data-t') !== `${a}=${b}` && G.hits[`${a}=${b}`] > 0),
        slide: () => Math.abs(+e.value - b) <= (e.max - e.min) * 0.015,
      }[k];
      if (same?.()) continue;
      if (k === 'click' || k === 'track' || k === 'zoom') {
        // Skip what this person has already pressed, and switches that are already where they should be
        if (left[a] > 0) {
          left[a]--;
          continue;
        }
        if (/^enable/.test(a) && e.classList.contains('on') && s.do.some((q) => q[1] === 'ds-enable')) continue;
        if (a === 'ds-enable' && world.ds.enabled) continue;
        if (a === 'ds-disable' && !world.ds.enabled) continue;
        if (e.getAttribute('aria-selected') === 'true' || (e.getAttribute('role') === 'checkbox' && e.classList.contains('on') && /^(sig|sel|m-sig|la)-/.test(a))) continue;
      }
      return hit(e, [k, a, b]);
    }
    // Everything was pressed and it still did not work, perhaps too early: point at it all again
    if (idle > 5 && Object.keys(G.hits).length) G.hits = {};
    return null;
  }
  function drawRing() {
    const e = target()?.e;
    if (!e) return void (ring.className = 'ring');
    if (G.ringed !== e) {
      G.ringed = e;
      if (e.closest('.tx-pop')) e.scrollIntoView({block: 'nearest'});
    }
    const r = e.getBoundingClientRect(),
      R = root.getBoundingClientRect(),
      c = e.closest('.tx') ? winBox.getBoundingClientRect() : R;
    if (r.bottom < c.top || r.top > c.bottom || !r.width) return void (ring.className = 'ring');
    ring.className = 'ring on';
    const p = 4;
    Object.assign(ring.style, {left: r.left - R.left - p + 'px', top: r.top - R.top - p + 'px', width: r.width + p * 2 + 'px', height: r.height + p * 2 + 'px'});
  }

  // Sound: two whining motors, and the tune tool ---------------------------------------------------------------------
  let au = null;
  function audio() {
    if (au) return void au.c.resume();
    const c = new (window.AudioContext || window.webkitAudioContext)(),
      out = c.createGain();
    out.gain.value = 0.16;
    out.connect(c.destination);
    const voice = (k) => {
      const o = c.createOscillator(),
        o2 = c.createOscillator(),
        g = c.createGain(),
        q = c.createBiquadFilter();
      o.type = 'sawtooth';
      o2.type = 'triangle';
      q.type = 'lowpass';
      q.frequency.value = 2400;
      g.gain.value = 0;
      o.connect(q);
      o2.connect(q);
      q.connect(g);
      g.connect(out);
      o.start();
      o2.start();
      return {k, o, o2, g};
    };
    au = {c, out, v: ['fly', 'elevL', 'sFL', 'dFL'].map(voice)};
  }
  const hush = () => au?.c.suspend();
  function hum() {
    if (!au || !G.sound) return;
    for (const v of au.v) {
      const m = world.motor(v.k),
        s = Math.abs(m.vel),
        tone = m.active && m.req.mode === 'MusicTone',
        n = au.c.currentTime;
      v.o.frequency.setTargetAtTime(tone ? m.req.val : 40 + s * 14, n, 0.02);
      v.o2.frequency.setTargetAtTime(tone ? m.req.val : 40 + s * 28, n, 0.02);
      v.g.gain.setTargetAtTime(tone ? 0.4 : Math.min(0.32, s * 0.004 + (s > 0.5 ? Math.abs(m.I) * 0.0018 : 0)), n, 0.03);
    }
  }
  function sing(notes) {
    if (!G.sound) return;
    audio();
    let t = au.c.currentTime + 0.05;
    for (const [f, d] of notes) {
      const o = au.c.createOscillator(),
        g = au.c.createGain();
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.25, t);
      g.gain.linearRampToValueAtTime(0, t + d * 0.95);
      o.connect(g);
      g.connect(au.out);
      o.start(t);
      o.stop(t + d);
      t += d;
    }
  }

  // Frame loop ---------------------------------------------------------------------------------------------------------
  let last = performance.now(),
    ui = 0,
    slow = 0,
    frames = 0,
    raf = 0,
    alive = true;
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const real = (now - last) / 1000,
      dt = Math.min(0.1, real);
    last = now;
    if (document.hidden) return;
    if (G.script) world.swerve.cmd = G.script;
    else readSticks();
    world.step(dt, (t) => T.plot.sample(t));
    if (now - ui > 45) {
      ui = now;
      T.tick();
      check();
      drawDs();
      drawHands(handsNow());
      drawRing();
      hum();
    }
    if (stage) {
      stage.tick(dt);
      // Slow graphics: first fewer pixels, then no reflection, so the lesson stays smooth
      frames++;
      slow = slow * 0.96 + real * 0.04;
      if (stage.ready && frames > 90 && slow > 0.045 && !fast) {
        frames = 0;
        if (stage.pr > 0.8) ((stage.pr = Math.max(0.75, stage.pr * 0.75)), stage.resize());
        else stage.simple?.();
      }
      if (!fast) stage.render();
      drawTags();
    }
  }
  if (!fast) raf = requestAnimationFrame(frame);
  const hash = /chapter=([\w-]+)/.exec(location.hash)?.[1],
    want = CHAPTERS.findIndex((c) => c.id === hash);
  open(want >= 0 ? want : Math.min(store.ch || 0, CHAPTERS.length - 1));
  drawDs();
  const api = {T, world, G, stage, open, enter, perform, step, check, advance, drawRing, drawTags, target, drawDs, drawHands, frame, find, CHAPTERS, VIEWS, freePlay};
  const stop = () => {
    alive = false;
    cancelAnimationFrame(raf);
    G.token++;
    G.auto = false;
    ro.disconnect();
    removeEventListener('keydown', key);
    removeEventListener('keyup', key);
    au?.c.close();
    stage?.dispose();
    root.remove();
  };
  root.tuner = stop.api = api;
  return stop;
}
