import {$, app, button, choice, choose, click, did, drag, field, fieldValue, has, hub, hubWin, inside, item, openPreferences, kbd, keys, line, list, menu, on, rightClick, run, sel, setPower, setRobotCode, tab, time, toggle, type, typeIs, ui, wait, waitFor, win, world} from './tools.js';

const L = 'line-graph-left';
const title = () => hubWin().document.querySelector('.title-bar')?.innerText ?? '';
const searching = () => /Searching/.test(title());
const locked = () => sel().getMode() === 3;
const connected = (n = 20) => locked() && !searching() && hubWin().log.getFieldKeys().length > n;
const g = () => on('LineGraph');
const plug = () => toggle('The robot is switched on', () => world.robotOn, (v) => setPower('robotOn', v));
const connect = (where, mode) => [menu('File', where, mode), waitFor(() => connected(3), 15000)];
const rows = () => [...(win('download')?.doc?.querySelectorAll('.file-item') ?? [])].filter((e) => e.getBoundingClientRect().height > 0 && e.textContent.trim());
const chosen = () => rows().filter((e) => e.classList.contains('selected')).length;
const saved = () => [...app.disk.files.keys()];
const tuned = (topic) => world.robot?.tuning?.['/Tuning/' + topic];
let copied = false;

export default [
  {
    id: 'connect',
    title: 'Connect to a running robot',
    about: 'Live graphs, looking back, and what happens when the link drops',
    scene: {logs: [], tabs: [['LineGraph'], ['Field3d', {game: 'FRC:2026 Field', sources: [item('robot', 'NT:/Drive/Pose3d', 'Pose3d', {model: 'KitBot'})]}, '', {cameraIndex: -2, orbitFov: 50}], ['Statistics', {sources: [item('independent', 'NT:/Robot/LoopTimeMs', 'Number', {color: '#2b66a2', sampling: 'samples'})], timeRange: 'live-30', rangeMin: 0, rangeMax: 30, stepSize: 0.5}]]},
    steps: [
      {
        title: 'Tell it where the robot is',
        say: `<p>Everything you did with a log also works while the robot runs. First, AdvantageScope needs the robot's address.</p><p>Open the preferences (${kbd('Ctrl+,')}). Look at <b>Robot Address</b>. For a 2027 robot with Systemcore, the usual answer is <code>robot.local</code>. Press OK.</p>
          <table><tr><td>Systemcore</td><td><code>robot.local</code></td></tr><tr><td>roboRIO (up to 2026)</td><td><code>10.TE.AM.2</code>, so <code>10.96.9.2</code> for team 9609</td></tr></table>`,
        do: () => [...openPreferences(), type(inside('preferences', '#robotAddress'), 'robot.local', {enter: false}), click(inside('preferences', '#confirm'))],
        done: () => did('preferences') && !win('preferences') && app.prefs.robotAddress === 'robot.local',
      },
      {
        title: 'Connect',
        say: `<p>Choose <b>File</b>, <b>Connect to Robot</b>, <b>Default</b>. Or just press ${kbd('Ctrl+K')}.</p>`,
        do: () => connect('Connect to Robot', 'Default'),
        done: () => connected(),
        after: 'The title shows the robot\'s address, and the sidebar fills with fields.',
      },
      {
        title: 'Watch a number live',
        say: `<p>Drag <b>Flywheel / Velocity</b> to the left axis. The graph moves by itself, because the view is <b>locked</b> to now.</p>`,
        do: () => [drag(field('Flywheel/Velocity'), list(L)), wait(1200)],
        done: () => has(g().leftSources, '/Flywheel/Velocity'),
      },
      {
        title: 'Look back while it keeps recording',
        say: `<p>Did you miss something? Click the red <b>arrow</b> at the top right, or press ${kbd('L')}, to unlock. Now you can click and zoom in the past. New data keeps coming in.</p>`,
        do: () => [click(hub('.tab-control.unlock'))],
        done: () => !locked(),
      },
      {
        title: 'Return to now',
        say: `<p>Click the arrow again, press ${kbd('L')}, or drag the graph all the way to the right.</p>`,
        do: () => [click(hub('.tab-control.lock'))],
        done: () => locked(),
      },
      {
        title: 'The other tabs are live too',
        say: `<p>Open the <b>3D Field</b> tab. The robot moves as the real one moves. On <b>Statistics</b>, the time range has two live choices: the last 30 or the last 10 seconds.</p>`,
        do: () => [click(tab('3D Field')), wait(2500)],
        done: () => typeIs('Field3d'),
      },
      {
        title: 'Pull the plug',
        say: `<p>Untick the box to switch the robot off, and look at the title.</p>`,
        controls: plug,
        do: () => [run(() => setPower('robotOn', false)), waitFor(searching, 9000)],
        done: () => searching(),
        after: '“Searching” means AdvantageScope is trying again and again. What it recorded so far stays.',
      },
      {
        title: 'And back',
        say: `<p>Switch the robot on again. You do not have to click anything in AdvantageScope.</p>`,
        controls: plug,
        do: () => [run(() => setPower('robotOn', true)), waitFor(() => connected(), 15000)],
        done: () => connected(),
        why: 'If "Searching" never goes away: is the robot on, are you on its Wi-Fi or USB cable, is the address right, is robot code running, and is the firewall off?',
      },
      {
        title: 'How much data to ask for',
        say: `<p>In the preferences, <b>Live Mode</b> has two choices:</p><ul><li><b>Low Bandwidth</b>: only the fields you use. Good for matches and weak Wi-Fi. A field you add later starts empty.</li><li><b>Logging</b>: everything, always. Good in the workshop on a cable. You can look back at fields you had not opened.</li></ul><p>Choose <b>Logging</b> and press OK.</p>`,
        do: () => [...openPreferences(), choose(inside('preferences', '#liveSubscribeMode'), 'logging'), click(inside('preferences', '#confirm'))],
        done: () => app.prefs.liveSubscribeMode === 'logging',
        after: '“Discard Live Data” on the same page says how long live data is kept. 20 minutes is normal.',
      },
      {
        title: 'Check yourself',
        say: '<p>You are at an event, and the team next to you says the field Wi-Fi is overloaded. Which live mode do you use?</p>',
        quiz: {options: ['Logging', 'Low Bandwidth'], right: 1, because: 'And you still get everything afterwards from the log file on the robot.', hint: 'One of them asks for every value the robot has.'},
      },
    ],
  },
  {
    id: 'sources',
    title: 'Every live source',
    about: 'Simulator, Driver Station, AdvantageKit, Phoenix, RLOG, FTC',
    scene: {logs: [], tabs: [['LineGraph'], ['Console', null]]},
    steps: [
      {
        title: 'Your simulated robot',
        say: `<p>You do not need a robot. Run your code in simulation in VS Code, then choose <b>File</b>, <b>Connect to Simulator</b>, <b>Default</b>, or ${kbd('Ctrl+Shift+K')}.</p>`,
        do: () => connect('Connect to Simulator', 'Default'),
        done: () => connected() && /127\.0\.0\.1|localhost/.test(title()),
        why: 'Most bugs can be found on the sofa. Simulate first, then touch the robot.',
      },
      {
        title: 'The Driver Station',
        say: `<p>If the FIRST Driver Station runs on this laptop, choose <b>File</b>, <b>Connect to Driver Station</b>. You get packet loss, battery, joysticks and messages, even while no code runs on the robot.</p>`,
        do: () => [menu('File', 'Connect to Driver Station'), waitFor(() => connected(10) && hubWin().log.getFieldKeys().some((k) => k.startsWith('DS:')), 15000)],
        done: () => connected(10) && hubWin().log.getFieldKeys().some((k) => /^DS:\/?Dscomm/.test(k)),
      },
      {
        title: 'AdvantageKit robots',
        say: `<p><b>AdvantageKit</b> is a logging library by the makers of AdvantageScope. Its fields live in their own table. Our robot now runs such a program.</p><p>Connect with <b>Connect to Robot</b>, <b>NetworkTables</b>. AdvantageScope notices and offers to switch. Accept.</p>`,
        before: () => setRobotCode('akit'),
        do: () => [menu('File', 'Connect to Robot', 'NetworkTables'), waitFor(() => !!win('message'), 15000), wait(900), click(ui('.msg-foot .btn', {nth: 0})), waitFor(() => connected() && app.prefs.liveMode === 'nt4-akit', 15000)],
        done: () => connected() && app.prefs.liveMode === 'nt4-akit',
        after: 'The source is now “NetworkTables (AdvantageKit)”.',
      },
      {
        title: 'Systemcore diagnostics',
        say: `<p>The Systemcore controller has a data server of its own: robot state, CPU, memory, voltage. It works even if your code crashed. Choose <b>Connect to Robot</b>, <b>Systemcore Diagnostics</b>.</p>`,
        do: () => connect('Connect to Robot', 'Systemcore Diagnostics'),
        done: () => connected(3) && app.prefs.liveMode === 'nt4-systemcore',
      },
      {
        title: 'Phoenix diagnostics',
        say: `<p>CTRE motors and sensors can be read directly, with no code at all. Choose <b>Connect to Robot</b>, <b>Phoenix Diagnostics</b>. It needs the diagnostic server that Phoenix Tuner X also uses.</p>`,
        do: () => connect('Connect to Robot', 'Phoenix Diagnostics'),
        done: () => connected(3) && app.prefs.liveMode === 'phoenix',
        after: 'Every device is there with its signals. Drag one to a graph and it starts to stream.',
      },
      {
        title: 'RLOG server',
        say: `<p>AdvantageKit can also stream over its own connection on port 5800, which is an alternative to NetworkTables. Choose <b>RLOG Server</b>.</p>`,
        do: () => connect('Connect to Robot', 'RLOG Server'),
        done: () => connected() && app.prefs.liveMode === 'rlog',
      },
      {
        title: 'FTC Dashboard',
        say: `<p>For FTC robots that use the <b>FTC Dashboard</b> library. Choose it from the same menu. Values sent with <code>TelemetryPacket</code> appear here.</p>`,
        do: () => connect('Connect to Robot', 'FTC Dashboard'),
        done: () => connected(3) && app.prefs.liveMode === 'ftcdashboard',
      },
      {
        title: 'When robot.local is not found',
        say: `<p>Some networks cannot look up names. In the <b>File</b> menu, tick <b>Use Systemcore USB Address</b> when you are on a USB cable, or <b>Use Systemcore Wi-Fi Address</b> when you are on the robot's own Wi-Fi. AdvantageScope then uses the fixed number.</p>`,
        do: () => [menu('File', 'Use Systemcore USB Address')],
        done: () => app.prefs.systemcoreStaticAddress !== '',
        after: 'Choose it again to switch it off when you are done.',
      },
      {
        title: 'Check yourself',
        say: '<p>Robot code keeps crashing at start-up, so NetworkTables is empty. Which source still tells you something about the controller?</p>',
        quiz: {options: ['Systemcore Diagnostics', 'RLOG Server', 'Connect to Simulator'], right: 0, because: 'It belongs to the controller, not to your program.', hint: 'Which one does not need your code to be running?'},
      },
    ],
  },
  {
    id: 'tuning',
    title: 'Tune the robot live',
    about: 'Change numbers while it runs and see the effect',
    scene: {logs: [], tabs: [['LineGraph', {leftSources: [line('NT:/Flywheel/Setpoint', '#af2437'), line('NT:/Flywheel/Velocity', '#2b66a2')], leftLockedRange: [0, 80]}]], setup: async () => {
      app.hubs[0].send('start-live', 'robot');
      for (let i = 0; i < 80 && !connected(); i++) await new Promise((r) => setTimeout(r, 100));
    }},
    steps: [
      {
        title: 'The problem',
        say: `<p>The red line is where the flywheel <b>should</b> be: 60 turns per second. The blue line is where it <b>is</b>. It stays about 7 too low, so shots fall short.</p><p>We are connected to the robot. Let us fix it without deploying code.</p>`,
      },
      {
        title: 'Switch tuning on',
        say: `<p>Normally you can only look. Click the <b>sliders</b> icon beside the search box. When it is purple, you can change values.</p>`,
        do: () => [click(hub('.side-bar-tuning-button'))],
        done: () => !!$('.side-bar-tuning-button.active'),
      },
      {
        title: 'Raise kP',
        say: `<p><b>kP</b> is how hard the controller pushes for each unit of error. Open <b>Tuning</b>, <b>Flywheel</b>. In the box beside <b>kP</b>, type <code>0.3</code> and press ${kbd('Enter')}.</p>`,
        do: () => [type(fieldValue('Tuning/Flywheel/kP', 'input'), '0.3'), wait(3000)],
        done: () => tuned('Flywheel/kP') === 0.3,
        after: 'The blue line jumps up at once. Closer, but still not there.',
      },
      {
        title: 'Raise kV',
        say: `<p><b>kV</b> is the voltage the wheel needs per turn per second. It does most of the work, and ours is too low. Set <b>kV</b> to <code>0.118</code>.</p>`,
        do: () => [type(fieldValue('Tuning/Flywheel/kV', 'input'), '0.118'), wait(3000)],
        done: () => tuned('Flywheel/kV') === 0.118,
        after: 'Now blue lies on red.',
        why: 'Get kV right first and kP can stay small. A big kP alone makes the wheel shake.',
      },
      {
        title: 'Test it with a step',
        say: `<p>A good controller also follows changes. Set <b>TargetRPS</b> to <code>40</code>, wait, and watch how fast blue follows red.</p>`,
        do: () => [type(fieldValue('Tuning/Flywheel/TargetRPS', 'input'), '40'), wait(3500)],
        done: () => tuned('Flywheel/TargetRPS') === 40,
      },
      {
        title: 'Switches work too',
        say: `<p>True or false values have a coloured circle. Click the green circle beside <b>Enabled</b> to stop the flywheel.</p>`,
        do: () => [click(fieldValue('Tuning/Flywheel/Enabled', 'svg')), wait(1500)],
        done: () => tuned('Flywheel/Enabled') === false,
      },
      {
        title: 'Take the numbers with you',
        say: `<p>These values are <b>only in the robot's memory</b>. Restart the robot and they are gone. <b>Right-click</b> the sliders icon and choose <b>Copy Tuned Values</b>, then put them in your code.</p>`,
        do: () => [rightClick(hub('.side-bar-tuning-button')), wait(500), choice('Copy Tuned Values')],
        done: () => did('copy', (x) => /kP|kV/.test(x)),
        code: {title: 'Make a value tunable', java: `import org.wpilib.tunable.*;

TunableDouble kP = Tunables.addDouble("Flywheel/kP", 0.05);
TunableDouble kV = Tunables.addDouble("Flywheel/kV", 0.10);

public void periodic() {
  controller.setP(kP.get()); // read it every loop
}`},
      },
      {
        title: 'Check yourself',
        say: '<p>You tuned the flywheel, switched the robot off for lunch, and now it shoots badly again. Why?</p>',
        quiz: {options: ['The battery is flat', 'The new values were never put into the code', 'Tuning mode was still on'], right: 1, because: 'Tuning changes the running program only. Copy, paste, deploy.', hint: 'Where were the new numbers stored?'},
      },
    ],
  },
  {
    id: 'publish',
    title: 'Send a log back to a robot',
    about: 'Replay a match into your simulator or dashboard',
    scene: {logs: ['match'], open: ['NT'], time: 40, tabs: [['LineGraph', {leftSources: [line('NT:/Power/BatteryVoltage', '#e5b31b')]}]]},
    steps: [
      {
        title: 'Why would you do that?',
        say: `<p>AdvantageScope can publish the values of a log on NetworkTables again, as if the robot were running. Use it to</p><ul><li>test a driver dashboard with real match data,</li><li>pretend to be a camera computer that is not here,</li><li>replay a match into simulated code.</li></ul>`,
      },
      {
        title: 'Only send what is needed',
        say: `<p>Open the preferences. In <b>NT Publish Prefixes</b> type <code>Vision,Drive/Pose</code> and press OK. Only fields that start with these names are sent. Leave it empty to send everything.</p>`,
        do: () => [...openPreferences(), type(inside('preferences', '#publishFilter'), 'Vision,Drive/Pose', {enter: false}), click(inside('preferences', '#confirm'))],
        done: () => /Vision/.test(app.prefs.publishFilter),
      },
      {
        title: 'Start publishing',
        say: `<p>Choose <b>File</b>, <b>Publish NT Data</b>, <b>Connect to Simulator</b>.</p>`,
        do: () => [menu('File', 'Publish NT Data', 'Connect to Simulator'), waitFor(() => /Publishing/.test(title()), 12000)],
        done: () => /Publishing/.test(title()),
        after: 'The title says “Publishing”. What is sent is always the moment you have selected.',
      },
      {
        title: 'Play the match into it',
        say: `<p>Press ${kbd('Space')}. The simulator receives the changing values, 50 times a second.</p>`,
        do: () => [keys('Space'), wait(2000, 700), keys('Space')],
        done: () => did('publish') && time() > 40.2,
      },
      {
        title: 'Stop',
        say: `<p>Choose <b>File</b>, <b>Publish NT Data</b>, <b>Stop Publishing</b>.</p>`,
        do: () => [menu('File', 'Publish NT Data', 'Stop Publishing'), wait(500)],
        done: () => !/Publishing|Searching/.test(title()),
        why: 'AdvantageKit has its own, more exact replay. This feature is for logs with NetworkTables data in them.',
      },
    ],
  },
  {
    id: 'download',
    title: 'Get logs off the robot',
    about: 'Download over the network, no USB stick needed',
    scene: {logs: [], tabs: [['LineGraph']]},
    steps: [
      {
        title: 'Open the download window',
        say: `<p>The log is written on the robot. Choose <b>File</b>, <b>Download Logs…</b> or press ${kbd('Ctrl+D')}. AdvantageScope lists the folder set as <b>Robot Log Path</b> in the preferences.</p>`,
        do: () => [menu('File', 'Download Logs...'), waitFor(() => rows().length > 2)],
        done: () => rows().length > 2,
        after: 'Newest first. Match logs are highlighted.',
      },
      {
        title: 'Choose one',
        say: `<p>Click the log of <b>Q14</b>. The line at the bottom shows its date, event, match and size.</p>`,
        do: () => [click(inside('download', '.file-item', {text: /Q14/}))],
        done: () => chosen() === 1 && /Q14/.test(rows().find((e) => e.classList.contains('selected')).textContent),
      },
      {
        title: 'All match logs at once',
        say: `<p>Hold ${kbd('Shift')} to select a range, or press ${kbd('Ctrl+A')} for everything. ${kbd('Ctrl+Shift+A')} selects only the match logs. Try that one.</p>`,
        do: () => [keys('Ctrl+Shift+A', {win: 'download'})],
        done: () => chosen() === 2 && rows().filter((e) => e.classList.contains('match')).every((e) => e.classList.contains('selected')),
      },
      {
        title: 'Save them',
        say: `<p>Click the <b>download</b> arrow, or press ${kbd('Enter')}. Choose the <b>Downloads</b> folder and press <b>Save</b>.</p>`,
        do: () => [click(inside('download', '#download')), wait(700), click(ui('.fd-place', {text: 'Downloads'})), wait(300), click(button('ok')), waitFor(() => did('download') || /No new/.test(win('download')?.doc?.body.innerText ?? ''), 12000)],
        done: () => did('download'),
        after: 'Files you already have are skipped, so you can do this after every match without thinking.',
      },
      {
        title: 'Open one straight away',
        say: `<p>Click the two chosen logs to unselect them. Then select only the older log, <code>070210</code>, and download it. AdvantageScope then asks if you want to open it. Say <b>Open</b>.</p>`,
        do: () => [click(inside('download', '.file-item', {text: /Q14.*wpilog/})), click(inside('download', '.file-item', {text: /Q8/})), click(inside('download', '.file-item', {text: /070210/})), click(inside('download', '#download')), wait(700), click(button('ok')), waitFor(() => !!win('message'), 12000), wait(300), click(button('Open')), waitFor(() => hubWin().log.getFieldKeys().length > 20)],
        done: () => hubWin().log.getFieldKeys().length > 20,
      },
      {
        title: 'If the robot is not found',
        say: `<p>The window then says <b>Robot not found</b>. Check the same things as for a live connection: power, network, address. "Failed to open log folder" means the <b>path</b> in the preferences is wrong.</p>
          <table><tr><td>Systemcore, USB stick</td><td><code>/U/logs</code></td></tr><tr><td>Systemcore, internal</td><td><code>/home/systemcore/logs</code></td></tr><tr><td>roboRIO</td><td><code>/U/logs</code> or <code>/home/lvuser/logs</code></td></tr></table>`,
        code: {title: 'Make your robot write a log', java: `public Robot() {
  // Saves NetworkTables to a .wpilog file, on the USB stick if there is one
  DataLogManager.start();
  DriverStation.startDataLog(DataLogManager.getLog(), true);
}`},
      },
    ],
  },
];
