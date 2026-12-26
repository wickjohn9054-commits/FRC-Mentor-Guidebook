// Stands in for AdvantageScope's Electron "main process": menus, pop-up windows,
// files, preferences and video. Behaviour and order of menu items follow
// src/main/electron/main.ts of AdvantageScope 27.0.0-beta-2
// (Copyright (c) 2021-2026 Littleton Robotics, BSD licence in app/LICENSE).
// Text on screen comes from AdvantageScope's own translation files.
import * as lib from '../app/bundles/lib.js';
import {closeMenus, desk, fileDialog, messageBox, note, openMenu, Win} from './desktop.js';
import {ASSETS, CUSTOM, Disk, LOGS} from './disk.js';
import {attachNetwork, rlogConnect, robotFiles} from './net.js';
import {loadVideo, videoFrame} from './video.js';
import {openPhone} from './phone.js';

const {TabType, Units, LineGraphFilter} = lib;
const PLATFORM = 'win32';
const RELEASE = '10.0.22631';
const LIVE = ['nt4', 'nt4-akit', 'nt4-systemcore', 'phoenix', 'rlog', 'ftcdashboard'];
const LOG_EXTENSIONS = ['rlog', 'wpilog', 'wpilogxz', 'hoot', 'revlog', 'log', 'csv', 'dslog', 'dsevents'];

export const app = {
  lib,
  disk: new Disk(),
  prefs: null,
  lang: 'en-US',
  hubs: [], // most recently used first
  satellites: {}, // uuid -> windows
  typeMemory: {},
  recentUnits: [],
  assets: null,
  clipboard: '',
  battery: false,
  events: [], // what happened, for the lesson checks
  xr: {uuid: null, settings: null, window: null, phone: null},
};
const t = (...a) => window.t(...a);
window.__videoFrame = videoFrame;

/** Records something the lessons may want to know about. */
export function happened(name, data) {
  app.events.push({name, data});
  if (app.events.length > 400) app.events.shift();
  desk.onChange?.();
}

// ---------------------------------------------------------------- start-up

export async function startApp() {
  app.prefs = structuredClone(lib.DEFAULT_PREFS);
  setLanguage('');
  await loadAssets();
  desk.onKey = onKey;
  const block = (e) => e.preventDefault();
  desk.root.addEventListener('contextmenu', block);
}

function setLanguage(language) {
  app.lang = language || 'en-US';
  window.t = lib.setupI18n(app.lang);
  window.lang = app.lang;
}

const isRtl = () => ['he', 'ar'].includes(app.lang);
const isDark = () => app.prefs.theme === 'dark' || (app.prefs.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);

/** Every AdvantageScope page calls this before its own code runs. */
window.__ascopeFrame = (frame) => {
  if (frame.__ready) return;
  frame.__ready = true;
  frame.t = window.t;
  frame.lang = window.lang;
  frame.__videoFrame = videoFrame;
  frame.electron = {getFilePath: (file) => app.disk.addReal(file)};
  const root = frame.document.documentElement;
  root.lang = app.lang;
  root.dir = isRtl() ? 'rtl' : 'ltr';
  root.classList.toggle('dark', isDark());
  lib.translateHTML(frame.document, window.t);
  attachNetwork(frame, app);
};

export async function loadAssets() {
  const index = await (await fetch('app/assets/index.json')).json();
  const base = new URL('app/assets/', location.href).pathname;
  const assets = {field2ds: [], field3ds: [], robots: [], joysticks: [], loadFailures: []};
  for (const name of Object.keys(index).sort().reverse()) {
    // The team's own robot only appears once its folder is chosen, as in the real app.
    if (name === 'Robot_9609' && !app.prefs.userAssetsFolder) continue;
    const raw = index[name];
    const at = (file) => `${base}${encodeURIComponent(name)}/${file}`;
    const add = (list, parse, file) => {
      const config = parse(raw);
      if (typeof config === 'string') return void (config === 'invalid' && assets.loadFailures.push(name));
      config.path = at(file);
      list.push(config);
    };
    if (name.startsWith('Field2d_')) add(assets.field2ds, lib.parseField2d, 'image.png');
    else if (name.startsWith('Field3d_')) add(assets.field3ds, lib.parseField3d, 'model.glb');
    else if (name.startsWith('Robot_')) add(assets.robots, lib.parseRobot, 'model.glb');
    else if (name.startsWith('Joystick_')) add(assets.joysticks, lib.parseJoystick, 'image.png');
  }
  app.assets = lib.filterAndSortAssets(assets);
}

const everyone = () => [...app.hubs, ...Object.values(app.satellites).flat(), ...(app.download ? [app.download] : [])];

export function sendPreferences() {
  const dark = isDark();
  desk.root.classList.toggle('dark', dark);
  for (const w of desk.windows) w.doc?.documentElement.classList.toggle('dark', dark);
  for (const w of everyone()) w.send('set-preferences', structuredClone(app.prefs));
  desk.onChange?.();
}
function sendAssets() {
  for (const w of [...app.hubs, ...Object.values(app.satellites).flat()]) w.send('set-assets', app.assets);
}
function sendSatellites() {
  const active = Object.keys(app.satellites).filter((u) => app.satellites[u].length);
  for (const w of app.hubs) w.send('set-active-satellites', active);
}
export function setPref(key, value) {
  app.prefs[key] = value;
  sendPreferences();
}

// ---------------------------------------------------------------- windows

export function createHub({state, layout, bounds, maximized} = {}) {
  const from = app.hubs[0];
  const w = new Win({
    name: 'hub',
    title: 'AdvantageScope',
    url: 'app/www/hub.html',
    hub: true,
    width: bounds?.width ?? 1100,
    height: bounds?.height ?? 650,
    x: bounds?.x ?? (from && !from.maximized ? from.x + 30 : undefined),
    y: bounds?.y ?? (from && !from.maximized ? from.y + 30 : undefined),
    minWidth: 800,
    minHeight: 400,
    maximized: maximized ?? !from,
    onMessage: (m, win) => onHub(win, m),
    onLoad(win) {
      win.send('set-assets', app.assets);
      win.send('set-fullscreen', false);
      win.send('set-battery', app.battery);
      win.send('set-version', {platform: PLATFORM, platformRelease: RELEASE, platformArch: 'x64', appVersion: lib.VERSION});
      win.send('show-update-button', false);
      win.send('show-feedback-button', true);
      win.send('show-when-ready');
      win.send('set-preferences', structuredClone(app.prefs));
      sendSatellites();
      win.send('restore-type-memory', app.typeMemory);
      const restore = win.state ?? layout ?? state;
      if (restore) win.send('restore-state', restore);
      hubDrag(win);
    },
    onFocus(now, win) {
      win.send('set-focused', now);
      if (now && app.hubs.includes(win)) app.hubs = [win, ...app.hubs.filter((h) => h !== win)];
    },
    async onClose(win) {
      if (win.exporting) {
        const r = await messageBox(win, {title: t('main.warnings.warning'), message: t('main.warnings.exportInProgress'), detail: t('main.warnings.exportInProgressDetail'), buttons: [t('main.buttons.dontClose'), t('main.buttons.close')]});
        return r.response !== 0;
      }
    },
    onClosed(win) {
      win.rlog?.stop();
      app.hubs = app.hubs.filter((h) => h !== win);
      if (!app.hubs.length && !win.quiet) note('That closed AdvantageScope. In the real program you would open it again from the Start menu.', {label: 'Open it again', click: () => createHub()});
    },
  });
  app.hubs.unshift(w);
  return w;
}

/** On Windows the empty part of AdvantageScope's title bar moves the window. */
function hubDrag(win) {
  const bar = win.doc.querySelector('.title-bar');
  if (!bar) return;
  bar.addEventListener('dblclick', () => win.toggleMax());
  bar.addEventListener('pointerdown', (e) => {
    if (e.button || win.maximized) return;
    let last = [e.screenX, e.screenY];
    bar.setPointerCapture(e.pointerId);
    const move = (m) => {
      win.x += (m.screenX - last[0]) / desk.scale;
      win.y = Math.max(0, win.y + (m.screenY - last[1]) / desk.scale);
      last = [m.screenX, m.screenY];
      win.place();
    };
    const up = () => (bar.removeEventListener('pointermove', move), bar.removeEventListener('pointerup', up));
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', up);
  });
}

function createSatellite({parent, uuid, type, state}) {
  uuid = uuid ?? state.uuid;
  const win = new Win({
    name: 'satellite',
    url: 'app/www/satellite.html',
    title: 'AdvantageScope',
    width: state?.width ?? Math.min(900, desk.width * 0.62),
    height: state?.height ?? Math.min(500, desk.height * 0.6),
    x: state?.x,
    y: state?.y,
    minWidth: 200,
    minHeight: 100,
    parent,
    onMessage(m) {
      const d = m.data;
      switch (m.name) {
        case 'set-aspect-ratio':
          win.aspect = d.lock ? d.aspectRatio : null;
          if (d.aspectRatio !== null) {
            const h = Math.sqrt((win.w * (win.h - win.bar)) / d.aspectRatio);
            win.setSize(Math.round(h * d.aspectRatio), Math.round(h) + win.bar);
          }
          break;
        case 'ask-3d-camera':
          camera3d(win, d);
          break;
        case 'ask-2d-camera':
          camera2d(win, d);
          break;
        case 'add-table-range':
          for (const h of app.hubs) h.send('add-table-range', {controllerUUID: uuid, rendererUUID: d.uuid, range: d.range});
          break;
        case 'save-state':
          win.state = d;
          desk.onChange?.();
          break;
        case 'update-preferences':
          lib.mergePreferences(app.prefs, d);
          sendPreferences();
          break;
        case 'call-selection-setter':
          d.uuid = uuid;
          for (const h of app.hubs) h.send('call-selection-setter', d);
          break;
        case 'open-link':
          openLink(d);
      }
    },
    onLoad() {
      win.send('set-assets', app.assets);
      win.send('set-battery', app.battery);
      if (win.state ?? state) win.send('restore-state', win.state ?? state.state);
      else win.send('set-type', type);
      win.send('set-preferences', structuredClone(app.prefs));
    },
    onClosed() {
      app.satellites[uuid] = app.satellites[uuid].filter((s) => s !== win);
      sendSatellites();
    },
  });
  (app.satellites[uuid] ??= []).push(win);
  win.uuid = uuid;
  sendSatellites();
  happened('satellite');
  return win;
}

/** The small fixed-size windows: axis range, units, names, field of view. */
function small(parent, page, value, done, {width = 300, name = page} = {}) {
  const win = new Win({
    name,
    url: `app/www/${page}.html`,
    title: 'AdvantageScope',
    width,
    height: 'auto',
    parent,
    modal: true,
    resizable: false,
    onLoad: (w) => w.post(value),
    onMessage(m) {
      win.close(true);
      done(m);
    },
    onFocus: (now, w) => w.post({isFocused: now}),
  });
  return win;
}

function openPreferences(parent) {
  if (app.prefsWindow) return void app.prefsWindow.focus();
  app.prefsWindow = new Win({
    name: 'preferences',
    url: 'app/www/preferences.html',
    title: 'Preferences',
    width: 400,
    height: 'auto',
    resizable: false,
    parent,
    onLoad: (w) => w.post({platform: PLATFORM, prefs: structuredClone(app.prefs)}),
    async onMessage(m, w) {
      if (!('theme' in m)) return;
      const next = m.language || 'en-US';
      if (next !== app.lang) {
        const l = {lng: next};
        const r = await messageBox(w, {
          title: t('main.warnings.warning', l),
          message: t('main.language.restartTitle', l),
          detail: t('main.language.restart', l) + '\n\n' + t('main.language.restart'),
          buttons: [t('main.buttons.cancel', l) + ' / ' + t('main.buttons.cancel'), t('main.buttons.restart', l) + ' / ' + t('main.buttons.restart')],
        });
        if (r.response !== 1) return;
      }
      w.close(true);
      app.prefs = m;
      if (next !== app.lang) return void relaunch(m.language);
      sendPreferences();
      happened('preferences', m);
    },
    onClosed: () => (app.prefsWindow = null),
  });
}

function relaunch(language) {
  const layout = getLayout();
  closeAll();
  setLanguage(language);
  openLayout(layout);
  sendPreferences();
  happened('language', language);
}

function openLicenses(parent) {
  if (app.licenses) return void app.licenses.focus();
  app.licenses = new Win({name: 'licenses', url: 'app/www/licenses.html', title: 'Licenses', width: 600, height: 560, parent, onClosed: () => (app.licenses = null)});
}

function openHelp(parent, config) {
  new Win({name: 'help', url: 'app/www/sourceListHelp.html', title: 'Help', width: 350, height: 470, parent, onLoad: (w) => w.send('set-config', config)});
  happened('source-help', config.title);
}

export function closeAll() {
  closeMenus();
  if (app.xr.uuid) closeXR();
  for (const w of [...desk.windows]) {
    w.quiet = true;
    w.close(true);
  }
}

// ---------------------------------------------------------------- layouts and files

export function getLayout() {
  const bounds = (w) => ({x: Math.round(w.x), y: Math.round(w.y), width: Math.round(w.w), height: Math.round(w.h)});
  return {
    hubs: app.hubs.map((w) => ({...bounds(w), maximized: w.maximized, state: w.state})),
    satellites: Object.entries(app.satellites).flatMap(([uuid, list]) => list.map((w) => ({...bounds(w), uuid, state: w.state}))),
    version: lib.VERSION,
  };
}

export function openLayout(layout) {
  for (const h of layout.hubs) createHub({state: h.state, bounds: h, maximized: h.maximized ?? h.width >= desk.width - 4});
  for (const s of layout.satellites) createSatellite({state: s});
}

export function openFiles(win, files, merge = false) {
  // The next chapter can only keep this window if its logs are still the ones it started with.
  win.logs = null;
  win.send('open-files', {files, merge});
}

const DS_HEADER = new TextEncoder().encode('DS Log File');
async function isDsLog(path) {
  if (!path.endsWith('.wpilog')) return false;
  const d = await app.disk.read(path);
  return !!d && DS_HEADER.every((b, i) => d[12 + i] === b);
}
const signature = (state) => JSON.stringify(state?.tabs?.tabs?.map((x) => [x.type, x.title]));
const isDsWindow = (w) => signature(w.state) === signature(lib.getDefaultDsLayout());

async function openSmart(files, source) {
  if (files.length !== 1 || !(await isDsLog(files[0]))) return void openFiles(source, files);
  if (isDsWindow(source)) return void openFiles(source, files);
  const existing = app.hubs.find(isDsWindow);
  const r = await messageBox(source, {
    type: 'question',
    title: t('main.logs.openDsLogTitle'),
    message: t('main.logs.openDsLogQuery'),
    detail: t('main.logs.openDsLogDetail'),
    buttons: [t(existing ? 'main.logs.openDsInDsWindow' : 'main.logs.openDsInNewWindow'), t('main.logs.openDsInThisWindow'), t('main.buttons.cancel')],
  });
  if (r.response === 0) {
    const w = existing ?? createHub({layout: lib.getDefaultDsLayout(), maximized: source.maximized});
    w.focus();
    openFiles(w, files);
  } else if (r.response === 1) openFiles(source, files);
}

async function readLog(win, {uuid, path}) {
  const reply = (files, error = null) => win.send('historical-data', {files, error, uuid});
  if (path.endsWith('.hoot')) {
    if (!app.prefs.ctreLicenseAccepted) {
      for (;;) {
        const r = await messageBox(win, {type: 'question', title: t('main.warnings.alert'), message: t('main.ctre.licenseTitle'), detail: t('main.ctre.licenseDetail'), checkbox: t('main.buttons.iAgree'), buttons: [t('main.buttons.viewLicense'), t('main.buttons.ok')], cancelId: 1});
        if (r.response === 1) {
          if (r.checked) setPref('ctreLicenseAccepted', true);
          break;
        }
        openLink('https://raw.githubusercontent.com/CrossTheRoadElec/Phoenix-Releases/refs/heads/master/CTRE_LICENSE.txt');
      }
      if (!app.prefs.ctreLicenseAccepted) return reply([null], t('main.ctre.licenseRequired'));
    }
    if (!app.disk.files.get(path)?.real) {
      reply([await app.disk.read(path)]);
      if (!app.prefs.skipHootNonProWarning) {
        const r = await messageBox(win, {title: t('main.warnings.alert'), message: t('main.logs.limitedSignals'), detail: t('main.logs.limitedSignalsDetail'), checkbox: t('main.buttons.dontShowAgain')});
        if (r.checked) setPref('skipHootNonProWarning', true);
      }
      return;
    }
  }
  if (/\.(hoot|revlog|wpilogxz)$/.test(path) && app.disk.files.get(path)?.real)
    return reply([null], 'This practice copy cannot decode your own files of this type. The real AdvantageScope can.');
  if (path.endsWith('.dslog')) return reply([await app.disk.read(path), await app.disk.read(path.slice(0, -5) + 'dsevents')]);
  reply([await app.disk.read(path)]);
}

async function save(win, options) {
  const paths = await fileDialog(win, app.disk, {mode: 'save', ...options});
  return paths?.[0] ?? null;
}

app.disk.onWrite = (path) => {
  const name = path.split('\\').pop();
  happened('file', path);
  note(`Saved ${name} on the practice computer.`, {
    label: 'Keep a real copy',
    async click() {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([await app.disk.read(path)]));
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
  });
};

export function openLink(url) {
  happened('link', url);
  window.open(url, '_blank', 'noopener');
}
function copy(text) {
  app.clipboard = text;
  happened('copy', text);
  navigator.clipboard?.writeText(text).catch(() => {});
}

// ---------------------------------------------------------------- the title-bar menus

const KEYS = {ctrl: 'Ctrl+', alt: 'Alt+', shift: 'Shift+'};
/** [label, keys, action] rows; the same table drives the menus and the keyboard. */
function menus(win) {
  const isHub = app.hubs.includes(win);
  const say = (name, data) => () => {
    if (!isHub) return;
    if (name === 'start-live') win.logs = null;
    win.send(name, data);
  };
  const connect = (where) => [
    {label: t('menu.file.default'), key: where === 'robot' ? 'Ctrl+K' : 'Ctrl+Shift+K', click: say('start-live', where)},
    '-',
    ...LIVE.map((mode) => ({label: lib.getLiveModeName(mode), click: () => (setPref('liveMode', mode), win.send('start-live', where))})),
  ];
  return [
    [
      {label: t('menu.app.aboutApp'), click: () => about(win)},
      {label: t('menu.app.preferencesEllipsis'), key: 'Ctrl+,', click: () => openPreferences(win)},
      {label: t('menu.app.updates'), click: () => checkUpdates(win)},
      {label: t('menu.app.licenses'), click: () => openLicenses(win)},
      '-',
      {label: t('menu.app.assetsFolder'), click: () => showFolder(win, app.prefs.userAssetsFolder ?? ASSETS)},
      {label: t('menu.app.customAssetsFolder'), checked: app.prefs.userAssetsFolder !== null, click: () => customAssets(win)},
      {label: t('menu.app.assetDownloadStatus'), click: () => messageBox(win, {title: t('menu.app.aboutTitle'), message: t('main.downloadStatus.assetTitle'), detail: t('main.assets.downloadFinished'), buttons: [t('main.buttons.close')]})},
      {label: t('menu.app.owletDownloadStatus'), click: () => messageBox(win, {title: t('menu.app.aboutTitle'), message: t('main.downloadStatus.owletTitle'), detail: t('main.owlet.upToDate'), buttons: [t('main.buttons.close')]})},
    ],
    [
      {label: t('menu.file.openLogs'), key: 'Ctrl+O', click: () => isHub && openLogs(win, false)},
      {label: t('menu.file.addNewLogs'), key: 'Ctrl+Shift+O', click: () => isHub && openLogs(win, true)},
      {label: t('menu.file.connectRobot'), items: connect('robot')},
      {label: t('menu.file.connectSim'), items: connect('sim')},
      {label: t('menu.file.connectDs'), key: 'Ctrl+Alt+Shift+K', click: say('start-live', 'ds')},
      {label: t('menu.file.downloadLogs'), key: 'Ctrl+D', click: () => openDownload(win)},
      '-',
      ...['usb', 'wifi'].map((k) => ({
        label: t(`menu.file.${k}Address`),
        checked: app.prefs.systemcoreStaticAddress === k,
        click: () => setPref('systemcoreStaticAddress', app.prefs.systemcoreStaticAddress === k ? '' : k),
      })),
      '-',
      {label: t('menu.file.exportData'), key: 'Ctrl+E', click: say('start-export')},
      {
        label: t('menu.file.publishNt'),
        items: [
          {label: t('menu.file.connectRobot'), key: 'Ctrl+P', click: say('start-publish', false)},
          {label: t('menu.file.connectSim'), key: 'Ctrl+Shift+P', click: say('start-publish', true)},
          {label: t('menu.file.stopPublish'), key: 'Ctrl+Alt+P', click: say('stop-publish')},
        ],
      },
      '-',
      {label: t('menu.file.exportLayout'), click: () => exportLayout(win)},
      {label: t('menu.file.importLayout'), click: () => importLayout(win)},
      {label: t('menu.file.resetDsLayout'), click: () => isHub && resetDs(win)},
      '-',
      {label: t('menu.file.newWindow'), key: 'Ctrl+N', click: () => createHub({maximized: false})},
      {label: t('menu.file.closeWindow'), key: 'Ctrl+Shift+W', click: () => win.close()},
    ],
    [
      {label: 'Reload', key: 'Ctrl+R', click: () => win.win.location.reload()},
      {label: 'Toggle Developer Tools', key: 'Ctrl+Shift+I', click: () => note('In the real program this opens Chrome’s developer tools. Press F12 to open your browser’s own.')},
      '-',
      {label: 'Actual Size', key: 'Ctrl+0', click: () => win.setZoom(1)},
      {label: 'Zoom In', key: 'Ctrl++', click: () => win.setZoom(win.zoom + 0.1)},
      {label: 'Zoom Out', key: 'Ctrl+-', click: () => win.setZoom(win.zoom - 0.1)},
      '-',
      {label: t('menu.lineGraph.zoomEnabled'), key: 'Ctrl+\\', click: say('zoom-enabled')},
      '-',
      {label: t('menu.view.toggleSidebar'), key: 'Ctrl+.', click: say('toggle-sidebar')},
      {label: t('menu.view.toggleControls'), key: 'Ctrl+/', click: say('toggle-controls')},
      {label: t('menu.view.toggleFullscreen'), key: 'F11', click: () => win.toggleMax()},
    ],
    [
      {label: t('menu.tabs.newTab'), items: newTabs(win)},
      {label: t('menu.tabs.newPopOut'), key: 'Ctrl+Shift+T', click: say('new-satellite')},
      '-',
      {label: t('menu.tabs.prevTab'), key: 'Ctrl+Left', click: say('move-tab', -1)},
      {label: t('menu.tabs.nextTab'), key: 'Ctrl+Right', click: say('move-tab', 1)},
      '-',
      {label: t('menu.tabs.shiftLeft'), key: 'Ctrl+[', click: say('shift-tab', -1)},
      {label: t('menu.tabs.shiftRight'), key: 'Ctrl+]', click: say('shift-tab', 1)},
      '-',
      {label: t('menu.tabs.closeTab'), key: 'Ctrl+W', click: () => (isHub ? win.send('close-tab', false) : win.close())},
    ],
    [
      {label: 'Minimize', key: 'Ctrl+M', click: () => win.minimize()},
      {label: t('menu.window.bringFront'), key: 'Ctrl+B', click: () => ([...desk.windows].sort((a, b) => a.z - b.z).forEach((w) => w.focus()), win.focus())},
    ],
    [
      {label: t('menu.help.reportProblem'), click: () => openLink('https://github.com/Mechanical-Advantage/AdvantageScope/issues')},
      {label: t('menu.help.contactUs'), click: () => openLink('mailto:software@team6328.org')},
      {label: t('menu.help.githubRepo'), click: () => openLink('https://github.com/Mechanical-Advantage/AdvantageScope')},
      {label: t('menu.help.wpilibDocs'), click: () => openLink(lib.getWpilibDocsUrl('https://docs.wpilib.org', app.lang))},
      {label: t('menu.help.littletonRobotics'), click: () => openLink('https://littletonrobotics.org')},
    ],
  ];
}

const newTabs = (win) =>
  lib
    .getAllTabTypes()
    .slice(1)
    .map((type) => ({label: `${lib.getTabIcon(type)} ${lib.getDefaultTabTitle(type)}`, key: lib.getTabAccelerator(type), click: () => app.hubs.includes(win) && win.send('new-tab', type)}));

/** Turns a key press into the same text the menus show, such as "Ctrl+Shift+K". */
function keyName(e) {
  const k = {ArrowLeft: 'Left', ArrowRight: 'Right', '=': '+', '<': ',', '>': '.', '?': '/', '|': '\\', '{': '[', '}': ']'}[e.key] ?? e.key;
  const letter = e.altKey && /^(Key|Digit)/.test(e.code) ? e.code.replace(/^(Key|Digit)/, '') : k;
  return (e.ctrlKey || e.metaKey ? KEYS.ctrl : '') + (e.altKey ? KEYS.alt : '') + (e.shiftKey ? KEYS.shift : '') + (letter.length === 1 ? letter.toUpperCase() : letter);
}

export function onKey(e, win = desk.windows.find((w) => w.focused)) {
  if (e.key === 'Escape') closeMenus();
  if (!win || !(e.ctrlKey || e.metaKey || e.altKey || e.key === 'F11')) return false;
  const name = keyName(e);
  if (name === 'Ctrl+T' && app.hubs.includes(win)) {
    e.preventDefault();
    openMenu(newTabs(win), win.w - 230, win.y + 48, {name: 'new-tab'});
    return true;
  }
  const find = (items) => {
    for (const i of items) {
      if (i === '-') continue;
      const hit = i.items ? find(i.items) : i.key === name ? i : null;
      if (hit) return hit;
    }
  };
  const item = find(menus(win).flat());
  if (!item) return false;
  e.preventDefault();
  if (!e.repeat || /Left|Right|\[|\]|\+|-/.test(name)) item.click();
  return true;
}

// ---------------------------------------------------------------- menu actions

async function about(win) {
  const detail = [
    'Version: ' + lib.VERSION,
    'Distribution: FRC 6328',
    'Platform: win32-x64',
    'Build Date: ' + lib.BUILD_DATE,
    'Language: ' + app.lang,
    '',
    'This is a practice copy running in your web browser.',
  ].join('\n');
  const r = await messageBox(win, {title: t('menu.app.aboutTitle'), message: 'AdvantageScope', detail: lib.COPYRIGHT + '\n\n' + detail, buttons: [t('main.buttons.close'), t('main.buttons.copyCloseWin')], cancelId: 0});
  if (r.response === 1) copy(detail);
  happened('about');
}

const checkUpdates = (win) =>
  messageBox(win, {title: t('main.updates.title'), message: t('main.updates.noUpdates'), detail: t('main.updates.upToDateDetail', {currentVersion: lib.VERSION, latestDate: '12/24/2026'})});

async function showFolder(win, path) {
  happened('assets-folder', path);
  await fileDialog(win, app.disk, {mode: 'open', title: path, name: path + '\\', button: 'Close'});
}

async function customAssets(win) {
  if (app.prefs.userAssetsFolder === null) {
    const r = await fileDialog(win, app.disk, {mode: 'folder', title: t('main.app.selectAssetsFolder'), button: t('main.buttons.open')});
    if (!r) return;
    app.prefs.userAssetsFolder = r[0];
  } else app.prefs.userAssetsFolder = null;
  await loadAssets();
  if (app.prefs.userAssetsFolder !== CUSTOM) app.assets.robots = app.assets.robots.filter((r) => !r.path.includes('Robot_9609'));
  sendPreferences();
  sendAssets();
  happened('custom-assets', app.prefs.userAssetsFolder);
}

async function openLogs(win, merge) {
  const files = await fileDialog(win, app.disk, {mode: 'open', title: t(merge ? 'main.logs.addTitle' : 'main.logs.openTitle'), extensions: LOG_EXTENSIONS, multi: true, filter: t('main.logs.robotLogsFilter')});
  if (!files) return;
  if (merge) openFiles(win, files, true);
  else openSmart(files, win);
}

async function exportLayout(win) {
  const state = getLayout();
  const path = await save(win, {title: t('main.layout.exportTitle'), name: `AdvantageScope ${lib.formatDate()}.json`, extensions: ['json'], filter: t('main.layout.jsonFilter')});
  if (path) app.disk.write(path, JSON.stringify(state, null, 2) + '\n');
}

async function importLayout(win) {
  const files = await fileDialog(win, app.disk, {mode: 'open', title: t('main.layout.importTitle'), extensions: ['json'], multi: true, filter: t('main.layout.jsonFilter')});
  if (!files) return;
  const read = async (f) => {
    try {
      return JSON.parse(new TextDecoder().decode(await app.disk.read(f)));
    } catch {
      return {};
    }
  };
  const ok = (d) => 'version' in d && Array.isArray(d.hubs) && Array.isArray(d.satellites);
  const data = await read(files[0]);
  if (!ok(data)) {
    return void messageBox(win, {type: 'error', title: t('main.warnings.error'), message: t('main.layout.failedImport'), detail: t(Array.isArray(data.layout) ? 'main.layout.oldDetail' : 'main.layout.invalidDetail')});
  }
  for (const f of files.slice(1)) {
    const more = await read(f);
    if (ok(more) && more.version === data.version) (data.hubs.push(...more.hubs), data.satellites.push(...more.satellites));
  }
  if (data.version !== lib.VERSION) {
    const r = await messageBox(win, {type: 'warning', title: t('main.warnings.warning'), message: t('main.layout.versionMismatch'), detail: t('main.layout.versionMismatchDetail'), buttons: [t('main.buttons.continue'), t('main.buttons.cancel')]});
    if (r.response) return;
  }
  closeAll();
  openLayout(data);
  happened('import-layout', files);
}

async function resetDs(win) {
  const r = await messageBox(win, {type: 'warning', title: t('main.warnings.warning'), message: t('main.layout.resetDsQuery'), detail: t('main.layout.resetDsDetail'), buttons: [t('main.buttons.reset'), t('main.buttons.cancel')]});
  if (r.response === 0) win.send('restore-state', lib.getDefaultDsLayout());
}

function camera3d(win, d) {
  const pick = (label, index) => ({label: t(label), checked: d.selectedIndex === index, click: () => win.send('set-3d-camera', index)});
  const f = 'menu.field3d.';
  openMenu(
    [
      pick(f + 'orbitField', -1),
      pick(f + 'orbitRobot', -2),
      {
        label: t(f + (d.isFTC ? 'driverView' : 'driverStation')),
        items: d.isFTC
          ? ['blueLeft', 'blueRight', 'redLeft', 'redRight'].map((k, i) => pick(f + k, -4 - i))
          : ['auto', 'blue1', 'blue2', 'blue3', 'red1', 'red2', 'red3'].map((k, i) => pick(f + k, -3 - i)),
      },
      {label: t(f + 'setFov'), click: () => small(win, 'editFov', d.fov, (fov) => win.send('edit-fov', fov))},
      ...(d.options.length ? ['-'] : []),
      ...d.options.map((label, i) => ({label, checked: i === d.selectedIndex, click: () => win.send('set-3d-camera', i)})),
    ],
    ...win.toDesk(...d.position),
    {name: 'camera'}
  );
}

function camera2d(win, d) {
  const M = lib.Field2dCameraMode;
  openMenu(
    [
      ['unlocked', M.Unlocked],
      ['lockedRobot', M.Robot],
      ['lockedRobotRotation', M.RobotAndRotation],
    ].map(([k, mode]) => ({label: t('menu.field2d.' + k), checked: d.selectedIndex === mode, click: () => win.send('set-2d-camera', mode)})),
    ...win.toDesk(...d.position),
    {name: 'camera'}
  );
}

// ---------------------------------------------------------------- downloading logs from the robot

function openDownload(parent) {
  if (app.download) return void app.download.focus();
  let timer;
  let address = '';
  let folder = '';
  const list = () => {
    const files = robotFiles(address, folder);
    if (typeof files === 'string') win.send('show-error', files);
    else win.send('set-list', files.map(({name, size, isFolder = false}) => ({name, size, isFolder})));
  };
  const win = new Win({
    name: 'download',
    url: 'app/www/download.html',
    title: 'Download Logs',
    width: 500,
    height: 470,
    minWidth: 500,
    minHeight: 400,
    parent,
    onLoad(w) {
      w.send('set-platform', PLATFORM);
      w.send('set-system-locale', app.lang);
      w.send('set-preferences', structuredClone(app.prefs));
    },
    onFocus: (now, w) => w.send('set-focused', now),
    onMessage(m) {
      if (m.name === 'start') {
        ({address, path: folder} = m.data);
        clearInterval(timer);
        setTimeout(list, 900);
        timer = setInterval(list, 3000);
      } else if (m.name === 'close') win.close(true);
      else if (m.name === 'save') saveFiles(m.data);
    },
    onClosed() {
      clearInterval(timer);
      app.download = null;
    },
  });
  app.download = win;

  async function saveFiles(names) {
    const files = robotFiles(address, folder);
    if (typeof files === 'string') return;
    let to;
    const one = names.length === 1;
    if (one) {
      const ext = names[0].split('.').pop();
      to = await save(win, {title: t('main.logs.downloadFileTitle'), name: names[0], extensions: [ext], filter: t('main.logs.extension' + ext[0].toUpperCase() + ext.slice(1))});
      if (!to) return;
    } else {
      const r = await fileDialog(win, app.disk, {mode: 'folder', title: t('main.logs.downloadFolderTitle'), button: t('main.buttons.save'), name: LOGS + '\\'});
      if (!r) return;
      to = r[0];
    }
    const jobs = names.map((n) => files.find((f) => f.name === n)).map((f) => ({...f, to: one ? to : `${to}\\${f.name}`}));
    const fresh = one ? jobs : jobs.filter((j) => !app.disk.has(j.to));
    if (!fresh.length) return win.send('show-alert', t('download.alertNoNewLogs'));
    win.send('set-progress', 0);
    const total = fresh.reduce((a, f) => a + f.size, 0);
    for (let i = 1; i <= 12; i++) {
      await new Promise((r) => setTimeout(r, 130));
      if (win.closed) return;
      win.send('set-progress', {current: (total * i) / 12, total});
    }
    for (const f of fresh) app.disk.add(f.to, f.make, {size: f.size, date: 'just now'});
    win.send('set-progress', 1);
    happened('download', fresh.map((f) => f.to));
    if (!one) {
      const skipped = jobs.length - fresh.length;
      win.send('show-alert', skipped ? t('download.alertSavedSkipped', {count: fresh.length, skipped, path: to}) : t('download.alertSaved', {count: fresh.length, path: to}));
      return;
    }
    const r = await messageBox(win, {type: 'question', title: 'AdvantageScope', message: t('main.logs.openQuery'), detail: t('main.logs.openDetail', {name: to.split('\\').pop()}), buttons: [t('main.buttons.open'), t('main.buttons.skip')]});
    if (r.response === 0) {
      win.close(true);
      app.hubs[0].focus();
      openFiles(app.hubs[0], [to]);
    }
  }
}

// ---------------------------------------------------------------- XR

function openXR(win, uuid) {
  app.xr.uuid = uuid;
  for (const h of app.hubs) h.send('set-active-xr-uuid', uuid);
  if (app.xr.window) return void app.xr.window.focus();
  const w = new Win({
    name: 'xr',
    url: 'app/www/xrControls.html',
    title: 'AdvantageScope XR',
    width: 700,
    height: 325,
    resizable: false,
    parent: win,
    onLoad: () => w.send('qr-text', 'https://appclip.apple.com/id?p=org.littletonrobotics.advantagescopexr.Clip&c=1&a=10.96.9.5'),
    onMessage(m) {
      if (m.name === 'xr-settings') {
        app.xr.settings = m.data;
        app.xr.phone?.settings(m.data);
        desk.onChange?.();
      }
    },
    async onClose() {
      const r = await messageBox(w, {type: 'question', title: t('main.warnings.alert'), message: t('main.xr.stopServerQuery'), detail: t('main.xr.stopServerWindowDetail'), buttons: [t('main.buttons.dontClose'), t('main.buttons.close')], cancelId: 0});
      if (r.response !== 1) return false;
    },
    onClosed() {
      app.xr.window = null;
      closeXR();
    },
  });
  app.xr.window = w;
  happened('xr');
}
function closeXR() {
  app.xr.uuid = null;
  const {window: w, phone} = app.xr;
  app.xr.window = app.xr.phone = null;
  phone?.close();
  w?.close(true);
  for (const h of app.hubs) h.send('set-active-xr-uuid', null);
}
/** Opens the pretend phone beside the QR code. */
export function scanQr() {
  if (!app.xr.phone && app.xr.uuid) app.xr.phone = openPhone(app, () => (app.xr.phone = null));
  happened('scan');
}

// ---------------------------------------------------------------- video

async function selectVideo(win, d) {
  const fail = async (message, detail) => {
    win.send('video-data', {uuid: d.uuid, error: true});
    if (message) await messageBox(win, {type: 'error', title: t('main.warnings.error'), message: t(message), detail: t(detail)});
  };
  let source = null;
  if (d.source === lib.VideoSource.Local) {
    const r = await fileDialog(win, app.disk, {mode: 'open', title: t('main.video.openTitle'), extensions: ['mp4', 'mov', 'webm', 'mkv', 'avi'], filter: t('main.video.filter')});
    if (!r) return;
    const real = app.disk.files.get(r[0]).real;
    source = real ? URL.createObjectURL(real) : 'media/match.mp4';
  } else if (d.source === lib.VideoSource.YouTube) {
    if (!/youtube\.com|youtu\.be/.test(app.clipboard)) return fail('main.video.copyUrl', 'main.video.copyUrlDetail');
    source = 'media/match.mp4';
  } else {
    if (d.matchInfo?.matchNumber !== 14) return fail('main.video.tbaFailed', 'main.video.tbaFailedDetail');
    const choice = await new Promise((resolve) => {
      let done = false;
      const pick = (label) => ({label, click: () => ((done = true), resolve(label))});
      openMenu([pick('Qualification 14 - Practice Regional (full match)'), pick('Qualification 14 - Red alliance camera')], ...win.toDesk(...d.menuCoordinates), {name: 'videos', onClose: () => setTimeout(() => done || resolve(null), 100)});
    });
    if (!choice) return fail();
    source = 'media/match.mp4';
  }
  happened('video', d.source);
  loadVideo(source, (data) => win.send('video-data', {uuid: d.uuid, ...data}), () => win.closed).catch(() => fail('main.video.failedProcess', 'main.video.failedProcessDetail'));
}

// ---------------------------------------------------------------- messages from the main window

async function warnOnce(win, pref, message, detail) {
  if (app.prefs[pref]) return;
  const r = await messageBox(win, {title: t('main.warnings.alert'), message: t(message), detail: t(detail), buttons: [t('main.buttons.ok')], checkbox: t('main.buttons.dontShowAgain')});
  if (r.checked) setPref(pref, true);
}

async function onHub(win, {name, data: d}) {
  switch (name) {
    case 'show':
      win.show();
      break;
    case 'alert':
    case 'error':
      happened(name, d);
      messageBox(win, {type: name === 'error' ? 'error' : 'info', title: t('main.warnings.' + name), message: d.title, detail: d.content});
      break;
    case 'open-files-request':
      openSmart(d.files, win);
      break;
    case 'save-state':
      win.state = d;
      desk.onChange?.();
      break;
    case 'save-type-memory':
      for (const [id, fields] of Object.entries(d)) app.typeMemory[id] = {...app.typeMemory[id], ...fields};
      break;
    case 'update-preferences':
      lib.mergePreferences(app.prefs, d);
      sendPreferences();
      break;
    case 'prompt-update':
      checkUpdates(win);
      break;
    case 'open-feedback':
      openLink('https://github.com/Mechanical-Advantage/AdvantageScope/issues/new/choose');
      break;
    case 'historical-start-raw': {
      const path = `C:\\Temp\\child_${lib.createUUID()}.${d.extension}`;
      app.disk.add(path, d.data);
      await readLog(win, {uuid: d.uuid, path});
      app.disk.files.delete(path);
      break;
    }
    case 'historical-start':
      readLog(win, d);
      break;
    case 'frc-coordinate-system-warning':
      warnOnce(win, 'skipFRCCoordinateSystemWarning', 'main.coordinateSystem.legacyFrcMessage', 'main.coordinateSystem.legacyFrcDetail');
      break;
    case 'ftc-coordinate-system-warning':
      warnOnce(win, 'skipFTCCoordinateSystemWarning', 'main.coordinateSystem.systemcoreFtcMessage', 'main.coordinateSystem.systemcoreFtcDetail');
      break;
    case 'nt4-akit-detected-warning': {
      if (app.prefs.skipAkitModeWarning) return;
      const r = await messageBox(win, {title: t('main.warnings.alert'), message: t('hub.live.nt4AkitDetectedTitle'), detail: t('hub.live.nt4AkitDetectedContent'), buttons: [t('main.buttons.switchToAkit'), t('main.buttons.continue')], checkbox: t('main.buttons.dontShowAgain')});
      if (r.checked) setPref('skipAkitModeWarning', true);
      if (r.response === 0) {
        setPref('liveMode', 'nt4-akit');
        win.send('start-live', d.sourceType);
      }
      break;
    }
    case 'nt4-no-fields-warning': {
      const r = await messageBox(win, {type: 'error', title: t('main.warnings.error'), message: t('hub.live.nt4NoFieldsTitle'), detail: t('hub.live.nt4NoFieldsContent'), buttons: [t('main.buttons.switchToStandard'), t('main.buttons.cancel')]});
      if (r.response === 0) {
        setPref('liveMode', 'nt4');
        win.send('start-live', d.sourceType);
      }
      break;
    }
    case 'live-rlog-start':
      win.rlog?.stop();
      win.rlog = rlogConnect(d, (reply) => win.send('live-data', {uuid: d.uuid, ...reply}));
      break;
    case 'live-rlog-stop':
      win.rlog?.stop();
      break;
    case 'open-link':
      openLink(d);
      break;
    case 'ask-open-sidebar-context-menu':
      sidebarMenu(win, d);
      break;
    case 'ask-open-tuning-context-menu':
      openMenu([{label: t('menu.sidebar.copyTunedValues'), enabled: d.isTuningMode, click: () => copy(d.values)}], ...win.toDesk(...d.position), {name: 'tuning'});
      break;
    case 'open-app-menu':
      openMenu(menus(win)[d.index], ...win.toDesk(d.rect.x, d.rect.y + d.rect.height), {name: 'app-' + d.index});
      happened('app-menu', d.index);
      break;
    case 'close-app-menu':
      closeMenus();
      break;
    case 'ask-playback-options':
      openMenu(
        [
          ...[0.25, 0.5, 1, 1.5, 2, 4, 8].map((v) => ({
            label: v.toLocaleString(app.lang, {style: 'percent'}),
            checked: v === d.speed,
            click: () => (win.send('set-playback-options', {speed: v, looping: d.looping}), happened('speed', v)),
          })),
          '-',
          {label: t('menu.view.loopVisible'), checked: d.looping, click: () => (win.send('set-playback-options', {speed: d.speed, looping: !d.looping}), happened('loop', !d.looping))},
        ],
        ...win.toDesk(d.rect.x + d.rect.width, d.rect.y),
        {name: 'playback'}
      );
      break;
    case 'ask-new-tab':
      openMenu(newTabs(win), ...win.toDesk(d.x + d.width, d.y), {name: 'new-tab'});
      break;
    case 'source-list-type-prompt':
      sourceMenu(win, d);
      break;
    case 'source-list-clear-prompt':
      openMenu([{label: t('menu.sidebar.clearAll'), click: () => win.send('source-list-clear-response', {uuid: d.uuid})}], ...win.toDesk(d.rect.x + d.rect.width, d.rect.y), {name: 'clear'});
      break;
    case 'source-list-help':
      openHelp(win, d);
      break;
    case 'ask-edit-axis':
      axisMenu(win, d);
      break;
    case 'ask-rename-tab':
      openMenu(
        [{label: t('menu.tabs.renameTab'), click: () => small(win, 'renameTab', d.name, (n) => win.send('rename-tab', {index: d.index, name: n}))}],
        ...(win.pointer ?? win.toDesk(d.rect?.x ?? 400, d.rect?.y ?? 40)),
        {name: 'rename'}
      );
      break;
    case 'create-satellite':
      createSatellite({parent: win, uuid: d.uuid, type: d.type});
      break;
    case 'update-satellite':
      for (const s of app.satellites[d.uuid] ?? []) s.send('render', {command: d.command, title: d.title});
      break;
    case 'ask-3d-camera':
      camera3d(win, d);
      break;
    case 'ask-2d-camera':
      camera2d(win, d);
      break;
    case 'export-console': {
      const path = await save(win, {title: t('main.logs.exportConsoleTitle'), name: t('main.logs.exportConsoleFilename', {date: lib.formatDate()}), extensions: ['txt'], filter: t('main.logs.textFilter')});
      if (path) app.disk.write(path, d);
      break;
    }
    case 'prompt-export': {
      if (d.incompleteWarning) {
        const r = await messageBox(win, {title: t('main.warnings.warning'), message: t('main.warnings.incompleteExport'), detail: t('main.warnings.incompleteExportDetail'), buttons: [t('main.buttons.continue'), t('main.buttons.cancel')]});
        if (r.response) return void win.send('cancel-export');
      }
      exportWindow(win, d.path);
      break;
    }
    case 'write-export':
      app.disk.write(d.path, d.content);
      win.send('finish-export');
      break;
    case 'set-exporting':
      win.exporting = d;
      break;
    case 'select-video':
      selectVideo(win, d);
      break;
    case 'open-xr':
      openXR(win, d);
      break;
    case 'confirm-xr-close': {
      const r = await messageBox(win, {type: 'question', title: t('main.warnings.alert'), message: t('main.xr.stopServerQuery'), detail: t('main.xr.stopServerTabDetail'), buttons: [t('main.buttons.dontClose'), t('main.buttons.close')], cancelId: 0});
      if (r.response === 1) {
        win.send('close-tab', true);
        closeXR();
      }
      break;
    }
    case 'update-xr-command':
      app.xr.phone?.command(d);
      break;
    case 'update-touch-bar-slider':
      break;
    default:
      console.warn('Unhandled message from AdvantageScope', name);
  }
}

function exportWindow(win, logPath) {
  let sent = false;
  const w = new Win({
    name: 'export',
    url: 'app/www/export.html',
    title: 'Export Options',
    width: 300,
    height: 'auto',
    parent: win,
    modal: true,
    resizable: false,
    onFocus: (now, x) => x.post({isFocused: now}),
    async onMessage(m) {
      if (m === null) return void w.close(true);
      if (typeof m === 'string') return void openLink(m);
      const ext = m.format.startsWith('csv') ? 'csv' : m.format;
      const base = (logPath ?? LOGS + '\\Robot log.x').replace(/\.[^.]*$/, '');
      const filter = {csv: 'main.logs.csvFilter', wpilog: 'main.logs.extensionWpilog', mcap: 'main.logs.mcapFilter'}[ext];
      const path = await save(w, {title: t('main.logs.downloadFileTitle'), name: `${base}.${ext}`, extensions: [ext], filter: t(filter)});
      if (!path) return;
      sent = true;
      w.close(true);
      win.send('prepare-export', {path, options: m});
      happened('export', m);
    },
    onClosed: () => sent || win.send('cancel-export'),
  });
}

function sidebarMenu(win, d) {
  const related = d.relatedKeys ?? [];
  const jump = (key) => win.send('sidebar-jump-to-field', {key, isTreePath: d.relatedIsTreePath ?? false});
  const items = [d.title, d.fullTitle].map((title) => ({label: t('menu.sidebar.copyToClipboard', {title}), click: () => copy(title)}));
  if (related.length) {
    items.push('-');
    if (related.length === 1) items.push({label: t('menu.sidebar.jumpToField', {key: related[0]}), click: () => jump(related[0])});
    else items.push({label: t('menu.sidebar.jumpToRelated'), items: related.map((key) => ({label: key, click: () => jump(key)}))});
    if (d.fullKey != null) {
      const all = [d.fullKey, ...related];
      items.push({label: t('menu.sidebar.selectAllRelated', {count: all.length}), click: () => win.send('sidebar-select-fields', all)});
    }
  }
  if (d.childLogKey && d.childLogExtension) {
    items.push('-', {
      label: t('menu.sidebar.exportOriginalLog'),
      async click() {
        const ext = d.childLogExtension;
        const path = await save(win, {title: t('main.logs.exportOriginalTitle'), name: (d.logFilename ?? 'log.x').replace(/\.[^.]*$/, '') + '.' + ext, extensions: [ext], filter: t('main.logs.originalLogFilter', {extension: ext.toUpperCase()})});
        if (path) win.send('export-child-log', {key: d.childLogKey, path});
      },
    });
  }
  openMenu(items, ...win.toDesk(...d.position), {name: 'field'});
}

function sourceMenu(win, d) {
  const {config, state, parentKey, uuid} = d;
  const respond = () => win.send('source-list-type-response', {uuid, state});
  const colour = (v) => (v.startsWith('#') ? lib.ensureThemeContrast(v, isDark()) : undefined);
  const prefix = lib.getSourceListPrefix(config.title);
  const current = config.types.find((x) => x.key === state.type);
  const values = (type, option, click, tick) =>
    option.values.map((v, i) => ({
      label: option.titles?.[i] ?? lib.tValue(prefix, type.key, option.key, v),
      icon: colour(v),
      checked: tick ? v === state.options[option.key] : undefined,
      click: () => click(v),
    }));
  const set = (key) => (v) => ((state.options[key] = v), respond());
  const items =
    current.options.length === 1
      ? values(current, current.options[0], set(current.options[0].key), true)
      : current.options.map((o) => ({label: lib.tOption(prefix, current.key, o.key), items: values(current, o, set(o.key), true)}));

  const types = config.types.filter((x) => x.sourceTypes.includes(state.logType) && (current.childOf === undefined ? x.childOf === undefined : lib.isChildOf(x, parentKey)));
  if (types.length > 1) {
    if (items.length) items.push('-');
    for (const type of types) {
      const here = type.key === state.type;
      const option = here ? undefined : type.options.find((o) => o.key === type.initialSelectionOption);
      const choose = (v) => {
        state.type = type.key;
        state.options = Object.fromEntries(type.options.map((o) => [o.key, o.values.includes(state.options[o.key]) ? state.options[o.key] : o.values[0]]));
        if (v !== undefined) state.options[type.initialSelectionOption] = v;
        respond();
      };
      items.push({label: type.title ?? lib.tType(prefix, type.key), checked: here, items: option && values(type, option, choose), click: () => choose()});
    }
  }

  const replace = d.relatedReplaceKeys ?? [];
  const add = d.relatedAddKeys ?? [];
  const respondRelated = (action, keys) => () => win.send('source-list-related-response', {uuid, action, keys});
  if (d.canShowInSidebar || replace.length || add.length) {
    if (items.length) items.push('-');
    if (d.canShowInSidebar) items.push({label: t('menu.sourceList.showInSidebar'), click: () => win.send('sidebar-jump-to-field', {key: state.logKey, isTreePath: false})});
    if (replace.length === 1) items.push({label: t('menu.sourceList.replaceWithField', {key: replace[0]}), click: respondRelated('replace', replace)});
    else if (replace.length) items.push({label: t('menu.sourceList.replaceWithRelated'), items: replace.map((k) => ({label: k, click: respondRelated('replace', [k])}))});
    if (add.length === 1) items.push({label: t('menu.sourceList.addField', {key: add[0]}), click: respondRelated('add', add)});
    else if (add.length)
      items.push({label: t('menu.sourceList.addRelated'), items: [{label: t('menu.sourceList.addAllRelated', {count: add.length}), click: respondRelated('add', add)}, '-', ...add.map((k) => ({label: k, click: respondRelated('add', [k])}))]});
  }
  if (!items.length) items.push({label: t('menu.help.noOptions'), enabled: false});
  items.push('-', {label: t('menu.help.heading'), click: () => openHelp(win, config)});
  openMenu(items, ...win.toDesk(d.rect.x + d.rect.width, d.rect.y), {name: 'source'});
}

function presetName(p) {
  const factor = t('units.presetFormatting.factor', {factor: p.factor});
  if (p.from === undefined || p.to === undefined) return factor;
  const fromTo = t('units.presetFormatting.fromTo', {from: t('units.names.' + p.from), to: t('units.names.' + p.to)});
  return p.factor === 1 ? fromTo : t('units.presetFormatting.both', {fromTo, factor});
}

function axisMenu(win, d) {
  const {legend, filter, unitConversion: unit, lockedRange} = d;
  const items = [];
  if (legend === 'discrete') {
    items.push({label: t('menu.view.showRobotMode'), checked: d.showRobotMode, click: () => win.send('set-robot-mode-visible', {showRobotMode: !d.showRobotMode})});
  } else {
    const edit = (change) => win.send('edit-axis', {legend, lockedRange, unitConversion: unit, filter, ...change});
    const convert = (autoTarget, preset) => (Object.assign(unit, {autoTarget, preset}), edit({}));
    const plain = JSON.stringify(Units.NoopUnitConversion);
    const usePreset = (preset) => {
      convert(null, preset);
      if (JSON.stringify(preset) !== plain) app.recentUnits = [preset, ...app.recentUnits.filter((x) => JSON.stringify(x) !== JSON.stringify(preset))].slice(0, Units.MAX_RECENT_UNITS);
    };
    items.push(
      {label: t('menu.lineGraph.lockAxis'), checked: lockedRange !== null, click: () => edit({lockedRange: lockedRange === null ? [null, null] : null})},
      {label: t('menu.lineGraph.editRange'), enabled: lockedRange !== null, click: () => small(win, 'editRange', lockedRange, (r) => edit({lockedRange: r}))},
      '-'
    );
    if (d.autoUnitGroup === 'none') items.push({label: t('menu.lineGraph.noUnitMetadata'), enabled: false});
    else if (d.autoUnitGroup === 'inconsistent') items.push({label: t('menu.lineGraph.inconsistentUnits'), enabled: false});
    else
      for (const u of Object.keys(Units.UNIT_GROUPS[d.autoUnitGroup])) {
        const n = t('units.names.' + u);
        items.push({label: u === d.autoUnitDefault ? t('units.defaultLabel', {unit: n}) : n, checked: d.autoUnitSelected === u, click: () => convert(u, null)});
      }
    items.push(
      {
        label: t('menu.lineGraph.manualUnits'),
        items: [
          {label: t('menu.lineGraph.editConversion'), click: () => small(win, 'unitConversion', unit.preset ?? Units.NoopUnitConversion, (p) => p && usePreset(p))},
          {label: t('menu.file.recentPresets'), enabled: app.recentUnits.length > 0, items: app.recentUnits.map((p) => ({label: presetName(p), click: () => usePreset(p)}))},
          '-',
          {label: t('menu.lineGraph.disableAutoUnits'), checked: unit.preset !== null, click: () => convert(null, unit.preset === null ? Units.NoopUnitConversion : null)},
          {label: t('menu.lineGraph.resetUnits'), enabled: unit.preset !== null && JSON.stringify(unit.preset) !== plain, click: () => convert(null, Units.NoopUnitConversion)},
        ],
      },
      '-',
      ...['Differentiate', 'Integrate'].map((f) => ({
        label: t('menu.lineGraph.' + f.toLowerCase()),
        checked: filter === LineGraphFilter[f],
        click: () => edit({filter: filter === LineGraphFilter[f] ? LineGraphFilter.None : LineGraphFilter[f]}),
      })),
      '-'
    );
  }
  items.push({label: t('menu.help.heading'), click: () => openHelp(win, d.config)}, {label: t('menu.sidebar.clearAll'), click: () => win.send('clear-axis', legend)});
  openMenu(items, ...win.toDesk(d.rect.x + d.rect.width, d.rect.y), {name: 'axis-' + legend});
}
