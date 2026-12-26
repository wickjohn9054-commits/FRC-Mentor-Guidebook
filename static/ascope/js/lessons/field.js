import {$, NT, app, button, choice, choose, click, desk, did, drag, field, file, has, hub, hubWin, inside, item, openPreferences, kbd, keys, list, line, menu, menuNamed, moment, near, on, point, rightClick, sel, source, sourceButton, spot, style, tab, tabs, time, type, typeIs, ui, wait, waitFor, wheel, win} from './tools.js';

const P2 = 'field-2d-sources';
const P3 = 'field-3d-sources';
const f2 = () => on('Field2d');
const f3 = () => on('Field3d');
const view = () => tabs().tabs[tabs().selected].renderer ?? {};
const of = (s, key) => s.sources?.find((x) => x.logKey === NT + key);
const F2 = 'FRC:2026 Field';
const robot3 = (model = 'KitBot') => item('robot', 'NT:/Drive/Pose3d', 'Pose3d', {model});
const canvas = (fx = 0.5, fy = 0.45) => hub('.field-3d-canvas', {fx, fy});
// A camera beside the blue hub, where our robot shoots.
const BESIDE_HUB = {cameraIndex: -1, orbitFov: 50, cameraPosition: [-7.4, 2.7, -4.9], cameraTarget: [-4.5, 0.7, -0.9]};
let was = null;

export default [
  {
    id: 'field-2d',
    title: '2D Field',
    about: 'The robot on a map: ghost, path, vision, heatmap',
    scene: {logs: ['match'], open: ['NT', 'NT/Drive'], time: 14, tabs: [['Field2d', {sources: [], field: F2, orientation: 0, size: 30}]]},
    steps: [
      {
        title: 'Put the robot on the map',
        say: `<p>Your code works out where the robot is on the field. That position and direction together are called a <b>pose</b>.</p><p>Drag <b>Drive / Pose</b> into <b>Poses</b>.</p>`,
        do: () => [drag(field('NT/Drive/Pose'), list(P2))],
        done: () => has(f2().sources, '/Drive/Pose'),
        code: {java: `// Log a pose and AdvantageScope can draw it
Pose2d pose = poseEstimator.getEstimatedPosition();
Telemetry.log("Drive/Pose", pose);`},
      },
      {
        title: 'Watch it drive',
        say: `<p>Click near the start of the timeline, then press ${kbd('Space')} to play. Press it again to stop.</p>`,
        do: () => [click(moment(4)), keys('Space'), wait(3500, 900), keys('Space')],
        done: () => (sel().getMode() === 2 ? ((was = 'played'), false) : was === 'played' || (time() ?? 0) > 4.2) && time() > 4.1 && time() !== 14,
        before: () => (was = null),
      },
      {
        title: 'Add a ghost',
        say: `<p>A <b>ghost</b> is a see-through second robot, for comparing two poses. Drag <b>Drive / WheelOnlyPose</b> into Poses, click its icon and choose <b>Ghost</b>, then <b>Cyan</b>.</p>`,
        do: () => [drag(field('NT/Drive/WheelOnlyPose'), list(P2)), ...style(P2, 'WheelOnlyPose', 'Ghost', 'Cyan')],
        done: () => of(f2(), '/Drive/WheelOnlyPose')?.type === 'ghost',
        why: 'The solid robot uses wheels and camera. The ghost uses wheels only. The space between them is how far the wheels alone were wrong.',
      },
      {
        title: 'See the error grow',
        say: `<p>Click near the end of the match, about <b>170 seconds</b>.</p>`,
        do: () => [click(moment(170))],
        done: () => near(170, 9),
        after: 'After three minutes of driving, the wheels alone have drifted. The camera keeps pulling the real estimate back.',
      },
      {
        title: 'Draw the planned path',
        say: `<p>Drag <b>Auto / Trajectory</b> into Poses. It is a list of poses, so AdvantageScope can draw it as a <b>Trajectory</b>. If it does not pick that itself, choose it from the icon menu.</p>`,
        do: () => [drag(field('NT/Auto/Trajectory'), list(P2)), ...style(P2, 'Trajectory', 'Trajectory')],
        done: () => of(f2(), '/Auto/Trajectory')?.type === 'trajectory',
        after: 'Go back to auto on the timeline to see whether the robot followed the line.',
      },
      {
        title: 'Objects that belong to a robot',
        say: `<p>Some things only make sense on a robot. Drag <b>Drive / ModuleStates</b> onto the <b>Pose</b> entry itself. It hangs underneath, and arrows show where each wheel is going.</p><p>To add something <i>beside</i> the robot instead, drop it on the word <b>Poses</b>.</p>`,
        do: () => [click(moment(12)), drag(field('NT/Drive/ModuleStates'), source(P2, 'Drive/Pose'))],
        done: () => of(f2(), '/Drive/ModuleStates')?.type === 'swerveModuleVelocities',
      },
      {
        title: 'Lines to what the camera sees',
        say: `<p>Drag <b>Vision / TagPoses</b> onto the <b>Pose</b> entry. It becomes a <b>Vision Target</b>: a line from the robot to each tag the camera sees now.</p>`,
        do: () => [click(moment(28)), drag(field('NT/Vision/TagPoses'), source(P2, 'Drive/Pose'))],
        done: () => of(f2(), '/Vision/TagPoses')?.type === 'vision',
      },
      {
        title: 'Where did we spend our time?',
        say: `<p>Clear the list with the <b>bin</b> icon. Drag <b>Drive / Pose</b> in again and choose <b>Heatmap</b>, then <b>Teleop</b>.</p>`,
        do: () => [click(hub(`.${P2} .clear`)), wait(300), choice('Clear All'), drag(field('NT/Drive/Pose'), list(P2)), ...style(P2, 'Drive/Pose', 'Heatmap', 'Teleop')],
        done: () => of(f2(), '/Drive/Pose')?.type === 'heatmap' && of(f2(), '/Drive/Pose')?.options.timeRange === 'teleop',
        why: 'Scouts and drivers love this one. Bright spots are where the robot stood still. Is that where it scores, or where it was stuck?',
      },
      {
        title: 'Zoom, move and follow',
        say: `<p>Scroll on the field to zoom and drag to move. Or let the camera follow: <b>right-click</b> the field and choose <b>Locked to Robot</b>.</p>`,
        do: () => [...style(P2, 'Drive/Pose', 'Robot'), wheel(hub('.field-2d-scroll'), -500), rightClick(hub('.field-2d-scroll', {fx: 0.45})), wait(500), choice('Locked to Robot')],
        done: () => view().trackingMode === 1,
        after: '“Locked to Robot & Rotation” also turns the field, so the robot always points the same way.',
      },
      {
        title: 'Turn the map',
        say: `<p>Match the map to where you sat. Click one of the <b>Orientation</b> arrows. The <b>Size</b> buttons set the robot's size: 30, 27 or 24 inches.</p>`,
        do: () => [click(hub('.orientation-switcher > div', {nth: 1})), click(hub('.size-switcher > div', {nth: 1}))],
        done: () => f2().orientation !== 0 && f2().size !== 30,
      },
      {
        title: 'Choose another field',
        say: `<p>The <b>Field</b> list has every recent FRC and FTC game. This practice copy has three. Choose <b>Evergreen</b>, a plain field with no game on it.</p>`,
        do: () => [choose(hub('.field-select'), evergreen('field2ds'))],
        done: () => /Evergreen/.test(f2().field),
      },
      {
        title: 'Every object the 2D field can draw',
        say: `<table><tr><td>Robot, Ghost</td><td>One pose or a list of poses</td></tr><tr><td>Trajectory</td><td>A list of points, as a line</td></tr><tr><td>Heatmap</td><td>Where the time went</td></tr><tr><td>Arrow</td><td>A direction, from the centre, back or front</td></tr><tr><td>Camera</td><td>A camera's pose, which can have targets of its own</td></tr><tr><td>Vision Target</td><td>Line from its robot or camera</td></tr><tr><td>Swerve Module Velocities</td><td>Wheel arrows, on a robot</td></tr><tr><td>Rotation Override</td><td>Turns a robot by a separate gyro value</td></tr></table><p>The <b>?</b> icon above the list shows the same, with the data each one needs.</p>`,
        do: () => [click(hub(`.${P2} .help`))],
        done: () => !!win('help'),
      },
    ],
  },
  {
    id: 'coordinates',
    title: 'Where is zero? Coordinate systems',
    about: 'Fix a robot that shows up on the wrong side',
    scene: {logs: ['match'], open: ['NT', 'NT/Drive'], time: 14, prefs: {skipFRCCoordinateSystemWarning: true, coordinateSystem: 'center-red'}, tabs: [['Field2d', {field: F2, orientation: 0, size: 30, sources: [item('robot', 'NT:/Drive/Pose', 'Pose2d', {bumpers: ''})]}]]},
    steps: [
      {
        title: 'Something is wrong here',
        say: `<p>In this window, the robot is far from where it really was. The data is fine. AdvantageScope and the robot code just disagree about <b>where zero is</b>.</p>
          <ul><li>Until 2026, WPILib put zero at the <b>blue wall corner</b>.</li><li>From 2027, zero is the <b>centre of the field</b>, with +X pointing away from the red wall.</li></ul><p>Our 2026 robot uses the blue wall. This window is set to the new way.</p>`,
      },
      {
        title: 'Open the preferences',
        say: `<p>Choose <b>App</b>, then <b>Show Preferences…</b> (or ${kbd('Ctrl+,')}).</p>`,
        do: () => [menu('App', 'Show Preferences...')],
        done: () => !!win('preferences'),
      },
      {
        title: 'Choose the right system',
        say: `<p>Set <b>Coordinate System</b> to <b>Automatic</b> and press OK. Automatic picks the usual system for the season of the field you chose.</p>`,
        do: () => [choose(inside('preferences', '#coordinateSystem'), 'automatic'), click(inside('preferences', '#confirm'))],
        done: () => app.prefs.coordinateSystem === 'automatic' && !win('preferences'),
        after: 'The robot jumped to the right place.',
        why: 'If your 2027 code runs on the 2026 field, Automatic guesses the old system. AdvantageScope warns you about this. Then choose Center/Red yourself.',
      },
      {
        title: 'The four systems',
        say: `<table><tr><th>Name</th><th>Zero is</th><th>Used by</th></tr><tr><td>Center/Red</td><td>Centre of the field</td><td>FRC from 2027</td></tr><tr><td>Blue Wall</td><td>Blue corner, on the right</td><td>FRC 2023 to 2026</td></tr><tr><td>Alliance Wall</td><td>Your own alliance's corner</td><td>FRC 2022</td></tr><tr><td>Center/Rotated</td><td>Centre, turned a quarter</td><td>FTC 2024 to 2027</td></tr></table>`,
        quiz: {options: ['The odometry is broken', 'The coordinate system is set wrongly', 'The gyro is upside down'], right: 1, because: 'A perfect path in the wrong place is almost always the coordinate system.', hint: 'The question: the robot drives a perfect path, but half a field away. The shape is right, so the data is right.'},
      },
    ],
  },
  {
    id: 'field-3d',
    title: '3D Field',
    about: 'Robot, moving parts, game pieces, tags and vision in 3D',
    scene: {logs: ['match'], open: ['NT', 'NT/Drive'], time: 28, tabs: [['Field3d', {sources: [], game: F2}, '', BESIDE_HUB]], setup: () => waitFor3d()},
    steps: [
      {
        title: 'The robot in 3D',
        say: `<p>Drag <b>Drive / Pose3d</b> into <b>Poses</b>. A plain Pose2d works too, but a Pose3d also has height and tilt, so you can see the robot go over a bump.</p>`,
        do: () => [drag(field('NT/Drive/Pose3d'), list(P3))],
        done: () => has(f3().sources, '/Drive/Pose3d'),
      },
      {
        title: 'Look around',
        say: `<p><b>Drag</b> to turn the camera, <b>right-drag</b> to slide it, <b>scroll</b> to zoom. The keys ${kbd('W')} ${kbd('A')} ${kbd('S')} ${kbd('D')}, ${kbd('Q')} and ${kbd('E')} move you, and ${kbd('I')} ${kbd('J')} ${kbd('K')} ${kbd('L')} turn you.</p>`,
        before: () => (was = JSON.stringify(view().cameraPosition)),
        do: () => [drag(canvas(0.6, 0.4), {dx: 190, dy: -30}), wheel(canvas(), -400), wait(500)],
        done: () => was !== null && JSON.stringify(view().cameraPosition) !== was,
      },
      {
        title: 'Game pieces',
        say: `<p>The robot also logs the balls (fuel) it can track. Drag <b>Field / FuelInAir</b> into Poses and choose <b>Game Piece</b>, then <b>Fuel</b>. Do the same for <b>FuelOnFloor</b>.</p>`,
        do: () => [drag(field('NT/Field/FuelInAir'), list(P3)), ...style(P3, 'FuelInAir', 'Game Piece', 'Fuel'), drag(field('NT/Field/FuelOnFloor'), list(P3)), ...style(P3, 'FuelOnFloor', 'Game Piece', 'Fuel')],
        done: () => of(f3(), '/Field/FuelInAir')?.type === 'gamePiece',
        after: 'Press Space and watch the shots fly.',
      },
      {
        title: 'Vision targets',
        say: `<p>Drag <b>Vision / TagPoses</b> onto the <b>Pose3d</b> entry. If it says <b>Component</b>, click its icon and choose <b>Vision Target</b>. Lines go from the robot to the tags the camera sees.</p>`,
        do: () => [drag(field('NT/Vision/TagPoses'), source(P3, 'Drive/Pose3d')), ...style(P3, 'TagPoses', 'Vision Target')],
        done: () => of(f3(), '/Vision/TagPoses')?.type === 'vision',
      },
      {
        title: 'Draw your own AprilTags',
        say: `<p>The 2026 field has its tags already. For a home-made field you can draw them yourself. Drag <b>Vision / TagPoses</b> onto the word <b>Poses</b>, so that it does not go under the robot, and choose <b>AprilTag</b>, then <b>36h11</b>. Then drag <b>Vision / TagIds</b> onto that entry to number them.</p>`,
        do: () => [drag(field('NT/Vision/TagPoses'), list(P3)), ...style2('AprilTag', '36h11'), drag(field('NT/Vision/TagIds'), lastItem())],
        done: () => f3().sources?.some((s) => s.type === 'aprilTag') && f3().sources?.some((s) => s.type === 'aprilTagIDs'),
      },
      {
        title: 'Swerve arrows and paths',
        say: `<p>The other objects work as they do on the 2D field. Drag <b>Drive / ModuleStates</b> onto the robot entry.</p>`,
        do: () => [drag(field('NT/Drive/ModuleStates'), source(P3, 'Drive/Pose3d'))],
        done: () => of(f3(), '/Drive/ModuleStates')?.type === 'swerveModuleVelocities',
      },
      {
        title: 'A mechanism on the robot',
        say: `<p>Drag <b>Superstructure / Mechanism</b> onto the robot entry. The flat drawing that robot code makes is stood up inside the 3D robot. Its icon menu switches between the <b>XZ</b> plane (side view) and the <b>YZ</b> plane (front view).</p>`,
        do: () => [drag(field('NT/Superstructure/Mechanism'), source(P3, 'Drive/Pose3d'))],
        done: () => of(f3(), '/Superstructure/Mechanism')?.type === 'mechanism',
      },
      {
        title: 'Which way does this pose point?',
        say: `<p><b>Axes</b> draws three arrows at a pose: red is X (forward), green is Y (left), blue is Z (up). Use it when a camera or an arm looks backwards.</p><p>Drag <b>Drive / Pose3d</b> onto the word <b>Poses</b> once more and choose <b>Axes</b>.</p>`,
        do: () => [drag(field('NT/Drive/Pose3d'), list(P3)), ...style2('Axes')],
        done: () => f3().sources?.some((s) => s.type === 'axes'),
      },
      {
        title: 'Every object in 3D',
        say: `<p>These exist only in 3D, besides all the 2D ones:</p><table><tr><td>Component</td><td>A moving part of a custom robot model</td></tr><tr><td>Mechanism</td><td>A Mechanism2d on the robot</td></tr><tr><td>Game Piece</td><td>The balls, cubes or notes of the season</td></tr><tr><td>AprilTag, AprilTag IDs</td><td>Tags and their numbers</td></tr><tr><td>Axes</td><td>X, Y and Z arrows</td></tr><tr><td>Cone</td><td>Points at something, with the tip at the front, back or centre</td></tr><tr><td>Camera</td><td>A camera you can look through</td></tr></table>`,
      },
    ],
  },
  {
    id: 'cameras',
    title: '3D cameras and picture quality',
    about: 'Ride along, sit in the driver station, look through a camera',
    scene: {logs: ['match'], open: ['NT', 'NT/Drive'], time: 28, tabs: [['Field3d', {game: F2, sources: [robot3(), item('gamePiece', 'NT:/Field/FuelInAir', 'Translation3d[]', {variant: 'Fuel'}), item('gamePiece', 'NT:/Field/FuelOnFloor', 'Translation3d[]', {variant: 'Fuel'})]}, '', BESIDE_HUB]], setup: () => waitFor3d()},
    steps: [
      {
        title: 'Follow the robot',
        say: `<p><b>Right-click</b> the 3D view without dragging. Choose <b>Orbit Robot</b>. The camera now moves with the robot.</p>`,
        do: () => [rightClick(canvas()), wait(500), choice('Orbit Robot'), wait(600)],
        done: () => view().cameraIndex === -2,
      },
      {
        title: 'Sit where your driver sits',
        say: `<p>Right-click, <b>Driver Station</b>, <b>Blue 2</b>. This is the view from behind the glass. <b>Auto</b> reads your station from the log.</p>`,
        do: () => [rightClick(canvas()), wait(500), choice('Driver Station', 'Blue 2'), wait(600)],
        done: () => view().cameraIndex === -5,
        why: 'Can the driver even see the intake from there? Now you know before the event.',
      },
      {
        title: 'Look through a robot camera',
        say: `<p>Each robot model has its own cameras. Right-click and choose <b>Front Camera</b>.</p>`,
        do: () => [rightClick(canvas()), wait(500), choice('Front Camera'), wait(600)],
        done: () => view().cameraIndex >= 0,
        after: 'You can check what a camera would see before you mount it.',
      },
      {
        title: 'Zoom like a lens',
        say: `<p><b>FOV</b> is how wide the camera sees. Go back to <b>Orbit Field</b>, then right-click, <b>Set FOV</b>, type <code>80</code> and confirm.</p>`,
        do: () => [rightClick(canvas()), wait(400), choice('Orbit Field'), rightClick(canvas()), wait(400), choice('Set FOV'), waitFor(() => !!win('editFov')?.doc?.getElementById('fov')), type(inside('editFov', '#fov'), '80', {enter: false}), click(inside('editFov', '#confirm')), wait(300)],
        done: () => view().orbitFov === 80,
      },
      {
        title: 'Better picture or longer battery',
        say: `<p>Open the preferences. <b>3D Mode (Default)</b> has three levels:</p><ul><li><b>Cinematic</b>: shadows and reflections. Needs a good graphics card.</li><li><b>Standard</b>: for most laptops.</li><li><b>Low Power</b>: fewer frames, to save battery at events.</li></ul><p>Choose <b>Cinematic</b> and press OK. If this page gets slow, set it back.</p>`,
        do: () => [...openPreferences(), choose(inside('preferences', '#field3dModeAc'), 'cinematic'), click(inside('preferences', '#confirm')), wait(800)],
        done: () => app.prefs.field3dModeAc === 'cinematic',
      },
      {
        title: 'A different setting on battery',
        say: `<p>Open the preferences again. Set <b>3D Mode (Default)</b> to <b>Standard</b> and <b>3D Mode (Battery)</b> to <b>Low Power</b>. AdvantageScope switches by itself when you unplug the laptop.</p>`,
        do: () => [...openPreferences(), choose(inside('preferences', '#field3dModeAc'), 'standard'), choose(inside('preferences', '#field3dModeBattery'), 'low-power'), click(inside('preferences', '#confirm')), wait(500)],
        done: () => app.prefs.field3dModeBattery === 'low-power' && app.prefs.field3dModeAc === 'standard',
      },
      {
        title: 'Two cameras at once',
        say: `<p>Click the <b>pop-out</b> button at the top right (two squares), or press ${kbd('Ctrl+Shift+T')}. The new window has its own camera. Put it beside the main one and pick another view.</p>`,
        do: () => [click(hub('.tab-control.popup')), waitFor(() => !!win('satellite')?.win), wait(900)],
        done: () => !!win('satellite'),
      },
    ],
  },
  {
    id: 'video',
    title: 'Match video beside the log',
    about: 'Load a video, line it up, watch both together',
    scene: {logs: ['match'], time: 5, tabs: [['Video', null], ['LineGraph', {leftSources: [line('NT:/Power/BatteryVoltage', '#e5b31b')]}]]},
    steps: [
      {
        title: 'Three ways to load a video',
        say: `<p>The three buttons at the bottom left load a video from:</p><ol><li>a <b>file</b> on your computer,</li><li>a <b>YouTube link</b> you copied,</li><li><b>The Blue Alliance</b>, which finds your match by itself. For that, put a free key in the preferences.</li></ol><p>Click the first one, choose <b>Practice Q14.mp4</b> in the Videos folder and open it. It is an animation of this same match.</p>`,
        do: () => [click(hub('.video-source button', {nth: 0})), waitFor(() => !!desk.root.querySelector('.fd-place, .fd-row')), click(ui('.fd-place', {text: 'Videos'})), wait(400), click(file('Practice Q14.mp4')), click(button('ok')), wait(1200)],
        done: () => did('video'),
        after: 'The bar at the bottom fills up as the pictures are read.',
      },
      {
        title: 'It lines itself up',
        say: `<p>AdvantageScope watches the score display in the video, finds the end of auto, and matches it with the log. When it succeeds, the <b>lock</b> beside the bar closes.</p><p>Wait for that. It takes a few seconds.</p>`,
        do: () => [waitFor(() => locked(), 60000)],
        done: () => locked(),
      },
      {
        title: 'Watch a moment',
        say: `<p>Click on the timeline near <b>20 seconds</b>. The video goes to that moment too. Press ${kbd('Space')} and they play together.</p>`,
        do: () => [click(moment(20)), keys('Space'), wait(2500, 900), keys('Space')],
        done: () => near(22, 6),
        why: 'When the video shows the robot stop, the log at that same moment tells you why.',
      },
      {
        title: 'Unlock it',
        say: `<p>If the video was not lined up, you do it by hand. Click the <b>lock</b> (or press ${kbd('↑')}) to unlock it.</p>`,
        do: () => [click(hub('.video-timeline-section button'))],
        done: () => !locked() && did('video'),
      },
      {
        title: 'Line it up by hand',
        say: `<p>Now the video has its own controls:</p><table><tr><td>${kbd('/')}</td><td>Play or pause the video</td></tr><tr><td>${kbd('→')} ${kbd('←')}</td><td>One picture forward or back</td></tr><tr><td>${kbd('>')} ${kbd('<')}</td><td>Five seconds forward or back</td></tr></table><p>Find the moment the robot starts to move, select the start of auto on the timeline, and press the lock again.</p>`,
        do: () => [click(hub('.video-timeline-controls button', {nth: 0})), click(hub('.video-timeline-controls button', {nth: 3})), wait(300), click(hub('.video-timeline-section button'))],
        done: () => locked(),
        after: 'Locked again. This time you did it.',
      },
    ],
  },
];

const evergreen = (kind) => app.assets[kind].find((f) => /Evergreen/.test(f.id) && !f.isFTC)?.id;
const waitFor3d = async () => {
  for (let i = 0; i < 60 && !view().cameraPosition; i++) await new Promise((r) => setTimeout(r, 100));
};
const lastEntry = () => [...hubWin().document.querySelectorAll(`.${P3} .list > .item`)].filter((e) => e.getBoundingClientRect().width).at(-1);
const lastItem = () => ({find: () => lastEntry()?.querySelector('.key-container'), fx: 0.4, fy: 0.5});
const style2 = (...rows) => [click({find: () => lastEntry()?.querySelector('.type')}), wait(500), choice(...rows)];
const locked = () => {
  const b = hubWin().document.querySelectorAll('.video-timeline-section button');
  const seen = [...b].filter((x) => x.getBoundingClientRect().width > 0);
  return seen.length === 1 && [...b].indexOf(seen[0]) % 2 === 1;
};
