// What the lessons use to look at AdvantageScope: which tab is open, what is on
// it, which moment is selected. Every check reads the real window's own state.
import {desk} from '../desktop.js';
import {keys, waitFor} from '../driver.js';
import {app} from '../main.js';
import {hubWin} from '../scene.js';

export * from '../driver.js';
export {desk, app, hubWin};
export {item, line, stripe, logPath} from '../scene.js';
export {FILES, setPower, setRobotCode, world} from '../net.js';

export const NT = 'NT:';
export const tabs = () => hubWin().tabs.saveState();
export const current = () => tabs().tabs[tabs().selected];
export const typeIs = (name) => current().type === app.lib.TabType[name];
/** The tab in front must be of this type; returns its settings. */
export const on = (name) => (typeIs(name) ? (current().controller ?? {}) : {});
export const sel = () => hubWin().selection;
export const time = () => sel().getSelectedTime();
/** The time AdvantageScope shows for a moment in the log ("Start at Zero"). */
export const near = (t, slack = 1.5) => time() !== null && Math.abs(time() - t) <= slack;
export const range = () => sel().getTimelineRange();
export const span = () => range()[1] - range()[0];
export const fields = () => hubWin().log.getFieldKeys();
let steady = {count: 0, since: 0};
/** True once a log has loaded: for a moment, no new fields have come in. */
export const settled = () => {
  const count = fields().length;
  if (count !== steady.count) steady = {count, since: performance.now()};
  return count > 20 && performance.now() - steady.since > 350;
};
export const has = (list, key, test) => (list ?? []).some((s) => s.logKey === NT + key && (!test || test(s)));
export const hasAny = (list, key, test) => (list ?? []).some((s) => s.logKey === key && (!test || test(s)));
export const did = (name, test) => app.events.some((e) => e.name === name && (!test || test(e.data)));
export const win = (name) => desk.windows.find((w) => w.name === name);
export const wins = (name) => desk.windows.filter((w) => w.name === name);
export const menuNamed = (name) => !!desk.root.querySelector(`.menu[data-menu="${name}"]`);
export const $ = (css) => {
  const list = [...hubWin().document.querySelectorAll(css)];
  return list.find((e) => e.getBoundingClientRect().width > 0) ?? null;
};
export const kbd = (k) => k.split('+').map((x) => `<kbd>${x}</kbd>`).join(' + ');
/** A switch in the lesson panel for something outside AdvantageScope. */
export const toggle = (label, get, set) => {
  const box = document.createElement('label');
  box.className = 'g-switch';
  const c = document.createElement('input');
  c.type = 'checkbox';
  c.checked = get();
  c.onchange = () => set(c.checked);
  box.append(c, label);
  return box;
};
/** Opens the preferences and waits until they show their values. */
export const openPreferences = () => [keys('Ctrl+,'), waitFor(() => !!win('preferences')?.doc?.getElementById('robotAddress')?.value)];
