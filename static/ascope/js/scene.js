// Sets the practice computer up for a chapter: which logs are open, which tabs
// exist, where the time is. Every chapter can be opened on its own.
import {closeMenus, desk} from './desktop.js';
import {CUSTOM, Disk, LOGS} from './disk.js';
import {app, closeAll, createHub, loadAssets, openFiles, sendPreferences} from './main.js';
import {FILES, world} from './net.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function waitUntil(test, ms = 25000) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    try {
      if (test()) return true;
    } catch {}
    await sleep(60);
  }
  return false;
}

export const hubWin = () => app.hubs[0]?.win;
export const logPath = (id) => `${LOGS}\\${FILES[id].name}`;

const COLORS = ['#2b66a2', '#e5b31b', '#af2437', '#80588e', '#e48b32', '#3b875a'];
let nextColor = 0;
/** One entry for a view's list of fields. */
export const item = (type, key, logType, options = {}) => ({type, logKey: key, logType, visible: true, options});
/** A number on a line graph. */
export const line = (key, color) => item('stepped', key, 'Number', {color: color ?? COLORS[nextColor++ % COLORS.length], size: 'normal'});
export const stripe = (key, logType, color = '#858584') => item('stripes', key, logType, {color});

const LINE = {leftSources: [], rightSources: [], discreteSources: [], leftLockedRange: null, rightLockedRange: null, leftUnitConversion: {autoTarget: null, preset: null}, rightUnitConversion: {autoTarget: null, preset: null}, leftFilter: 0, rightFilter: 0, showRobotMode: true};
const HEIGHTS = {Documentation: 0, LineGraph: 200, Table: 0, Console: 0, Video: 85, Joysticks: 85, Metadata: 0};
let uuid = 1;
export function tabState(type, controller, title = '', renderer = null) {
  const {TabType, getDefaultTabTitle} = app.lib;
  return {
    type: TabType[type],
    title: title || (type === 'Documentation' ? '' : getDefaultTabTitle(TabType[type])),
    controller: type === 'LineGraph' ? {...LINE, ...controller} : (controller ?? null),
    controllerUUID: 'scene-' + uuid++,
    renderer: type === 'Documentation' ? '' : renderer,
    controlsHeight: HEIGHTS[type] ?? 200,
  };
}

const ready = () => hubWin()?.log && hubWin().tabs && app.hubs[0].ready;
let current = '';

/**
 * scene: {logs: ['match'], tabs: [['LineGraph', controller, title]], selected, time, range, open: ['NT', 'NT/Drive'],
 *   prefs: {...}, setup() }
 */
export async function setScene(scene) {
  closeMenus();
  nextColor = 0;
  world.reset();
  const logs = scene.logs ?? [];
  const wanted = logs.join();
  const hub = app.hubs[0];
  const clean = hub && !hub.closed && current === wanted && wanted && !hub.live && hub.logs === wanted;

  // Files made in earlier chapters would confuse the lists in this one.
  resetDisk();
  app.battery = false;
  app.typeMemory = {};
  app.recentUnits = [];
  app.clipboard = '';
  app.events.length = 0;
  const custom = app.prefs.userAssetsFolder !== (scene.prefs?.userAssetsFolder ?? null);
  Object.assign(app.prefs, structuredClone(app.lib.DEFAULT_PREFS), {hasScrolledLineGraph: true, hasScrolledTimeline: true, skipFRCCoordinateSystemWarning: true, ...scene.prefs});
  if (custom) await loadAssets();

  const tabs = (scene.tabs ?? [['LineGraph'], ['Field2d'], ['Field3d']]).map((x) => tabState(...x));
  const state = {sidebar: {width: 300, expanded: (scene.open ?? []).map((x) => '/' + x)}, tabs: {selected: scene.selected ?? 1, tabs: [tabState('Documentation'), ...tabs]}};
  if (clean) {
    for (const w of [...desk.windows]) if (w !== hub) ((w.quiet = true), w.close(true));
    if (!hub.maximized) hub.toggleMax();
    if (hub.zoom !== 1) hub.setZoom(1);
    hub.focus();
    sendPreferences();
    hub.send('set-assets', app.assets);
    hub.send('restore-state', state);
    const s = hubWin().selection;
    s.setPlaybackSpeed(1);
    s.setPlaybackLooping(false);
    s.goIdle();
  } else {
    closeAll();
    createHub({state});
    sendPreferences();
    if (!(await waitUntil(ready))) throw new Error('AdvantageScope did not start');
    if (logs.length) {
      openFiles(app.hubs[0], logs.map(logPath));
      await waitUntil(() => hubWin().log.getFieldKeys().length > 20);
      await waitUntil(() => hubWin().document.getElementById('fieldList').children.length > 1);
    }
  }
  current = wanted;
  app.hubs[0].logs = wanted;
  const w = hubWin();
  await waitUntil(() => w.tabs.saveState().tabs.length === state.tabs.tabs.length);
  if (logs.length) {
    const r = w.log.getTimestampRange();
    w.selection.setTimelineRange(scene.range ?? r, !scene.range);
    if (scene.time !== undefined) w.selection.setSelectedTime(scene.time);
  }
  await scene.setup?.();
  await sleep(150);
  app.events.length = 0;
}

/** Called when a lesson changes what is loaded, so the next chapter starts from a fresh window. */
export const dirty = () => (current = '?');

function resetDisk() {
  const fresh = new Disk();
  app.disk.files = fresh.files;
  app.disk.folders = fresh.folders;
  for (const f of Object.values(FILES)) app.disk.add(`${LOGS}\\${f.name}`, f.make, {size: f.size});
  app.disk.add(`${CUSTOM}\\Robot_9609\\config.json`, new TextEncoder().encode('{}'), {size: 1400});
  app.disk.add(`${CUSTOM}\\Robot_9609\\model.glb`, new Uint8Array(1), {size: 2.1e6});
  for (let i = 0; i < 3; i++) app.disk.add(`${CUSTOM}\\Robot_9609\\model_${i}.glb`, new Uint8Array(1), {size: 1.6e5});
  app.disk.add(`C:\\Users\\Student\\Videos\\Practice Q14.mp4`, new Uint8Array(1), {size: 1.2e7});
}
