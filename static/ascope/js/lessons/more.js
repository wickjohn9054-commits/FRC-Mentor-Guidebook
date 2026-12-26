import {$, NT, app, button, choice, choose, click, dirty, did, drag, field, fields, file, graph, has, hasAny, hub, hubWin, inside, item, kbd, keys, line, list, menu, moment, near, on, openPreferences, page, rightClick, run, stripe, style, tab, tabs, time, type, typeIs, ui, wait, waitFor, win, wins, desk, FILES} from './tools.js';
import {CUSTOM} from '../disk.js';
import {scanQr} from '../main.js';

const L = 'line-graph-left';
const R = 'line-graph-right';
const P3 = 'field-3d-sources';
const F2026 = 'FRC:2026 Field';
const g = () => on('LineGraph');
const f3 = () => on('Field3d');
const titles = () => tabs().tabs.map((t) => t.title);
const view = () => tabs().tabs[tabs().selected].renderer ?? {};
const saved = (end) => did('file', (p) => p.endsWith(end));
const loaded = () => fields().length > 20;
const ready = () => hubWin()?.tabs && app.hubs[0].ready;
const value = (name, id) => win(name)?.doc?.getElementById(id)?.value;
const set = (id, v) => choose(inside('preferences', '#' + id), v);
const ok = () => click(inside('preferences', '#confirm'));
const phone = () => app.xr.phone;
const screen = (fy = 0.4) => ui('.ph-screen', {fx: 0.5, fy});
const turn = (to) => run(() => phone()?.turn(to));
const battery = (o = {}) => ({leftSources: [line('NT:/Power/BatteryVoltage', '#e5b31b')], ...o});
const scanButton = () => {
  const b = document.createElement('button');
  b.className = 'g-scan';
  b.type = 'button';
  b.textContent = '📱 Point the phone at the code';
  b.onclick = scanQr;
  return b;
};
const LIMELIGHT = 'Limelight Front';
const TEAM = 'Team 9609 2026';

export default [
  {
    id: 'export',
    title: 'Take data out: CSV, WPILOG, MCAP',
    about: 'Spreadsheets, smaller logs, other programs',
    scene: {logs: ['match'], open: ['NT', 'NT/Power'], tabs: [['LineGraph', battery()]]},
    steps: [
      {
        title: 'Open the export window',
        say: `<p>Sometimes you want the numbers in a spreadsheet, or a small log to send to someone. Choose <b>File</b>, <b>Export Data…</b> or press ${kbd('Ctrl+E')}.</p>`,
        do: () => [keys('Ctrl+E'), waitFor(() => !!value('export', 'format'))],
        done: () => !!value('export', 'format'),
      },
      {
        title: 'Choose a table for a spreadsheet',
        say: `<p>Set <b>Format</b> to <b>CSV (Table)</b>: one row for each moment, one column for each field.</p><p>Set <b>Timestamps</b> to <b>Fixed Period</b> with a period of <code>100</code> ms. That makes 10 rows a second, which a spreadsheet can handle.</p>`,
        do: () => [choose(inside('export', '#format'), 'csv-table'), choose(inside('export', '#samplingMode'), 'fixed'), type(inside('export', '#samplingPeriod'), '100', {enter: false})],
        done: () => value('export', 'format') === 'csv-table' && value('export', 'samplingMode') === 'fixed' && value('export', 'samplingPeriod') === '100',
        after: 'All Changes writes a row when something changed. All Samples writes every point, even repeated ones.',
      },
      {
        title: 'Only the fields you need',
        say: `<p>In <b>Prefixes</b>, type <code>NT/Power</code>. Only fields whose name starts with that are exported. Separate more than one with commas.</p>`,
        do: () => [type(inside('export', '#prefixes'), 'NT/Power', {enter: false})],
        done: () => /^\/?NT:?\/Power$/i.test((value('export', 'prefixes') ?? '').trim()),
      },
      {
        title: 'Save the file',
        say: `<p>Press the <b>export</b> arrow, then <b>Save</b>. The message in the corner lets you keep a real copy, so you can open it in Excel or Google Sheets.</p>`,
        do: () => [click(inside('export', '#confirm')), waitFor(() => !!$button('ok')), click(button('ok')), waitFor(() => saved('.csv'), 15000)],
        done: () => saved('.csv'),
      },
      {
        title: 'Make a small WPILOG',
        say: `<p>Mentors and vendors often ask for a log. Send only what matters. Export again with format <b>WPILOG</b>, <b>All Changes</b>, and the prefixes <code>NT/Flywheel,NT/Power</code>.</p><p><b>Field Set</b>: choose <b>Original Only</b> to leave out the fields that AdvantageScope worked out itself.</p>`,
        do: () => [
          keys('Ctrl+E'),
          waitFor(() => !!value('export', 'format')),
          choose(inside('export', '#format'), 'wpilog'),
          choose(inside('export', '#samplingMode'), 'changes'),
          type(inside('export', '#prefixes'), 'NT/Flywheel,NT/Power', {enter: false}),
          choose(inside('export', '#includeGenerated'), 'false'),
          click(inside('export', '#confirm')),
          waitFor(() => !!$button('ok')),
          type(ui('.fd-name'), 'Flywheel only.wpilog', {enter: false}),
          click(button('ok')),
          waitFor(() => did('export', (m) => m.format === 'wpilog') && saved('.wpilog'), 15000),
        ],
        done: () => did('export', (m) => m.format === 'wpilog' && m.includeGenerated === false) && saved('.wpilog'),
        after: 'A field set of two folders makes a file many times smaller than the full log.',
      },
      {
        title: 'Open your small log',
        say: `<p>Check it before you send it. Press ${kbd('Ctrl+O')} and open the file you just made. The sidebar now has only Flywheel and Power.</p>`,
        do: () => [run(dirty), keys('Ctrl+O'), waitFor(() => !!$button('ok')), click(ui('.fd-row', {text: /only|\(1\)|Flywheel/})), click(button('ok')), waitFor(() => fields().length > 3 && fields().length < 40, 12000)],
        done: () => fields().length > 3 && fields().length < 40 && fields().every((k) => !/Drive/.test(k)),
      },
      {
        title: 'Which format for whom?',
        say: `<table><tr><th>Format</th><th>Use it for</th></tr><tr><td>CSV (Table)</td><td>Excel, Google Sheets, MATLAB</td></tr><tr><td>CSV (List)</td><td>Your own scripts: time, name, value on each line</td></tr><tr><td>WPILOG</td><td>AdvantageScope again, SysId, WPILib tools</td></tr><tr><td>MCAP</td><td>Foxglove and other robotics programs</td></tr></table><p>A live recording can be exported in the same way, so you can keep what you just watched.</p>`,
        quiz: {options: ['CSV (Table)', 'WPILOG', 'MCAP'], right: 1, because: 'SysId reads WPILOG, and the values keep their exact types.', hint: 'You want to tune the flywheel with WPILib’s SysId. Which one does that tool read?'},
      },
    ],
  },
  {
    id: 'one-file',
    title: 'One log with everything inside',
    about: 'Vendor logs and camera computers in the same file',
    scene: {logs: ['match'], open: ['Coprocessor', 'NT', 'NT/Vision'], range: [60, 100], tabs: [['LineGraph']]},
    steps: [
      {
        title: 'A log inside the log',
        say: `<p>Motor controllers and camera computers write their own logs. AdvantageScope can read them from <b>inside</b> one WPILOG file. At the top of the sidebar, <b>Coprocessor</b> says <code>.csv</code>: it is a small file from the camera computer, stored in our match log.</p><p>Drag <b>FramesPerSecond</b> to the left axis.</p>`,
        do: () => [drag(field('Coprocessor/FramesPerSecond'), list(L))],
        done: () => hasAny(g().leftSources, 'Coprocessor/FramesPerSecond'),
      },
      {
        title: 'Compare it with the robot',
        say: `<p>Drag <b>Vision / HasTarget</b> to <b>Discrete Fields</b>. Both come from different computers, on one clock.</p>`,
        do: () => [drag(field('NT/Vision/HasTarget'), list('line-graph-discrete'))],
        done: () => has(g().discreteSources, '/Vision/HasTarget'),
        after: 'The camera computer stopped sending pictures for 12 seconds. So the robot code was not the problem.',
      },
      {
        title: 'Get the original file back',
        say: `<p>A vendor may want its own file. <b>Right-click</b> the word <b>Coprocessor</b> and choose <b>Export Original Log…</b>. Then press Save.</p>`,
        do: () => [rightClick(field('Coprocessor')), wait(500), choice('Export Original Log...'), waitFor(() => !!$button('ok')), click(button('ok')), waitFor(() => saved('.csv'), 8000)],
        done: () => saved('.csv'),
      },
      {
        title: 'Do it on your robot',
        say: `<p>AdvantageScope's authors give you a class called <b>VendorLogCapture</b>. It copies vendor logs into the main log while the robot runs. With AdvantageKit it is one line. Then you take home one file for each match.</p><p>Vendors do not support this officially, so test it before an event.</p>`,
        code: {
          title: 'Code for both kinds of project',
          java: `// WPILib: copy VendorLogCapture.java from AdvantageScope's docs/snippets
public Robot() {
  DataLogManager.start();
  VendorLogCapture.start(DataLogManager.getLog(), "/home/systemcore/logs/");
  // Start the vendor's logger AFTER this, writing to the same folder
}

// AdvantageKit
public Robot() {
  Logger.setVendorLogDirectory("/home/systemcore/logs/");
  Logger.start();
}`,
        },
      },
    ],
  },
  {
    id: 'layouts',
    title: 'Save and share your setup',
    about: 'Export a layout, import it, go back to the Driver Station one',
    scene: {logs: ['match'], tabs: [['LineGraph', battery(), 'Power check'], ['Field3d', {game: F2026, sources: [item('robot', 'NT:/Drive/Pose3d', 'Pose3d', {model: 'KitBot'})]}], ['Statistics', null, 'Loop times']]},
    steps: [
      {
        title: 'What is a layout?',
        say: `<p>All your tabs, their fields, colours and window sizes together are the <b>layout</b>. AdvantageScope remembers it when you close the program. You can also save it as a file and give it to your team.</p><p>Choose <b>File</b>, <b>Export Layout…</b> and press Save.</p>`,
        do: () => [menu('File', 'Export Layout...'), waitFor(() => !!$button('ok')), click(button('ok')), waitFor(() => saved('.json'))],
        done: () => saved('.json'),
        after: 'It is a normal text file. Put it in your code project, and every student has the same tabs.',
      },
      {
        title: 'Now make a mess',
        say: `<p>Close two tabs. Click the <b>x</b> at the top right of the window's tab bar, or press ${kbd('Ctrl+W')}, two times.</p>`,
        do: () => [keys('Ctrl+W'), wait(400), keys('Ctrl+W'), wait(300)],
        done: () => tabs().tabs.length <= 2,
      },
      {
        title: 'Bring it back',
        say: `<p>Choose <b>File</b>, <b>Import Layout…</b>, select your file and open it. This <b>replaces</b> the tabs you have now.</p>`,
        do: () => [run(dirty), menu('File', 'Import Layout...'), waitFor(() => !!$button('ok')), click(ui('.fd-row', {text: /\.json$/})), click(button('ok')), waitFor(() => did('import-layout') && ready(), 9000), wait(800)],
        done: () => did('import-layout') && ready() && titles().includes('Power check') && titles().includes('Loop times'),
        after: 'All tabs are back. If you select several layout files at once, all their windows open together.',
      },
      {
        title: 'A layout has no data',
        say: `<p>The tabs are there, but they are empty. A layout stores <b>names</b> of fields, not values. Open the Q14 log again and everything fills in.</p>`,
        do: () => [keys('Ctrl+O'), waitFor(() => !!$button('ok')), click(file(FILES.match.name)), click(button('ok')), waitFor(loaded)],
        done: () => loaded(),
        why: 'That is why one layout works for every match, as long as your code keeps the same field names.',
      },
      {
        title: 'The Driver Station layout',
        say: `<p>There is a ready-made layout for Driver Station logs. Choose <b>File</b>, <b>Reset to DS Layout</b> and confirm. You get tabs for power, communication, CAN and more.</p>`,
        do: () => [menu('File', 'Reset to DS Layout'), waitFor(() => !!win('message')), wait(300), click(button('Reset')), waitFor(() => titles().includes('Power'))],
        done: () => titles().includes('Power') && titles().includes('Overview'),
      },
    ],
  },
  {
    id: 'windows',
    title: 'Tabs, windows and shortcuts',
    about: 'Rename, move, close, second window, bigger letters',
    scene: {logs: ['match'], tabs: [['LineGraph', battery()], ['Field2d'], ['Table']]},
    steps: [
      {
        title: 'Add a tab',
        say: `<p>Click the <b>+</b> at the top right and pick a type, or press ${kbd('Ctrl+T')}. Each type also has its own key. Press ${kbd('Alt+S')} for a new <b>Statistics</b> tab.</p>`,
        do: () => [keys('Alt+S'), wait(400)],
        done: () => typeIs('Statistics'),
      },
      {
        title: 'Give it a good name',
        say: `<p>Ten tabs called “Line Graph” help nobody. <b>Right-click</b> the tab, choose <b>Rename Tab</b>, type <code>Loop times</code> and confirm.</p>`,
        do: () => [rightClick(tab('Statistics')), wait(400), choice('Rename Tab'), waitFor(() => !!value('renameTab', 'name')), type(inside('renameTab', '#name'), 'Loop times', {enter: false}), click(inside('renameTab', '#confirm')), wait(300)],
        done: () => titles().some((t) => /loop/i.test(t)),
      },
      {
        title: 'Change the order',
        say: `<p>Move the tab to the left with ${kbd('Ctrl+[')} until it is the first one after the manual. ${kbd('Ctrl+]')} moves it right.</p>`,
        do: () => [keys('Ctrl+[', {times: Math.max(1, tabs().selected - 1)}), wait(300)],
        done: () => /loop/i.test(titles()[1] ?? ''),
      },
      {
        title: 'Jump between tabs',
        say: `<p>${kbd('Ctrl+←')} and ${kbd('Ctrl+→')} go to the tab beside this one. Go one to the right.</p>`,
        before: () => (seen = tabs().selected),
        do: () => [keys('Ctrl+Right'), wait(300)],
        done: () => seen !== null && tabs().selected === seen + 1,
      },
      {
        title: 'Close a tab',
        say: `<p>Go to the <b>Table</b> tab. Press ${kbd('Ctrl+W')} or the <b>x</b> button. The manual tab always stays.</p>`,
        do: () => [click(tab('Table')), keys('Ctrl+W'), wait(300)],
        done: () => !tabs().tabs.some((t) => t.type === app.lib.TabType.Table),
      },
      {
        title: 'A second window',
        say: `<p>${kbd('Ctrl+N')} opens a completely separate window with its own log and time. Use it to compare two matches side by side.</p>`,
        do: () => [keys('Ctrl+N'), waitFor(() => app.hubs.length > 1), wait(800)],
        done: () => app.hubs.length > 1,
        after: 'A pop-out window (Ctrl+Shift+T) is different: it shows one tab and follows the main window’s time.',
      },
      {
        title: 'Close the second window',
        say: `<p>Press ${kbd('Ctrl+Shift+W')}, or the X in its corner.</p>`,
        do: () => [keys('Ctrl+Shift+W'), wait(500)],
        done: () => app.hubs.length === 1,
      },
      {
        title: 'Bigger letters for the big screen',
        say: `<p>When you show a log to the whole team, press ${kbd('Ctrl')} + ${kbd('+')} a few times. ${kbd('Ctrl+0')} goes back to normal.</p>`,
        do: () => [keys('Ctrl++', {times: 2}), wait(300)],
        done: () => app.hubs[0].zoom > 1.05,
      },
      {
        title: 'All the shortcuts',
        say: `<table class="g-keys">
          <tr><th colspan="2">Files and robots</th></tr>
          <tr><td>${kbd('Ctrl+O')}</td><td>Open logs</td></tr><tr><td>${kbd('Ctrl+Shift+O')}</td><td>Add logs</td></tr><tr><td>${kbd('Ctrl+K')}</td><td>Connect to the robot</td></tr><tr><td>${kbd('Ctrl+Shift+K')}</td><td>Connect to the simulator</td></tr><tr><td>${kbd('Ctrl+Alt+Shift+K')}</td><td>Connect to the Driver Station</td></tr><tr><td>${kbd('Ctrl+D')}</td><td>Download logs</td></tr><tr><td>${kbd('Ctrl+E')}</td><td>Export data</td></tr><tr><td>${kbd('Ctrl+P')}</td><td>Publish to the robot</td></tr>
          <tr><th colspan="2">Time</th></tr>
          <tr><td>${kbd('Space')}</td><td>Play or pause</td></tr><tr><td>${kbd('←')} ${kbd('→')}</td><td>One sample back or forward</td></tr><tr><td>${kbd('L')}</td><td>Lock to live data</td></tr><tr><td>${kbd('Ctrl+\\')}</td><td>Zoom to the match</td></tr>
          <tr><th colspan="2">Tabs</th></tr>
          <tr><td>${kbd('Alt+G')}</td><td>Line Graph</td></tr><tr><td>${kbd('Alt+2')} ${kbd('Alt+3')}</td><td>2D Field, 3D Field</td></tr><tr><td>${kbd('Alt+T')} ${kbd('Alt+C')}</td><td>Table, Console</td></tr><tr><td>${kbd('Alt+S')} ${kbd('Alt+V')}</td><td>Statistics, Video</td></tr><tr><td>${kbd('Alt+J')} ${kbd('Alt+D')}</td><td>Joysticks, Swerve</td></tr><tr><td>${kbd('Alt+M')} ${kbd('Alt+P')}</td><td>Mechanism, Points</td></tr><tr><td>${kbd('Alt+I')}</td><td>Metadata</td></tr>
          <tr><th colspan="2">Window</th></tr>
          <tr><td>${kbd('Ctrl+F')}</td><td>Search fields</td></tr><tr><td>${kbd('Ctrl+.')} ${kbd('Ctrl+/')}</td><td>Hide the sidebar, the controls</td></tr><tr><td>${kbd('Ctrl+,')}</td><td>Preferences</td></tr><tr><td>${kbd('F11')}</td><td>Full screen</td></tr>
        </table><p>On a Mac, use ${kbd('⌘')} instead of Ctrl and ${kbd('⌥')} instead of Alt.</p>`,
      },
    ],
  },
  {
    id: 'preferences',
    title: 'Preferences',
    about: 'Dark theme, clocks, languages, and what every setting does',
    scene: {logs: ['hoot'], tabs: [['LineGraph', {leftSources: [item('stepped', 'Phoenix6/TalonFX-15/SupplyCurrent', 'Number', {color: '#2b66a2', size: 'normal'})]}]]},
    steps: [
      {
        title: 'Dark theme',
        say: `<p>Open the preferences with ${kbd('Ctrl+,')}. Set <b>Application Theme</b> to <b>Always Dark</b> and press OK. It is easier on the eyes in a dark arena.</p>`,
        do: () => [...openPreferences(), set('theme', 'dark'), ok(), wait(500)],
        done: () => app.prefs.theme === 'dark',
      },
      {
        title: 'Which clock?',
        say: `<p>This log starts at 0 on the timeline. But the device that wrote it had been on for 45 seconds already. To see its own clock, set <b>Timestamps</b> to <b>Original</b>.</p>`,
        do: () => [...openPreferences(), set('timestamps', 'original'), ok(), wait(500)],
        done: () => app.prefs.timestamps === 'original',
        after: 'Look at the numbers on the timeline. Use this when a console message says “at 97.2 s” and you want that exact number.',
      },
      {
        title: 'Speed or detail when live',
        say: `<p><b>Live Mode</b> has two choices. <b>Low Bandwidth</b> gets each field when a tab uses it. <b>Logging</b> gets every field all the time, so you can look back at anything.</p><p><b>Discard Live Data</b> says how long old live data is kept. Set it to <b>Never</b>.</p>`,
        do: () => [...openPreferences(), set('liveSubscribeMode', 'logging'), set('liveDiscard', '-1'), ok(), wait(300)],
        done: () => String(app.prefs.liveDiscard) === '-1' && app.prefs.liveSubscribeMode === 'logging',
        why: '“Never” uses more and more memory. For a whole day of testing, 20 minutes is safer.',
      },
      {
        title: 'Every other setting',
        say: `<table><tr><td>Coordinate System</td><td>Where zero is on the field. <a href="#coordinates/1">Lesson</a></td></tr><tr><td>TBA API Key</td><td>A free key from thebluealliance.com, to load match videos. <a href="#video/1">Lesson</a></td></tr><tr><td>Robot Address, Log Path</td><td>Where to connect and download. <a href="#connect/1">Lesson</a></td></tr><tr><td>NT Publish Prefixes</td><td>What to send when you publish a log. <a href="#publish/1">Lesson</a></td></tr><tr><td>3D Mode, Battery</td><td>Picture quality. <a href="#cameras/1">Lesson</a></td></tr><tr><td>3D Antialiasing</td><td>Smooth edges in 3D. Turn it off if 3D is slow.</td></tr></table>`,
      },
      {
        title: 'Another language',
        say: `<p>AdvantageScope speaks 14 languages. Open the preferences, set <b>Language</b> to <b>Español</b> and press OK. It asks to restart: choose <b>Restart</b>.</p>`,
        do: () => [run(dirty), ...openPreferences(), set('language', 'es-419'), ok(), waitFor(() => !!win('message')), wait(300), click(ui('.btn', {text: /Restart/})), waitFor(() => app.lang === 'es-419' && ready(), 9000), wait(500)],
        done: () => app.lang === 'es-419' && ready(),
      },
      {
        title: 'And back to English',
        say: `<p>Now find the way back. The menus are in Spanish, but ${kbd('Ctrl+,')} still works, and the language list has a 🌐 beside it. Choose <b>English</b>.</p>`,
        do: () => [...openPreferences(), set('language', 'en-US'), ok(), waitFor(() => !!win('message')), wait(300), click(ui('.btn', {text: /Restart/})), waitFor(() => app.lang === 'en-US' && ready(), 9000), wait(500)],
        done: () => app.lang === 'en-US' && ready(),
      },
    ],
  },
  {
    id: 'custom-robot',
    title: 'Your own robot in 3D',
    about: 'Our 9609 robot with a moving intake, hood and hopper',
    scene: {logs: ['match'], open: ['NT', 'NT/Drive', 'NT/Robot'], time: 60, tabs: [['Field3d', {game: F2026, sources: [item('robot', 'NT:/Drive/Pose3d', 'Pose3d', {model: 'KitBot'}), item('gamePiece', 'NT:/Field/FuelOnFloor', 'Translation3d[]', {variant: 'Fuel'})]}, '', {cameraIndex: -2, orbitFov: 50, cameraPosition: [-0.95, 0.75, 1.15], cameraTarget: [0, 0.3, 0]}]]},
    steps: [
      {
        title: 'Choose the team folder',
        say: `<p>Robots, fields and controllers in AdvantageScope are called <b>assets</b>. A team can keep its own in a folder with its code.</p><p>Choose <b>App</b>, <b>Use Custom Assets Folder</b>. Go to <b>Documents</b>, click <b>Team 9609 Assets</b> once and press the button.</p>`,
        do: () => [menu('App', 'Use Custom Assets Folder'), waitFor(() => !!$button('ok')), click(ui('.fd-place', {text: 'Documents'})), wait(300), click(file('Team 9609 Assets')), click(button('ok')), waitFor(() => did('custom-assets'), 6000)],
        done: () => app.prefs.userAssetsFolder === CUSTOM && app.assets.robots.some((r) => r.name === TEAM),
        after: 'Without this menu item, AdvantageScope uses its own folder. App, Show Assets Folder opens that one.',
      },
      {
        title: 'Change the robot',
        say: `<p>Click the robot icon beside <b>Drive / Pose3d</b> and choose <b>${TEAM}</b>.</p>`,
        do: () => [...style(P3, 'Pose3d', TEAM), wait(2500, 900)],
        done: () => f3().sources?.[0]?.options.model === TEAM,
        after: 'That is our 2026 robot, from its real CAD.',
      },
      {
        title: 'Make its parts move',
        say: `<p>The intake, hood and hopper are separate models. Your code sends one pose for each. Drag <b>Robot / ComponentPoses</b> onto the <b>robot's line</b> in the list, so it belongs to the robot. If it does not become a <b>Component</b> by itself, choose that from its icon.</p>`,
        do: () => [drag(field('NT/Robot/ComponentPoses'), {find: () => robotRow(), fx: 0.4, fy: 0.5}), wait(400), ...style(P3, 'ComponentPoses', 'Component'), wait(800)],
        done: () => f3().sources?.some((s) => s.logKey === NT + '/Robot/ComponentPoses' && s.type === 'component'),
        code: {
          title: 'How the code sends the parts',
          java: `// Pivot positions are measured from the centre of the robot, on the floor
Pose3d intake = new Pose3d(-0.254, 0, 0.178,
    new Rotation3d(0, Math.toRadians(95 - intakeDegrees), 0));
Pose3d hood = new Pose3d(0.267, 0, 0.485,
    new Rotation3d(0, Math.toRadians(hoodDegrees - 20), 0));
Pose3d hopper = new Pose3d(0.2 * (1 - intakeDegrees / 95), 0, 0, Rotation3d.kZero);

// Same order as model_0.glb, model_1.glb, model_2.glb
Telemetry.log("Robot/ComponentPoses", new Pose3d[] {intake, hood, hopper}, Pose3d.struct);`,
        },
      },
      {
        title: 'Watch the intake come down',
        say: `<p>Click the timeline near <b>58 seconds</b> and press ${kbd('Space')}. The robot drives to the fuel and the intake folds out. Drag the picture to look around it.</p>`,
        do: () => [click(moment(58)), keys('Space'), wait(5000, 1500), keys('Space')],
        done: () => time() > 59 && time() < 75 && time() !== 60,
      },
      {
        title: 'Look through our Limelight',
        say: `<p>The model also knows where our three cameras sit. <b>Right-click</b> the picture and choose <b>${LIMELIGHT}</b>. Then click the timeline at <b>19 seconds</b>.</p>`,
        do: () => [rightClick(hub('.field-3d-canvas', {fx: 0.5, fy: 0.45})), wait(500), choice(LIMELIGHT), wait(400), click(moment(19)), wait(600)],
        done: () => view().cameraIndex >= 0 && near(19, 4),
        after: 'If the tags are not in this picture, the real camera could not see them either.',
      },
      {
        title: 'What is in the folder',
        say: `<p>Each asset is a folder named <code>Type_Name</code>, with a <code>config.json</code> file inside.</p><table><tr><td><code>Robot_9609</code></td><td><code>model.glb</code> for the frame, then <code>model_0.glb</code>, <code>model_1.glb</code>… for the moving parts</td></tr><tr><td><code>Field3d_…</code></td><td><code>model.glb</code>, and one more for each game piece</td></tr><tr><td><code>Field2d_…</code></td><td><code>image.png</code>, seen from above</td></tr><tr><td><code>Joystick_…</code></td><td><code>image.png</code>, and where each button is on it</td></tr></table>`,
        code: {
          title: 'Our config.json (shortened)',
          java: `{
  "name": "Team 9609 2026",
  "rotations": [{ "axis": "z", "degrees": 180 }],
  "position": [0, 0, 0],
  "cameras": [
    { "name": "Limelight Front",
      "rotations": [{ "axis": "y", "degrees": -28 }, { "axis": "z", "degrees": 0 }],
      "position": [0.314, 0, 0.401],
      "resolution": [1280, 960], "fov": 82 }
  ],
  "components": [
    { "zeroedRotations": [{ "axis": "z", "degrees": 180 }],
      "zeroedPosition": [0.2539, 0, -0.1776] }
  ]
}`,
        },
      },
      {
        title: 'Make one from your CAD',
        say: `<ol><li>In Onshape, right-click the assembly, <b>Export…</b>, format <b>STEP</b>.</li><li>Open it in <b>CAD Assistant</b> (free). Save as <b>glb</b>, with “Merge faces within the same part” on.</li><li>Name it <code>model.glb</code>. Export each moving part alone in the same way.</li><li>In AdvantageScope, choose the <b>Axes</b> field and a pose of zero. Change <code>rotations</code>, then <code>position</code>, until the robot stands on the origin facing the red arrow.</li><li>Send component poses of zero. Change each <code>zeroedRotations</code> and <code>zeroedPosition</code> until that part's <b>pivot</b> sits on the origin.</li></ol><p>Remove screws and other small parts first. They make the file big and nobody sees them.</p>`,
      },
      {
        title: 'Check yourself',
        say: `<p>The intake turns, but around the wrong point: it flies in a big circle. What do you fix?</p>`,
        quiz: {options: ['zeroedPosition of the intake', 'position of the whole robot', 'The motor direction in code'], right: 0, because: 'The part must first be moved so that its pivot is at the origin. Then the turning happens around the pivot.', hint: 'The whole robot is in the right place, and the angle is right too.'},
      },
    ],
  },
  {
    id: 'xr',
    title: 'AdvantageScope XR: the field on your table',
    about: 'Augmented reality with an iPhone or iPad',
    scene: {logs: ['match'], time: 60, prefs: {userAssetsFolder: CUSTOM}, tabs: [['Field3d', {game: F2026, sources: [item('robot', 'NT:/Drive/Pose3d', 'Pose3d', {model: TEAM}), item('component', 'NT:/Robot/ComponentPoses', 'Pose3d[]'), item('gamePiece', 'NT:/Field/FuelOnFloor', 'Translation3d[]', {variant: 'Fuel'}), item('gamePiece', 'NT:/Field/FuelInAir', 'Translation3d[]', {variant: 'Fuel'})]}, '', {cameraIndex: -2, orbitFov: 50}]]},
    steps: [
      {
        title: 'What you need',
        say: `<p>XR draws your 3D tab into the picture of a phone camera. You can put the whole field on a table, or stand inside it at full size.</p><ul><li>An iPhone or iPad with iOS 16 or newer. A Pro model with LiDAR works best. There is no Android version.</li><li>Phone and computer on the <b>same network</b>.</li><li>The computer's firewall must let TCP port 56328 in.</li></ul><p>Press the purple <b>XR</b> button beside the pose list.</p>`,
        do: () => [click(hub('.xr-button')), waitFor(() => !!win('xr')?.doc?.querySelector('.qr svg, .qr canvas'))],
        done: () => !!win('xr'),
      },
      {
        title: 'Scan the code',
        say: `<p>This practice phone has its camera app open. Point it at the code, then tap the yellow label on the phone and <b>Open</b>.</p>`,
        controls: scanButton,
        do: () => [click(page('.g-scan')), waitFor(() => !!phone()), wait(900), click(ui('.ph-chip')), wait(700), click(ui('.ph-open')), wait(400)],
        done: () => !!phone() && !['scan', 'card'].includes(phone().stage),
        after: 'Nothing gets installed. For an event without internet, install “AdvantageScope XR” from the App Store before you go.',
      },
      {
        title: 'Allow camera and local network',
        say: `<p>The phone asks two questions. Tap <b>Allow</b> both times. Without <b>Local Network</b> it can never find your computer.</p>`,
        do: () => [click(ui('.ph-allow')), wait(500), click(ui('.ph-allow')), waitFor(() => phone()?.stage === 'connected', 15000), wait(1800, 1600)],
        done: () => phone()?.stage === 'connected',
      },
      {
        title: 'Put the red wall on the table',
        say: `<p>The yellow circle shows where the phone points. <b>Drag</b> on the phone to move it to the left end of the table. Then <b>tap</b> to place the red alliance wall there.</p>`,
        do: () => [waitFor(() => phone()?.calibrating, 9000), turn({target: [-0.45, 0, 0.02]}), wait(300), click(screen()), waitFor(() => phone()?.marks >= 1, 3000)],
        done: () => phone()?.marks >= 1,
      },
      {
        title: 'Then the blue wall',
        say: `<p>Move to the other end of the table. The rectangle shows how big the field will be. Tap again.</p>`,
        do: () => [turn({target: [0.45, 0, 0.02]}), wait(500), click(screen()), wait(2500, 1500)],
        done: () => phone()?.marks >= 2 && !phone()?.calibrating,
        after: 'The match is now on your table. The first time, the field needs a few seconds to load.',
      },
      {
        title: 'Walk around it',
        say: `<p>Press ${kbd('Space')} in AdvantageScope, so the match plays. Now drag on the phone to walk around the table, and use the mouse wheel to come closer.</p>`,
        do: () => [click(moment(56)), keys('Space', {win: 'hub'}), turn({yaw: 0.9, pitch: 0.5, far: 0.8}), wait(1500, 300), turn({yaw: -0.6, pitch: 0.9, far: 1}), wait(1200, 300)],
        done: () => phone()?.marks >= 2 && time() !== null && time() !== 60,
        why: 'Three students can plan an auto path around one table, all seeing the same robot.',
      },
      {
        title: 'Choose what is drawn',
        say: `<p>In the XR window, tick <b>Show Floor</b> to add the grey carpet. Untick <b>Show Field</b> to see only the robot and the fuel. Try both, and leave <b>Show Floor</b> on.</p>`,
        do: () => [click(inside('xr', '[name=show-floor]')), wait(1200, 400), click(inside('xr', '[name=show-field]')), wait(1200, 400), click(inside('xr', '[name=show-field]')), wait(400)],
        done: () => app.xr.settings?.showCarpet === true,
        after: 'Hide the robots when you hold the phone over your real robot. Then only the data floats above it.',
      },
      {
        title: 'Full size',
        say: `<p>Set <b>Calibration</b> to <b>Full-Size (Blue Alliance)</b>. Now the phone stands beside a real practice field. Tap three times:</p><ol><li>the bottom of the blue wall,</li><li>another point on that wall, at least 2 metres away,</li><li>the bottom of a long side barrier.</li></ol>`,
        do: () => [
          choose(inside('xr', '[name=calibration-mode]'), '1'),
          waitFor(() => phone()?.marks === 0 && phone()?.calibrating, 6000),
          wait(700),
          turn({target: [-3, 0, 1.6]}),
          click(screen()),
          turn({target: [-3, 0, -1.6]}),
          click(screen()),
          turn({target: [0.5, 0, -4.03]}),
          wait(300),
          click(screen()),
          wait(3000, 1500),
        ],
        done: () => app.xr.settings?.calibration === 1 && phone()?.marks >= 3 && !phone()?.calibrating,
        after: 'The field model sits exactly on the real field, so the simulated robot drives where the real one would.',
      },
      {
        title: 'Smooth, or fast',
        say: `<p><b>Streaming: Smooth</b> waits a quarter of a second, so the movement never jumps. That is best for a log. <b>Low Latency</b> shows new data at once. Use it when you drive the robot live. Choose <b>Low Latency</b>.</p>`,
        do: () => [choose(inside('xr', '[name=streaming-mode]'), '1'), wait(300)],
        done: () => app.xr.settings?.streaming === 1,
      },
      {
        title: 'Record a video',
        say: `<p>Tap the picture so the buttons come back. Tap <b>Record</b>. The buttons hide, to keep the video clean. Tap the picture again, then stop.</p>`,
        do: () => [
          ...(controlsHidden() ? [click(screen())] : []),
          wait(400),
          click(ui('.ph-record')),
          wait(1800, 700),
          click(screen()),
          wait(400),
          click(ui('.ph-record')),
          wait(400),
        ],
        done: () => phone()?.recorded > 0,
        after: '<b>Calibrate</b>, beside it, starts the placing again when the field has moved.',
      },
      {
        title: 'Limits',
        say: `<p>Heatmaps and swerve arrows do not show in XR yet. Only one 3D tab can use XR at a time. If the picture is slow, choose a simpler robot model or fewer objects.</p><p>Close the XR window to stop. AdvantageScope asks if you are sure: choose <b>Close</b>.</p>`,
        do: () => [click({find: () => win('xr')?.el.querySelector('.cap.x'), fx: 0.5, fy: 0.5}), waitFor(() => !!win('message')), wait(500), click(button('Close')), wait(400)],
        done: () => !app.xr.window,
      },
    ],
  },
  {
    id: 'fault-hunt',
    title: 'Fault hunt: what went wrong in Q14?',
    about: 'Use everything you learned. Four faults are hidden.',
    scene: {logs: ['match'], open: ['NT', 'NT/Power', 'NT/Vision', 'NT/Drive', 'NT/Drive/FrontRight', 'NT/Robot'], tabs: [['LineGraph', battery(), 'Workbench'], ['Swerve', {sources: [item('moduleVelocities', 'NT:/Drive/ModuleStates', 'SwerveModuleVelocity[]', {color: '#ff0000', arrangement: '0,1,2,3'}), item('moduleVelocities', 'NT:/Drive/ModuleSetpoints', 'SwerveModuleVelocity[]', {color: '#0000ff', arrangement: '0,1,2,3'})], maxSpeed: 4.5, sizeX: 0.6, sizeY: 0.6, orientation: 1}], ['Console', 'messages']]},
    steps: [
      {
        title: 'The driver says…',
        say: `<p><i>“Around the middle, the robot went dead for a moment. Before that it stopped aiming at the hub. Near the end it pulled to one side. Also, it felt jerky once.”</i></p><p>Four complaints. A log shows if they are true, and why. Start with the first: click the graph where the <b>battery voltage is lowest</b>.</p>`,
        do: () => [click(graph(97.2))],
        done: () => near(97.2, 2.5),
        after: 'When the voltage gets this low, the robot protects itself and switches motors off. That is a <b>brownout</b>.',
      },
      {
        title: 'Why did the voltage drop?',
        say: `<p>Drag <b>Power / TotalCurrent</b> to the right axis. Look at that same moment.</p>`,
        do: () => [drag(field('NT/Power/TotalCurrent'), list(R)), click(graph(97.2)), wait(300)],
        done: () => has(g().rightSources, '/Power/TotalCurrent'),
        quiz: {options: ['The battery was empty', 'Many motors pulled hard at the same time', 'The radio was switched off'], right: 1, because: 'The voltage comes back right after. An empty battery stays low. So the fix is current limits, not a new battery.', hint: 'Look at the voltage one second later.'},
      },
      {
        title: 'It stopped aiming',
        say: `<p>Drag <b>Vision / HasTarget</b> to <b>Discrete Fields</b>. Find the long gap <b>before</b> the brownout and click in it.</p>`,
        do: () => [drag(field('NT/Vision/HasTarget'), list('line-graph-discrete')), click(graph(81))],
        done: () => has(g().discreteSources, '/Vision/HasTarget') && time() > 74 && time() < 88,
        after: 'Twelve seconds without the camera. The chapter “One log with everything inside” showed that the camera computer restarted by itself.',
      },
      {
        title: 'It pulled to one side',
        say: `<p>Open the <b>Swerve</b> tab and go to about <b>144 seconds</b>. Red is what each wheel did, blue is what the code asked for.</p>`,
        do: () => [click(tab('Swerve')), click(moment(144)), wait(500)],
        done: () => typeIs('Swerve') && time() > 131 && time() < 172,
        quiz: {options: ['Front left', 'Front right', 'Back left', 'Back right'], right: 1, because: 'Its red arrow does not follow the blue one. Three wheels go one way and one goes another, so the robot pulls to the side.', hint: 'Front is up. Look for the wheel where red and blue differ.'},
      },
      {
        title: 'When did it start?',
        say: `<p>Go back to <b>Workbench</b>. Drag <b>Drive / FrontRight / SteerErrorDegrees</b> to the right axis, and click where the error begins.</p>`,
        do: () => [click(tab('Workbench')), drag(field('NT/Drive/FrontRight/SteerErrorDegrees'), list(R)), click(graph(131))],
        done: () => typeIs('LineGraph') && has(g().rightSources, '/Drive/FrontRight/SteerErrorDegrees') && time() > 128 && time() < 137,
        after: 'Before 130 seconds it was perfect. A sudden start like this means something broke or came loose, not bad tuning.',
      },
      {
        title: 'It felt jerky',
        say: `<p>Drag <b>Robot / LoopTimeMs</b> to the left axis. Robot code should finish each loop in 20 ms. Click where it does not.</p>`,
        do: () => [drag(field('NT/Robot/LoopTimeMs'), list(L)), click(graph(62.6))],
        done: () => has(g().leftSources, '/Robot/LoopTimeMs') && time() > 60.5 && time() < 66,
      },
      {
        title: 'What does the console say?',
        say: `<p>Open the <b>Console</b> tab. The selected time marks the messages from that moment. Read them.</p>`,
        do: () => [click(tab('Console')), wait(600)],
        done: () => typeIs('Console'),
        after: 'The graph says <b>when</b>. The console says <b>where</b>: the slow loops come from VisionSubsystem.periodic().',
      },
      {
        title: 'Your report',
        say: `<table><tr><th>Time</th><th>What happened</th><th>What to do in the pit</th></tr><tr><td>62 s</td><td>Slow loops</td><td>The console names <code>VisionSubsystem.periodic()</code>. Look for slow work in there</td></tr><tr><td>75 to 87 s</td><td>Camera computer restarted</td><td>Check its power cable and connector</td></tr><tr><td>97 s</td><td>Brownout</td><td>Set current limits on drive, flywheel and intake</td></tr><tr><td>130 s</td><td>Front right steering stopped following</td><td>Check the encoder magnet, the belt and the CAN wire of that module</td></tr></table>`,
        quiz: {options: ['The brownout', 'The front right module', 'The slow loops', 'The camera'], right: 1, because: 'It is broken now, and it stays broken. The other faults came and went. Fix what cannot fix itself, first.', hint: 'You have 8 minutes until the next match. Which fault will certainly still be there?'},
      },
    ],
  },
  {
    id: 'get-it',
    title: 'Get it on your computer',
    about: 'Install, update, the version in the browser, and FTC',
    scene: {logs: ['match'], tabs: [['Field2d', {sources: [item('robot', 'NT:/Drive/Pose', 'Pose2d')], field: F2026, orientation: 0, size: 30}]], time: 20},
    steps: [
      {
        title: 'Install the real one',
        say: `<p>If you installed WPILib, you already have AdvantageScope. The newest version is on <a href="https://github.com/Mechanical-Advantage/AdvantageScope/releases" target="_blank" rel="noopener">its download page</a>, for Windows, Mac and Linux. A new main version comes every January.</p><p>To see which version you have, choose <b>App</b>, <b>About AdvantageScope</b>.</p>`,
        do: () => [menu('App', 'About AdvantageScope'), waitFor(() => !!win('message')), wait(1200, 300), click(button('Close')), wait(300)],
        done: () => did('about'),
        after: 'When you ask someone for help, tell them this version.',
      },
      {
        title: 'Fields and robots download by themselves',
        say: `<p>The big season models are fetched when the computer is online. Before an event, choose <b>App</b>, <b>Asset Download Status…</b> and check that it finished.</p>`,
        do: () => [menu('App', 'Asset Download Status...'), waitFor(() => !!win('message')), wait(1200, 300), click(button('Close'))],
        before: () => (asked = false),
        done: () => (win('message') ? ((asked = true), false) : asked),
        why: 'Event internet is slow, or missing. Phoenix logs need another download, “owlet”. Its status is in the same menu.',
      },
      {
        title: 'AdvantageScope Lite',
        say: `<p>There is a version that runs in a browser, with nothing to install:</p><table><tr><td>In the FIRST Driver Station</td><td>Click its ⚙️ and <b>Open Log Viewer in Browser</b>, or go to <code>http://localhost:6768/ascope</code></td></tr><tr><td>On a Systemcore robot</td><td>Add the “Systemcore” package in the robot's web page. Then any laptop can look at logs, straight from the robot.</td></tr></table><p>It has almost everything you learned here. Missing parts include video, XR, pop-out windows and some log types.</p>`,
      },
      {
        title: 'For FTC teams',
        say: `<p>FTC fields and robots are built in too. Set <b>Field</b> to <b>Evergreen</b> under FTC.</p><p>AdvantageScope reads <b>Road Runner</b> logs, and connects live to <b>FTC Dashboard</b>. At events, FTC rules forbid such connections over Wi-Fi.</p>`,
        do: () => [choose(hub('.field-select'), app.assets.field2ds.find((f) => f.isFTC)?.id), wait(500)],
        done: () => /^FTC/.test(on('Field2d').field ?? ''),
      },
      {
        title: 'Everything your robot needs to do',
        say: `<p>Start with this in your robot code. Each line you add is one more thing you can look at after a match.</p>`,
        code: {
          title: 'A good first Robot.java',
          java: `public Robot() {
  DataLogManager.start();                                  // write a .wpilog file
  DriverStation.startDataLog(DataLogManager.getLog(), true); // with joysticks
}

@Override
public void robotPeriodic() {
  Telemetry.log("Drive/Pose", drive.getPose());
  Telemetry.log("Drive/ModuleStates", drive.getModuleStates());
  Telemetry.log("Drive/ModuleSetpoints", drive.getModuleSetpoints());
  Telemetry.log("Flywheel/Velocity", flywheel.getVelocity());
  Telemetry.log("Flywheel/Setpoint", flywheel.getSetpoint());
  Telemetry.log("Power/BatteryVoltage", RobotController.getBatteryVoltage());
}`,
        },
      },
      {
        title: 'You are ready',
        say: `<p>You now know every part of AdvantageScope. The best habit: after <b>every</b> match, download the log and answer three questions.</p><ol><li>Did the battery stay above 8 volts?</li><li>Did each mechanism reach its setpoint?</li><li>Are there warnings in the console?</li></ol><p>That takes two minutes, and finds problems before they cost you a match.</p><p>Open <b>All lessons</b> to repeat a chapter, or drop your own log onto the window and explore.</p>`,
      },
    ],
  },
];

let seen = null;
let asked = false;
const $phone = (css) => desk.root.querySelector(css);
const $button = (label) => desk.root.querySelector(`.btn[data-label="${label}"]`);
const controlsHidden = () => !!$phone('.ph-controls.off');
const robotRow = () => [...hubWin().document.querySelectorAll(`.${P3} .list > .item`)].find((i) => i.textContent.includes('Pose3d'))?.querySelector('.key-container');
