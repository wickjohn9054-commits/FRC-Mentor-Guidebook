// The click-by-click walkthrough. Every step names what to press, how to tell it worked, and where the 3D camera looks.
// `do` is what "Show me" performs. The test in check.mjs runs the same list and then asks `done`.
import {LATEST} from './data.js';
import {MODS, MOD_NAME, SWERVE} from './sim.js';

const click = (t) => ['click', t],
  type = (t, v) => ['type', t, String(v)],
  pick = (t, v) => ['pick', t, v],
  slide = (t, v) => ['slide', t, v],
  wait = (s) => ['wait', s],
  enable = ['click', 'ds-enable'],
  disable = ['click', 'ds-disable'];
const S = (say, act, done, view, more = {}) => ({say, do: act || [], done, view, ...more});

// Starting points, so any chapter can be opened first
const SET = {
  fresh() {},
  online(T) {
    T.s.target = 'robot.local';
    T.w.net = {target: 'robot.local', link: true};
    T.startServer('temp');
  },
  fixed(T) {
    SET.online(T);
    const w = T.w,
      r = w.get('elevR');
    r.id = 21;
    r.name = 'Elevator Right';
    w.get('fly').name = 'Flywheel';
    for (const d of w.devices) d.fw = LATEST;
  },
};
const open = (T, key, more) => T.showDevice(T.w.get(key), more);
const f = (T, k) => T.w.get(k);
const near = (a, b, e) => Math.abs(a - b) <= e;

export const CHAPTERS = [
  {
    id: 'connect',
    name: 'Connect to the robot',
    goal: 'Reach the robot and start the diagnostics that Tuner talks to.',
    set: SET.fresh,
    steps: [
      S('This is Phoenix Tuner X, the app for every CTRE part. Join the robot’s Wi-Fi first. Then type the robot address into the box at the bottom left. A Systemcore answers at <b>robot.local</b>.', [type('ip', 'robot.local')], (T) => T.w.net.link, 'shop', {why: 'This is a practice copy, drawn from CTRE’s documentation for Tuner X 2027. The robot is simulated, so nothing you press can break a real one.'}),
      S('The green dot means the laptop can reach the robot. The red dot means no program with Phoenix 6 is running there yet. Press <b>RUN TEMPORARY DIAGNOSTICS</b>.', [click('run-temp'), wait(1.4)], (T) => T.w.online, 'robot', {why: 'A robot program that uses Phoenix 6 starts diagnostics by itself. The temporary server is for a robot with no code.'}),
      S('Connected. The line under the title is green, the server version shows at the bottom, and the devices are listed. In 3D, the motor lights went from alternating orange to blinking together.', [], null, 'devices'),
      S('The box also takes a team number or a plain IP. The arrow beside it holds two presets. Open it and pick <b>Systemcore</b>.', [pick('ip-menu', 'robot.local')], (T) => T.events.connect, 'devices', {why: 'Over USB, or with no radio, robot.local still works. localhost is for simulation.'}),
      S('Try a wrong team number, <b>1234</b>. The line turns red and Tuner tells you the ping failed.', [type('ip', '1234')], (T) => !T.w.net.link, 'devices'),
      S('Now type our real team number, <b>9609</b>. Tuner turns it into 10.96.9.2 for you.', [type('ip', '9609')], (T) => T.w.net.link && T.w.net.target === '10.96.9.2', 'devices'),
      S('The <b>CANivore USB</b> switch is for a CANivore plugged straight into this laptop, with no robot controller. Flip it on, then off again.', [click('usb'), click('usb')], (T) => T.events.usb && !T.s.usb, 'devices'),
      S('The three-line button folds the menu away to give you more room. Press it twice.', [click('nav-menu'), click('nav-menu')], (T) => T.events.menu && T.s.open, 'devices'),
    ],
  },
  {
    id: 'devices',
    name: 'The device list',
    goal: 'Read the cards, fix a clash of IDs, and update old firmware.',
    set: SET.online,
    steps: [
      S('Each card is one device on the CAN bus: firmware, ID, name, status, bus name and license. <b>Green</b> is up to date, <b>yellow</b> has an update, <b>purple</b> is an unknown version, <b>red</b> shares its ID with another device.', [], null, 'devices'),
      S('Which real part is this? Press the <b>light bulb</b> on Front Left Drive and watch the robot. That motor’s lights flash fast.', [click('blink-dFL'), wait(1)], (T) => T.events['blink:dFL'], 'devices'),
      S('Two elevator motors are red. Both use <b>ID 20</b>, so code cannot tell them apart. Open the one called <b>Talon FX (Device ID 20)</b>.', [click('card-elevR')], (T) => T.s.dev === f(T, 'elevR'), 'gearbox'),
      S('Type a free number, <b>21</b>, in the ID box and press <b>Set</b>.', [type('id-box', 21), click('id-set')], (T) => f(T, 'elevR').id === 21, 'gearbox', {why: 'IDs run from 0 to 62. Two devices of the same kind on one bus must never share one.'}),
      S('Give it a real name too. Type <b>Elevator Right</b> and press <b>Set</b>. The name is stored inside the motor.', [type('name-box', 'Elevator Right'), click('name-set')], (T) => f(T, 'elevR').name === 'Elevator Right', 'gearbox'),
      S('Go back to the list with the <b>arrow</b> at the top left. Both elevator cards are green now.', [click('back')], (T) => T.s.page === 'devices', 'devices'),
      S('One yellow Talon FX is still called Talon FX (Device ID 0). Tick its box, then press the <b>double tick</b> at the top. It selects every device of the same model.', [click('sel-fly'), click('dev-same')], (T) => T.s.sel.size >= 11, 'bench'),
      S('An <b>up arrow</b> appeared. Press it to update all of them together.', [click('dev-up')], (T) => T.events['upgrade-open'], 'devices'),
      S('Leave the year on 2027 and press <b>Update to latest</b>. Tuner does them one at a time.', [click('up-go'), wait(18)], (T) => T.events['upgrade-done'], 'devices', {why: 'Never cut the power during an update. Pressing X stops after the device that is updating now.'}),
      S('All done. Close the window with the <b>X</b>.', [click('up-x')], (T) => T.events['upgrade-x'] && !T.dialog, 'devices'),
      S('The four-square button swaps cards for a <b>table</b>, which is quicker on a big robot. Press it.', [click('dev-grid')], (T) => T.s.grid, 'devices'),
      S('Click the <b>ID</b> heading to sort by it. Click again to reverse.', [click('col-ID')], (T) => T.events.colsort === 'ID', 'devices'),
      S('Go back to cards, then press <b>sort</b> and <b>refresh</b> to see what they do.', [click('dev-grid'), click('dev-sort'), click('dev-refresh')], (T) => !T.s.grid && T.events.sort && T.events.refresh, 'devices'),
    ],
  },
  {
    id: 'details',
    name: 'One device: Info',
    goal: 'Know every item on the Info tab.',
    set: SET.fixed,
    steps: [
      S('Click the <b>Flywheel</b> card. It drives the test wheel on the bench.', [click('card-fly')], (T) => T.s.dev === f(T, 'fly'), 'bench'),
      S('Top left is the name, model, firmware and CAN bus. The badges show its license and that it supports CAN FD. The square code holds the same facts for a phone to scan.', [], null, 'bench'),
      S('Press <b>Blink</b>. It is the same as the light bulb.', [click('blink'), wait(1)], (T) => T.events['blink:fly'], 'flywheel'),
      S('Open the year list and choose <b>2026</b>. You can go back to an older firmware if your code needs it.', [pick('fw-year', 2026)], (T) => T.s.fw.year === 2026, 'bench'),
      S('Pick the file <b>TalonFX-v26.4.0.0.crf</b> and press <b>Update Firmware</b>.', [pick('fw-crf', '26.4.0.0'), click('fw-go'), wait(2.2)], (T) => f(T, 'fly').fw === '26.4.0.0' && !T.s.fw.busy, 'flywheel', {why: 'During the update one light alternates green and orange. That is the bootloader.'}),
      S('Firmware should match the year of your code. Put it back: year <b>2027</b>, the 27.0.0.0 file, then <b>Update Firmware</b>.', [pick('fw-year', 2027), pick('fw-crf', LATEST), click('fw-go'), wait(2.2)], (T) => f(T, 'fly').fw === LATEST && !T.s.fw.busy, 'flywheel'),
      S('At the bottom are the bootloader version, hardware revision, build date and serial number. Support asks for these. <b>User’s Guide</b> and <b>Product Page</b> open in your browser.', [click('guide')], (T) => T.events.guide || T.events.product, 'bench'),
    ],
  },
  {
    id: 'selftest',
    name: 'Self Test',
    goal: 'Ask a device what is wrong with it.',
    set(T) {
      SET.fixed(T);
      open(T, 'fly');
      f(T, 'fly').sticky = {SupplyCurrLimit: true, BootDuringEnable: true};
    },
    steps: [
      S('<b>Self Test</b> is the first place to look when something will not move. It is a snapshot: press <b>Refresh</b> to take a new one.', [click('st-refresh')], (T) => T.events['st-refresh'], 'flywheel'),
      S('<b>Invert State</b> tells you which way positive turns the shaft. The drawing turns with the real one. <b>Led State</b> explains the blinking lights in words, so you never need to look up a chart.', [], null, 'flywheel'),
      S('Enable the robot in the Driver Station below the 3D view, then press <b>Refresh</b>. The device still says disabled, because no code or Tuner request is driving it.', [enable, click('st-refresh')], (T) => T.w.ds.enabled && T.events['st-refresh'], 'flywheel'),
      S('Scroll down to <b>Faults</b>. Live faults are happening now. Sticky faults happened at some time and stay until cleared. Press <b>Clear Faults</b>.', [click('st-clear')], (T) => T.events['st-clear'], 'flywheel', {scroll: 'st-faults'}),
      S('Asking for help online? Press <b>Copy Self Test</b> and paste it in your post. <b>Share to Support</b> sends the same thing to CTRE.', [click('st-copy')], (T) => T.events['st-copy'] || T.events['st-share'], 'flywheel'),
      S('Disable the robot again. Make it a habit before anyone reaches in.', [disable], (T) => !T.w.ds.enabled, 'flywheel'),
    ],
  },
  {
    id: 'control',
    name: 'Control: make a motor turn',
    goal: 'Drive a motor from Tuner with no robot code.',
    set(T) {
      SET.fixed(T);
      open(T, 'fly');
    },
    steps: [
      S('Open the <b>Control</b> tab.', [click('tab-control')], (T) => T.s.left === 'control', 'bench'),
      S('Two switches must both be on: the red button here, and <b>Enable</b> in the Driver Station. This is what FRC LOCKED means. Press the red <b>DISABLED</b> button.', [click('enable')], (T) => f(T, 'fly').on, 'bench'),
      S('Now press <b>Enable</b> in the Driver Station. The lights turn solid orange: enabled, but told to do nothing.', [enable], (T) => T.w.ds.enabled, 'flywheel'),
      S('Choose the control mode <b>DutyCycleOut</b>.', [pick('mode', 'DutyCycleOut')], (T) => f(T, 'fly').req.mode === 'DutyCycleOut', 'flywheel'),
      S('Drag the <b>Output</b> slider slowly to about 0.3. The wheel spins and the lights blink green. A higher duty cycle blinks faster.', [slide('slider', 0.3), wait(1.6)], (T) => f(T, 'fly').mvel > 12, 'flywheel', {why: 'Duty cycle is a share of battery voltage, from −1 to 1.'}),
      S('Drag it below zero. The wheel slows, stops, and turns the other way. The lights blink red.', [slide('slider', -0.3), wait(3)], (T) => f(T, 'fly').mvel < -8, 'flywheel'),
      S('Presets save a value for one click. Type <b>0.5</b> in Preset 1 and press its <b>Set</b>.', [type('pre1', 0.5), click('pre1-set'), wait(1.5)], (T) => f(T, 'fly').req.val === 0.5 && T.events.preset, 'flywheel'),
      S('Min and Max limit the slider, so nobody can drag it to full by mistake. Set <b>Max</b> to 0.6 and press Set.', [type('max', 0.6), click('max-set')], (T) => f(T, 'fly').ui?.max.DutyCycleOut === 0.6, 'flywheel'),
      S('Open <b>General Params</b>. These switches go with every request.', [click('general')], (T) => f(T, 'fly').ui?.gen, 'flywheel'),
      S('Switch on <b>LimitForwardMotion</b>. It acts as if a limit switch is pressed: forward stops at once, and the lights show the limit pattern.', [click('tog-LimitForwardMotion'), wait(1)], (T) => f(T, 'fly').req.tog.LimitForwardMotion, 'flywheel'),
      S('Switch it off again, then choose <b>VoltageOut</b> and slide to about 6 V. Unlike duty cycle, it holds the same volts as the battery sags.', [click('tog-LimitForwardMotion'), pick('mode', 'VoltageOut'), slide('slider', 6), wait(1.2)], (T) => f(T, 'fly').req.mode === 'VoltageOut' && f(T, 'fly').mvel > 20, 'flywheel'),
      S('Try <b>TorqueCurrentFOC</b> at 20 A. Nothing turns, and the lights alternate red and green. That mode needs a Phoenix Pro license, which this motor does not have.', [pick('mode', 'TorqueCurrentFOC'), slide('slider', 20), wait(0.6)], (T) => f(T, 'fly').unlic, 'flywheel'),
      S('<b>NeutralOut</b> lets go of the motor. Choose it and watch the wheel coast.', [pick('mode', 'NeutralOut')], (T) => f(T, 'fly').req.mode === 'NeutralOut', 'flywheel'),
      S('<b>StaticBrake</b> shorts the motor wires. The wheel stops much sooner.', [pick('mode', 'StaticBrake'), wait(1.5)], (T) => f(T, 'fly').req.mode === 'StaticBrake', 'flywheel'),
      S('Finished. Press <b>ENABLED</b> to turn Tuner’s control off, then disable the robot.', [click('enable'), disable], (T) => !f(T, 'fly').on && !T.w.ds.enabled, 'bench'),
    ],
  },
  {
    id: 'plot',
    name: 'The live plot',
    goal: 'Put real numbers on a graph and read them.',
    set(T) {
      SET.fixed(T);
      const d = f(T, 'fly');
      open(T, 'fly', {left: 'signals', right: 'plot', low: 'signals'});
      d.control('DutyCycleOut', 0);
    },
    steps: [
      S('Type <b>velocity</b> in the signal search box.', [type('sig-q', 'velocity')], (T) => /vel/i.test(T.s.sig.q), 'bench'),
      S('Tick <b>Velocity</b>. A line starts on the plot, with its own axis on the left.', [click('sig-Velocity')], (T) => T.plot.has(f(T, 'fly'), 'Velocity'), 'bench'),
      S('Clear the search, then also tick <b>StatorCurrent</b> and <b>SupplyVoltage</b>.', [type('sig-q', ''), click('sig-StatorCurrent'), click('sig-SupplyVoltage')], (T) => ['StatorCurrent', 'SupplyVoltage'].every((k) => T.plot.has(f(T, 'fly'), k)), 'bench'),
      S('Now make something happen. Open <b>Control</b>, press the red button, enable the robot, and slide the output to 0.8.', [click('tab-control'), click('enable'), enable, slide('slider', 0.8), wait(2.5)], (T) => f(T, 'fly').mvel > 55, 'flywheel', {why: 'Velocity climbs in a curve. Current jumps first, then falls as the wheel gets up to speed. The battery voltage dips with it.'}),
      S('Press <b>Pause</b>. Points are not collected while it is paused. Move the mouse over the plot to read exact values.', [click('play')], (T) => !T.plot.play, 'flywheel', {hover: 'plot'}),
      S('<b>Scroll</b> over the plot to stretch time. <b>Drag</b> to pan. Hold <b>Shift</b> and scroll to stretch the vertical axes. Hold <b>Ctrl</b> and drag to move them.', [['zoom', 'plot']], (T) => !near(T.plot.span, 12, 0.5) || !T.plot.track, 'flywheel', {why: 'Drag with the right mouse button to draw a box and zoom to it.'}),
      S('Press <b>Reset Zoom</b>. It keeps the points and goes back to the normal view.', [click('zoom')], (T) => T.events.zoom, 'flywheel'),
      S('Press <b>Play</b>. <b>Horizontal Tracking</b> keeps the newest point in view. Panning turns it off, and the tick box turns it back on.', [click('play')], (T) => T.plot.play && T.plot.track, 'flywheel'),
      S('Below, click <b>Velocity</b> in Enabled Signals and open <b>Statistics</b>: count, minimum, average, maximum and spread for what is on screen.', [click('es-Velocity'), click('es-stat')], (T) => T.s.es === 'stat', 'flywheel'),
      S('Back in <b>Options</b>, set Y-Axis Max to <b>100</b> and give the line a <b>Triangle</b> marker.', [click('es-opt'), type('ymax', 100), pick('marker', 'Triangle')], (T) => T.events.axis && T.events.marker === 'Triangle', 'flywheel'),
      S('Signals in one group share an axis, which is how you compare a target with a real value. Press <b>+</b> to make a group, then choose it for Velocity. You can also drag a signal onto the group.', [click('grp-add'), pick('group', 1)], (T) => T.plot.items.some((s) => s.group != null), 'flywheel'),
      S('The <b>eye</b> hides a line without losing its data. The <b>✕</b> removes it. Hide SupplyVoltage, then remove it.', [click('eye-SupplyVoltage'), click('rm-SupplyVoltage')], (T) => T.events.rm, 'flywheel'),
      S('The three dots beside a signal, or a right-click, open <b>Configure Update Frequency</b>. Open <b>Signals</b> and set Velocity to 100 Hz.', [click('tab-signals'), click('freq-Velocity'), type('freq-box', 100), click('freq-set')], (T) => T.events.freq === 100, 'flywheel', {why: 'More hertz gives a finer plot and a busier CAN bus.'}),
      S('<b>Export</b> saves the visible signals as a CSV file for a spreadsheet. <b>Clear Plot</b> throws the points away. Press Export.', [click('export')], (T) => T.events.export, 'flywheel'),
      S('Disable the robot.', [disable], (T) => !T.w.ds.enabled, 'bench'),
    ],
  },
  {
    id: 'configs',
    name: 'Configs',
    goal: 'Change settings, write them to the device, and undo them.',
    set(T) {
      SET.fixed(T);
      open(T, 'fly', {right: 'plot'});
    },
    steps: [
      S('The <b>wrench</b> panel holds every setting of the device. The list on the left is groups. The blue bar says what the open group is for.', [click('low-configs')], (T) => T.events.low === 'configs', 'bench'),
      S('In <b>Motor Output</b>, change Neutral Mode to <b>Brake</b>. An orange dot marks any value that is not the default.', [click('cg-Motor Output'), pick('f-NeutralMode', 'Brake')], (T) => T.s.cfg.draft['Motor Output']?.NeutralMode === 'Brake', 'bench'),
      S('Nothing has reached the motor yet. Press the <b>apply</b> button, the hand with an arrow above the list.', [click('cfg-apply')], (T) => f(T, 'fly').cfg['Motor Output'].NeutralMode === 'Brake', 'bench', {why: 'Settings survive a power cut. But robot code that applies its own configs at start will overwrite them.'}),
      S('Prove it. Open <b>Control</b>, enable, choose <b>DutyCycleOut</b>, run at 0.5, then slide back to 0. The wheel stops quickly now instead of coasting.', [click('tab-control'), click('enable'), enable, pick('mode', 'DutyCycleOut'), slide('slider', 0.5), wait(2), slide('slider', 0), wait(1.5)], (T) => T.events.slider && T.w.ds.enabled && f(T, 'fly').req.val === 0 && f(T, 'fly').mvel < 40, 'flywheel'),
      S('Type <b>stator</b> in the config search. It finds the setting whichever group it is in.', [type('cfg-q', 'stator')], (T) => /stator/.test(T.s.cfg.q), 'bench'),
      S('Set Stator Current Limit to <b>40</b> and apply. A lower limit means less torque, so the wheel takes longer to speed up.', [type('f-StatorCurrentLimit', 40), click('cfg-apply')], (T) => f(T, 'fly').cfg['Current Limits'].StatorCurrentLimit === 40, 'bench', {why: 'Stator limits protect grip and the motor. Supply limits protect the battery and breakers.'}),
      S('The three dots hold more. Choose <b>Save to file</b> to keep a backup.', [pick('cfg-more', 'save')], (T) => T.events.more === 'save', 'bench'),
      S('Choose <b>Factory default</b>. Everything goes back, in one press.', [pick('cfg-more', 'factory')], (T) => f(T, 'fly').cfg['Current Limits'].StatorCurrentLimit === 120, 'bench'),
      S('Choose <b>Load from file</b>, then apply. Your saved settings are back.', [pick('cfg-more', 'load'), click('cfg-apply')], (T) => f(T, 'fly').cfg['Current Limits'].StatorCurrentLimit === 40, 'bench'),
      S('The round arrows read the settings back from the device and drop any change you did not apply. Press it, then clear the search and disable.', [click('cfg-refresh'), type('cfg-q', ''), disable], (T) => T.events['cfg-refresh'] && !T.w.ds.enabled, 'bench'),
    ],
  },
  {
    id: 'flywheel',
    name: 'Tune a flywheel',
    goal: 'Use Configs, Control and Plot together to hold 50 turns per second.',
    set(T) {
      SET.fixed(T);
      const d = f(T, 'fly');
      open(T, 'fly', {left: 'control', right: 'plot'});
      T.s.cfg.group = 'Slot 0';
      T.plot.groups = [{id: 1, name: 'Speed'}];
      T.plot.add(d, 'ClosedLoopReference', 'rps').group = 1;
      T.plot.add(d, 'Velocity', 'rps').group = 1;
      T.plot.minutes = 10;
      d.control('VelocityVoltage', 0);
      T.draw();
    },
    steps: [
      S('A shooter needs the same speed for every shot. The plot shows the target (ClosedLoopReference) and the real Velocity on one axis. All gains are 0. Turn on the red button and enable the robot.', [click('enable'), enable], (T) => f(T, 'fly').active, 'flywheel'),
      S('Set Preset 1 to <b>50</b> and press Set. Nothing turns: with no gains, the controller has no way to push.', [type('pre1', 50), click('pre1-set'), wait(1.5)], (T) => f(T, 'fly').req.val === 50, 'flywheel'),
      S('Start with <b>kV</b>, the volts for each turn per second. A Kraken X60 needs about <b>0.12</b>. Type it in Slot 0 and apply.', [click('cg-Slot 0'), type('f-kV', 0.12), click('cfg-apply'), wait(4)], (T) => f(T, 'fly').cfg['Slot 0'].kV === 0.12 && f(T, 'fly').mvel > 40, 'flywheel'),
      S('Close, but the real line sits below the target. Friction takes a fixed bite. Add <b>kS</b> of <b>0.29</b> and apply.', [type('f-kS', 0.29), click('cfg-apply'), wait(3)], (T) => near(f(T, 'fly').cfg['Slot 0'].kS, 0.29, 0.08) && f(T, 'fly').mvel > 46.5, 'flywheel', {why: 'On a real robot, find kS by raising it until the wheel is about to creep, then back off slightly.'}),
      S('Still a little low at speed, so raise <b>kV</b> to <b>0.126</b> and apply. Now the lines meet with no help from feedback.', [type('f-kV', 0.126), click('cfg-apply'), wait(4)], (T) => near(f(T, 'fly').mvel, 50, 1), 'flywheel'),
      S('Feed it a ball: press <b>Shoot a ball</b> under the 3D view. The speed drops and creeps back slowly, because feedforward does not react to surprises.', [click('h-shot'), wait(1.5)], (T) => T.w.shots > (T.shots0 ?? 0), 'flywheel', {hands: 'fly'}),
      S('That is the job of <b>kP</b>. Set it to <b>0.5</b>, apply, and shoot again. It recovers much faster.', [type('f-kP', 0.5), click('cfg-apply'), click('h-shot'), wait(1.5)], (T) => f(T, 'fly').cfg['Slot 0'].kP >= 0.3 && T.w.shots > (T.shots0 ?? 0), 'flywheel', {hands: 'fly'}),
      S('Press your hand on the wheel with <b>Drag on the wheel</b>. kP pushes back with more current, and the speed dips only a little.', [click('h-drag'), wait(2)], (T) => T.w.fly.drag > 0, 'flywheel', {hands: 'fly'}),
      S('Too much kP is bad too. Real sensors have noise and delay, so a very high value makes the wheel buzz. Raise it until you hear that, then go back to about half. Take the hand off.', [click('h-drag')], (T) => T.w.fly.drag === 0, 'flywheel', {hands: 'fly'}),
      S('Write the numbers down: kS 0.29, kV 0.126, kP 0.5. They go into <b>Slot0Configs</b> in your robot code. Disable when you are done.', [disable], (T) => !T.w.ds.enabled, 'bench'),
    ],
  },
  {
    id: 'multi',
    name: 'Signal & Control: many devices',
    goal: 'Run and plot several motors on one screen.',
    set: SET.fixed,
    steps: [
      S('Open <b>Signal &amp; Control</b> in the menu. It is the same three tools, for more than one device.', [click('nav-signal')], (T) => T.s.page === 'signal', 'devices'),
      S('Press <b>Add</b> on Front Left Drive and Front Left Steer.', [click('add-dFL'), click('add-sFL')], (T) => ['dFL', 'sFL'].every((k) => T.s.multi.added.includes(f(T, k))), 'module'),
      S('Open the <b>Control</b> tab. Each motor has its own panel, but one red button arms them all. Press it, and enable the robot.', [click('mt-control'), click('enable-all'), enable], (T) => f(T, 'dFL').active && f(T, 'sFL').active, 'module'),
      S('Set <b>Front Left Steer</b> to <b>DutyCycleOut</b> and slide its output to about 0.06. The whole module turns in 3D.', [pick('sFL-mode', 'DutyCycleOut'), slide('sFL-slider', 0.06), wait(1.5)], (T) => Math.abs(f(T, 'sFL').mvel) > 1, 'module'),
      S('Do the same for <b>Front Left Drive</b>, at about 0.15. The wheel rolls while the module turns.', [pick('dFL-mode', 'DutyCycleOut'), slide('dFL-slider', 0.15), wait(1.2)], (T) => Math.abs(f(T, 'dFL').mvel) > 5, 'module'),
      S('Open <b>Signals</b>, pick a device from the list, and tick its <b>Velocity</b>. Do it for both.', [click('mt-signals'), click('m-sig-Velocity'), pick('sig-dev', 1), click('m-sig-Velocity'), wait(1)], (T) => T.plot.items.filter((s) => s.sig === 'Velocity').length >= 2, 'module'),
      S('Below, choose a device in the first column to edit its configs. Pick <b>Front Left Steer</b>.', [click('low-configs'), click('md-sFL')], (T) => T.events.md === 'sFL', 'module'),
      S('Disable the robot. Then <b>Remove</b> the devices in the Devices tab.', [disable, click('mt-devices'), click('del-dFL'), click('del-sFL')], (T) => !T.w.ds.enabled && !T.s.multi.added.length, 'devices'),
    ],
  },
  {
    id: 'sensors',
    name: 'CANcoder, CANrange, Pigeon 2',
    goal: 'Read the sensors and calibrate the gyro.',
    set: SET.fixed,
    steps: [
      S('The CANcoder reads the angle of a swerve module. Open the <b>Front Left</b> CANcoder and look at its self test.', [click('card-cFL')], (T) => T.s.dev === f(T, 'cFL'), 'module', {why: 'Bright green lights mean the magnet is at the right distance. Orange is weak and red is wrong.'}),
      S('Plot <b>AbsolutePosition</b>: open Signals, tick it, and open Plot.', [click('tab-signals'), click('sig-AbsolutePosition'), click('tab-plot')], (T) => T.plot.has(f(T, 'cFL'), 'AbsolutePosition') && T.s.right === 'plot', 'module'),
      S('Turn the module by hand: press <b>Turn the wheel</b> under the 3D view. The line follows, even with the robot disabled.', [click('h-turn'), wait(1.6)], (T) => T.events.turned, 'module', {hands: 'wheel'}),
      S('Go back and open the <b>CANrange</b>. It measures the distance to the elevator carriage.', [click('back'), click('card-range')], (T) => T.s.dev === f(T, 'range'), 'carriage'),
      S('Lift the carriage with the slider under the 3D view. IsDetected turns off above the <b>Proximity Threshold</b>, which is 0.4 m here.', [slide('h-lift', 20), wait(3)], (T) => T.w.elev.y > 14 && !f(T, 'range').detected, 'carriage', {hands: 'lift'}),
      S('Lower it again, let go, then go back and open the <b>Pigeon 2</b>.', [slide('h-lift', 0), wait(3), click('h-drop'), click('back'), click('card-pigeon')], (T) => T.s.dev === f(T, 'pigeon'), 'devices', {hands: 'lift'}),
      S('A gyro that is bolted on slightly crooked reads a lean that is not there. Open the <b>Calibration</b> tab. Pitch and Roll are not zero, though the robot is level.', [click('tab-cal')], (T) => T.s.right === 'cal', 'devices'),
      S('Keep the robot flat and still, and press <b>Begin Mount Calibration</b>. You have 8 seconds.', [click('cal-go')], (T) => f(T, 'pigeon').cal, 'robot', {hands: 'tilt'}),
      S('Tilt the robot to its right, past 20°, with the slider under the 3D view. The Pigeon flashes green.', [slide('h-tilt', 25), wait(0.6)], (T) => f(T, 'pigeon').cal?.state === 'ok', 'robot', {hands: 'tilt', why: 'Too slow? Lay it flat and press Begin again.'}),
      S('Set the robot down again. Pitch and Roll now read 0, and the offsets were saved in <b>Mount Pose</b>.', [slide('h-tilt', 0), wait(0.3)], (T) => f(T, 'pigeon').tilt < 1 && Math.abs(f(T, 'pigeon').roll) < 0.2, 'robot', {hands: 'tilt'}),
    ],
  },
  {
    id: 'candle',
    name: 'CANdle lights',
    goal: 'Preview an animation and copy the code for it.',
    set: SET.fixed,
    steps: [
      S('Open the <b>CANdle</b>, then its <b>Control</b> tab.', [click('card-candle'), click('tab-control')], (T) => T.s.dev === f(T, 'candle') && T.s.left === 'control', 'robot'),
      S('Press <b>DISABLED</b> to switch the lights on, and choose the <b>Larson</b> animation. The strip on the front rail runs it.', [click('enable'), pick('anim', 'Larson')], (T) => f(T, 'candle').on && f(T, 'candle').anim.type === 'Larson', 'candle'),
      S('Change the <b>speed</b> and <b>brightness</b>. Then try Rainbow, Fire or Twinkle.', [slide('speed', 0.8), slide('bright', 0.7), pick('anim', 'Rainbow')], (T) => T.events.speed && T.events.bright && T.events.anim, 'candle'),
      S('Press <b>Copy Java code</b>. Tuner writes the lines that make the same animation in your robot program.', [click('gen-code')], (T) => T.events.ledcode, 'candle'),
      S('If red shows as green on your strip, change <b>Strip Type</b> in Configs. It is the order of the colours in the LEDs.', [click('low-configs'), click('cg-LED Features')], (T) => T.events.cg === 'LED Features', 'candle'),
    ],
  },
  {
    id: 'canivore',
    name: 'CANivores',
    goal: 'Name the bus, check its health and its termination.',
    set: SET.fixed,
    steps: [
      S('A CANivore adds a CAN FD bus over USB. Open <b>CANivores</b> in the menu.', [click('nav-canivores')], (T) => T.s.page === 'canivores', 'devices'),
      S('The card shows the bus load and its supply voltage. Press the <b>bulb</b> to find the box on the robot.', [click('cv-blink'), wait(1)], (T) => T.events['cv-blink'], 'devices', {why: 'Keep bus load under about 90%. If it is higher, slow down signals you do not use.'}),
      S('Click the card to open its details.', [click('cv-card')], (T) => T.events['cv-open'], 'devices'),
      S('The <b>name</b> is what your code uses: <code>new CANBus("Drivetrain")</code>. If they do not match, the code finds nothing. Press <b>Set</b> to save it.', [click('cv-set')], (T) => T.events['cv-name'], 'devices'),
      S('<b>CAN Bus Termination</b> is the 120 Ω resistor at this end of the bus. Leave it on when the CANivore is at the end. Switch it off and on to see the warning.', [click('cv-term'), click('cv-term')], (T) => T.events['cv-term'] && T.w.canivores[0].term, 'devices', {why: 'A bus needs one 120 Ω resistor at each end and none in the middle. On this robot the other one is at the Pigeon.'}),
      S('Choose a file and press <b>Update CANivore</b>. It has firmware too.', [pick('cv-crf', LATEST), click('cv-fw')], (T) => T.events['cv-fw'], 'devices'),
      S('Close the window.', [click('cv-x')], (T) => !T.dialog, 'devices'),
    ],
  },
  {
    id: 'license',
    name: 'Licenses, history, profile',
    goal: 'Know what Phoenix Pro adds and how seats are used.',
    set: SET.fixed,
    steps: [
      S('Phoenix Pro unlocks FOC, fused CANcoders and time sync. Open <b>Profile</b>. You log in with your CTR Electronics account.', [click('nav-profile')], (T) => T.s.page === 'profile', 'devices'),
      S('A Season Pass is 100 seats for one team. Type <b>9609</b> and press <b>Assign Team</b>. In real life this cannot be undone.', [type('pf-team', 9609), click('pf-go')], (T) => T.s.license.team === 9609, 'devices'),
      S('Go to Devices and press the <b>LIC</b> badge on the Flywheel.', [click('nav-devices'), click('lic-fly')], (T) => T.events['lic-open'], 'bench'),
      S('Press <b>Activate a new license</b>, choose the Season Pass, then <b>Activate Selected License</b>.', [click('lic-new'), click('lic-pick'), click('lic-go')], (T) => f(T, 'fly').lic, 'bench', {why: 'A seat stays on that device for good. You need internet and the robot at the same time.'}),
      S('Close it. The badge says <b>PRO</b> now.', [click('lic-x')], (T) => !T.dialog, 'bench'),
      S('Many at once: tick Elevator Left and Elevator Right, then press the <b>clipboard</b> at the top.', [click('sel-elevL'), click('sel-elevR'), click('dev-lic')], (T) => T.events['batch-lic'], 'gearbox'),
      S('Tuner lists which devices are eligible. Choose the Season Pass and press <b>License devices</b>.', [pick('bl-pick', 's'), click('bl-go')], (T) => T.events['batch-licensed'] >= 2, 'gearbox'),
      S('For a swerve on one CANivore, license the <b>CANivore</b> instead. One seat covers the whole bus. Open CANivores, press LIC, and activate it.', [click('nav-canivores'), click('cv-lic'), click('lic-new'), click('lic-pick'), click('lic-go'), click('lic-x')], (T) => T.w.canivores[0].lic && !T.dialog, 'devices'),
      S('<b>Tuner History</b> remembers every device this computer has met, so you can license at home and transfer later. Open it and click the <b>Pigeon 2</b>.', [click('nav-history'), click('hist-pigeon')], (T) => T.events.hist === 'pigeon', 'devices'),
    ],
  },
  {
    id: 'swerve',
    name: 'Swerve project generator',
    goal: 'Turn a wired chassis into a driving robot project.',
    set: SET.fixed,
    steps: [
      S('Put the robot on blocks so the wheels hang free. Open <b>Mechanisms</b>. The Swerve tab is first.', [click('nav-mech')], (T) => T.s.page === 'mech' && T.mechTab === 'swerve', 'robot'),
      S('First set up the modules. Choose whether the motors sit along the <b>sides</b> or along the <b>front and back</b>. Then press <b>All wheels straight</b>.', [click('pl-side'), click('pl-straight'), wait(1.5)], (T) => T.events.placed && MODS.every((m) => T.w.swerve.aligned(m)), 'place', {hands: 'place', why: 'MK4n modules come in two mirrored versions, A and B, so the two front modules match like a left and a right hand. Pick a corner to turn one module or point one wheel.'}),
      S('The <b>Pre-Check</b> must be all green: 8 motors, 4 CANcoders, 1 Pigeon 2 and a 2027 server. Press its refresh button.', [click('sw-check')], (T) => T.events['sw-check'], 'robot'),
      S('Our wheels are 4 inches across, so type a radius of <b>2</b>. The module centres are <b>24.26</b> inches apart both ways.', [type('sw-radius', 2), type('sw-lr', SWERVE.track), type('sw-fb', SWERVE.track)], (T) => T.sw.o.radius === 2 && T.sw.o.lr === SWERVE.track && T.sw.o.fb === SWERVE.track, 'top', {why: 'Measure between the centres of the wheels, not the frame.'}),
      S('Our modules are SDS MK4n, so choose <b>SDS_MK4n</b> as the Module Type. Then choose the drive ratio <b>5.9028 (L2+)</b>. The steer ratio is filled in.', [pick('sw-type', 'SDS_MK4n'), pick('sw-ratio', SWERVE.drive)], (T) => T.sw.o.type === 'SDS_MK4n' && T.sw.o.drive === SWERVE.drive && T.sw.o.steer === SWERVE.steer, 'module', {why: 'Try the others for your own robot. If your module is not in Tuner’s list, choose Custom and type both ratios from the maker’s page.'}),
      S('Press <b>New Project</b>.', [click('sw-new')], (T) => T.sw.step === 'modules', 'top'),
      S('Now tell Tuner which device is where, starting with <b>Front Left</b>. Choose its encoder, turning motor and drive motor.', [pick('sw-enc', 'cFL'), pick('sw-steerm', 'sFL'), pick('sw-drivem', 'dFL')], (T) => T.sw.m.FL.enc === 'cFL' && T.sw.m.FL.steer === 'sFL' && T.sw.m.FL.drive === 'dFL', 'mFL'),
      S('Not sure it is the right one? Press the <b>bulb</b> beside the drive motor and watch the robot.', [click('sw-drivem-blink'), wait(1)], (T) => Object.keys(T.events).some((k) => k.startsWith('blink:')), 'mFL'),
      S('Press <b>Encoder Calibration</b>. This teaches Tuner which angle is straight ahead.', [click('sw-cal')], (T) => T.events['sw-cal'], 'mFL'),
      S('The wheel must be straight, as you set it at the start. Press <b>Wheel straight, bevel to centre</b> under the 3D view to make sure.', [click('h-straight'), wait(1.8)], (T) => T.w.swerve.aligned('FL'), 'mFL', {hands: 'align', why: 'The bevel gear is the big gear on one side of the wheel. It must face the centre line of the robot.'}),
      S('Now press <b>Calibrate</b>. The offset is saved, and Front Left leaves the Incomplete list.', [click('sc-go')], (T) => T.sw.m.FL.ok, 'mFL'),
      ...['FR', 'BL', 'BR'].map((m) =>
        S(`Do <b>${MOD_NAME[m]}</b> the same way: three devices, Encoder Calibration, straighten the wheel, Calibrate.`, [click('mod-' + m), pick('sw-enc', 'c' + m), pick('sw-steerm', 's' + m), pick('sw-drivem', 'd' + m), click('sw-cal'), click('h-straight'), wait(1.8), click('sc-go')], (T) => T.sw.m[m].ok, 'm' + m, {hands: 'align'}),
      ),
      S('Choose the <b>Pigeon 2</b> as the gyro, then press <b>Configuration Completed!</b>', [pick('sw-gyro', 'pigeon'), click('sw-done')], (T) => T.sw.step === 'verify', 'wheels', {why: 'This factory defaults the drivetrain devices, so save configs you need first.'}),
      S('The tests cannot be skipped. Enable the robot, then press <b>Incomplete</b> beside Verify Steer.', [enable, click('v-steer')], (T) => T.w.ds.enabled && T.events['v-open'] === 'steer', 'top', {why: 'The amber Robot Signal Light on the robot starts to blink. Solid means disabled. Blinking means enabled, so keep your hands clear.'}),
      S('Press <b>START</b> and watch from above. Which way do the modules turn?', [click('vt-go'), wait(3)], (T) => T.events['v-asked'] === 'steer', 'top'),
      S('They turned <b>clockwise</b>, so say so. Tuner now knows to invert the steer motors.', [click('vt-no')], (T) => T.events['v-steer'] === true, 'top'),
      S('Open <b>Verify Drive</b> and press <b>START</b>. The modules go to position 0, then the wheels roll at 10%.', [click('v-drive'), click('vt-go'), wait(4.8)], (T) => T.events['v-asked'] === 'drive', 'wheels'),
      S('Forward means the top of each wheel moves towards the front of the robot. They all did, so press <b>Yes</b>.', [click('vt-yes')], (T) => T.sw.drive === 'ok', 'wheels', {why: 'If one side rolled backward, a bevel gear was facing out. Go back to Modules and calibrate that module again.'}),
      S('Save your work: press the <b>disk</b> icon at the top right.', [click('sw-save')], (T) => T.events['sw-save'], 'robot'),
      S('Press <b>Generate Project</b>. Check the team number, choose <b>Java</b>, and press <b>Generate</b>.', [click('sw-gen'), click('gp-go')], (T) => T.sw.gen, 'robot'),
      S('Here are the constants it wrote. Your IDs, offsets, ratios and inverts are all in there. Scroll through them.', [], null, 'robot', {scroll: 'sw-code'}),
      S('Deploy it and drive. Press <b>Put it on the floor</b>, enable, then use the pad under the 3D view, or the W A S D and Q E keys, or a game controller.', [disable, click('h-floor'), enable, ['drive'], wait(1.5)], (T) => T.w.swerve.mode === 'drive' && Math.hypot(T.w.swerve.pose[0], T.w.swerve.pose[1]) > 6, 'drive', {hands: 'drive'}),
    ],
  },
  {
    id: 'swervefix',
    name: 'Swerve: when a test fails',
    goal: 'See the most common mistake and fix it.',
    set(T) {
      SET.fixed(T);
      const s = T.sw,
        w = T.w;
      s.o = {radius: 2, lr: SWERVE.track, fb: SWERVE.track, type: 'SDS_MK4n', drive: SWERVE.drive, steer: SWERVE.steer};
      s.gyro = 'pigeon';
      for (const m of MODS) {
        // Front Right was calibrated with its bevel gear facing out
        w.swerve.setAngle(m, w.swerve.bevel(m) + (m === 'FR' ? 0.5 : 0));
        const e = w.get('c' + m),
          off = -(w.swerve.angle(m) + e.magnet);
        s.m[m] = {enc: 'c' + m, steer: 's' + m, drive: 'd' + m, ok: true, off: +(off - Math.round(off)).toFixed(6)};
        e.cfg['Magnet Sensor'].MagnetOffset = s.m[m].off;
        w.get('s' + m).cfg['Motor Output'].Inverted = 'Clockwise_Positive';
      }
      Object.assign(s, {step: 'verify', steer: 'ok', steerInv: true, sel: 'FR'});
      T.go('mech');
    },
    steps: [
      S('Someone calibrated <b>Front Right</b> with the bevel gear facing out. Verify Steer passed. Enable, open <b>Verify Drive</b> and press START.', [enable, click('v-drive'), click('vt-go'), wait(4.8)], (T) => T.events['v-asked'] === 'drive', 'wheels'),
      S('Look closely: one wheel rolls backward. Answer <b>No</b>.', [click('vt-no')], (T) => T.events['v-fail'], 'mFR'),
      S('Tuner names the module. Close the window, disable the robot, and go back to <b>Modules</b>.', [click('vt-x'), disable, click('v-back')], (T) => T.sw.step === 'modules' && !T.w.ds.enabled, 'mFR'),
      S('Open <b>Encoder Calibration</b> for Front Right, turn the wheel with <b>Wheel straight, bevel to centre</b>, and press <b>Calibrate</b>.', [click('mod-FR'), click('sw-cal'), click('h-straight'), wait(1.8), click('sc-go')], (T) => T.w.swerve.aligned('FR') && T.events.calibrated === 'FR', 'mFR', {hands: 'align'}),
      S('Finish again with <b>Configuration Completed!</b>, enable, and run Verify Steer. They turn <b>clockwise</b>.', [click('sw-done'), enable, click('v-steer'), click('vt-go'), wait(3), click('vt-no')], (T) => T.events['v-steer'] === true, 'top'),
      S('Run <b>Verify Drive</b> once more. All four roll forward now, so press <b>Yes</b>.', [click('v-drive'), click('vt-go'), wait(4.8), click('vt-yes')], (T) => T.sw.drive === 'ok', 'wheels'),
    ],
  },
  {
    id: 'elevator',
    name: 'Elevator generator',
    goal: 'Measure, tune and generate a two-motor elevator.',
    set: SET.fixed,
    steps: [
      S('Open <b>Mechanisms</b> and the <b>Elevator</b> tab. There are four stages along the top.', [click('nav-mech'), click('mech-elevator')], (T) => T.mechTab === 'elevator', 'gearbox'),
      S('Our two motors drive one gearbox, so keep <b>Single Gearbox</b>.', [click('ev-Single')], (T) => T.events['ev-type'] === 'Single', 'gearbox'),
      S('Type the drum radius <b>1</b> inch, the gear ratio <b>9</b>, and <b>2</b> motors.', [type('ev-drum', 1), type('ev-ratio', 9), type('ev-num', 2)], (T) => T.ev.drum === 1 && T.ev.ratio === 9 && T.ev.num === 2, 'gearbox', {why: 'The drum is the spool the rope winds on. 9:1 comes from the gears: 60/12 × 36/20.'}),
      S('Choose <b>Elevator Left</b> as leader and <b>Elevator Right</b> as follower.', [pick('ev-m0', 'elevL'), pick('ev-m1', 'elevR')], (T) => T.ev.lead === 'elevL' && T.ev.follow === 'elevR', 'gearbox'),
      S('Go to <b>Calibration/Limits</b> and press <b>Open Wizard</b>.', [click('ev-step1'), click('ev-wiz')], (T) => T.events['ev-wizard'], 'lift'),
      S('The carriage must sit at the very bottom. It does, so press <b>Zero Elevator</b>, then the <b>arrow</b>.', [click('ew-zero'), click('ew-next')], (T) => T.ev.page === 1, 'carriage', {hands: 'lift'}),
      S('Lift the carriage to the top with the slider under the 3D view. Tuner counts the travel.', [slide('h-lift', 42), wait(5)], (T) => T.w.elev.y > 41.6, 'lift', {hands: 'lift'}),
      S('Press <b>Stop Tracking</b>, then close the window.', [click('ew-stop'), click('ew-x')], (T) => T.ev.cal && !T.dialog, 'lift', {hands: 'lift', why: 'The results table now shows the leader’s invert and that the follower is Aligned.'}),
      S('Bring the carriage down and let go of it.', [slide('h-lift', 0), wait(5), click('h-drop')], (T) => T.w.elev.y < 1.5 && T.w.elev.hand == null, 'carriage', {hands: 'lift'}),
      S('Limits next. For the <b>Lower Limit</b>, switch on Enable and Autoset Position, choose the source <b>RemoteCANrange</b>, and type sensor ID <b>4</b>.', [click('ll-on'), click('ll-auto'), pick('ll-src', 'RemoteCANrange'), type('ll-id', 4)], (T) => T.ev.lim.Lower.on && T.ev.lim.Lower.auto && T.ev.lim.Lower.src === 'RemoteCANrange' && T.ev.lim.Lower.id === 4, 'gearbox'),
      S('Press <b>Verify Lower Limit</b>. It fails, and the message says why: the sensor reports “detected” from 0.4 m, far above the bottom.', [click('ll-verify')], (T) => 'lim-Lower' in T.events, 'gearbox'),
      S('Fix the sensor. Open Devices, then the <b>CANrange</b>, choose <b>Proximity Params</b>, set the threshold to <b>0.08</b> and apply.', [click('nav-devices'), click('card-range'), click('cg-Proximity Params'), type('f-ProximityThreshold', 0.08), click('cfg-apply')], (T) => f(T, 'range').cfg['Proximity Params'].ProximityThreshold <= 0.12, 'carriage'),
      S('Go back to Mechanisms and verify both limits. The upper one has no sensor, so Tuner uses the measured travel as a soft limit.', [click('nav-mech'), click('ll-verify'), click('lu-verify')], (T) => T.ev.lim.Lower.ok && T.ev.lim.Upper.ok, 'lift'),
      S('Open <b>Tuning</b>. Default gains are filled in. Change Top to <b>40</b> and Middle to <b>20</b>.', [click('ev-step2'), type('sp-val2', 40), type('sp-val1', 20)], (T) => T.ev.sp[2]?.[1] === 40 && T.ev.sp[1]?.[1] === 20, 'lift'),
      S('Try the defaults first. Press <b>Apply</b>, the red button, and enable the robot. Then press <b>play</b> beside Middle.', [click('g-apply'), click('enable'), enable, click('sp-play1'), wait(2)], (T) => T.ev.applied && T.w.elev.y > 15, 'lift', {why: 'The Position line trails the reference. The profile asks for 80 in/s, which is faster than these motors can go.'}),
      S('A realistic profile: cruise velocity <b>50</b>, acceleration <b>250</b>.', [type('g-cruise', 50), type('g-accel', 250)], (T) => T.ev.p.MotionMagicCruiseVelocity === 50 && T.ev.p.MotionMagicAcceleration === 250, 'lift'),
      S('Now feedforward. <b>kG</b> 0.18 holds the weight, <b>kS</b> 0.08 beats friction, <b>kV</b> 0.17 follows the speed. Keep kP at 4 and press <b>Apply</b>.', [type('g-kS', 0.08), type('g-kV', 0.17), type('g-kG', 0.18), click('g-apply')], (T) => near(T.ev.g.kG, 0.18, 0.05) && near(T.ev.g.kV, 0.17, 0.02) && T.events['ev-apply'], 'lift', {why: 'The tutorial button lists how to find these on your own elevator, one at a time.'}),
      S('Press play on <b>Top</b>, then on <b>Ground</b>. The two lines lie on top of each other.', [click('sp-play2'), wait(2.2), click('sp-play0'), wait(2.2)], (T) => T.events.setpoint === 0 && T.w.elev.y < 2, 'lift'),
      S('Load it: press <b>Game piece</b> under the 3D view and run <b>Middle</b> again. Tune with the heaviest load it will carry.', [click('h-ball'), click('sp-play1'), wait(2)], (T) => T.w.elev.ball && near(T.w.elev.y, 20, 1.5), 'carriage', {hands: 'lift'}),
      S('The <b>+</b> adds a setpoint and the <b>pencil</b> renames it. Add one, name it <b>Score</b>, and run it.', [click('sp-add'), click('sp-edit3'), type('sp-name3', 'Score'), click('sp-play3'), wait(1.5)], (T) => T.ev.sp.some((q) => q[0] === 'Score'), 'lift', {why: 'Every name must be different, or the generated code will not compile.'}),
      S('You can also press anywhere on the <b>vertical track</b> to send the elevator there. Then press the green <b>ENABLED</b> button and disable the robot. It sinks, because nothing holds it.', [['track', 'ev-track', 0.7], wait(1.2), click('enable'), disable, wait(1)], (T) => !T.w.ds.enabled, 'lift'),
      S('Open <b>Generation</b>. Press <b>Browse</b> to pick your robot project, then <b>Generate</b>.', [click('ev-step3'), click('ev-browse'), click('ev-gen')], (T) => T.ev.gen, 'lift'),
      S('<b>Example Usage</b> shows how to bind a button to a setpoint, in Java, C++ or Python. Open <b>Python</b>, then <b>Save</b> the project at the top right.', [click('use-Python'), click('ev-save')], (T) => T.events.use && T.events['ev-save'], 'lift'),
    ],
  },
  {
    id: 'tools',
    name: 'Tools: logs and music',
    goal: 'Get a log off the robot, look at it, and make a motor sing.',
    set: SET.fixed,
    steps: [
      S('Phoenix records every signal in <b>.hoot</b> files on the robot. Open <b>Tools</b>, then <b>Log Extractor</b>.', [click('nav-tools'), click('tool-extract')], (T) => T.s.page === 'tools' && T.to.tool === 'extract', 'robot'),
      S('Pick the Drivetrain log from <b>Match4</b> and press <b>Download</b>.', [click('log-2'), click('log-down')], (T) => T.to.got.has(2), 'robot', {why: 'There is one log for each CAN bus. Logs on licensed devices hold every signal.'}),
      S('Press <b>Add to queue</b>, then open the <b>Convert</b> tab.', [click('log-q2'), click('ext-convert')], (T) => T.to.queue.includes(2) && T.to.tab === 'convert', 'robot'),
      S('Choose the output type: <b>AdvantageScope (wpilog)</b> or Foxglove (mcap). Keep the recommended compression and press <b>Convert</b>.', [pick('log-type', 'AdvantageScope (wpilog)'), click('log-convert'), wait(2)], (T) => T.events['log-convert'], 'robot'),
      S('Open <b>Log Analyzer</b> to look at a log without any other app. Press <b>Import Hoot</b>.', [click('tool-analyze'), click('la-import')], (T) => T.to.la.loaded, 'robot'),
      S('Tick <b>Flywheel - Velocity</b>, <b>Flywheel - StatorCurrent</b> and <b>RobotMode</b>. The dips in speed are shots.', [click('la-Flywheel - Velocity'), click('la-Flywheel - StatorCurrent'), click('la-RobotMode (enum)')], (T) => T.to.la.on.size >= 3, 'robot'),
      S('Scroll over the plot to zoom in on the shots, then press <b>Reset Zoom</b>.', [['zoom', 'la-plot'], click('la-zoom')], (T) => T.events['la-unzoom'], 'robot'),
      S('Now for fun. Open <b>CHRP Generator</b> and press <b>Import MIDI</b>.', [click('tool-chirp'), click('ch-import')], (T) => T.to.chirp, 'bench'),
      S('Play it. A motor can sing by shaking its windings at each note. In code this is called <b>Orchestra</b>.', [click('ch-play'), wait(1.8)], (T) => T.events['ch-play'], 'flywheel', {why: 'Turn the sound on with the speaker button to hear it.'}),
    ],
  },
  {
    id: 'settings',
    name: 'Settings and the backup page',
    goal: 'Find the settings that matter, and work without the app.',
    set: SET.fixed,
    steps: [
      S('Open <b>Settings</b>.', [click('nav-settings')], (T) => T.s.page === 'settings', 'shop'),
      S('Under App Settings, switch the <b>theme</b> to Light. It is easier to read outdoors.', [pick('set-theme', 'Light')], (T) => T.events.theme === 'Light', 'shop'),
      S('And back to <b>Dark</b>.', [pick('set-theme', 'Dark')], (T) => T.s.opt.theme === 'Dark', 'shop'),
      S('Tuner logs into the controller over SSH to start diagnostics. If someone changed the login, <b>Default</b> puts back the Systemcore one.', [click('ssh-def')], (T) => T.events['ssh-def'], 'shop'),
      S('<b>Diagnostic Log</b> at the top is the file CTRE support asks for.', [click('set-diag')], (T) => T.events['set-diag'], 'shop'),
      S('No laptop with Tuner? Open <b>robot.local:1250/tuner</b> in any web browser on the robot’s network. This is <b>Bare Essentials</b>. Press the button to see it.', [click('set-bare')], (T) => T.events.bare, 'shop'),
      S('It can blink, rename, change IDs, self test and update firmware. Blink one motor, then close it.', [click('bare-dFL'), wait(0.6), click('bare-x')], (T) => T.events['blink:dFL'] && !T.dialog, 'devices'),
      S('Last page: <b>Documentation</b>. Open it and click <b>Status Light Reference</b>. That is the whole app. Now try it on a real robot.', [click('nav-docs'), click('doc-led')], (T) => T.events.doc === 'led', 'shop'),
    ],
  },
];
