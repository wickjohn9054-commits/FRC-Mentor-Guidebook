import {$, app, arrow, button, choice, choose, click, desk, did, doubleClick, drag, dragMany, field, fields, file, graph, has, hub, hubWin, isOpen, isVisible, kbd, keys, line, list, menu, menuNamed, moment, near, on, point, range, rightClick, row, sel, settled, span, spot, tab, tabs, time, type, typeIs, ui, wait, waitFor, wheel, win, FILES} from './tools.js';

const loaded = (n = 20) => fields().length > n;
export default [
  {
    id: 'tour',
    title: 'Meet AdvantageScope',
    about: 'What it is for, and the four areas of its window',
    scene: {logs: [], tabs: [['LineGraph'], ['Field2d'], ['Field3d']]},
    steps: [
      {
        title: 'Your robot writes a diary. This reads it.',
        say: `<p>While a robot runs, its code can write down everything it knows: battery voltage, wheel speeds, where it thinks it is. That file is called a <b>log</b>.</p>
          <p><b>AdvantageScope</b> turns a log into graphs, a moving robot on a field, tables and more. It can do the same live, while the robot is running.</p>
          <p>The program on the right is real AdvantageScope, running inside this page as a practice copy. The robot and its match are made up. You can click anything and break nothing.</p>
          <p>Each step tells you what to do. Try it yourself, or press <b>Show me</b> and watch the cursor do it.</p>`,
        why: 'After a bad match you usually have about ten minutes before the next one. Teams that read logs find the cause. Teams that do not are guessing.',
      },
      {
        title: 'The sidebar: everything the robot wrote down',
        say: `<p>The strip on the left is the <b>sidebar</b>. Once a log is open, every value in it is listed here. A value is called a <b>field</b>. Do not mix that up with the playing field.</p><p>It is empty now. Move your mouse over it, or press Show me to see where it is.</p>`,
        do: () => [point(hub('.side-bar', {fy: 0.4}), 900)],
      },
      {
        title: 'The tab bar: ways to look',
        say: `<p>Along the top are <b>tabs</b>. Each tab is a different way to look at the same log. There are 12 kinds, and this walkthrough covers all of them.</p><p>Click the <b>2D Field</b> tab.</p>`,
        do: () => [click(tab('2D Field'))],
        done: () => typeIs('Field2d'),
      },
      {
        title: 'The view, and the controls under it',
        say: `<p>The big area shows the picture. The strip below it is the <b>control pane</b>, where you choose which fields to draw and how.</p><p>Go back to the <b>Line Graph</b> tab and see how its controls differ.</p>`,
        do: () => [click(tab('Line Graph'))],
        done: () => typeIs('LineGraph'),
        after: 'Every tab has the same two halves: view on top, controls below.',
      },
      {
        title: 'The manual is built in',
        say: `<p>The first tab, the 📖 book, is AdvantageScope's own manual. It works without internet, which helps at events.</p><p>Click it.</p>`,
        do: () => [click(hub('.tab-bar .tab', {nth: 0})), wait(1500)],
        done: () => typeIs('Documentation'),
      },
      {
        title: 'Check yourself',
        say: '<p>You want to choose which numbers a graph draws. Where do you do that?</p>',
        quiz: {options: ['In the tab bar at the top', 'In the control pane under the view', 'In the manual'], right: 1, because: 'You drag fields from the sidebar into the control pane.', hint: 'Not there. It is the strip that changes with every tab.'},
      },
    ],
  },
  {
    id: 'open-log',
    title: 'Open a log and find things in it',
    about: 'Open, search, expand, read values, right-click, choose several',
    scene: {logs: []},
    steps: [
      {
        title: 'Open a log file',
        say: `<p>Open the <b>File</b> menu and choose <b>Open Log(s)…</b>. Pick the file that ends in <code>Q14.wpilog</code>, then press <b>Open</b>.</p><p>It is our robot's log of Qualification match 14. ${kbd('Ctrl+O')} does the same as the menu. On a real computer you can also drop a file onto the window.</p>`,
        do: () => [menu('File', 'Open Log(s)...'), click(file(FILES.match.name)), click(button('ok')), waitFor(() => loaded()), waitFor(settled)],
        done: () => loaded(),
        after: 'The top of the sidebar says how many fields there are and how long the log is.',
      },
      {
        title: 'Open a branch of the tree',
        say: `<p>Fields are sorted like folders. <b>NT</b> means NetworkTables, the place where robot code publishes its values.</p><p>Click the small arrow beside <b>NT</b>, then the arrow beside <b>Flywheel</b>.</p>`,
        do: () => [click(arrow('NT')), click(arrow('NT/Flywheel'))],
        done: () => isOpen('NT') && isOpen('NT/Flywheel'),
        after: '<i>Slanted</i> names are fields you can use. Underlined names are tables that WPILib or AdvantageKit always makes.',
      },
      {
        title: 'Read values at a moment',
        say: `<p>Numbers beside each name show the value at the selected time. No time is selected yet, so nothing is shown.</p><p>Click anywhere on the graph to select a moment.</p>`,
        do: () => [click(graph(53))],
        done: () => time() !== null,
        after: 'Every value in the sidebar now belongs to that exact moment.',
      },
      {
        title: 'Search instead of hunting',
        say: `<p>Big robots log thousands of fields. Click the <b>Search</b> box, type <code>battery</code>, then click the result.</p>`,
        do: () => [type(hub('.side-bar-search'), 'battery', {enter: false}), wait(500), click(hub('.search-results-item'))],
        done: () => isVisible('NT/Power/BatteryVoltage'),
        after: 'AdvantageScope opened the right branch and marked the field for you.',
      },
      {
        title: 'Hover for details, right-click to copy',
        say: `<p>Hold the mouse still over a field name for its type and unit. <b>Right-click</b> a name to copy it, which is handy when you need the exact name in code.</p><p>Right-click <b>BatteryVoltage</b> and copy the full name.</p>`,
        do: () => [rightClick(field('NT/Power/BatteryVoltage')), wait(500), click(row('Copy "/NT/Power/BatteryVoltage"'))],
        done: () => did('copy', (x) => x.includes('BatteryVoltage')),
      },
      {
        title: 'Drag one field',
        say: `<p>Now use it. Drag <b>BatteryVoltage</b> from the sidebar into the box called <b>Left Axis</b>.</p>`,
        do: () => [drag(field('NT/Power/BatteryVoltage'), list('line-graph-left'))],
        done: () => has(on('LineGraph').leftSources, '/Power/BatteryVoltage'),
        after: 'That is the whole trick of AdvantageScope: drag a field, see a picture.',
      },
      {
        title: 'Drag several fields at once',
        say: `<p>Hold ${kbd('Ctrl')} and click <b>Velocity</b> and <b>Setpoint</b> under Flywheel. Both turn bold. Then drag either one into <b>Right Axis</b>.</p>`,
        do: () => [dragMany(['NT/Flywheel/Velocity', 'NT/Flywheel/Setpoint'], list('line-graph-right'))],
        done: () => has(on('LineGraph').rightSources, '/Flywheel/Velocity') && has(on('LineGraph').rightSources, '/Flywheel/Setpoint'),
      },
      {
        title: 'Make room: hide the sidebar',
        say: `<p>On a small laptop you want space. <b>Double-click the right edge</b> of the sidebar to hide it, or press ${kbd('Ctrl+.')}. You can also drag that edge to any width.</p>`,
        do: () => [keys('Ctrl+.')],
        done: () => hubWin().sidebar.saveState().width <= 0,
      },
      {
        title: 'Bring it back',
        say: `<p>Press ${kbd('Ctrl+.')} again. ${kbd('Ctrl+/')} does the same for the control pane at the bottom.</p>`,
        do: () => [keys('Ctrl+.')],
        done: () => hubWin().sidebar.saveState().width > 0,
      },
    ],
  },
  {
    id: 'time',
    title: 'Move through time',
    about: 'Select, play, step, speed, loop, zoom and pan',
    scene: {
      logs: ['match'],
      tabs: [['LineGraph', {leftSources: [line('NT:/Power/BatteryVoltage', '#e5b31b')], rightSources: [line('NT:/Drive/Speed', '#2b66a2')]}], ['Table', ['NT:/Power/BatteryVoltage', 'NT:/Flywheel/Velocity']], ['Field2d', {field: 'FRC:2026 Field', sources: []}]],
      open: ['NT'],
    },
    steps: [
      {
        title: 'Select a moment',
        say: `<p>Click on the graph near <b>50 seconds</b>. The line that appears is the <b>selected time</b>. All tabs share it.</p><p>The coloured bands are part of the picture: auto and teleop are shaded, disabled is plain.</p>`,
        do: () => [click(graph(50))],
        done: () => near(50, 14),
      },
      {
        title: 'Measure between two moments',
        say: `<p>Leave the selected line where it is and move the mouse somewhere else on the graph, without clicking. A label shows the time <b>between</b> the two.</p>`,
        do: () => [point(graph(80, 0.3), 1800)],
        done: () => time() !== null && sel().getHoveredTime() !== null && Math.abs(sel().getHoveredTime() - time()) > 5,
        after: 'This is how you answer "how long did that cycle take?"',
      },
      {
        title: 'Play the match',
        say: `<p>Press the <b>▶ play</b> button at the top right, or the ${kbd('Space')} bar. The line moves at real speed.</p>`,
        do: () => [click(hub('button.play')), wait(1500)],
        done: () => sel().getMode() === 2,
      },
      {
        title: 'Change the speed',
        say: `<p><b>Right-click</b> the play or pause button. Choose <b>400%</b>.</p>`,
        do: () => [rightClick(hub('button.pause, button.play')), wait(500), choice('400%'), wait(1200)],
        done: () => did('speed', (v) => v === 4),
        after: 'Slow speeds such as 25% are for watching a mechanism jam. Fast ones are for finding the interesting part.',
      },
      {
        title: 'Loop one part again and again',
        say: `<p>The same menu has <b>Loop Visible Range</b>. With it on, playing starts over when it reaches the right edge of the graph.</p><p>Turn it on.</p>`,
        do: () => [rightClick(hub('button.pause, button.play')), wait(500), choice('Loop')],
        done: () => did('loop', (v) => v === true),
      },
      {
        title: 'Pause',
        say: `<p>Press ${kbd('Space')} to pause.</p>`,
        do: () => [keys('Space')],
        done: () => sel().getMode() !== 2,
      },
      {
        title: 'Step one sample at a time',
        say: `<p>The arrow keys ${kbd('←')} ${kbd('→')} jump to the next moment something changed in this tab. Robot code runs 50 times a second, so a step is about 0.02 s.</p><p>Press the right arrow a few times.</p>`,
        before: () => (stepFrom = time()),
        do: () => [keys('Right', {times: 5})],
        done: () => time() !== null && stepFrom !== null && time() > stepFrom && time() - stepFrom < 1,
      },
      {
        title: 'Zoom in',
        say: `<p>Put the mouse on the graph and <b>scroll up</b>. The graph zooms around the mouse. Scroll until you see about 30 seconds or less.</p>`,
        do: () => [wheel(graph(97), -2200)],
        done: () => span() < 40,
      },
      {
        title: 'Slide left and right',
        say: `<p>Hold the mouse button on the graph and drag sideways. You move through time without changing the zoom.</p>`,
        before: () => (panFrom = range()[0]),
        do: () => [drag(spot(graph(0), 0.6, 0.5), {dx: -260, dy: 0})],
        done: () => Math.abs(range()[0] - panFrom) > 1 && span() < 60,
      },
      {
        title: 'Zoom to exactly what you want',
        say: `<p>Hold ${kbd('Shift')} and drag across the part you want. When you let go, that part fills the graph.</p>`,
        before: () => (zoomFrom = span()),
        do: () => [drag(spot(graph(0), 0.35, 0.5), {dx: 180, dy: 0}, {shift: true})],
        done: () => span() < zoomFrom * 0.7,
      },
      {
        title: 'Zoom to the match',
        say: `<p>${kbd('Ctrl+\\')} zooms to the part where the robot was <b>enabled</b>. That skips the waiting before and after.</p>`,
        do: () => [keys('Ctrl+\\')],
        done: () => span() > 150 && span() < 175,
        after: 'This is usually the first key to press after opening a match log.',
      },
      {
        title: 'The same moment in every tab',
        say: `<p>Click near <b>97 seconds</b>, where the battery line falls. Then open the <b>Table</b> tab.</p>`,
        do: () => [click(graph(97.2)), click(tab('Table')), wait(600)],
        done: () => typeIs('Table') && near(97.2, 6),
        after: 'The table jumped to the same moment. You never have to find it twice.',
      },
      {
        title: 'The small timeline',
        say: `<p>Tabs without a graph have a thin <b>timeline</b> instead. It works the same way: click, scroll, drag. It also snaps to the start and end of auto and teleop.</p><p>Open <b>2D Field</b> and click on the timeline at the start of teleop, near 35 seconds.</p>`,
        do: () => [click(tab('2D Field')), click(moment(35))],
        done: () => typeIs('Field2d') && near(35, 4),
      },
      {
        title: 'Clear the selection',
        say: `<p><b>Right-click</b> the timeline or a graph to clear the selected time. The views then follow your mouse instead.</p>`,
        do: () => [rightClick(moment(80))],
        done: () => time() === null,
      },
    ],
  },
  {
    id: 'more-logs',
    title: 'More kinds of logs, side by side',
    about: 'Phoenix and Driver Station logs, adding, comparing',
    scene: {logs: ['match'], tabs: [['LineGraph', {leftSources: [line('NT:/Flywheel/Velocity', '#2b66a2')]}]], open: ['NT', 'NT/Flywheel']},
    steps: [
      {
        title: 'Which files can it open?',
        say: `<table><tr><th>File</th><th>Who writes it</th></tr>
          <tr><td><code>.wpilog</code></td><td>WPILib, AdvantageKit, and the FIRST Driver Station</td></tr>
          <tr><td><code>.hoot</code></td><td>CTRE Phoenix 6 motors and sensors</td></tr>
          <tr><td><code>.revlog</code></td><td>REV motors</td></tr>
          <tr><td><code>.log</code></td><td>Road Runner (FTC)</td></tr>
          <tr><td><code>.csv</code></td><td>Spreadsheets, or AdvantageScope's own export</td></tr>
          <tr><td><code>.dslog</code>, <code>.dsevents</code></td><td>The older NI Driver Station, up to 2026</td></tr>
          <tr><td><code>.rlog</code></td><td>AdvantageKit from 2022</td></tr></table>
          <p>It can also open <code>.wpilogxz</code>, a compressed <code>.wpilog</code>.</p>`,
      },
      {
        title: 'Add a second log',
        say: `<p>The match log says what the <i>code</i> knew. The motors keep their own log too. Add it: <b>File</b>, then <b>Add New Log(s)…</b>, and pick the <code>.hoot</code> file.</p>
          <p>The first time, AdvantageScope asks you to accept CTRE's licence. Tick <b>I agree</b> and press <b>OK</b>. A second message says that motors without a Pro licence log fewer signals.</p>`,
        do: () => [menu('File', 'Add New Log(s)...'), click(file(FILES.hoot.name)), click(button('ok')), wait(400), click(ui('.msg-check input')), click(button('OK')), waitFor(() => !!win('message')), wait(500), click(button('OK')), waitFor(() => fields().some((f) => f.startsWith('/Log1'))), waitFor(settled)],
        done: () => fields().some((f) => f.startsWith('/Log1')),
        after: 'The first log keeps its names. The new one is a table called Log1 at the bottom of the sidebar.',
      },
      {
        title: 'The clocks were matched for you',
        say: `<p>These two logs started at different times. AdvantageScope lined them up by the moments the robot was <b>enabled</b>.</p><p>Drag <b>Log1 / Phoenix6 / TalonFX-15 / RotorVelocity</b> to the <b>Left Axis</b>. It should lie right on top of the flywheel speed from the other log.</p>`,
        do: () => [drag(field('Log1/Phoenix6/TalonFX-15/RotorVelocity'), list('line-graph-left')), wait(400)],
        done: () => on('LineGraph').leftSources?.some((s) => s.logKey.includes('TalonFX-15/RotorVelocity')),
        why: 'Two independent sources that agree are strong evidence. If the motor says one thing and the code another, you have found a bug in the code.',
      },
      {
        title: 'Compare two matches',
        say: `<p>Now open two match logs together. <b>File</b>, <b>Open Log(s)…</b>, click the <code>Q14</code> file, then hold ${kbd('Ctrl')} and click the <code>Q8</code> file. Press <b>Open</b>. When you open several at once, they become <b>Log0</b> and <b>Log1</b>.</p>`,
        do: () => [menu('File', 'Open Log(s)...'), click(file(FILES.match.name)), click(file(FILES.earlier.name), {ctrl: true}), click(button('ok')), waitFor(() => fields().some((f) => f.startsWith('/Log1/NT')) && fields().some((f) => f.startsWith('/Log0/NT'))), waitFor(settled)],
        done: () => fields().some((f) => f.startsWith('/Log1/NT')) && fields().some((f) => f.startsWith('/Log0/NT')),
      },
      {
        title: 'Jump between matching fields',
        say: `<p>Right-click <b>Log0 / NT / Power / BatteryVoltage</b>. Because both logs have this field, the menu can <b>jump</b> to its twin or <b>select both</b>.</p><p>Choose <b>Select All Related</b>, then drag them both to the <b>Right Axis</b>.</p>`,
        do: () => [rightClick(field('Log0/NT/Power/BatteryVoltage')), wait(500), choice('Select All Related'), drag(field('Log0/NT/Power/BatteryVoltage'), list('line-graph-right'))],
        done: () => on('LineGraph').rightSources?.filter((s) => s.logKey.includes('BatteryVoltage')).length === 2,
        after: 'Match 8 was healthy. Match 14 has one deep dip that match 8 does not.',
      },
      {
        title: 'Open a Driver Station log',
        say: `<p>The Driver Station laptop writes a log of its own. It knows things the robot cannot: lost radio packets, the laptop's battery, what the field system said.</p>
          <p>Open the <code>DSLOG</code> file. AdvantageScope recognises it and offers a window that is already set up. Choose <b>Open in New Window</b>.</p>`,
        do: () => [menu('File', 'Open Log(s)...'), click(file(FILES.ds.name)), click(button('ok')), wait(500), click(ui('.msg-foot .btn', {nth: 0})), waitFor(() => app.hubs.length === 2 && app.hubs[0].win?.log?.getFieldKeys().length > 20)],
        done: () => app.hubs.some((h) => h.win?.log?.getFieldKeys().some((f) => f.startsWith('DS:/Dscomm'))),
      },
      {
        title: 'Read the Driver Station tabs',
        say: `<p>These tabs come ready-made: <b>Overview</b>, <b>Console</b>, <b>Power</b>, <b>Communication</b>, <b>System</b>, <b>CAN</b>, <b>Joysticks</b> and two pages of statistics.</p><p>Click <b>Communication</b> and look for the bad patch late in the match.</p>`,
        do: () => [click(tab('Communication')), wait(1200)],
        done: () => tabs().tabs[tabs().selected].title === 'Communication',
        why: 'If the robot "just stopped", look here first. Lost packets mean the radio or the network. No lost packets means the robot or the code.',
      },
      {
        title: 'Check yourself',
        say: '<p>Look at <b>Lost Packets</b> on this tab. When was the radio link bad?</p>',
        quiz: {options: ['During auto', 'Around 150 to 160 seconds', 'The whole match'], right: 1, because: 'Eight seconds of lost packets, while the battery was fine. That points at the radio, not the robot.', hint: 'Look for the only place where the yellow line jumps up.'},
      },
    ],
  },
];
let stepFrom = null;
let panFrom = 0;
let zoomFrom = 0;
