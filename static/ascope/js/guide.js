// The lesson panel beside the practice computer.
import {desk, el, mountDesktop, resizeDesktop} from './desktop.js';
import {drawRing, mountDriver, play, player, spotlight, stop} from './driver.js';
import {chapters} from './lessons.js';
import * as main from './main.js';
import {world} from './net.js';
import {setScene, waitUntil} from './scene.js';

const {app} = main;
const guide = document.querySelector('.guide');
const stage = document.querySelector('.stage');
const loading = document.querySelector('.loading');
const STORE = 'ascope-walkthrough-v1';
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(STORE)) ?? {};
  } catch {
    return {};
  }
})();
const progress = {done: new Set(saved.done ?? []), chapter: saved.chapter, step: saved.step ?? 0};
const save = () => {
  try {
    localStorage.setItem(STORE, JSON.stringify({done: [...progress.done], chapter: chapters[state.c].id, step: state.s}));
  } catch {}
};

export const state = {c: 0, s: 0, busy: false, ok: false, error: null, job: 0};
const chapter = () => chapters[state.c];
const step = () => chapter().steps[state.s];
const key = (c, s) => `${chapters[c].id}/${s}`;

// ---------------------------------------------------------------- size

function fit() {
  const {width, height} = stage.getBoundingClientRect();
  const w = Math.max(1180, width);
  const k = width / w;
  resizeDesktop(w, height / k, k);
  Object.assign(desk.root.style, {width: w + 'px', height: height / k + 'px', transform: `scale(${k})`});
}

// ---------------------------------------------------------------- moving through the lessons

const wait = (on, text = 'Setting up…') => {
  state.busy = on;
  loading.hidden = !on;
  loading.textContent = text;
};

/** Opens a step. Anything the steps before it would have done is done first, quickly. */
export async function go(c, s, {fresh = false} = {}) {
  const job = ++state.job;
  stop();
  const from = state.c === c && !fresh && !state.broken ? state.s : -1;
  const behind = from < 0 || s < from;
  Object.assign(state, {c, s, ok: false, error: null});
  save();
  history.replaceState(null, '', `#${chapters[c].id}/${s + 1}`);
  // A message from the step before would lie on top of the place the next one needs.
  desk.root.querySelector('.desk-notes').replaceChildren();
  render();
  wait(true);
  try {
    if (behind) await setScene(chapters[c].scene ?? {});
    if (job !== state.job) return;
    state.broken = false;
    for (let i = behind ? 0 : from; i < s; i++) {
      const x = chapters[c].steps[i];
      if (!x.do || (!behind && i === from && isDone(x))) continue;
      await x.before?.();
      let e = await play(x.do(), {quick: true});
      // Right after a log opens, AdvantageScope can still be busy and miss a drag. Try once more.
      if (i === 0 && x.done && job === state.job && !(await waitUntil(() => isDone(x), 1000)) && job === state.job) e = await play(x.do(), {quick: true});
      if (job !== state.job) return;
      if (e) console.warn(`Could not catch up on ${key(c, i)}: ${e.message}`);
    }
  } catch (e) {
    console.error(e);
    state.broken = true;
  }
  if (job !== state.job) return;
  await step().before?.();
  wait(false);
  render();
}
function next() {
  progress.done.add(key(state.c, state.s));
  if (state.s < chapter().steps.length - 1) go(state.c, state.s + 1);
  else if (state.c < chapters.length - 1) go(state.c + 1, 0);
}
function back() {
  if (state.s > 0) go(state.c, state.s - 1);
  else if (state.c > 0) go(state.c - 1, 0);
}

export function isDone(x = step()) {
  if (!x.done) return false;
  try {
    return !!x.done();
  } catch {
    return false;
  }
}

async function show() {
  state.error = null;
  render();
  const x = step();
  const e = await play(x.do());
  if (x !== step()) return;
  if (e && e.message && player.run) state.error = e.message;
  // Give the window a moment to show the result before judging it.
  setTimeout(render, 300);
}

// ---------------------------------------------------------------- drawing the panel

const html = (tag, cls, inner) => {
  const e = el(tag, {class: cls});
  e.innerHTML = inner;
  return e;
};

let listOpen = false;
function check(x) {
  const p = html('p', 'g-check' + (state.ok ? ' yes' : ''), state.ok ? 'Done. ' + (x.after ?? 'Nice work.') : 'Not done yet');
  p.setAttribute('role', 'status');
  return p;
}
function render() {
  const x = step();
  const total = chapter().steps.length;
  const doneSteps = progress.done.size;
  const all = chapters.reduce((a, c) => a + c.steps.length, 0);
  const top = el(
    'header',
    {class: 'g-top'},
    el('button', {class: 'g-list', 'aria-expanded': String(listOpen), onclick: () => ((listOpen = !listOpen), render())}, el('span', {class: 'g-bars', 'aria-hidden': 'true'}), 'All lessons'),
    el('span', {class: 'g-count'}, `${doneSteps} of ${all} steps done`)
  );
  if (listOpen) {
    guide.replaceChildren(top, chapterList());
    guide.querySelector('.now')?.scrollIntoView({block: 'center'});
    return;
  }
  const quizDone = x.quiz && state.answer === x.quiz.right;
  const card = el(
    'article',
    {class: 'g-card'},
    el('p', {class: 'g-where'}, `${state.c + 1}. ${chapter().title}`),
    html('h1', '', x.title),
    html('div', 'g-say', x.say),
    x.quiz && quiz(x.quiz),
    x.done && check(x),
    state.error && el('p', {class: 'g-error'}, 'The demonstration got stuck. Press “Start this chapter again” below and try once more.'),
    x.why && html('div', 'g-why', `<strong>Why it matters.</strong> ${x.why}`),
    x.code && codeBox(x.code),
    x.controls?.()
  );
  const nav = el(
    'nav',
    {class: 'g-nav', 'aria-label': 'Step'},
    el('button', {class: 'g-back', disabled: state.c + state.s === 0 ? '' : null, onclick: back}, 'Back'),
    x.do && el('button', {class: 'g-show', disabled: state.busy ? '' : null, onclick: show}, state.ok ? 'Show again' : 'Show me'),
    el('button', {class: 'g-next' + (!x.done && !x.quiz ? ' ready' : state.ok || quizDone ? ' ready' : ''), disabled: state.busy ? '' : null, onclick: next}, state.s === total - 1 ? (state.c === chapters.length - 1 ? 'Finish' : 'Next lesson') : 'Next')
  );
  const dots = el('ol', {class: 'g-dots', 'aria-label': `Step ${state.s + 1} of ${total}`});
  chapter().steps.forEach((y, i) =>
    dots.append(el('li', {}, el('button', {class: (i === state.s ? 'now' : '') + (progress.done.has(key(state.c, i)) ? ' done' : ''), title: `${i + 1}. ${plain(y.title)}`, 'aria-label': `Step ${i + 1}: ${plain(y.title)}`, onclick: () => go(state.c, i)})))
  );
  const scroll = guide.querySelector('.g-card')?.dataset.step === key(state.c, state.s) ? guide.querySelector('.g-card').scrollTop : 0;
  card.dataset.step = key(state.c, state.s);
  guide.replaceChildren(top, card, dots, nav, el('button', {class: 'g-again', onclick: () => go(state.c, 0, {fresh: true})}, 'Start this chapter again'));
  card.scrollTop = scroll;
  spotlight(!state.ok && !state.busy && x.do ? (x.look ?? x.do().find((a) => a.target)?.target) : null);
}
const plain = (s) => s.replace(/<[^>]+>/g, '');

function chapterList() {
  const box = el('div', {class: 'g-chapters'});
  let part = '';
  chapters.forEach((c, i) => {
    if (c.part && c.part !== part) box.append(el('h2', {}, (part = c.part)));
    const n = c.steps.filter((_, s) => progress.done.has(key(i, s))).length;
    box.append(
      el(
        'button',
        {class: 'g-chapter' + (i === state.c ? ' now' : ''), onclick: () => ((listOpen = false), go(i, 0, {fresh: true}))},
        el('span', {class: 'g-num'}, n === c.steps.length ? '✓' : String(i + 1)),
        el('span', {}, el('b', {}, c.title), el('small', {}, c.about)),
        el('span', {class: 'g-n'}, `${n}/${c.steps.length}`)
      )
    );
  });
  box.append(
    html(
      'p',
      'g-credit',
      'This practice copy runs the real windows of <a href="https://github.com/Mechanical-Advantage/AdvantageScope" target="_blank" rel="noopener">AdvantageScope</a> 27.0.0-beta-2, © 2021-2026 Littleton Robotics, under its <a href="app/LICENSE" target="_blank" rel="noopener">BSD licence</a>. Team 9609 made the lessons and the simulated robot. FRC 6328 and Littleton Robotics have not reviewed or approved them.'
    )
  );
  return box;
}

function quiz(q) {
  const box = el('div', {class: 'g-quiz', role: 'group', 'aria-label': 'Question'});
  q.options.forEach((o, i) =>
    box.append(el('button', {class: state.answer === i ? (i === q.right ? 'right' : 'wrong') : '', onclick: () => ((state.answer = i), i === q.right && progress.done.add(key(state.c, state.s)), save(), render())}, o))
  );
  if (state.answer !== undefined) box.append(html('p', state.answer === q.right ? 'g-check yes' : 'g-check', state.answer === q.right ? 'Right. ' + q.because : q.hint ?? 'Not that one. Look at the screen again.'));
  return box;
}

function codeBox({title, java}) {
  const pre = el('pre', {}, java.trim());
  const copy = el('button', {onclick: () => (navigator.clipboard?.writeText(java.trim()), (copy.textContent = 'Copied'))}, 'Copy');
  return el('details', {class: 'g-code'}, el('summary', {}, title ?? 'The robot code behind this'), copy, pre);
}

// ---------------------------------------------------------------- start

function theme() {
  let t = null;
  try {
    t = window.parent.document.documentElement.dataset.theme ?? localStorage.getItem('theme');
  } catch {}
  document.documentElement.dataset.theme = t === 'dark' || t === 'light' ? t : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

async function start() {
  theme();
  mountDesktop(desk.root ?? document.querySelector('.desk'));
  mountDriver();
  fit();
  new ResizeObserver(fit).observe(stage);
  await main.startApp();
  world.onEvent = main.happened;
  let shownStep = null;
  setInterval(() => {
    drawRing();
    const x = step();
    if (shownStep !== x) {
      shownStep = x;
      state.answer = undefined;
      state.ok = false;
      render();
    }
    if (state.busy || state.ok || !x.done || !isDone(x)) return;
    state.ok = true;
    progress.done.add(key(state.c, state.s));
    save();
    render();
  }, 200);
  // A person's own mouse takes over from the demonstration.
  stage.addEventListener('pointerdown', (e) => e.isTrusted && player.active && stop(), true);
  const fromLink = () => {
    const m = /^#([\w-]+)(?:\/(\d+))?$/.exec(location.hash);
    const c = chapters.findIndex((y) => y.id === (m?.[1] ?? progress.chapter));
    const s = c < 0 ? 0 : Math.min(chapters[c].steps.length, m ? Number(m[2] ?? 1) : progress.step + 1) - 1;
    return go(Math.max(0, c), Math.max(0, s), {fresh: true});
  };
  addEventListener('hashchange', fromLink);
  await fromLink();
}
Object.assign(window, {walkthrough: {chapters, state, go, play, isDone, app, world, desk, main}});
start().catch((e) => {
  console.error(e);
  loading.hidden = false;
  loading.textContent = 'This page could not start. Please use a recent version of Chrome, Edge, Firefox or Safari.';
});
