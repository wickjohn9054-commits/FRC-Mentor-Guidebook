// The moving cursor. "Show me" plays the same clicks, drags and keys a person
// would make, as real events inside AdvantageScope's own windows. The lessons are
// written with the small vocabulary exported here.
import {desk} from './desktop.js';
import {app, onKey} from './main.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let stage, pointer, ring, tip;
let at = {x: 60, y: 60}; // where the drawn cursor is, in page pixels
/** run: number of the demonstration that may move the cursor. A newer one stops an older one. */
export const player = {run: 0, quick: false, active: false};
class Stopped extends Error {}

export function mountDriver() {
  stage = document.querySelector('.stage');
  pointer = document.querySelector('.cursor');
  tip = pointer.querySelector('.cursor-tip');
  ring = document.querySelector('.ring');
}

/** AdvantageScope captures the pointer while dragging; made-up pointers need this done by hand. */
export function allowMadeUpPointers(win) {
  const p = win.Element.prototype;
  const real = p.setPointerCapture;
  const release = p.releasePointerCapture;
  if (real.patched) return;
  p.setPointerCapture = function (id) {
    if (id === FAKE_ID) captured = this;
    else real.call(this, id);
  };
  p.setPointerCapture.patched = true;
  p.releasePointerCapture = function (id) {
    if (id === FAKE_ID) captured = null;
    else release.call(this, id);
  };
}
const FAKE_ID = 777;
let captured = null;
let hovered = null;

// ---------------------------------------------------------------- finding things

const shown = (e) => {
  const r = e.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};
const words = (e) => (e.dataset?.label ?? e.textContent ?? '').trim();
const pick = (root, css, {text, nth = 0} = {}) => {
  let list = [...root.querySelectorAll(css)].filter(shown);
  if (text !== undefined) list = list.filter((e) => (text instanceof RegExp ? text.test(words(e)) : words(e) === text || words(e).startsWith(text)));
  if (text !== undefined && typeof text === 'string') list.sort((a, b) => (words(b) === text) - (words(a) === text));
  return list.at(nth);
};
/** Where an element is on this page, through any windows (iframes) around it. */
export function pageRect(e) {
  let r = e.getBoundingClientRect();
  let box = {x: r.x, y: r.y, w: r.width, h: r.height};
  let win = e.ownerDocument.defaultView;
  while (win && win !== window) {
    const f = win.frameElement;
    if (!f) return null;
    const fr = f.getBoundingClientRect();
    const k = fr.width / f.clientWidth;
    box = {x: fr.x + box.x * k, y: fr.y + box.y * k, w: box.w * k, h: box.h * k};
    win = f.ownerDocument.defaultView;
  }
  return box;
}

/** A place on screen: find() gives the element; fx, fy say where on it (0 to 1). */
const place = (find, fx = 0.5, fy = 0.5, extra = {}) => ({find, fx, fy, ...extra});
export const spot = (loc, fx, fy) => ({find: loc.find, key: loc.key, fx, fy});

/** Inside the main AdvantageScope window. */
export const hub = (css, o = {}) => place(() => app.hubs[0]?.doc && pick(app.hubs[0].doc, css, o), o.fx, o.fy);
/** Inside another window, by its name: "preferences", "satellite", "editRange"... */
export const inside = (name, css, o = {}) =>
  place(() => {
    const w = desk.windows.filter((v) => v.name === name).sort((a, b) => b.z - a.z)[o.window ?? 0];
    // A window stays invisible until it has found its own height.
    return w && !(w.frame && !w.ready) && (w.doc?.body ? pick(w.doc, css, o) : pick(w.el, css, o));
  }, o.fx, o.fy);
/** On the desktop itself: menus, dialogs, window buttons. */
export const ui = (css, o = {}) => place(() => pick(desk.root, css, o), o.fx, o.fy);
export const row = (label, o = {}) => place(() => pick([...desk.root.querySelectorAll('.menu')].at(o.level ?? -1) ?? desk.root, '.menu-row', {text: label}), 0.4, 0.5);
export const button = (label) => ui('.btn', {text: label});
export const file = (name) => ui('.fd-row', {text: name});
/** On this page, outside the practice computer. */
export const page = (css) => place(() => pick(document, css));

const hubWin = () => app.hubs[0].win;
/** Splits a field name the way AdvantageScope's sidebar tree does. */
const treePath = (key) => key.split(/\/|:/).filter(Boolean);
function treeRow(key) {
  let level = hubWin().document.getElementById('fieldList');
  let found = null;
  for (const name of treePath(key)) {
    found = [...level.children].find((c) => c.classList.contains('field-item-container') && c.querySelector('.field-item-label > span')?.textContent === name);
    if (!found) return null;
    level = found.nextElementSibling;
    if (!level) return found;
  }
  return found;
}
/** A field or table in the sidebar. Opening its parents is part of getting there. */
export const field = (key) => place(() => (hubWin()?.document ? treeRow(key)?.querySelector('.field-item-label') : null), 0.3, 0.5, {key, label: key});
export const arrow = (key) => place(() => [...(treeRow(key)?.querySelectorAll('.field-item-icon') ?? [])].find(shown), 0.5, 0.5, {key, toggles: () => isOpen(key)});
export const fieldValue = (key, css = '') => place(() => (css ? treeRow(key)?.querySelector('.field-value ' + css) : treeRow(key)?.querySelector('.field-value')), 0.5, 0.5, {key});
export const isOpen = (key) => {
  const f = treeRow(key);
  return !!f && [...f.querySelectorAll('.field-item-icon')].findIndex(shown) === 1;
};
export const isVisible = (key) => !!treeRow(key) && shown(treeRow(key));

/** A moment on the timeline, or on the graph (which shows the same stretch of time). */
export const moment = (time, css = '.timeline-scroll') => {
  const find = () => pick(hubWin().document, css);
  // Worked out late, because the timeline may zoom before the cursor gets there.
  return {
    find,
    fy: 0.5,
    get fx() {
      const [a, b] = hubWin().selection.getTimelineRange();
      return Math.max(0.002, Math.min(0.998, (time - a) / (b - a)));
    },
  };
};
export const graph = (time, fy = 0.5) => Object.defineProperty(moment(time, '.line-graph-scroll'), 'fy', {value: fy});
/** A drop area or an entry in the controls under a view. */
export const list = (cls) =>
  // Something dropped on an entry can end up under it, so a list that has entries is aimed at by its title.
  place(() => {
    const box = pick(hubWin().document, '.' + cls);
    const items = box?.querySelector('.list');
    if (!items?.children.length) return items ?? box;
    items.scrollTop = 0;
    return box.querySelector('.title');
  }, 0.5, 0.55);
export const source = (cls, name, part = '.key-container') => place(() => sourceItem(cls, name)?.querySelector(part) ?? sourceItem(cls, name), 0.3, 0.5);
function sourceItem(cls, name) {
  const root = pick(hubWin().document, '.' + cls);
  return [...(root?.querySelectorAll('.list > .item') ?? [])].find((i) => i.textContent.includes(name));
}
export const sourceButton = (cls, name, css) => place(() => sourceItem(cls, name)?.querySelector(css));
export const tab = (title, nth = 0) => hub('.tab-bar .tab', {text: new RegExp(title.replace(/[().]/g, '\\$&') + '$'), nth});

// ---------------------------------------------------------------- moving and pressing

const check = (id) => {
  if (player.run !== id) throw new Stopped();
};
async function until(find, ms = 9000) {
  const end = performance.now() + ms;
  for (;;) {
    const v = find();
    if (v) return v;
    if (performance.now() > end) return null;
    await sleep(40);
  }
}
/** The usual way to change one entry of a list: click its icon, then walk the menu. */
export const style = (cls, name, ...rows) => [click(sourceButton(cls, name, '.type')), wait(500), choice(...rows)];

const middle = (loc, e) => {
  const r = pageRect(e);
  return {x: r.x + r.w * (loc.fx ?? 0.5), y: r.y + r.h * (loc.fy ?? 0.5)};
};

function draw() {
  const s = stage.getBoundingClientRect();
  pointer.style.transform = `translate(${at.x - s.x}px, ${at.y - s.y}px)`;
}

/** The element under a page position, and that position in its own window. */
function under(x, y) {
  pointer.style.visibility = ring.style.visibility = 'hidden';
  let doc = document;
  let e = doc.elementFromPoint(x, y);
  while (e?.tagName === 'IFRAME' && e.contentDocument) {
    const r = e.getBoundingClientRect();
    const k = r.width / e.clientWidth;
    const zoom = Number(e.contentDocument.documentElement.style.zoom || 1);
    [x, y] = [(x - r.x) / k / zoom, (y - r.y) / k / zoom];
    doc = e.contentDocument;
    e = doc.elementFromPoint(x, y);
  }
  pointer.style.visibility = ring.style.visibility = '';
  return {e, x, y};
}

function fire(type, o = {}, target) {
  let {e, x, y} = under(at.x, at.y);
  if (captured && /^(pointer|mouse)(move|up)$/.test(type)) {
    if (captured.ownerDocument !== e?.ownerDocument) {
      const r = pageRect(captured);
      const b = captured.getBoundingClientRect();
      const k = r.w / b.width || 1;
      [x, y] = [b.x + (at.x - r.x) / k, b.y + (at.y - r.y) / k];
    }
    if (type.startsWith('pointer')) e = captured;
  }
  e = target ?? e;
  if (!e) return null;
  const win = e.ownerDocument.defaultView;
  allowMadeUpPointers(win);
  const init = {bubbles: true, cancelable: true, composed: true, view: win, clientX: x, clientY: y, screenX: at.x, screenY: at.y, button: o.button ?? 0, buttons: o.buttons ?? 0, detail: o.detail ?? 1, ctrlKey: !!o.ctrl, shiftKey: !!o.shift, altKey: !!o.alt};
  const last = fire.last ?? at;
  init.movementX = at.x - last.x;
  init.movementY = at.y - last.y;
  e.dispatchEvent(type.startsWith('pointer') ? new win.PointerEvent(type, {...init, pointerId: FAKE_ID, pointerType: 'mouse', isPrimary: true}) : new win.MouseEvent(type, init));
  return e;
}
function hover(o) {
  const {e} = under(at.x, at.y);
  if (e !== hovered) {
    if (hovered?.isConnected && hovered.ownerDocument.defaultView && !captured) {
      const win = hovered.ownerDocument.defaultView;
      for (let p = hovered; p && !p.contains(e); p = p.parentElement) {
        p.dispatchEvent(new win.PointerEvent('pointerleave', {pointerType: 'mouse', pointerId: FAKE_ID}));
        p.dispatchEvent(new win.MouseEvent('mouseleave'));
      }
    }
    for (let p = e; p; p = p.parentElement) {
      const win = p.ownerDocument.defaultView;
      if (p.contains(hovered)) break;
      p.dispatchEvent(new win.PointerEvent('pointerenter', {pointerType: 'mouse', pointerId: FAKE_ID}));
      p.dispatchEvent(new win.MouseEvent('mouseenter'));
    }
    hovered = e;
  }
  fire('pointermove', o);
  fire('mousemove', o);
  fire.last = {...at};
}

const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
async function glide(id, to, o = {}) {
  const from = {...at};
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const time = player.quick ? 0 : Math.min(1100, 260 + far * 0.75) * (o.slow ?? 1);
  const steps = player.quick ? (o.buttons ? 6 : 1) : Math.max(2, Math.round(time / 16));
  const start = performance.now();
  for (let i = 1; i <= steps; i++) {
    check(id);
    const u = player.quick ? i / steps : Math.min(1, (performance.now() - start) / time);
    at = {x: from.x + (to.x - from.x) * ease(u), y: from.y + (to.y - from.y) * ease(u)};
    draw();
    hover(o);
    if (u >= 1) break;
    await sleep(player.quick ? 5 : 14);
  }
}

/** Opens the sidebar branch a field is in, scrolls to it, and returns its element. */
async function reach(id, loc) {
  if (loc.key) {
    if (!(await until(() => hubWin()?.document.getElementById('fieldList')?.children.length))) return null;
    const names = treePath(loc.key);
    for (let i = 1; i < names.length; i++) {
      const part = names.slice(0, i).join('/');
      if (!(await until(() => treeRow(part), 4000))) return null;
      // The sidebar is drawn again while a log loads, which can swallow a click.
      for (let n = 0; n < 4 && !isOpen(part); n++) {
        await press(id, arrow(part));
        await until(() => isOpen(part), 600);
      }
    }
  }
  const e = await until(loc.find);
  if (!e) return null;
  const r = e.getBoundingClientRect();
  const side = e.closest('.side-bar');
  const box = e.closest('.side-bar, .fd-list, .menu, .list, .controls-content, .data-table-container');
  if (box) {
    const b = box.getBoundingClientRect();
    const top = side ? 115 : b.top;
    if (r.top < top || r.bottom > Math.min(b.bottom, box.ownerDocument.defaultView.innerHeight) - 6) {
      e.scrollIntoView({block: 'center'});
      await sleep(player.quick ? 60 : 260);
    }
  }
  return e;
}

async function goTo(id, loc, o) {
  const e = await reach(id, loc);
  check(id);
  if (!e) throw new Error('Nothing on screen for ' + (loc.label ?? loc.find));
  await glide(id, middle(loc, e), o);
  // Things can move while the cursor travels.
  const again = loc.find();
  if (again && shown(again)) {
    const m = middle(loc, again);
    if (Math.hypot(m.x - at.x, m.y - at.y) > 2) await glide(id, m, o);
  }
  return again ?? e;
}

function down(o) {
  const buttons = o.button === 2 ? 2 : 1;
  const e = fire('pointerdown', {...o, buttons});
  const allowed = fire('mousedown', {...o, buttons});
  const f = allowed?.closest?.('input, select, textarea, button, [tabindex]');
  if (f) f.focus({preventScroll: true});
  return e;
}
async function press(id, loc, o = {}) {
  await goTo(id, loc, o);
  await sleep(player.quick ? 8 : 130);
  check(id);
  pointer.classList.add('down');
  const e = down(o);
  await sleep(player.quick ? 8 : 110);
  fire('pointerup', o);
  const up = fire('mouseup', o);
  captured = null;
  pointer.classList.remove('down');
  if (o.button === 2) fire('contextmenu', o);
  else if (e && up) {
    const target = e === up ? e : e.contains(up) ? e : up.contains(e) ? up : null;
    if (target?.isConnected) {
      // A made-up click does everything a real one does, except on links.
      const win = target.ownerDocument.defaultView;
      const {x, y} = under(at.x, at.y);
      target.dispatchEvent(new win.PointerEvent('click', {bubbles: true, cancelable: true, composed: true, view: win, clientX: x, clientY: y, detail: 1, ctrlKey: !!o.ctrl, shiftKey: !!o.shift, pointerId: FAKE_ID, pointerType: 'mouse'}));
    }
  }
  await sleep(player.quick ? 40 : 260);
}

const say = (text) => {
  tip.textContent = text ?? '';
};
function setValue(e, v) {
  const proto = Object.getPrototypeOf(e);
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(e, v);
}
const input = (e, type) => e.dispatchEvent(new e.ownerDocument.defaultView.Event(type, {bubbles: true}));

// ---------------------------------------------------------------- the vocabulary

const act = (target, run, tipText) => ({target, run, tipText});
export const click = (loc, o = {}) =>
  act(loc, async (id) => {
    // Get there first: opening the branches above is not the click itself.
    if (loc.toggles) await goTo(id, loc, o);
    const before = loc.toggles?.();
    await press(id, loc, o);
    // While a log loads, the sidebar is drawn again and can miss a click.
    if (loc.toggles && !(await until(() => loc.toggles() !== before, 500))) await press(id, loc, o);
  });
export const rightClick = (loc) => act(loc, (id) => press(id, loc, {button: 2}));
export const doubleClick = (loc) =>
  act(loc, async (id) => {
    await press(id, loc);
    await press(id, loc, {detail: 2});
    fire('dblclick', {detail: 2});
    await sleep(60);
  });
export const point = (loc, ms = 900) =>
  act(loc, async (id) => {
    await goTo(id, loc);
    await sleep(player.quick ? 80 : ms);
  });
const dragOnce = async (id, from, to, o) => {
  await goTo(id, from, o);
  await sleep(player.quick ? 8 : 180);
  pointer.classList.add('down');
  down(o);
  try {
    // A little nudge first: AdvantageScope waits for some movement before a drag begins.
    const n = {x: at.x + (o.nudge?.[0] ?? 7), y: at.y + (o.nudge?.[1] ?? 5)};
    await glide(id, n, {...o, buttons: o.button === 2 ? 2 : 1});
    const target = to.find ? await until(to.find) : null;
    if (to.find && !target) throw new Error('Nowhere to drop: ' + to.find);
    if (target?.closest('.list > .item')) target.scrollIntoView({block: 'nearest'});
    await glide(id, target ? middle(to, target) : {x: at.x + to.dx * desk.scale, y: at.y + to.dy * desk.scale}, {...o, buttons: o.button === 2 ? 2 : 1, slow: 1.3});
    await sleep(player.quick ? 30 : 200);
  } finally {
    fire('pointerup', o);
    fire('mouseup', o);
    captured = null;
    pointer.classList.remove('down');
  }
  await sleep(player.quick ? 60 : 300);
};
export const drag = (from, to, o = {}) =>
  act(from, async (id) => {
    const sources = () => from.key && to.find && JSON.stringify(hubWin().tabs?.saveState());
    const before = sources();
    await dragOnce(id, from, to, o);
    if (!before || (await until(() => sources() !== before, 500))) return;
    // While a log loads, the sidebar is drawn again and can let go of the field. Pick it up once more.
    check(id);
    await dragOnce(id, from, to, o);
  });
/** Holds Ctrl and clicks several fields, then drags them together. */
export const dragMany = (keys, to) =>
  act(field(keys[0]), async (id) => {
    say('Ctrl');
    for (const k of keys) await press(id, field(k), {ctrl: true});
    say();
    await drag(field(keys.at(-1)), to).run(id);
  });
export const type = (loc, value, {enter = true, clear = true} = {}) =>
  act(loc, async (id) => {
    await press(id, loc);
    const e = loc.find();
    e.focus();
    let v = clear ? '' : e.value;
    for (const ch of player.quick ? [String(value)] : String(value)) {
      check(id);
      v += ch;
      // Half a number, such as "0.", is not a value yet.
      if (e.type === 'number' && !/\d$/.test(v)) continue;
      setValue(e, v);
      input(e, 'input');
      await sleep(player.quick ? 10 : 75);
    }
    if (enter) {
      const win = e.ownerDocument.defaultView;
      input(e, 'change');
      for (const k of ['keydown', 'keyup']) e.dispatchEvent(new win.KeyboardEvent(k, {key: 'Enter', code: 'Enter', bubbles: true, cancelable: true}));
    }
    await sleep(player.quick ? 60 : 350);
  });
export const choose = (loc, value) =>
  act(loc, async (id) => {
    await goTo(id, loc);
    const e = loc.find();
    const option = [...e.options].find((o) => o.value === value || o.textContent === value);
    if (!option) throw new Error(`No choice "${value}" in ${[...e.options].map((o) => o.textContent)}`);
    say(option.textContent);
    await sleep(player.quick ? 10 : 800);
    check(id);
    setValue(e, option.value);
    input(e, 'input');
    input(e, 'change');
    await sleep(player.quick ? 60 : 400);
    say();
  });
const MENUS = ['App', 'File', 'View', 'Tabs', 'Window', 'Help'];
/** Walks a title-bar menu: menu('File', 'Export Data...'). */
export const menu = (name, ...rows) => {
  const top = place(() => pick(app.hubs[0].doc, '.title-bar-menu td', {nth: MENUS.indexOf(name)}));
  return act(top, async (id) => {
    await press(id, top);
    await choices(id, rows);
  });
};
async function choices(id, rows) {
  const depth = () => desk.root.querySelectorAll('.menu').length;
  await until(depth, 3000);
  for (const [i, r] of rows.entries()) {
    // The type an entry already has does not open a second menu.
    if (i && !(await until(() => depth() > i, 700))) return;
    if (i) {
      // Straight across into the submenu first, as a careful hand does.
      const box = [...desk.root.querySelectorAll('.menu')].at(i).getBoundingClientRect();
      await glide(id, {x: box.left + box.width * 0.3, y: at.y});
    }
    await press(id, {...row(r, {level: i}), label: `“${r}” in this menu: ${[...desk.root.querySelectorAll('.menu')].at(i)?.innerText.replaceAll('\n', ' | ')}`});
  }
}
/** Chooses from the menu that is open now. */
export const choice = (...rows) => act(row(rows[0]), (id) => choices(id, rows));
const CODES = {Space: ' ', Left: 'ArrowLeft', Right: 'ArrowRight', Up: 'ArrowUp', Down: 'ArrowDown'};
/** Presses keys such as "Ctrl+Shift+K" in the main window. "hold" keeps them down for a while. */
export const keys = (combo, {times = 1, hold = 0, win} = {}) =>
  act(null, async (id) => {
    const parts = combo.length > 1 ? combo.split('+').filter(Boolean) : [combo];
    const last = combo.endsWith('++') ? '+' : parts.at(-1);
    const w = win ? desk.windows.find((v) => v.name === win) : (desk.windows.find((v) => v.focused && v.win) ?? app.hubs[0]);
    const doc = w.win;
    const mods = {ctrlKey: parts.includes('Ctrl'), shiftKey: parts.includes('Shift'), altKey: parts.includes('Alt')};
    const key = CODES[last] ?? (last.length === 1 && !mods.shiftKey ? last.toLowerCase() : last);
    const code = last === 'Space' ? 'Space' : /^[A-Za-z]$/.test(last) ? 'Key' + last.toUpperCase() : /^\d$/.test(last) ? 'Digit' + last : key;
    pointer.classList.add('keys');
    say(combo);
    if (!player.quick) await sleep(450);
    for (let i = 0; i < times; i++) {
      check(id);
      const target = doc.document.activeElement && doc.document.activeElement !== doc.document.body && doc.document.activeElement.isConnected ? doc.document.activeElement : doc.document.body;
      target.dispatchEvent(new doc.KeyboardEvent('keydown', {key, code, ...mods, bubbles: true, cancelable: true}));
      await sleep(player.quick ? Math.max(20, hold / 3) : Math.max(90, hold));
      target.dispatchEvent(new doc.KeyboardEvent('keyup', {key, code, ...mods, bubbles: true, cancelable: true}));
    }
    await sleep(player.quick ? 60 : 500);
    say();
    pointer.classList.remove('keys');
  });
/** Turns the mouse wheel over something. A negative number zooms in. */
export const wheel = (loc, amount) =>
  act(loc, async (id) => {
    const e = await goTo(id, loc);
    say(amount < 0 ? 'scroll up' : 'scroll down');
    const n = player.quick ? 6 : 24;
    for (let i = 0; i < n; i++) {
      check(id);
      const win = e.ownerDocument.defaultView;
      e.dispatchEvent(new win.WheelEvent('wheel', {deltaY: amount / n, bubbles: true, cancelable: true, clientX: middleX(e, loc), clientY: middleY(e, loc)}));
      if (/scroll/.test(e.className)) e.scrollTop += amount / n;
      await sleep(player.quick ? 20 : 30);
    }
    say();
    await sleep(player.quick ? 60 : 300);
  });
const middleX = (e, l) => e.getBoundingClientRect().x + e.getBoundingClientRect().width * (l.fx ?? 0.5);
const middleY = (e, l) => e.getBoundingClientRect().y + e.getBoundingClientRect().height * (l.fy ?? 0.5);
export const wait = (ms, least = 250) => act(null, () => sleep(player.quick ? Math.min(ms, least) : ms));
export const waitFor = (test, ms = 20000) =>
  act(null, async (id) => {
    const end = performance.now() + ms;
    while (!test()) {
      check(id);
      if (performance.now() > end) throw new Error('Still waiting for ' + test);
      await sleep(60);
    }
  });
/** Something the page itself does, such as unplugging the robot. */
export const run = (fn) => act(null, async () => fn());

/** Plays a list of actions. Returns null, or what went wrong. */
export async function play(actions, {quick = false} = {}) {
  const id = ++player.run;
  player.quick = quick;
  player.active = true;
  pointer.hidden = false;
  pointer.classList.remove('down', 'keys');
  say();
  spotlight(null);
  draw();
  try {
    for (const a of actions) {
      check(id);
      await a.run(id);
    }
    return null;
  } catch (e) {
    if (e instanceof Stopped) return e;
    console.warn('Demonstration stopped:', e.message);
    return e;
  } finally {
    if (player.run === id) {
      player.active = false;
      captured = null;
      say();
      setTimeout(() => player.run === id && !player.active && (pointer.hidden = true), quick ? 0 : 900);
    }
  }
}
export function stop() {
  player.run++;
  player.active = false;
  captured = null;
  if (pointer) pointer.hidden = true;
}

// ---------------------------------------------------------------- the ring around the next thing to press

let ringLoc = null;
export function spotlight(loc) {
  ringLoc = loc ?? null;
  if (!ringLoc) ring.hidden = true;
}
export function drawRing() {
  if (!ringLoc || player.active) return void (ring.hidden = true);
  let e = null;
  try {
    e = ringLoc.find();
    // A field in a closed branch: point at the branch instead.
    if (ringLoc.key && (!e || !shown(e))) {
      const names = treePath(ringLoc.key);
      for (let i = names.length - 1; i > 0 && !(e && shown(e)); i--) e = treeRow(names.slice(0, i).join('/'))?.querySelector('.field-item');
    }
  } catch {}
  if (!e || !shown(e)) return void (ring.hidden = true);
  const s = stage.getBoundingClientRect();
  const r = pageRect(e);
  const big = r.w * r.h > s.width * s.height * 0.12;
  const p = big ? {x: r.x + r.w * (ringLoc.fx ?? 0.5) - 26, y: r.y + r.h * (ringLoc.fy ?? 0.5) - 26, w: 52, h: 52} : {x: r.x - 5, y: r.y - 5, w: r.w + 10, h: r.h + 10};
  if (p.y + p.h < s.y || p.y > s.bottom) return void (ring.hidden = true);
  ring.hidden = false;
  Object.assign(ring.style, {left: p.x - s.x + 'px', top: p.y - s.y + 'px', width: p.w + 'px', height: p.h + 'px'});
}
export {onKey};
