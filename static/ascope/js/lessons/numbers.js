import {$, NT, app, button, choice, click, did, doubleClick, drag, field, graph, has, hasAny, hub, hubWin, inside, item, kbd, keys, line, list, near, on, point, rightClick, row, sel, source, sourceButton, spot, style, tab, time, type, typeIs, ui, wait, waitFor, win, choose} from './tools.js';

const L = 'line-graph-left';
const R = 'line-graph-right';
const D = 'line-graph-discrete';
const axis = (cls) => hub(`.${cls} .edit`);
const g = () => on('LineGraph');
const src = (side, key) => g()[side]?.find((s) => s.logKey === NT + key);

export default [
  {
    id: 'line-graph',
    title: 'Line graph',
    about: 'Two axes, line styles, locking, units, speed from position',
    scene: {logs: ['match'], open: ['NT', 'NT/Power', 'NT/Flywheel', 'NT/Drive'], tabs: [['LineGraph']]},
    steps: [
      {
        title: 'Two axes for two kinds of numbers',
        say: `<p>Voltage goes up to about 13. Current goes past 200. On one scale, the voltage would look flat. So use both sides.</p><p>Drag <b>Power / BatteryVoltage</b> to <b>Left Axis</b> and <b>Power / TotalCurrent</b> to <b>Right Axis</b>.</p>`,
        do: () => [drag(field('NT/Power/BatteryVoltage'), list(L)), drag(field('NT/Power/TotalCurrent'), list(R))],
        done: () => has(g().leftSources, '/Power/BatteryVoltage') && has(g().rightSources, '/Power/TotalCurrent'),
        why: 'Now you can see cause and effect: whenever the current jumps up, the voltage drops.',
      },
      {
        title: 'Read the exact values',
        say: `<p>Click on the deepest dip, near <b>97 seconds</b>. The numbers appear beside each field in the control pane.</p>`,
        do: () => [click(graph(97.2))],
        done: () => near(97.2, 2.5),
        after: 'About 6 volts. That is a brownout: the robot switches its motors off to save the computer.',
      },
      {
        title: 'Make a line thicker',
        say: `<p>Click the small coloured icon beside <b>BatteryVoltage</b>. In the menu, choose <b>Thickness</b>, then <b>Bold</b>. Right-clicking the name opens the same menu.</p>`,
        do: () => style(L, 'BatteryVoltage', 'Thickness', 'Bold'),
        done: () => src('leftSources', '/Power/BatteryVoltage')?.options.size === 'bold',
      },
      {
        title: 'Give it another colour',
        say: `<p>Open the same menu and choose <b>Color</b>, then <b>Red</b>. Pick colours your drive team can tell apart from a distance.</p>`,
        do: () => style(L, 'BatteryVoltage', 'Color', 'Red'),
        done: () => src('leftSources', '/Power/BatteryVoltage')?.options.color === '#af2437',
      },
      {
        title: 'Stepped, smooth or points',
        say: `<ul><li><b>Stepped</b> holds a value until the next one. It shows exactly what was recorded.</li><li><b>Smooth</b> joins the samples with straight lines.</li><li><b>Points</b> draws one dot per sample. Gaps between dots are gaps in your data.</li></ul><p>Set <b>TotalCurrent</b> to <b>Points</b>.</p>`,
        do: () => style(R, 'TotalCurrent', 'Points'),
        done: () => src('rightSources', '/Power/TotalCurrent')?.type === 'points',
      },
      {
        title: 'Hide a line for a moment',
        say: `<p>Click the <b>eye</b> beside TotalCurrent. The line goes away but stays in the list. Double-clicking its name does the same.</p>`,
        do: () => [click(sourceButton(R, 'TotalCurrent', '.hide'))],
        done: () => src('rightSources', '/Power/TotalCurrent')?.visible === false,
      },
      {
        title: 'Remove it for good',
        say: `<p>Click the <b>X</b> beside TotalCurrent. The log is not changed. You only took it off this graph.</p>`,
        do: () => [click(sourceButton(R, 'TotalCurrent', '.remove'))],
        done: () => g().rightSources?.length === 0,
      },
      {
        title: 'Stop the scale from jumping',
        say: `<p>The axis follows the data, so a small wobble can look huge. Lock it: click the <b>three dots</b> beside Left Axis and choose <b>Lock Axis</b>.</p>`,
        do: () => [click(axis(L)), wait(400), choice('Lock Axis')],
        done: () => g().leftLockedRange !== null && g().leftLockedRange !== undefined,
      },
      {
        title: 'Choose the range yourself',
        say: `<p>Open the three dots again and choose <b>Edit Range</b>. Set the maximum to <b>14</b> and the minimum to <b>0</b>, then confirm.</p>`,
        do: () => [click(axis(L)), wait(400), choice('Edit Range'), waitFor(() => !!win('editRange')?.doc?.getElementById('max')), type(inside('editRange', '#max'), '14', {enter: false}), type(inside('editRange', '#min'), '0', {enter: false}), click(inside('editRange', '#confirm'))],
        done: () => g().leftLockedRange?.[0] === 0 && g().leftLockedRange?.[1] === 14,
        after: 'Use the same range every match, and you can compare matches at a glance.',
      },
      {
        title: 'Words and states: Discrete Fields',
        say: `<p>Not everything is a number. Drag <b>Superstructure / State</b> into <b>Discrete Fields</b> in the middle.</p>`,
        do: () => [drag(field('NT/Superstructure/State'), list(D))],
        done: () => has(g().discreteSources, '/Superstructure/State'),
        after: 'Now you can see what the robot was trying to do when the voltage fell.',
      },
      {
        title: 'Three styles for discrete fields',
        say: `<p><b>Stripes</b> are coloured bars. <b>Graph</b> is an outline, good for true and false. <b>Samples</b> puts a tick at every recorded sample, so a hole in the data stands out.</p><p>Change State to <b>Graph</b>.</p>`,
        do: () => style(D, 'State', 'Graph'),
        done: () => src('discreteSources', '/Superstructure/State')?.type === 'graph',
      },
      {
        title: 'Turn the robot mode shading off and on',
        say: `<p>The shaded bands for auto and teleop are a setting. Click the three dots beside <b>Discrete Fields</b> and untick <b>Show Robot Mode</b>.</p>`,
        do: () => [click(axis(D)), wait(400), choice('Show Robot Mode')],
        done: () => g().showRobotMode === false,
        after: 'Most people keep it on. Do the same again to bring it back.',
      },
      {
        title: 'Units, converted for you',
        say: `<p>Drag <b>Flywheel / Velocity</b> to the right axis. AdvantageScope knows its unit and writes it on the axis.</p><p>Click the three dots beside <b>Right Axis</b> and choose <b>Rotations/Minute</b>.</p>`,
        do: () => [drag(field('NT/Flywheel/Velocity'), list(R)), click(axis(R)), wait(400), choice('Rotations/Minute')],
        done: () => /minute|rpm/i.test(g().rightUnitConversion?.autoTarget ?? ''),
        why: 'Mixing up rotations per second and per minute makes a number 60 times too big. Let the program do it.',
        code: {title: 'How the robot code sends a unit', java: `// A Measure carries its unit with it
Telemetry.log("Flywheel/Velocity", RotationsPerSecond.of(speed));

// Or add the unit to a plain number
Telemetry.log("Power/BatteryVoltage", volts);
Telemetry.setProperty("Power/BatteryVoltage", "unit", "\\"volts\\"");

// Or put it at the end of the name
Telemetry.log("Arm/PositionDegrees", degrees);`},
      },
      {
        title: 'Your own conversion',
        say: `<p>Sometimes you need a gear ratio or a wheel size. Three dots, <b>Manual Units</b>, <b>Edit Conversion</b>. Type <code>4*pi</code> as the <b>Extra Factor</b> and confirm.</p>
          <p>That turns turns per second into inches per second for a 4-inch wheel. The box understands sums.</p>`,
        do: () => [click(axis(R)), wait(400), choice('Manual Units', 'Edit Conversion'), waitFor(() => !!win('unitConversion')?.doc?.getElementById('extraFactor')), type(inside('unitConversion', '#extraFactor'), '4*pi', {enter: false}), wait(400), click(inside('unitConversion', '#confirm'))],
        done: () => Math.abs((g().rightUnitConversion?.preset?.factor ?? 0) - 4 * Math.PI) < 0.01,
        after: 'AdvantageScope remembers it under Manual Units, Recent Presets.',
      },
      {
        title: 'Back to normal',
        say: `<p>Three dots, <b>Manual Units</b>, <b>Reset Units</b>. If a unit is ever guessed wrongly, <b>Disable Automatic Units</b> in the same menu ignores it.</p>`,
        do: () => [click(axis(R)), wait(400), choice('Manual Units', 'Reset Units')],
        done: () => g().rightUnitConversion?.preset?.factor === 1,
      },
      {
        title: 'How fast is it changing?',
        say: `<p>The three dots can also do maths. <b>Differentiate</b> shows how fast a value changes. For the flywheel, that is how quickly it speeds up.</p><p>Choose <b>Differentiate</b> on the Right Axis.</p>`,
        do: () => [click(axis(R)), wait(400), choice('Differentiate')],
        done: () => g().rightFilter === 1,
        after: 'Speed from position, acceleration from speed. It takes one click and no code.',
      },
      {
        title: 'Add it all up',
        say: `<p><b>Integrate</b> does the opposite: it adds up a value over time. Use the right axis for <b>Power / TotalCurrent</b>: clear the axis (three dots, <b>Clear All</b>), drag TotalCurrent in, then choose <b>Integrate</b>.</p>`,
        do: () => [click(axis(R)), wait(400), choice('Clear All'), drag(field('NT/Power/TotalCurrent'), list(R)), click(axis(R)), wait(400), choice('Integrate')],
        done: () => g().rightFilter === 2 && has(g().rightSources, '/Power/TotalCurrent'),
        why: 'Current added up over a match is charge. Divide by 3600 to get amp-hours. An FRC battery holds about 18 of them when new.',
      },
      {
        title: 'Check yourself',
        say: '<p>You see dots with a big gap between two of them in <b>Points</b> style. The value is a sensor that changes all the time. What does the gap mean?</p>',
        quiz: {options: ['The sensor value was zero', 'Nothing was recorded for a while', 'The robot was disabled'], right: 1, because: 'Every dot is one sample. No dot, no data. Stepped style would have hidden that.', hint: 'Think about what one dot stands for.'},
      },
    ],
  },
  {
    id: 'alerts-commands',
    title: 'Alerts and commands on the graph',
    about: 'Warnings from your code, and which command ran when',
    scene: {logs: ['match'], open: ['NT'], range: [85, 135], tabs: [['LineGraph', {leftSources: [line('NT:/Power/BatteryVoltage', '#e5b31b')]}]], time: 131},
    steps: [
      {
        title: 'Alerts: messages that stay until fixed',
        say: `<p>Robot code can raise an <b>alert</b>: high, medium or low. Drag the whole <b>Alerts</b> table into <b>Discrete Fields</b>.</p>`,
        do: () => [drag(field('NT/Alerts'), list(D))],
        done: () => g().discreteSources?.some((s) => s.type === 'alerts'),
        after: 'Each alert is a bar that shows when it started and ended. The brownout warning lines up with the voltage dip.',
        code: {java: `private final Alert brownout =
    new Alert("Battery voltage is very low", Alert.Level.HIGH);

public void periodic() {
  brownout.set(RobotController.getBatteryVoltage() < 7.0);
}`},
      },
      {
        title: 'Which command was running?',
        say: `<p>With WPILib's Commands v3, the code can log its <b>Scheduler</b>. Drag <b>Scheduler</b> into <b>Discrete Fields</b>.</p>`,
        do: () => [drag(field('NT/Scheduler'), list(D))],
        done: () => g().discreteSources?.some((s) => s.type === 'commandsV3'),
        after: 'Every block is one command. Small blocks inside a big one are its parts.',
        code: {java: `public void periodic() {
  Telemetry.log("Scheduler", Scheduler.getDefault());
}`},
      },
      {
        title: 'Show only the big picture',
        say: `<p>Click the icon beside <b>Scheduler</b>. Choose <b>Depth</b>, then <b>Roots Only</b>. The small parts disappear.</p>`,
        do: () => style(D, 'Scheduler', 'Depth', 'Roots Only'),
        done: () => src('discreteSources', '/Scheduler')?.options.depth === 'roots',
      },
      {
        title: 'Hide the commands that always run',
        say: `<p>Default commands run whenever nothing else does. In the same menu choose <b>Default Commands</b>, then <b>Hide</b>.</p>`,
        do: () => style(D, 'Scheduler', 'Default Commands', 'Hide'),
        done: () => src('discreteSources', '/Scheduler')?.options.defaultCommands === 'hide',
      },
      {
        title: 'More filters',
        say: `<table><tr><th>Setting</th><th>What it does</th></tr><tr><td>Min Duration</td><td>Hides commands shorter than 20 ms to 1 s</td></tr><tr><td>Requirements</td><td>Only commands that use a mechanism, or only those that do not</td></tr><tr><td>Color Scheme</td><td>Colour by mechanism, by depth, or by run order</td></tr><tr><td>Show Borders</td><td>Lines around each block</td></tr></table><p>Set <b>Color Scheme</b> to <b>By Run Order</b>.</p>`,
        do: () => style(D, 'Scheduler', 'Color Scheme', 'By Run Order'),
        done: () => src('discreteSources', '/Scheduler')?.options.colorScheme === 'id',
      },
      {
        title: 'Help for any list',
        say: `<p>Not sure what a list accepts? Click the three dots beside <b>Discrete Fields</b>, then <b>Help</b>. Other tabs have a <b>?</b> button for it.</p>`,
        do: () => [click(axis(D)), wait(400), choice('Help')],
        done: () => !!win('help'),
        after: 'It lists every type and the kind of data each one needs. You can close it now.',
      },
    ],
  },
  {
    id: 'table',
    title: 'Table',
    about: 'Every change, line by line',
    scene: {logs: ['match'], open: ['NT', 'NT/Superstructure', 'NT/Flywheel'], tabs: [['Table', []], ['LineGraph', {leftSources: [line('NT:/Flywheel/Velocity', '#2b66a2')]}]], time: 40},
    steps: [
      {
        title: 'Add columns',
        say: `<p>A <b>table</b> writes one row for each change. Drag <b>Superstructure / State</b> onto the big empty area, then <b>Flywheel / AtSpeed</b>.</p>`,
        do: () => [drag(field('NT/Superstructure/State'), hub('.data-table-container')), drag(field('NT/Flywheel/AtSpeed'), hub('.data-table-container'))],
        done: () => typeIs('Table') && ['/Superstructure/State', '/Flywheel/AtSpeed'].every((k) => current().includes(NT + k)),
        why: 'A graph shows the shape. A table shows the exact order, such as "it started to shoot 0.1 s before the wheel was ready".',
      },
      {
        title: 'Select a row',
        say: `<p>Click a row to select its time. All other tabs move there too. Hovering over a row previews it in pop-out windows.</p>`,
        do: () => [run0(), click(hub('.data-table tr', {nth: 6}))],
        done: () => time() !== null && rowFrom !== null && time() !== rowFrom,
        before: () => (rowFrom = time()),
      },
      {
        title: 'Jump to a time',
        say: `<p>In the box at the top left, type <code>97</code> and press ${kbd('Enter')}, or click the arrow. The table scrolls there.</p>`,
        do: () => [type(hub('.data-table-jump-input'), '97'), click(hub('.data-table-jump-button')), wait(500)],
        done: () => $('.data-table-jump-input')?.value.includes('97') && visibleTimes().some((t) => Math.abs(t - 97) < 6),
      },
      {
        title: 'Remove a column',
        say: `<p>Click the <b>X</b> beside <b>AtSpeed</b>. You can also drag column titles to change their order.</p>`,
        do: () => [click(hub('.data-table-key-delete', {nth: 1}))],
        done: () => typeIs('Table') && current().length === 1,
      },
    ],
  },
  {
    id: 'console',
    title: 'Console',
    about: 'Read printed messages, find errors, save the text',
    scene: {logs: ['match'], tabs: [['Console', null], ['LineGraph', {leftSources: [line('NT:/Power/BatteryVoltage', '#e5b31b')]}]]},
    steps: [
      {
        title: 'Show the messages',
        say: `<p>Everything the robot code printed is in the field called <b>messages</b>. Drag it onto the empty area.</p><p>Driver Station logs call it <code>DS:/Dscomm/Console</code>. AdvantageKit calls it <code>/RealOutputs/Console</code>.</p>`,
        do: () => [drag(field('messages'), hub('.console-table-container, .console-table', {fy: 0.4}))],
        done: () => typeIs('Console') && current() === 'messages',
      },
      {
        title: 'Colour the problems',
        say: `<p>Click the <b>palette</b> icon at the top right. Lines with "warning" or "error" get a colour.</p>`,
        do: () => [click(hub('.highlight-button'))],
        done: () => !!$('.highlight-button')?.classList.contains('active'),
      },
      {
        title: 'Find the errors',
        say: `<p>Click the <b>Filter</b> box (or press ${kbd('Ctrl+F')}) and type <code>error</code>.</p>`,
        do: () => [type(hub('input.filter'), 'error', {enter: false})],
        done: () => $('input.filter')?.value.toLowerCase() === 'error',
      },
      {
        title: 'Hide the noise',
        say: `<p>Put a <code>!</code> in front to hide lines instead. Type <code>!vision</code> to drop every line about vision.</p>`,
        do: () => [type(hub('input.filter'), '!vision', {enter: false})],
        done: () => /^!vision$/i.test($('input.filter')?.value ?? ''),
      },
      {
        title: 'Go from a message to the graph',
        say: `<p>Clear the filter, type <code>97</code> in the time box and press ${kbd('Enter')}. Click the brownout message, then open the <b>Line Graph</b> tab.</p>`,
        do: () => [type(hub('input.filter'), 'brown', {enter: false}), wait(400), click(hub('.console-table tr', {text: /brown/i})), click(tab('Line Graph'))],
        done: () => typeIs('LineGraph') && near(97.3, 3),
        after: 'The message and the voltage dip are the same moment.',
      },
      {
        title: 'Save the text',
        say: `<p>Go back to the <b>Console</b> tab and click the <b>save</b> icon. Save the file. You can send it to a teammate or paste it into a bug report.</p>`,
        do: () => [click(tab('Console')), click(hub('.export-button')), wait(600), click(button('ok')), wait(500)],
        done: () => [...app.disk.files.keys()].some((f) => /\.txt$/i.test(f)),
      },
    ],
  },
  {
    id: 'statistics',
    title: 'Statistics',
    about: 'Averages, histograms, and how far off your control is',
    scene: {logs: ['match'], open: ['NT', 'NT/Robot', 'NT/Flywheel'], tabs: [['Statistics', {sources: [], timeRange: 'visible', rangeMin: 0, rangeMax: 100, stepSize: 1}]]},
    steps: [
      {
        title: 'One number does not tell the story',
        say: `<p>Robot code should finish each loop within 20 ms. Is ours fast enough? Drag <b>Robot / LoopTimeMs</b> into <b>Measurements</b>.</p>`,
        do: () => [drag(field('NT/Robot/LoopTimeMs'), list('stats-sources'))],
        done: () => has(on('Statistics').sources, '/Robot/LoopTimeMs'),
        after: 'The bars are a histogram: how often each value happened. The table below has the averages.',
      },
      {
        title: 'Only count the match',
        say: `<p>Waiting in the queue does not matter. Set <b>Time Range</b> to <b>Enabled</b>.</p>`,
        do: () => [choose(hub('.time-range'), 'Enabled')],
        done: () => on('Statistics').timeRange === 'enabled',
      },
      {
        title: 'Zoom in on the bars',
        say: `<p>Set the <b>Data Range</b> from <b>0</b> to <b>40</b>, and <b>Step Size</b> to <b>0.5</b>. Smaller steps show more detail.</p>`,
        do: () => [type(hub('.range-max'), '40'), type(hub('.step-size'), '0.5')],
        done: () => on('Statistics').rangeMax === 40 && on('Statistics').stepSize === 0.5,
      },
      {
        title: 'Count each loop once',
        say: `<p>By default, values are weighted by how long they lasted. For loop time, every loop should count the same. Click the icon, choose <b>Sampling</b>, then <b>Per-Sample</b>.</p>`,
        do: () => style('stats-sources', 'LoopTimeMs', 'Sampling', 'Per-Sample'),
        done: () => on('Statistics').sources?.[0]?.options.sampling === 'samples',
        why: 'Use Time-Weighted for things you measure, such as voltage. Use Per-Sample for things that happen once each, such as loops or packets.',
      },
      {
        title: 'Read the table',
        say: `<p>Scroll down to <b>Percentiles</b>. The <b>99th percentile</b> means: 99 of every 100 loops were at least this fast. The <b>Max</b> is the single worst one.</p>
          <p><b>Median</b> is the middle value. <b>Standard deviation</b> says how spread out the values are.</p>`,
        do: () => [wheel0()],
      },
      {
        title: 'How far off was the flywheel?',
        say: `<p>Compare two fields. Clear the list with the bin icon, then drag <b>Flywheel / Setpoint</b> in. Click its icon and choose <b>Reference</b>.</p>`,
        do: () => [click(hub('.stats-sources .clear')), wait(300), choice('Clear All'), drag(field('NT/Flywheel/Setpoint'), list('stats-sources')), ...style('stats-sources', 'Setpoint', 'Reference')],
        done: () => on('Statistics').sources?.[0]?.type === 'reference',
      },
      {
        title: 'Hang the real speed under it',
        say: `<p>Drag <b>Flywheel / Velocity</b> onto <b>Setpoint</b> itself, so that it goes underneath. It becomes <b>Relative Error</b>: speed minus target.</p>`,
        do: () => [drag(field('NT/Flywheel/Velocity'), source('stats-sources', 'Setpoint')), wait(400)],
        done: () => on('Statistics').sources?.some((s) => s.type === 'relativeError' || s.type === 'absoluteError'),
      },
      {
        title: 'Ignore the sign',
        say: `<p>Too fast and too slow can cancel out in an average. Change Velocity to <b>Absolute Error</b>, which counts both as "wrong by this much".</p>`,
        do: () => style('stats-sources', 'Velocity', 'Absolute Error'),
        done: () => on('Statistics').sources?.some((s) => s.type === 'absoluteError'),
      },
      {
        title: 'Check yourself',
        say: '<p>The median loop time is 12 ms, but the 99th percentile is 30 ms. What does that tell you?</p>',
        quiz: {options: ['The code is always slow', 'It is usually fine, but now and then a loop runs late', 'The log is broken'], right: 1, because: 'A good median with a bad 99th percentile means rare spikes. Find what happens at those moments.', hint: 'Half of all loops took 12 ms or less.'},
      },
    ],
  },
];

let rowFrom = null;
const current = () => hubWin().tabs.saveState().tabs[hubWin().tabs.saveState().selected].controller ?? [];
const run0 = () => wait(50);
const wheel0 = () => point(hub('.stats-table-container, .stats-values-container, .stats-histogram-container', {fy: 0.6}), 1200);
const visibleTimes = () => [...hubWin().document.querySelectorAll('.data-table td:first-child')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => parseFloat(e.textContent.replace('+', '')));
