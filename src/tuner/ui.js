// The Phoenix Tuner X window, redrawn from CTRE's documentation. It reads and writes the simulated robot in sim.js.
import {CONFIGS, CONTROLS, FIRMWARE, LATEST, LED_CODES, SIGNALS, TOGGLES, TUNER, YEAR, defaults, words} from './data.js';
import {h, icon} from './dom.js';
import {mechPages} from './mech.js';
import {Plot} from './plot.js';
import {ANIMS} from './sim.js';
import {toolPages} from './tools.js';

const SERVER = 'Server Version: 2027.0.0 (Dec 23 2026, 09:12:44)';
export const PIC = {'Talon FX': 'x60', CANcoder: 'cancoder', 'Pigeon 2': 'pigeon', CANrange: 'canrange', CANdle: 'candle', CANivore: 'canivore'};
const RAIL = [
  ['devices', 'device', 'Devices'],
  ['canivores', 'canivore', 'CANivores'],
  ['history', 'history', 'Tuner History'],
  ['mech', 'mech', 'Mechanisms'],
  ['signal', 'signal', 'Signal & Control'],
  ['tools', 'tools', 'Tools'],
  ['profile', 'profile', 'Profile'],
  ['docs', 'docs', 'Documentation'],
  ['settings', 'settings', 'Settings'],
];

export class Tuner {
  // o: pic(name) gives a picture URL, view(name) moves the 3D camera, fast is true in tests
  constructor(el, world, o) {
    Object.assign(this, {w: world, o, live: [], events: {}});
    this.plot = new Plot(world);
    this.root = h('div', {c: 'tx', role: 'application', 'aria-label': 'Phoenix Tuner X, simulated'});
    el.append(this.root);
    this.root.addEventListener('pointerdown', (e) => this.menu && !e.target.closest('.tx-pop') && this.closeMenu());
    this.reset();
  }
  reset() {
    this.s = {
      page: 'devices', open: true, target: '', status: 'Not connected', dev: null, left: 'info', right: 'test', low: 'configs', grid: false, sel: new Set(), sort: 0, gridSort: null,
      cfg: {group: 'Motor Output', q: '', draft: {}}, sig: {q: '', open: new Set()}, fw: {year: 2027, ver: ''}, multi: {tab: 'devices', added: [], dev: 0}, seen: new Set(),
      license: {seats: 100, log: []}, user: 'Mentor', opt: {ssh: ['systemcore', 'systemcore'], port: 1250, theme: 'Dark', poll: true, motioncore: false, net: false}, ledTab: false,
      history: [],
    };
    this.events = {};
    this.dialog = null;
    this.menu = null;
    this.tw?.remove();
    this.resetPages?.();
    this.plot.items = [];
    this.plot.minutes = 10;
    this.plot.rate = 50;
    this.plot.play = true;
    this.plot.clear();
    this.draw();
  }
  log(k, v = 1) {
    this.events[k] = v;
  }
  toast(text, bad) {
    this.tw?.remove();
    this.tw = h('div', {c: 'tx-toast' + (bad ? ' bad' : ''), role: 'status'}, text);
    this.root.append(this.tw);
    clearTimeout(this.tt);
    this.tt = setTimeout(() => this.tw?.remove(), 3200);
  }
  // Do something after a delay in simulated seconds, so lessons can wait for it
  later(sec, f) {
    (this.jobs ||= []).push({at: this.w.t + sec, f});
  }
  go(page, more = {}) {
    Object.assign(this.s, {page, dev: null}, more);
    this.log('page:' + page);
    this.draw();
  }
  view(v) {
    this.o.view?.(v);
  }
  showDevice(d, more = {}) {
    Object.assign(this.s, {page: 'device', dev: d, left: 'info', right: 'test', low: 'configs', ledTab: false}, more);
    this.s.cfg = {group: CONFIGS[d.model][0].name, q: '', draft: {}};
    this.s.fw = {year: 2027, ver: ''};
    this.sTest = this.w.t;
    this.view(this.o.viewOf?.(d.key));
    this.draw();
  }

  // Drawing ----------------------------------------------------------------------------------------------
  draw() {
    const keep = [...this.root.querySelectorAll('[data-keep]')].map((e) => [e.dataset.keep, e.scrollTop]);
    this.live = [];
    this.menu?.el.remove();
    this.menu = null;
    const s = this.s,
      on = this.w.online,
      title = s.dev ? ` : ${s.dev.name}` : '';
    const body = {
      devices: () => this.pageDevices(),
      device: () => this.pageDevice(),
      signal: () => this.pageSignal(),
      ...this.pages(),
    }[s.page]();
    this.root.replaceChildren(
      h('div', {c: 'tx-bar'}, h('button', {c: 'ic', t: 'back', 'aria-label': 'Back', onclick: () => this.back()}, icon('back')), h('b', {c: 'tx-mark'}, 'PHX'), h('span', {}, `Phoenix Tuner X - ${TUNER}${title}`), h('i', {c: 'sp'}), h('span', {c: 'tx-win'}, '—  ☐  ✕')),
      h('div', {c: 'tx-line ' + (on ? 'ok' : 'bad')}),
      h('div', {c: 'tx-main'}, this.rail(), h('div', {c: 'tx-page', 'data-keep': 'page-' + s.page}, body)),
      h('div', {c: 'tx-foot'}, h('i', {c: 'sp'}), h('span', {}, on ? SERVER : 'Server Version: --'), h('i', {c: 'sp'}), h('span', {c: on ? 'good' : 'dim'}, on ? 'Latency: 0ms – Jitter: 0ms' : 'Disconnected'), icon('bell', 14)),
      this.dialog ? h('div', {c: 'tx-shade'}, this.dialog()) : '',
      this.tw?.isConnected ? this.tw : '',
    );
    for (const [k, v] of keep) {
      const e = this.root.querySelector(`[data-keep="${k}"]`);
      if (e) e.scrollTop = v;
    }
    this.tick();
  }
  pages() {
    return (this.pg ||= {...toolPages(this), ...mechPages(this)});
  }
  back() {
    const p = this.s.page;
    this.go(p === 'device' ? 'devices' : 'devices');
  }
  // Fast updates between full redraws
  tick() {
    const n = this.w.t;
    for (const j of (this.jobs || []).filter((q) => q.at <= n)) {
      this.jobs = this.jobs.filter((q) => q !== j);
      j.f();
    }
    for (const f of this.live) f();
  }
  text(f, tag = 'span', p = {}) {
    const e = h(tag, p);
    const go = () => {
      const v = String(f());
      if (e.textContent !== v) e.textContent = v;
    };
    go();
    this.live.push(go);
    return e;
  }

  // Controls ---------------------------------------------------------------------------------------------
  btn(t, label, f, c = '', ic) {
    return h('button', {c: 'b ' + c, t, onclick: (e) => f(e)}, label, ic ? icon(ic, 16) : null);
  }
  ic(t, name, f, label, c = '') {
    return h('button', {c: 'ic ' + c, t, 'aria-label': label, title: label, onclick: f}, icon(name));
  }
  input(t, value, f, o = {}) {
    const e = h('input', {t, value: String(value ?? ''), c: 'in ' + (o.c || ''), placeholder: o.ph, spellcheck: 'false', 'aria-label': o.label || t, type: o.type || 'text', inputmode: o.num ? 'decimal' : null, style: o.w ? {width: o.w + 'px'} : null});
    let was = e.value;
    const go = () => {
      if (e.value === was) return;
      if (o.num) {
        const v = parseFloat(e.value.replace('−', '-'));
        if (!Number.isFinite(v)) return void ((e.value = was), this.toast('Type a number.', 1));
        was = e.value;
        return f(v, e);
      }
      was = e.value;
      f(e.value, e);
    };
    e.onchange = go;
    if (o.now) e.oninput = go;
    e.onkeydown = (q) => {
      if (q.key === 'Enter') {
        go();
        o.enter?.();
      }
    };
    return e;
  }
  check(t, on, f, label, c = '') {
    return h('button', {c: 'ck ' + (on ? 'on ' : '') + c, t, role: 'checkbox', 'aria-checked': String(!!on), 'aria-label': label || t, onclick: (e) => (e.stopPropagation(), f(!on))}, on ? icon('checks', 13) : '');
  }
  toggle(t, on, f, label) {
    return h('button', {c: 'tg ' + (on ? 'on' : ''), t, role: 'switch', 'aria-checked': String(!!on), 'aria-label': label || t, onclick: () => f(!on)}, h('i'));
  }
  // Dropdown. Options are strings, or [value, label] pairs
  dd(t, value, options, f, o = {}) {
    const list = options.map((q) => (Array.isArray(q) ? q : [q, String(q)])),
      cur = list.find((q) => q[0] === value);
    const b = h('button', {c: 'dd ' + (o.c || ''), t, 'data-v': String(value ?? ''), 'aria-haspopup': 'listbox', 'aria-label': o.label || t, style: o.w ? {width: o.w + 'px'} : null}, h('span', {}, cur ? cur[1] : o.ph || '—'), icon('chev', 14));
    b.onclick = () => (this.menu?.from === b ? this.closeMenu() : this.openMenu(b, list, value, f, t));
    return b;
  }
  openMenu(b, list, value, f, t) {
    this.menu?.el.remove();
    const r = b.getBoundingClientRect(),
      R = this.root.getBoundingClientRect(),
      k = this.root.offsetWidth / R.width,
      top = (r.bottom - R.top) * k + 2,
      room = this.root.offsetHeight - top - 8,
      up = room < 130 && list.length > 3,
      el = h(
        'div',
        {c: 'tx-pop', role: 'listbox', style: {left: (r.left - R.left) * k + 'px', minWidth: r.width * k + 'px', maxHeight: Math.max(120, up ? (r.top - R.top) * k - 12 : Math.min(room, 330)) + 'px', ...(up ? {bottom: this.root.offsetHeight - (r.top - R.top) * k + 2 + 'px'} : {top: top + 'px'})}},
        list.map(([v, label]) => h('button', {role: 'option', c: v === value ? 'on' : '', t: `${t}=${v}`, onclick: () => (this.closeMenu(), f(v))}, label)),
      );
    this.menu = {el, from: b, t};
    this.root.append(el);
  }
  closeMenu() {
    this.menu?.el.remove();
    this.menu = null;
  }
  tabs(list, cur, f, c = '') {
    return h('div', {c: 'tabs ' + c, role: 'tablist'}, list.map(([k, label, ic, t]) => h('button', {c: k === cur ? 'on' : '', role: 'tab', 'aria-selected': String(k === cur), t: t || 'tab-' + k, onclick: () => f(k)}, ic ? icon(ic, 18) : '', label)));
  }
  chip(c, text, f, t) {
    return h(f ? 'button' : 'span', {c: 'chip ' + c, onclick: f, t}, text);
  }
  img(model, s) {
    return h('img', {src: this.o.pic(PIC[model]), alt: model, width: s, height: s, draggable: false});
  }
  pop(f) {
    this.dialog = f;
    this.draw();
  }
  shut() {
    this.dialog = null;
    this.draw();
  }
  box(title, t, ...kids) {
    return h('div', {c: 'dlg', role: 'dialog', 'aria-label': title}, h('header', {}, h('b', {}, title), this.ic(t, 'x', () => this.shut(), 'Close')), ...kids);
  }

  // Left rail --------------------------------------------------------------------------------------------
  rail() {
    const s = this.s,
      n = {devices: this.w.online ? this.w.devices.length : 0, canivores: this.w.online ? this.w.canivores.length : 0},
      at = s.page === 'device' ? 'devices' : s.page;
    return h(
      'nav',
      {c: 'tx-rail' + (s.open ? ' open' : '')},
      h('button', {c: 'ri', t: 'nav-menu', 'aria-label': 'Menu', onclick: () => ((s.open = !s.open), this.log('menu'), this.draw())}, icon('menu'), s.open ? h('span', {}, '') : ''),
      RAIL.map(([k, ic, label]) => h('button', {c: 'ri' + (k === at ? ' on' : ''), t: 'nav-' + k, title: label, onclick: () => this.go(k)}, icon(ic), s.open ? h('span', {}, label + (k in n ? ` (${n[k]})` : '')) : '')),
      s.open
        ? h(
            'div',
            {c: 'tx-net'},
            h('label', {c: 'row'}, 'CANivore USB', h('i', {c: 'sp'}), this.toggle('usb', s.usb, (v) => ((s.usb = v), v && this.toast('No CANivore is plugged into this laptop.'), this.log('usb'), this.draw()), 'CANivore USB')),
            h('span', {}, 'Enter a Team # or IP:'),
            h(
              'div',
              {c: 'row ipbox'},
              this.input('ip', s.target, (v) => this.connect(v), {ph: '#### or 10.TE.AM.2', label: 'Team number or IP', c: 'ip'}),
              h('button', {c: 'ic', t: 'ip-menu', 'aria-label': 'Presets', onclick: (e) => this.openMenu(e.currentTarget.parentNode, [['robot.local', 'Systemcore'], ['localhost', 'localhost']], s.target, (v) => this.connect(v), 'ip-menu')}, icon('chev', 16)),
            ),
            h('small', {c: this.w.net.link ? '' : 'warn'}, s.status),
            h('small', {}, 'Version: ' + TUNER),
          )
        : '',
    );
  }
  connect(v) {
    const s = this.s,
      w = this.w;
    v = String(v).trim();
    s.target = v;
    const team = /^\d{1,5}$/.test(v) ? +v : null,
      ip = team != null ? `10.${Math.floor(team / 100)}.${team % 100}.2` : v,
      ok = ['robot.local', '172.28.0.1', `10.${Math.floor(w.team / 100)}.${w.team % 100}.2`].includes(ip);
    w.net = {target: ip, link: ok};
    s.status = ok ? (w.server ? `Connected to server: ${ip}` : `Failed to connect: ${ip}:${s.opt.port}`) : `Failed to connect: ${ip || '--'}:${s.opt.port}`;
    if (!ok) w.enable(false);
    this.log('connect', ip);
    this.draw();
  }
  startServer(kind) {
    this.w.server = kind;
    this.s.status = `Connected to server: ${this.w.net.target}`;
    this.s.booting = false;
    for (const d of this.w.devices) this.s.seen.add(d);
    this.draw();
  }

  // Devices page -----------------------------------------------------------------------------------------
  offline() {
    const link = this.w.net.link,
      s = this.s;
    const dot = (c, a, b) => h('div', {c: 'st'}, h('i', {c}), h('div', {}, h('b', {}, a), h('small', {}, b)));
    return h(
      'div',
      {c: 'nodev', t: 'nodev'},
      h('h2', {}, 'No devices detected'),
      s.target
        ? link
          ? dot('g', `Successfully connected to ${this.w.net.target}`, 'Ping to the target has succeeded.')
          : dot('r', `Failed to connect to ${this.w.net.target}`, 'Ping to the target has failed. Verify that the target is turned on and the connection is valid.')
        : dot('r', 'No target selected', 'Enter a team number or IP in the menu on the left.'),
      s.target && link ? dot('r', 'Failed to connect to diagnostics', 'Deploy a robot program or run the temporary diagnostic server.') : '',
      link ? this.btn('run-temp', s.booting ? 'Starting…' : 'RUN TEMPORARY DIAGNOSTICS', () => ((s.booting = true), this.log('temp'), this.draw(), this.later(1.2, () => this.startServer('temp'))), 'lime') : '',
    );
  }
  list() {
    const s = this.s,
      a = [...this.w.devices];
    if (s.sort === 1) a.sort((x, y) => x.id - y.id);
    if (s.sort === 2) a.sort((x, y) => x.name.localeCompare(y.name));
    if (s.grid && s.gridSort) {
      const [k, d] = s.gridSort,
        g = {Name: (q) => q.name, Model: (q) => q.model, ID: (q) => q.id, 'CAN Bus': (q) => q.bus, FirmVer: (q) => q.fw, Status: (q) => q.card[1]}[k];
      if (g) a.sort((x, y) => (g(x) > g(y) ? 1 : g(x) < g(y) ? -1 : 0) * d);
    }
    return a;
  }
  pageDevices() {
    const s = this.s,
      w = this.w;
    if (!w.online) return this.offline();
    const sel = [...s.sel];
    const same = () => {
      const models = new Set(sel.map((d) => d.model)),
        want = sel.length ? w.devices.filter((d) => models.has(d.model)) : w.devices;
      s.sel = want.length === sel.length && sel.length ? new Set() : new Set(want);
      this.log('same');
      this.draw();
    };
    const bar = h(
      'div',
      {c: 'dbar'},
      h('h1', {}, `Devices (${w.devices.length})`),
      h('i', {c: 'sp'}),
      sel.length ? this.ic('dev-up', 'up', () => this.upgrade(), 'Batch field-upgrade', 'big') : '',
      sel.length ? this.ic('dev-lic', 'clip', () => this.batchLicense(), 'Batch licensing', 'big') : '',
      this.ic('dev-same', 'checks', same, 'Select all, or all of the same model', 'big'),
      this.ic('dev-refresh', 'refresh', () => (this.log('refresh'), this.toast('Device list refreshed.'), this.draw()), 'Refresh', 'big'),
      this.ic('dev-sort', 'sort', () => ((s.sort = (s.sort + 1) % 3), this.log('sort'), this.toast(['Sorted by CAN bus', 'Sorted by ID', 'Sorted by name'][s.sort]), this.draw()), 'Sort', 'big'),
      this.ic('dev-grid', 'grid', () => ((s.grid = !s.grid), this.log('grid'), this.draw()), 'Card or grid view', 'big'),
    );
    const pick = (d) => (v) => (v ? s.sel.add(d) : s.sel.delete(d), this.draw());
    if (s.grid) {
      const cols = ['Name', 'Model', 'ID', 'CAN Bus', 'FirmVer', 'Status', 'Vendor'];
      return h(
        'div',
        {},
        bar,
        h(
          'table',
          {c: 'dg'},
          h('tr', {}, h('th', {}, ''), cols.map((c) => h('th', {t: 'col-' + c, onclick: () => ((s.gridSort = [c, s.gridSort?.[0] === c ? -s.gridSort[1] : 1]), this.log('colsort', c), this.draw())}, c, s.gridSort?.[0] === c ? (s.gridSort[1] > 0 ? ' ▲' : ' ▼') : ''))),
          this.list().map((d) =>
            h('tr', {c: d.card[0], ondblclick: () => this.showDevice(d)}, h('td', {}, this.check('sel-' + d.key, s.sel.has(d), pick(d), 'Select ' + d.name)), h('td', {}, h('button', {c: 'lk', t: 'open-' + d.key, onclick: () => this.showDevice(d)}, d.name)), h('td', {}, d.model), h('td', {}, d.id), h('td', {}, d.bus), h('td', {}, d.fw), h('td', {}, d.card[1] || 'Running Application.'), h('td', {}, 'CTR Electronics')),
          ),
        ),
      );
    }
    return h(
      'div',
      {},
      bar,
      h(
        'div',
        {c: 'cards'},
        this.list().map((d) => {
          const [c, note] = d.card;
          return h(
            'article',
            {c: 'card ' + c, t: 'card-' + d.key, onclick: () => this.showDevice(d), onmouseenter: () => this.o.hover?.(d.key), onmouseleave: () => this.o.hover?.(null)},
            h('header', {}, `App Vers: ${d.fw} (Phoenix 6)`, h('i', {c: 'sp'}), `ID: ${d.id}`, h('button', {c: 'ic', t: 'blink-' + d.key, title: 'Blink', 'aria-label': 'Blink ' + d.name, onclick: (e) => (e.stopPropagation(), this.blink(d))}, icon('bulb', 17)), this.check('sel-' + d.key, s.sel.has(d), pick(d), 'Select ' + d.name)),
            h('div', {c: 'mid'}, this.img(d.model, 74), h('div', {}, h('b', {}, d.name), h('span', {}, 'Running Application.'), h('span', {c: 'note'}, note))),
            h(
              'footer',
              {},
              `CAN Bus: ${d.bus}`,
              h('i', {c: 'sp'}),
              [['info', 'Device details', {}, 'q-info'], ['settings', 'Configs', {low: 'configs'}, 'q-cfg'], ['clip', 'Self test', {right: 'test'}, 'q-test']].map(([ic, l, m, t]) => h('button', {c: 'ic sm', t: `${t}-${d.key}`, title: l, 'aria-label': `${l} of ${d.name}`, onclick: (e) => (e.stopPropagation(), this.log(t), this.showDevice(d, m))}, icon(ic, 15))),
              this.chip(d.pro ? 'pro' : 'lic', d.pro ? 'PRO' : 'LIC', (e) => (e.stopPropagation(), this.license(d)), 'lic-' + d.key),
              this.chip('fd', 'FD ✓'),
            ),
          );
        }),
      ),
    );
  }
  blink(d) {
    if (d.blink) d.blink();
    else d.blinkUntil = this.w.t + 2.2;
    this.log('blink:' + d.key);
    this.view(this.o.viewOf?.(d.key));
    this.o.flash?.(d.key);
  }

  // Firmware ---------------------------------------------------------------------------------------------
  upgrade() {
    const st = {year: 2027, run: null, files: {}};
    this.log('upgrade-open');
    const devs = [...this.s.sel],
      start = () => {
        st.run = devs.map((d) => ({d, p: 0}));
        this.log('upgrade-run');
        const next = (i) => {
          const r = st.run[i];
          if (!r || st.stop) {
            st.done = true;
            this.log('upgrade-done');
            return this.draw();
          }
          r.d.boot = 1.5;
          const t0 = this.w.t;
          r.tick = () => {
            r.p = Math.min(1, (this.w.t - t0) / 1.5);
          };
          this.later(1.5, () => {
            r.p = 1;
            r.d.fw = st.year === 'Custom' ? st.files[r.d.model] || r.d.fw : FIRMWARE[st.year][0];
            r.tick = null;
            next(i + 1);
          });
          this.draw();
        };
        next(0);
      };
    this.pop(() =>
      h(
        'div',
        {c: 'dlg wide', role: 'dialog', 'aria-label': 'Batch field-upgrade'},
        h('header', {}, h('b', {}, 'Batch Field-Upgrade'), this.dd('up-year', st.year, [2027, 2026, 2025, 'Custom'], (v) => ((st.year = v), this.draw()), {w: 110}), h('i', {c: 'sp'}), this.ic('up-x', 'x', () => ((st.stop = true), (this.s.sel = new Set()), this.log('upgrade-x'), this.shut()), 'Close. A device that is updating now still finishes')),
        h(
          'table',
          {c: 'dg'},
          h('tr', {}, ['Name', 'Model', 'ID', 'FirmVer', 'Progress'].map((q) => h('th', {}, q))),
          (st.run || devs.map((d) => ({d, p: 0}))).map((r) => {
            const bar = h('i');
            this.live.push(() => {
              r.tick?.();
              bar.style.width = r.p * 100 + '%';
              bar.className = r.p >= 1 ? 'ok' : '';
            });
            return h('tr', {}, h('td', {}, r.d.name), h('td', {}, r.d.model), h('td', {}, r.d.id), this.text(() => r.d.fw, 'td'), h('td', {}, h('div', {c: 'prog'}, bar)));
          }),
        ),
        st.year === 'Custom' && !st.run
          ? [...new Set(devs.map((d) => d.model))].map((m) => h('div', {c: 'row'}, h('span', {style: {width: '110px'}}, m), this.dd('up-crf-' + m, st.files[m], Object.values(FIRMWARE).flat().map((v) => [v, `${m.replace(' ', '')}-v${v}.crf`]), (v) => ((st.files[m] = v), this.draw()), {ph: "Select CRF or press 'Browse'.", w: 300}), this.btn('up-browse', 'Browse', () => this.toast('This would open a file picker for a .crf file.'))))
          : '',
        h('footer', {}, st.done ? h('span', {c: 'good'}, 'All devices are finished. Press the X.') : st.run ? h('span', {}, 'Updating one at a time. Do not cut the power.') : this.btn('up-go', st.year === 'Custom' ? 'Update' : 'Update to latest', start, 'lime')),
      ),
    );
  }

  // Licensing --------------------------------------------------------------------------------------------
  license(d) {
    const st = {pick: null, step: d.lic || d.pro ? 'list' : 'list'};
    this.log('lic-open');
    this.view(this.o.viewOf?.(d.key));
    this.pop(() =>
      this.box(
        st.step === 'list' ? 'Licenses' : 'Seat Activation',
        'lic-x',
        h('p', {}, d.name || d.model, h('br'), h('small', {}, 'Serial No: ' + d.serial)),
        st.step === 'list'
          ? [
              d.lic ? h('div', {c: 'lrow on'}, 'Phoenix Pro 2027', h('i', {c: 'sp'}), h('span', {c: 'good'}, 'Active on this device')) : h('p', {c: 'dim'}, d.pro ? 'Licensed through its CANivore.' : 'No licenses are active on this device.'),
              d.lic ? '' : this.btn('lic-new', 'Activate a new license', () => ((st.step = 'seat'), this.draw()), 'lime'),
            ]
          : [
              h('button', {c: 'lrow' + (st.pick ? ' on' : ''), t: 'lic-pick', onclick: () => ((st.pick = 1), this.draw())}, `[${this.w.team}] Season Pass 2027`, h('i', {c: 'sp'}), `${this.s.license.seats} seats left`),
              h('p', {c: 'warntext'}, 'Activating is permanent. A seat cannot be moved to another device.'),
              this.btn('lic-go', 'Activate Selected License', () => {
                if (!st.pick) return this.toast('Select a license first.', 1);
                d.lic = true;
                this.s.license.seats--;
                this.s.license.log.push(d.name);
                st.step = 'list';
                this.log('licensed', d.key);
                this.toast('License activated.');
                this.draw();
              }, 'lime'),
            ],
      ),
    );
  }
  batchLicense() {
    const all = [...this.s.sel],
      ok = all.filter((d) => ['Talon FX', 'CANcoder', 'Pigeon 2', 'CANrange', 'CANdle'].includes(d.model) && !d.pro),
      no = all.filter((d) => !ok.includes(d)),
      st = {pick: null};
    this.log('batch-lic');
    this.pop(() =>
      this.box(
        'Batch Device Licensing',
        'bl-x',
        this.dd('bl-pick', st.pick, [['s', `[${this.w.team}] Season Pass 2027`]], (v) => ((st.pick = v), this.draw()), {ph: 'Select a License', w: 340}),
        h('div', {c: 'two'}, h('div', {}, h('h4', {}, 'Eligible Devices'), ok.map((d) => h('div', {c: 'li'}, d.name)), ok.length ? '' : h('small', {}, 'None')), h('div', {}, h('h4', {}, 'Ineligible Devices'), no.map((d) => h('div', {c: 'li dim'}, `${d.name}: already licensed`)), no.length ? '' : h('small', {}, 'None'))),
        this.btn('bl-go', `License devices (uses ${ok.length} seats, ${this.s.license.seats} available)`, () => {
          if (!st.pick) return this.toast('Select a license first.', 1);
          ok.forEach((d) => (d.lic = true));
          this.s.license.seats -= ok.length;
          this.s.license.log.push(...ok.map((d) => d.name));
          this.log('batch-licensed', ok.length);
          this.s.sel = new Set();
          this.shut();
          this.toast(`${ok.length} devices licensed.`);
        }, 'lime'),
      ),
    );
  }

  // One device -------------------------------------------------------------------------------------------
  pageDevice() {
    const s = this.s,
      d = s.dev;
    if (!this.w.online) return this.offline();
    const left = [['info', 'Info', 'info'], ['control', 'Control', 'pad'], ['signals', 'Signals', 'signal']].filter((q) => q[0] !== 'control' || d.model === 'Talon FX' || d.model === 'CANdle'),
      right = [['test', 'Self Test', 'test'], ['plot', 'Plot', 'signal']];
    if (d.model === 'Pigeon 2') right.push(['cal', 'Calibration', 'refresh']);
    return h(
      'div',
      {c: 'dev'},
      h('section', {c: 'dl'}, this.tabs(left, s.left, (k) => ((s.left = k), this.draw())), h('div', {c: 'scroll', 'data-keep': 'dl-' + s.left}, s.left === 'info' ? this.info(d) : s.left === 'control' ? (d.model === 'CANdle' ? this.leds(d) : this.controlPanel(d)) : this.signalList(d))),
      h(
        'section',
        {c: 'dr'},
        this.tabs(right, s.right, (k) => ((s.right = k), this.draw())),
        s.right === 'plot' ? this.plotPanel() : h('div', {c: 'scroll', 'data-keep': 'dr'}, s.right === 'test' ? this.selfTest(d) : this.calibration(d)),
      ),
      this.lower([d]),
    );
  }
  info(d) {
    const s = this.s,
      twin = d.duplicate;
    const [c, note] = d.card;
    const setId = () => {
      const v = +this.val('id-box');
      if (!(Number.isInteger(v) && v >= 0 && v <= 62)) return this.toast('IDs go from 0 to 62.', 1);
      d.id = v;
      this.log('id', v);
      this.toast('ID set to ' + v);
      this.draw();
    };
    const setName = () => {
      d.name = this.val('name-box').trim() || d.name;
      this.log('name', d.name);
      this.toast('Name saved on the device.');
      this.draw();
    };
    return h(
      'div',
      {c: 'info'},
      h('div', {c: 'top'}, this.img(d.model, 92), h('div', {}, h('b', {}, d.name), h('span', {}, `${d.model} - CTR Electronics`), h('span', {}, `App Vers: ${d.fw} (Phoenix 6)`)), h('div', {c: 'qr', title: 'QR code with the device details', html: qr(d.serial)})),
      note ? h('p', {c: 'note ' + c}, note) : '',
      h('div', {c: 'row'}, `CAN Bus: ${d.bus}`, h('i', {c: 'sp'}), this.chip(d.pro ? 'pro' : 'lic', d.pro ? 'PRO' : 'LIC', () => this.license(d), 'lic'), this.chip('fd', 'FD ✓')),
      h('div', {c: 'row'}, this.btn('guide', "User's Guide", () => (this.log('guide'), this.toast('This opens the CTRE user guide in your browser.')), 'grow'), this.btn('product', 'Product Page', () => (this.log('product'), this.toast('This opens the store page in your browser.')), 'grow')),
      h('div', {c: 'row big'}, h('span', {c: 'lb'}, 'ID:'), this.input('id-box', d.id, () => {}, {c: 'grow', label: 'Device ID', enter: setId}), this.btn('id-set', 'Set', setId)),
      h('div', {c: 'row big'}, h('span', {c: 'lb'}, 'Name:'), this.input('name-box', twin ? d.name : d.name, () => {}, {c: 'grow', label: 'Device name', enter: setName}), this.btn('name-set', 'Set', setName)),
      this.btn('blink', 'Blink', () => this.blink(d), 'full'),
      h('div', {c: 'row'}, this.dd('fw-stack', 'Phoenix 6', ['Phoenix 6', 'Phoenix 5'], (v) => v === 'Phoenix 5' && this.toast('Phoenix 5 firmware is not for 2027 robots.', 1), {w: 118}), this.dd('fw-year', s.fw.year, [2027, 2026, 2025, 2024], (v) => ((s.fw = {year: v, ver: ''}), this.log('fw-year', v), this.draw()), {w: 90})),
      h('div', {c: 'row'}, this.dd('fw-crf', s.fw.ver, FIRMWARE[s.fw.year].map((v) => [v, `${d.model.replace(' ', '')}-v${v}.crf`]), (v) => ((s.fw.ver = v), this.draw()), {ph: "Select CRF or press 'Browse'.", c: 'grow'}), this.btn('fw-browse', 'Browse', () => this.toast('This would open a file picker for a .crf file.'))),
      this.btn('fw-go', s.fw.busy ? 'Updating…' : 'Update Firmware', () => {
        if (!s.fw.ver) return this.toast('Select a firmware file first.', 1);
        if (s.fw.busy) return;
        const v = s.fw.ver;
        s.fw.busy = true;
        d.boot = 1.8;
        const t0 = this.w.t;
        this.fwP = () => Math.min(1, (this.w.t - t0) / 1.8);
        this.later(1.8, () => {
          d.fw = v;
          s.fw.busy = false;
          this.fwP = null;
          this.log('fw', v);
          this.toast('Firmware updated.');
          this.draw();
        });
        this.draw();
      }, 'full'),
      s.fw.busy ? this.meter(() => this.fwP?.() ?? 1) : '',
      h('div', {c: 'facts'}, h('span', {}, 'Bootloader Ver: 1.4'), h('span', {}, 'Hardware Rev: ' + d.hw), h('span', {}, 'Manufacture Date: ' + d.made), h('span', {}, 'Vendor: CTR Electronics'), h('span', {}, 'Serial No: ' + d.serial)),
    );
  }
  meter(f) {
    const i = h('i');
    this.live.push(() => (i.style.width = f() * 100 + '%'));
    return h('div', {c: 'prog'}, i);
  }
  val(t) {
    return this.root.querySelector(`[data-t="${t}"]`)?.value ?? '';
  }

  // Self test --------------------------------------------------------------------------------------------
  selfTest(d) {
    const code = LED_CODES[d.led()] || LED_CODES.disabled,
      talon = d.model === 'Talon FX',
      fx = (v, n = 3) => (typeof v === 'number' ? v.toFixed(n) : v),
      cap = (q) => q[0].toUpperCase() + q.slice(1),
      dot = [h('i', {c: 'led'}), h('i', {c: 'led'})];
    this.live.push(() => dot.forEach((e, i) => (e.style.background = {red: '#ff2a1c', green: '#25ff57', orange: '#ff9412', off: '#08080a'}[this.o.ledAt(d.led(), i, this.w.t, d.duty)])));
    const rows = (o) => h('table', {c: 'st'}, Object.entries(o).map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v))));
    const f = talon ? Object.keys(d.faults).filter((k) => d.faults[k]) : [],
      sf = talon ? Object.keys(d.sticky) : [];
    const bus = this.w.busOf(d.bus);
    const shaft = h('div', {c: 'shaft'});
    if (talon) this.live.push(() => (shaft.style.transform = `rotate(${(-d.pos * 360) % 360}deg)`));
    const snap = {
      'Talon FX': () => ({'Control Mode': d.active ? d.req.mode : 'DisabledOutput', Bridge: d.active && d.mode !== 'coast' ? 'BridgeReq_FOCTorque/Trapez' : 'BridgeReq_Coast', 'Duty Cycle': fx(d.duty), 'Torque Current': fx(d.signal('TorqueCurrent'), 2) + ' A', 'Stator Current': fx(d.signal('StatorCurrent'), 2) + ' A', 'Supply Current': fx(d.signal('SupplyCurrent'), 2) + ' A', 'Supply Voltage': fx(this.w.bat, 2) + ' V', Position: fx(d.mpos) + ' rot', Velocity: fx(d.mvel, 2) + ' rps', Temperature: d.signal('DeviceTemp') + ' °C'}),
      CANcoder: () => ({'Absolute Position': fx(d.signal('AbsolutePosition'), 4) + ' rot', Position: fx(d.signal('Position'), 4) + ' rot', 'Magnet Health': 'Green: field strength is 45 to 75 mT', 'Supply Voltage': fx(this.w.bat, 2) + ' V'}),
      'Pigeon 2': () => ({Yaw: fx(d.signal('Yaw'), 2) + '°', Pitch: fx(d.pitch, 2) + '°', Roll: fx(d.roll, 2) + '°', 'Supply Voltage': fx(this.w.bat, 2) + ' V', 'No-motion calibration': 'Done at boot'}),
      CANrange: () => ({Distance: fx(d.signal('Distance')) + ' m', 'Is Detected': String(d.detected), 'Signal Strength': fx(d.signal('SignalStrength'), 0), 'Supply Voltage': fx(this.w.bat, 2) + ' V'}),
      CANdle: () => ({'5V Rail': '5.02 V', 'Output Current': fx(d.signal('OutputCurrent'), 2) + ' A', 'Supply Voltage': fx(this.w.bat, 2) + ' V'}),
    }[d.model]();
    const per = code.solid ? 0 : code.rate ? 0.34 - Math.min(1, Math.abs(d.duty)) * 0.27 : code.t;
    return h(
      'div',
      {c: 'stest', t: 'stest'},
      h('div', {c: 'row lime-row'}, this.btn('st-refresh', 'Refresh', () => (this.log('st-refresh'), this.draw()), 'lime', 'refresh'), this.btn('st-clear', 'Clear Faults', () => ((d.sticky = {}), this.log('st-clear'), this.toast('Sticky faults cleared.'), this.draw()), 'lime', 'bulb'), this.btn('st-copy', 'Copy Self Test', () => (navigator.clipboard?.writeText(JSON.stringify(snap, null, 2)).catch(() => {}), this.log('st-copy'), this.toast('Copied. Paste it in a post when you ask for help.')), 'lime', 'clip'), this.btn('st-share', 'Share to Support', () => (this.log('st-share'), this.toast('This opens an email to CTRE support with the results attached.')), 'lime', 'mail')),
      h('h1', {}, d.name),
      h('p', {}, bus ? `This device is connected to CANivore "${bus.name}" (${bus.serial})` : `This device is connected to CAN bus "${d.bus}"`),
      h('p', {}, `Firmware Version: ${d.fw} (Phoenix 6)`),
      talon
        ? [
            h('h2', {}, 'Invert State'),
            h('p', {}, d.inv > 0 ? 'Invert State: PositiveIsCounterClockwise. The shaft turns counter-clockwise for positive output, seen from the front of the motor.' : 'Invert State: PositiveIsClockwise. The shaft turns clockwise for positive output, seen from the front of the motor.'),
            h('div', {c: 'shaftbox'}, shaft),
          ]
        : '',
      h('h2', {}, 'Led State'),
      h('table', {c: 'st'}, h('tr', {}, ['LED', 'On Color', 'Off Color', 'On Time', 'Off Time'].map((q) => h('th', {}, q))), [1, 2].map((i) => h('tr', {}, h('td', {}, 'LED ' + i), h('td', {}, cap(i === 1 ? code.a : code.b)), h('td', {}, code.solid ? cap(code.a) : code.swap ? cap(i === 1 ? code.b : code.a) : 'Off'), h('td', {}, per.toFixed(6) + ' s'), h('td', {}, per.toFixed(6) + ' s')))),
      h('h2', {}, 'Animation of LED'),
      h('div', {c: 'leds'}, dot),
      h('p', {}, code.text),
      h('h2', {}, talon ? 'Motor Status' : 'Status'),
      rows(snap),
      h('h2', {}, 'CAN Bus'),
      rows({'Bus speed': bus ? 'CAN FD' : 'CAN 2.0 (1 Mbps) or CAN FD', 'Bus utilization': (bus ? bus.load : 31) + '%', 'Errors (REC / TEC)': '0 / 0'}),
      talon ? [h('h2', {}, 'Faults'), h('p', {t: 'st-faults'}, 'Live: ' + (f.length ? f.join(', ') : 'none')), h('p', {}, 'Sticky: ' + (sf.length ? sf.join(', ') : 'none'))] : '',
    );
  }

  // Pigeon ------------------------------------------------------------------------------------------------
  calibration(d) {
    const st = this.text(() => (!d.cal ? 'Not started.' : d.cal.state === 'run' ? `Tilt the robot now. ${Math.max(0, 8 - d.cal.t).toFixed(1)} s left.` : d.cal.state === 'ok' ? 'Calibration complete. Mount pose saved.' : 'Timed out. Lay it flat and try again.'), 'b');
    return h(
      'div',
      {c: 'cal'},
      h('h2', {}, 'Mount Calibration'),
      h('ol', {}, h('li', {}, 'Place the robot flat, and keep it still.'), h('li', {}, 'Press Begin Mount Calibration. The Pigeon’s lights flash orange.'), h('li', {}, 'Within 8 seconds, tilt the robot at least 20° to its right (positive roll). The lights flash green when it is done.')),
      this.btn('cal-go', 'Begin Mount Calibration', () => (d.tilt > 2 ? this.toast('Lay the robot flat first.', 1) : (d.beginCal(), this.log('cal'), this.draw())), 'lime'),
      h('p', {}, st),
      h('table', {c: 'st'}, [['Yaw', () => d.signal('Yaw')], ['Pitch', () => d.pitch], ['Roll', () => d.roll], ['MountPosePitch', () => d.cfg['Mount Pose'].MountPosePitch], ['MountPoseRoll', () => d.cfg['Mount Pose'].MountPoseRoll]].map(([k, f]) => h('tr', {}, h('td', {}, k), this.text(() => f().toFixed(2) + '°', 'td')))),
    );
  }

  // Control ------------------------------------------------------------------------------------------------
  bigButton(devs, t = 'enable') {
    const on = devs.some((d) => d.on);
    return h('button', {c: 'enable ' + (on ? 'on' : ''), t, onclick: () => (devs.forEach((d) => d.enable(!on)), this.log(on ? 'disabled' : 'enabled'), this.draw())}, on ? 'ENABLED' : 'DISABLED');
  }
  controlPanel(d, multi) {
    const r = d.req,
      def = CONTROLS.find((c) => c.name === r.mode),
      u = (d.ui ||= {min: {}, max: {}, pre: {}, gen: false}),
      m = def.main,
      lo = m ? (u.min[r.mode] ?? m.min) : 0,
      hi = m ? (u.max[r.mode] ?? m.max) : 1,
      p = multi ? d.key + '-' : '',
      out = m && h('input', {type: 'range', t: p + 'slider', min: lo, max: hi, step: (hi - lo) / 400, value: r.val, 'aria-label': words(m.k)}),
      show = m && h('span', {}, (+r.val).toFixed(3)),
      set = (v) => {
        d.control(r.mode, Math.min(hi, Math.max(lo, v)), r.tog);
        out.value = d.req.val;
        show.textContent = (+d.req.val).toFixed(3);
        this.log('slider');
      };
    if (out) out.oninput = () => set(+out.value);
    if (m) this.live.push(() => document.activeElement !== out && +out.value !== +d.req.val && ((out.value = d.req.val), (show.textContent = (+d.req.val).toFixed(3))));
    return h(
      'div',
      {c: 'ctl'},
      multi ? h('h3', {}, d.name, h('small', {}, `${d.model} (ID ${d.id})`)) : h('p', {c: 'lock'}, icon('info', 15), 'Device is FRC LOCKED. Driver Station enable is ALSO required for control.'),
      multi ? '' : this.bigButton([d]),
      h('label', {}, 'Control Mode'),
      this.dd(p + 'mode', r.mode, CONTROLS.map((c) => c.name), (v) => {
        const k = CONTROLS.find((c) => c.name === v);
        d.control(v, k.loop === 'pos' || k.loop === 'mm' || k.loop === 'expo' ? +d.mpos.toFixed(3) : 0, r.tog);
        this.log('mode', v);
        this.draw();
      }, {c: 'full'}),
      h('div', {c: 'desc'}, def.sum, def.pro ? ' Requires Phoenix Pro.' : ''),
      h('button', {c: 'fold', t: p + 'general', onclick: () => ((u.gen = !u.gen), this.log('general'), this.draw())}, 'General Params', h('i', {c: 'sp'}), icon(u.gen ? 'up' : 'down', 15)),
      u.gen ? h('div', {c: 'gen'}, TOGGLES.map(([k, tip]) => h('label', {c: 'row', title: tip}, k, h('i', {c: 'sp'}), this.toggle(p + 'tog-' + k, r.tog[k], (v) => ((r.tog = {...r.tog, [k]: v}), this.log('tog'), this.draw()), k)))) : '',
      m
        ? h(
            'div',
            {c: 'gen'},
            h('div', {c: 'row', title: m.tip}, `${words(m.k)} (${m.u})`, h('i', {c: 'sp'}), show),
            out,
            h('div', {c: 'row'}, 'Min', this.input(p + 'min', lo, (v) => (u.min[r.mode] = v), {num: 1, w: 50, label: 'Minimum'}), this.btn(p + 'min-set', 'Set', () => (this.log('min'), this.draw()), 'sm'), h('i', {c: 'sp'}), 'Max', this.input(p + 'max', hi, (v) => (u.max[r.mode] = v), {num: 1, w: 50, label: 'Maximum'}), this.btn(p + 'max-set', 'Set', () => (this.log('max'), this.draw()), 'sm')),
            h('div', {c: 'row pre'}, [0, 1, 2].map((i) => h('div', {}, h('small', {}, 'Preset ' + (i + 1)), h('div', {c: 'row'}, this.input(p + 'pre' + (i + 1), u.pre[r.mode]?.[i] ?? 0, (v) => ((u.pre[r.mode] ||= [0, 0, 0])[i] = v), {num: 1, w: 46, label: 'Preset ' + (i + 1)}), this.btn(p + 'pre' + (i + 1) + '-set', 'Set', () => (set(u.pre[r.mode]?.[i] ?? 0), this.log('preset')), 'sm'))))),
            def.out === 'follow' ? h('label', {c: 'row'}, 'MotorAlignment: Opposed', h('i', {c: 'sp'}), this.toggle(p + 'opposed', r.opposed, (v) => ((r.opposed = v), this.draw()), 'Opposed')) : '',
          )
        : '',
    );
  }
  leds(d) {
    const a = d.anim,
      strip = h('div', {c: 'strip'}, Array.from({length: d.count}, () => h('i')));
    this.live.push(() => [...strip.children].forEach((e, i) => { const c = d.led3(i); e.style.background = `rgb(${c.map((q) => Math.min(255, 26 + q * 229) | 0)})`; }));
    return h(
      'div',
      {c: 'ctl'},
      h('button', {c: 'enable ' + (d.on ? 'on' : ''), t: 'enable', onclick: () => ((d.on = !d.on), this.log('enabled'), this.draw())}, d.on ? 'ENABLED' : 'DISABLED'),
      h('label', {}, 'Animation'),
      this.dd('anim', a.type, ANIMS, (v) => ((a.type = v), this.log('anim', v), this.draw()), {c: 'full'}),
      h('div', {c: 'gen'}, h('div', {c: 'row'}, 'Color', h('i', {c: 'sp'}), h('input', {type: 'color', t: 'color', value: a.color, 'aria-label': 'Color', oninput: (e) => ((a.color = e.target.value), this.log('color'))})), h('div', {c: 'row'}, 'Speed'), h('input', {type: 'range', t: 'speed', min: 0, max: 1, step: 0.01, value: a.speed, 'aria-label': 'Speed', oninput: (e) => ((a.speed = +e.target.value), this.log('speed'))}), h('div', {c: 'row'}, 'Brightness'), h('input', {type: 'range', t: 'bright', min: 0, max: 1, step: 0.01, value: a.bright, 'aria-label': 'Brightness', oninput: (e) => ((a.bright = +e.target.value), this.log('bright'))})),
      h('label', {}, 'Live preview'),
      strip,
      this.btn('gen-code', 'Copy Java code', () => (navigator.clipboard?.writeText(ledCode(a, d)).catch(() => {}), this.log('ledcode'), (this.s.code = !this.s.code), this.draw()), 'full'),
      this.s.code ? h('pre', {}, ledCode(a, d)) : '',
    );
  }

  // Signals and plot ---------------------------------------------------------------------------------------
  signalList(d, pre = '') {
    const s = this.s.sig,
      plot = this.plot,
      q = s.q.toLowerCase(),
      hit = (n) => !q || n.name.toLowerCase().includes(q);
    const row = (n, deep) => {
      if (n.kids) {
        const kids = n.kids.filter(hit),
          open = s.open.has(n.name) || (q && kids.length);
        if (q && !kids.length && !hit(n)) return '';
        return [h('button', {c: 'sg fold', t: pre + 'fold-' + n.name, onclick: () => (s.open.has(n.name) ? s.open.delete(n.name) : s.open.add(n.name), this.draw())}, icon(open ? 'up' : 'down', 12), n.name), open ? (q ? kids : n.kids).map((k) => row(k, 1)) : ''];
      }
      if (!hit(n)) return '';
      const on = !!plot.has(d, n.name);
      return h('div', {c: 'sg' + (deep ? ' deep' : ''), oncontextmenu: (e) => (e.preventDefault(), this.freq(d, n.name))}, h('div', {}, n.name, h('small', {}, n.u)), h('i', {c: 'sp'}), on ? this.text(() => (+d.signal(n.name)).toFixed(3), 'small') : '', h('button', {c: 'ic sm', t: pre + 'freq-' + n.name, title: 'Configure Update Frequency (right-click)', 'aria-label': 'Update frequency of ' + n.name, onclick: () => this.freq(d, n.name)}, icon('dots', 14)), this.check(pre + 'sig-' + n.name, on, () => (plot.toggle(d, n.name, n.u), this.log('sig'), this.draw()), 'Plot ' + n.name));
    };
    return h('div', {c: 'sigs'}, h('div', {c: 'row srch'}, this.input(pre + 'sig-q', s.q, (v) => ((s.q = v), this.log('sig-q', v), this.draw(), this.focus(pre + 'sig-q')), {c: 'grow', ph: 'Search…', now: 1, label: 'Search signals'}), icon('search', 15)), SIGNALS[d.model].map((n) => row(n)));
  }
  focus(t) {
    const e = this.root.querySelector(`[data-t="${t}"]`);
    if (!e) return;
    e.focus();
    e.setSelectionRange?.(e.value.length, e.value.length);
  }
  freq(d, name) {
    this.log('freq-open');
    const cur = (d.freq ||= {})[name] ?? (/^(Fault|Sticky)/.test(name) ? 4 : 50);
    let v = cur;
    this.pop(() => this.box('Configure Update Frequency', 'freq-x', h('p', {}, `${d.name} - ${name}`), h('div', {c: 'row'}, this.input('freq-box', v, (q) => (v = q), {num: 1, w: 90, now: 1, label: 'Frequency in hertz'}), 'Hz', this.btn('freq-set', 'Set', () => {
      d.freq[name] = v;
      this.log('freq', v);
      this.shut();
      this.toast(`${name} now updates at ${v} Hz.`);
    }, 'lime'))));
  }
  plotPanel(p = '') {
    const plot = this.plot,
      cv = h('canvas', {t: 'plot', c: 'plotcv', 'aria-label': 'Live plot'});
    plot.attach(cv);
    plot.onChange = () => {
      const e = this.root.querySelector('[data-t="track"]');
      if (e && e.classList.contains('on') !== plot.track) this.draw();
    };
    this.live.push(() => plot.draw(this.o.scale?.() || 1));
    return h(
      'div',
      {c: 'plot ' + p},
      h(
        'div',
        {c: 'pbar'},
        this.btn('play', [icon(plot.play ? 'pause' : 'play', 13), plot.play ? 'Pause' : 'Play'], () => ((plot.play = !plot.play), this.log(plot.play ? 'play' : 'pause'), this.draw()), 'lime'),
        'Horizontal Tracking',
        this.check('track', plot.track, (v) => ((plot.track = v), this.log('track', v), this.draw()), 'Horizontal tracking'),
        'Timespan (m):',
        this.input('span', plot.minutes, (v) => ((plot.minutes = v), this.log('span', v)), {num: 1, w: 34, label: 'Timespan in minutes'}),
        'Update rate (ms):',
        this.input('rate', plot.rate, (v) => ((plot.rate = v), this.log('rate', v)), {num: 1, w: 38, label: 'Update rate in milliseconds'}),
        this.btn('export', 'Export', () => this.export(), 'lime'),
        h('i', {c: 'sp'}),
        this.btn('clear', 'Clear Plot', () => (plot.clear(), this.log('clear'), this.draw()), 'lime'),
        this.btn('zoom', 'Reset Zoom', () => (plot.reset(), this.log('zoom'), this.draw()), 'lime'),
      ),
      cv,
    );
  }
  export() {
    const t = this.plot.csv();
    if (!t) return this.toast('Nothing is plotted yet.', 1);
    this.log('export', t.split('\n').length);
    if (!this.o.fast) {
      const a = h('a', {href: URL.createObjectURL(new Blob([t], {type: 'text/csv'})), download: 'tuner-plot.csv'});
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    this.toast('Saved tuner-plot.csv');
  }
  // The strip under the plot: a wrench for configs and a graph for the enabled signals
  lower(devs) {
    const s = this.s;
    return h('section', {c: 'low'}, h('div', {c: 'lt'}, h('button', {c: 'ic ' + (s.low === 'configs' ? 'on' : ''), t: 'low-configs', 'aria-label': 'Configs', title: 'Configs', onclick: () => ((s.low = 'configs'), this.log('low', 'configs'), this.draw())}, icon('wrench', 22)), h('button', {c: 'ic ' + (s.low === 'signals' ? 'on' : ''), t: 'low-signals', 'aria-label': 'Enabled signals', title: 'Enabled signals', onclick: () => ((s.low = 'signals'), this.log('low', 'signals'), this.draw())}, icon('signal', 22))), s.low === 'configs' ? this.configs(devs) : this.enabled());
  }
  enabled() {
    const plot = this.plot,
      s = this.s,
      cur = plot.items.find((q) => q.id === plot.pick);
    const item = (q) =>
      h('div', {c: 'es' + (q.id === plot.pick ? ' on' : ''), draggable: true, t: 'es-' + q.sig, ondragstart: (e) => e.dataTransfer.setData('text', q.id), onclick: () => ((plot.pick = q.id), this.log('pick'), this.draw())}, h('i', {style: {background: q.color}}), h('span', {}, `${q.dev.name} - ${q.sig}`), this.text(() => (+q.dev.signal(q.sig)).toFixed(3), 'small'), h('button', {c: 'ic sm' + (q.on ? '' : ' off'), t: 'eye-' + q.sig, 'aria-label': 'Show or hide', onclick: (e) => (e.stopPropagation(), (q.on = !q.on), this.log('eye'), this.draw())}, icon('eye', 14)), h('button', {c: 'ic sm', t: 'rm-' + q.sig, 'aria-label': 'Remove', onclick: (e) => (e.stopPropagation(), plot.remove(q), this.log('rm'), this.draw())}, icon('x', 13)));
    const drop = (g) => ({ondragover: (e) => e.preventDefault(), ondrop: (e) => { const q = plot.items.find((i) => i.id === +e.dataTransfer.getData('text')); if (q) ((q.group = g), this.log('group'), this.draw()); }});
    const st = cur && h('table', {c: 'st'});
    if (st) {
      const names = ['Count', 'Min', 'Average', 'Max', 'Std Dev', 'Min Delta', 'Average Delta', 'Max Delta'],
        cells = names.map(() => h('td', {}, '--'));
      st.append(...names.map((n, i) => h('tr', {}, h('td', {}, n), cells[i])));
      this.live.push(() => { const v = plot.stats(cur); names.forEach((n, i) => (cells[i].textContent = v ? (n === 'Count' ? v[n] : v[n].toFixed(4)) : '--')); });
    }
    const lim = cur && (cur.lock || cur.view);
    return h(
      'div',
      {c: 'ens'},
      h(
        'div',
        {c: 'elist scroll'},
        h('div', {c: 'row'}, h('b', {}, 'Enabled Signals'), h('i', {c: 'sp'}), this.ic('grp-add', 'plus', () => (plot.groups.push({id: plot.groups.length + 1, name: 'Group ' + (plot.groups.length + 1)}), this.log('grp-add'), this.draw()), 'New group')),
        h('div', {c: 'grp', t: 'grp-0', ...drop(null)}, h('small', {}, 'Ungrouped'), plot.items.filter((q) => q.group == null).map(item)),
        plot.groups.map((g) => h('div', {c: 'grp', t: 'grp-' + g.id, ...drop(g.id)}, h('small', {}, g.name + ': one shared axis'), plot.items.filter((q) => q.group === g.id).map(item))),
      ),
      cur
        ? h(
            'div',
            {c: 'eopt'},
            this.tabs([['opt', 'Options', null, 'es-opt'], ['stat', 'Statistics', null, 'es-stat']], s.es || 'opt', (k) => ((s.es = k), this.log('es-' + k), this.draw())),
            (s.es || 'opt') === 'opt'
              ? h(
                  'div',
                  {c: 'scroll ogrid'},
                  h('div', {}, h('label', {}, 'Y-Axis Max'), this.input('ymax', lim ? lim[1].toFixed(2) : 'Auto', (v) => this.axis(cur, 1, v), {w: 76})),
                  h('div', {}, h('label', {}, 'Y-Axis Min'), this.input('ymin', lim ? lim[0].toFixed(2) : 'Auto', (v) => this.axis(cur, 0, v), {w: 76})),
                  h('div', {}, h('label', {}, 'Lock axis'), this.check('ylock', !!cur.lock, (v) => ((cur.lock = v ? [...plot.range([cur], plot.end - plot.span, plot.end)] : null), this.log('ylock'), this.draw()), 'Lock axis')),
                  h('div', {}, h('label', {}, 'Show Grid Lines'), this.check('ygrid', cur.grid, (v) => ((cur.grid = v), this.draw()), 'Show grid lines')),
                  h('div', {}, h('label', {}, 'Color'), h('input', {type: 'color', t: 'ycolor', value: cur.color, 'aria-label': 'Color', oninput: (e) => ((cur.color = e.target.value), this.log('ycolor'))})),
                  h('div', {}, h('label', {}, 'Marker'), this.dd('marker', cur.marker, ['None', 'Triangle', 'Circle'], (v) => ((cur.marker = v), this.log('marker', v), this.draw()), {w: 92})),
                  h('div', {}, h('label', {}, 'Group'), this.dd('group', cur.group ?? 0, [[0, 'Ungrouped'], ...plot.groups.map((g) => [g.id, g.name])], (v) => ((cur.group = v || null), this.log('group', v), this.draw()), {w: 104})),
                )
              : h('div', {c: 'scroll'}, st, this.btn('stat-copy', 'Copy to Clipboard', () => (navigator.clipboard?.writeText(JSON.stringify(plot.stats(cur))).catch(() => {}), this.log('stat-copy'), this.toast('Statistics copied.')))),
          )
        : h('div', {c: 'eopt dim ctr'}, 'Select a signal to modify or view statistics…'),
    );
  }
  axis(s, i, v) {
    const r = [...(s.lock || s.view || this.plot.range([s], this.plot.end - this.plot.span, this.plot.end))];
    if (/auto/i.test(v)) s.view = s.lock = null;
    else if (Number.isFinite(+v)) {
      r[i] = +v;
      if (r[0] < r[1]) s.view = r;
    }
    this.log('axis');
    this.draw();
  }

  // Configs -----------------------------------------------------------------------------------------------
  configs(devs, pre = '') {
    const s = this.s,
      c = s.cfg,
      d = devs[0];
    if (!d) return h('div', {c: 'dim ctr eopt'}, 'Add a device first.');
    const groups = CONFIGS[d.model].filter((g) => !c.q || g.name.toLowerCase().includes(c.q) || g.fields.some((f) => words(f.k).toLowerCase().includes(c.q) || f.k.toLowerCase().includes(c.q))),
      g = groups.find((q) => q.name === c.group) || groups[0],
      get = (gn, k) => c.draft[gn]?.[k] ?? d.cfg[gn][k],
      put = (gn, k, v) => {
        (c.draft[gn] ||= {})[k] = v;
        this.log('edit');
        this.draw();
      };
    const dirty = Object.keys(c.draft).length > 0;
    return h(
      'div',
      {c: 'cfg'},
      h(
        'div',
        {c: 'cl'},
        h('div', {c: 'row'}, this.input(pre + 'cfg-q', c.q, (v) => ((c.q = v.toLowerCase()), this.log('cfg-q', v), this.draw(), this.focus(pre + 'cfg-q')), {c: 'grow', now: 1, ph: 'Search', label: 'Search configs'}), h('button', {c: 'ic' + (dirty ? ' hot' : ''), t: pre + 'cfg-apply', 'aria-label': 'Apply configs', title: 'Apply configs to the device', onclick: () => this.apply(d)}, icon('apply', 19)), this.ic(pre + 'cfg-refresh', 'refresh', () => ((c.draft = {}), this.log('cfg-refresh'), this.toast('Read back from the device.'), this.draw()), 'Refresh from the device'), h('button', {c: 'ic', t: pre + 'cfg-more', 'aria-label': 'More', onclick: (e) => this.openMenu(e.currentTarget, [['factory', 'Factory default'], ['save', 'Save to file'], ['load', 'Load from file'], ['share', 'Share']], null, (v) => this.more(d, v), pre + 'cfg-more')}, icon('dots', 18))),
        h('div', {c: 'scroll', 'data-keep': 'cl'}, groups.map((q) => h('button', {c: 'cg' + (q === g ? ' on' : ''), t: pre + 'cg-' + q.name, onclick: () => ((c.group = q.name), this.log('cg', q.name), this.draw())}, q.name))),
      ),
      g
        ? h(
            'div',
            {c: 'cr scroll', 'data-keep': 'cr-' + g.name},
            h('div', {c: 'blue'}, `${g.name} - ${g.sum}`),
            g.fields
              .filter((f) => !c.q || g.name.toLowerCase().includes(c.q) || words(f.k).toLowerCase().includes(c.q) || f.k.toLowerCase().includes(c.q))
              .map((f) => {
                const v = get(g.name, f.k),
                  t = pre + 'f-' + f.k;
                return h(
                  'div',
                  {c: 'fl', title: f.tip},
                  h('label', {}, words(f.k), f.u ? h('small', {}, ` (${f.u})`) : ''),
                  f.type === 'enum' ? this.dd(t, v, f.opts, (q) => put(g.name, f.k, q), {c: 'grow'}) : f.type === 'bool' ? h('div', {c: 'grow'}, this.toggle(t, v, (q) => put(g.name, f.k, q), words(f.k))) : this.input(t, v, (q) => put(g.name, f.k, f.int ? Math.round(q) : q), {num: 1, c: 'grow', label: words(f.k)}),
                  v !== f.def ? h('i', {c: 'od', title: 'Not the default value'}) : '',
                );
              }),
          )
        : h('div', {c: 'cr dim ctr'}, 'Nothing matches.'),
    );
  }
  apply(d) {
    const c = this.s.cfg;
    for (const [g, o] of Object.entries(c.draft)) for (const [k, v] of Object.entries(o)) d.set(g, k, v);
    c.draft = {};
    this.log('apply');
    this.toast('Configs applied to ' + d.name);
    this.draw();
  }
  more(d, v) {
    this.log('more', v);
    if (v === 'factory') {
      d.cfg = defaults(d.model);
      this.s.cfg.draft = {};
      this.toast(d.name + ' is back to factory defaults.');
    } else if (v === 'save') {
      this.saved = {name: d.name, cfg: JSON.parse(JSON.stringify(d.cfg)), model: d.model};
      if (!this.o.fast) this.download(d.name + '.json', JSON.stringify(d.cfg, null, 2));
      this.toast('Configs saved to a file.');
    } else if (v === 'load') {
      if (this.saved?.model !== d.model) return this.toast('Save a config file from this kind of device first.', 1);
      this.s.cfg.draft = JSON.parse(JSON.stringify(this.saved.cfg));
      this.toast('Loaded. Press apply to write it to the device.');
    } else this.toast('This opens your share sheet with the config file.');
    this.draw();
  }
  download(name, text, type = 'application/json') {
    if (this.o.fast) return;
    const a = h('a', {href: URL.createObjectURL(new Blob([text], {type})), download: name});
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // Signal & Control: several devices at once ----------------------------------------------------------------
  pageSignal() {
    const s = this.s.multi,
      w = this.w;
    if (!w.online) return this.offline();
    const added = s.added.filter((d) => w.devices.includes(d)),
      rest = w.devices.filter((d) => !added.includes(d)),
      cur = added[s.dev] || added[0];
    const tabs = [['devices', 'Devices', 'device', 'mt-devices'], ['control', 'Control', 'pad', 'mt-control'], ['signals', 'Signals', 'signal', 'mt-signals']];
    let left;
    if (s.tab === 'devices')
      left = h(
        'div',
        {},
        h('h3', {}, 'All Devices'),
        rest.map((d) => h('div', {c: 'li row'}, d.name, h('i', {c: 'sp'}), this.btn('add-' + d.key, 'Add', () => (s.added.push(d), this.log('add'), this.draw()), 'sm'))),
        h('h3', {}, 'Added Devices'),
        added.map((d) => h('div', {c: 'li row'}, d.name, h('i', {c: 'sp'}), this.btn('del-' + d.key, 'Remove', () => ((s.added = s.added.filter((q) => q !== d)), d.enable?.(false), this.log('del'), this.draw()), 'sm'))),
        added.length ? '' : h('small', {}, 'None yet.'),
      );
    else if (s.tab === 'control') {
      const m = added.filter((d) => d.model === 'Talon FX');
      left = m.length ? h('div', {c: 'ctl'}, this.bigButton(m, 'enable-all'), m.map((d) => this.controlPanel(d, true))) : h('p', {c: 'dim'}, 'Add a motor in the Devices tab first.');
    } else left = cur ? h('div', {}, this.dd('sig-dev', s.dev, added.map((d, i) => [i, d.name]), (v) => ((s.dev = v), this.draw()), {c: 'full'}), this.signalList(cur, 'm-')) : h('p', {c: 'dim'}, 'Add a device first.');
    return h(
      'div',
      {c: 'dev'},
      h('section', {c: 'dl'}, this.tabs(tabs, s.tab, (k) => ((s.tab = k), this.draw())), h('div', {c: 'scroll', 'data-keep': 'mt-' + s.tab}, left)),
      h('section', {c: 'dr'}, this.plotPanel('full')),
      h('div', {c: 'lowwrap'}, this.s.low === 'configs' && added.length ? h('div', {c: 'mdevs scroll'}, added.map((d, i) => h('button', {c: 'cg' + (d === cur ? ' on' : ''), t: 'md-' + d.key, onclick: () => ((s.dev = i), (this.s.cfg = {group: CONFIGS[d.model][0].name, q: '', draft: {}}), this.log('md', d.key), this.draw())}, d.name))) : '', this.lower(cur ? [cur] : [])),
    );
  }
  latest(d) {
    return d.fw === LATEST && YEAR;
  }
}
const ledCode = (a, d) => {
  const n = a.type === 'None' ? 'EmptyAnimation' : a.type + (a.type === 'SolidColor' ? '' : 'Animation'),
    c = [1, 3, 5].map((i) => parseInt(a.color.slice(i, i + 2), 16)).join(', '),
    plain = ['SolidColor', 'ColorFlow', 'Larson', 'SingleFade', 'Strobe', 'Twinkle', 'TwinkleOff'].includes(a.type);
  return `private final CANdle m_candle = new CANdle(${d.id}, new CANBus("${d.bus}"));\n\nm_candle.setControl(\n    new ${n}(${a.type === 'None' ? '0' : `8, ${7 + d.count}`})${plain ? `\n        .withColor(new RGBWColor(${c}))` : ''}${/SolidColor|None/.test(a.type) ? '' : `\n        .withFrameRate(${Math.round(10 + a.speed * 90)})`});`;
};
// A made-up pattern that looks like a QR code. It is a drawing, so it does not scan
const qr = (s) => {
  let r = '',
    x = 7;
  for (const c of s) x = (x * 31 + c.charCodeAt(0)) % 2147483647;
  const eye = (a, b) => `<path d="M${a} ${b}h7v7h-7z" fill="#000"/><path d="M${a + 1} ${b + 1}h5v5h-5z" fill="#fff"/><path d="M${a + 2} ${b + 2}h3v3h-3z" fill="#000"/>`;
  for (let j = 0; j < 21; j++) for (let i = 0; i < 21; i++) if (((x = (x * 16807) % 2147483647) & 8) && !((i < 8 && j < 8) || (i > 12 && j < 8) || (i < 8 && j > 12))) r += `M${i} ${j}h1v1h-1z`;
  return `<svg viewBox="-1 -1 23 23" width="56" height="56"><path d="M-1-1h23v23H-1z" fill="#fff"/><path d="${r}"/>${eye(0, 0)}${eye(14, 0)}${eye(0, 14)}</svg>`;
};
