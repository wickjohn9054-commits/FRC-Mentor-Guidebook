import {$, NT, app, choice, choose, click, drag, field, has, hub, hubWin, inside, item, kbd, keys, line, list, moment, near, on, point, sel, source, style, tab, tabs, time, type, typeIs, wait, waitFor, win} from './tools.js';

const S = 'swerve-sources';
const M = 'mechanism-sources';
const P = 'points-sources';
const of = (s, key) => s.sources?.find((x) => x.logKey === NT + key);

export default [
  {
    id: 'swerve',
    title: 'Swerve',
    about: 'Four wheels: where they should point and where they do',
    scene: {logs: ['match'], open: ['NT', 'NT/Drive'], time: 12, tabs: [['Swerve', {sources: [], maxSpeed: 4.5, sizeX: 0.6, sizeY: 0.6, orientation: 0}], ['LineGraph', {}]]},
    steps: [
      {
        title: 'What the wheels are doing',
        say: `<p>A swerve robot steers and drives each wheel on its own. Drag <b>Drive / ModuleStates</b> into <b>Sources</b>. Each arrow shows one wheel's direction and speed.</p>`,
        do: () => [drag(field('NT/Drive/ModuleStates'), list(S))],
        done: () => has(on('Swerve').sources, '/Drive/ModuleStates'),
        code: {java: `SwerveModuleVelocity[] states = getModuleStates();
Telemetry.log("Drive/ModuleStates", states);
// Called SwerveModuleState before 2027. Both still work here.`},
      },
      {
        title: 'What they were told to do',
        say: `<p>Add <b>Drive / ModuleSetpoints</b>. It gets its own colour. When both arrows lie on top of each other, the module does as it is told.</p>`,
        do: () => [drag(field('NT/Drive/ModuleSetpoints'), list(S))],
        done: () => has(on('Swerve').sources, '/Drive/ModuleSetpoints'),
      },
      {
        title: 'Find the bad wheel',
        say: `<p>The robot is driving at about <b>145 seconds</b>. Go there and look at all four corners.</p>`,
        do: () => [click(moment(145))],
        done: () => near(145, 2),
      },
      {
        title: 'Which one is it?',
        say: `<p>Three corners have matching arrows. One does not. The front of the robot is at the right here, where the small arrow in the middle of the frame points.</p>`,
        quiz: {options: ['Front left', 'Front right', 'Back left', 'Back right'], right: 1, because: 'The front right module stopped following its target at 130 seconds. Check its steering motor, belt and wiring.', hint: 'Find the corner where the two colours point in different directions.'},
        
      },
      {
        title: 'Add speed and heading',
        say: `<p>Drag <b>Drive / Speeds</b> in for the speed of the whole robot (<b>Robot Velocities</b>). Drag <b>Drive / Rotation</b> in to turn the drawing with the gyro.</p>`,
        do: () => [drag(field('NT/Drive/Speeds'), list(S)), drag(field('NT/Drive/Rotation'), list(S))],
        done: () => of(on('Swerve'), '/Drive/Speeds')?.type === 'robotVelocities' && !!of(on('Swerve'), '/Drive/Rotation'),
      },
      {
        title: 'Match the order of your modules',
        say: `<p>If the arrows are in the wrong corners, your code lists the modules in another order. Click the icon beside <b>ModuleStates</b> and look at <b>Arrangement</b>. Ours is <b>FL/FR/BL/BR</b>: front left, front right, back left, back right.</p><p>Pick another one to see it go wrong, then put it back.</p>`,
        do: () => [...style(S, 'ModuleStates', 'Arrangement', 'FR/FL/BR/BL'), wait(900), ...style(S, 'ModuleStates', 'Arrangement', 'FL/FR/BL/BR'), run(() => (swapped = true))],
        before: () => (swapped = false),
        done: () => {
          const a = of(on('Swerve'), '/Drive/ModuleStates')?.options.arrangement;
          if (a !== '0,1,2,3') swapped = true;
          return swapped && a === '0,1,2,3';
        },
      },
      {
        title: 'Your robot, your numbers',
        say: `<p>Set <b>Max Speed</b> to your robot's top speed, so a full-length arrow means full speed. <b>Frame Size</b> is the distance between wheels, front to back and left to right. The arrows under <b>Orientation</b> turn the drawing.</p><p>Set the max speed to <b>5</b>.</p>`,
        do: () => [type(hub('.max-speed'), '5')],
        done: () => on('Swerve').maxSpeed === 5,
      },
    ],
  },
  {
    id: 'mechanism',
    title: 'Mechanism',
    about: 'A moving stick drawing of your arm, hood or intake',
    scene: {logs: ['match'], open: ['NT', 'NT/Superstructure'], time: 9, tabs: [['Mechanism', []]]},
    steps: [
      {
        title: 'Show the mechanism',
        say: `<p>WPILib code can draw a mechanism with lines: a <b>Mechanism2d</b>. Drag the <b>Superstructure / Mechanism</b> table into <b>Sources</b>.</p>`,
        do: () => [drag(field('NT/Superstructure/Mechanism'), list(M))],
        done: () => (Array.isArray(on('Mechanism')) ? on('Mechanism') : (on('Mechanism').sources ?? [])).length === 1,
        code: {java: `private final Mechanism2d drawing = new Mechanism2d(1.4, 1.0);
private final MechanismLigament2d intake =
    drawing.getRoot("intake", 1.0, 0.18)
           .append(new MechanismLigament2d("arm", 0.35, 90));

public void periodic() {
  intake.setAngle(getIntakeAngle());
  Telemetry.log("Superstructure/Mechanism", drawing); // every loop
}`},
      },
      {
        title: 'Play it',
        say: `<p>Press ${kbd('Space')}. Watch the intake drop, the wheel spin and the hood tilt as the robot collects and shoots.</p>`,
        do: () => [keys('Space'), wait(3500, 900), keys('Space')],
        before: () => (from = time()),
        done: () => from !== null && time() !== null && time() - from > 0.4 && sel().getMode() !== 2,
        why: 'This works in simulation as well. You can test an arm before it is built.',
      },
      {
        title: 'More than one',
        say: `<p>You can add several mechanisms, and they are drawn on top of each other. A common trick is one for the <b>target</b> and one for the <b>real</b> position. Hide either with the eye.</p>`,
      },
    ],
  },
  {
    id: 'points',
    title: 'Points',
    about: 'Plot dots, such as tag corners from a camera',
    scene: {logs: ['match'], open: ['NT', 'NT/Vision'], time: 19, tabs: [['Points', {sources: [], width: 1000, height: 1000, orientation: 'xr,yu', origin: 'll'}]]},
    steps: [
      {
        title: 'Show the corners the camera found',
        say: `<p>Vision software finds the four corners of each AprilTag. Drag <b>Vision / TargetCorners</b> into <b>Sources</b>.</p>`,
        do: () => [drag(field('NT/Vision/TargetCorners'), list(P))],
        done: () => has(on('Points').sources, '/Vision/TargetCorners'),
      },
      {
        title: 'Set the size of the picture',
        say: `<p>The dots are in camera pixels. Our camera makes pictures of 1280 by 800. Set <b>Dimensions</b> to <b>1280</b> and <b>800</b>.</p>`,
        do: () => [type(hub('.dimensions-width'), '1280'), type(hub('.dimensions-height'), '800')],
        done: () => on('Points').width === 1280 && on('Points').height === 800,
      },
      {
        title: 'Which way is up?',
        say: `<p>In a picture, zero is the <b>upper left</b> corner and Y grows <b>downwards</b>. Set <b>Orientation</b> to <b>+X right, +Y down</b> and <b>Origin</b> to <b>Upper Left</b>.</p>`,
        do: () => [choose(hub('select.orientation'), 'xr,yd'), choose(hub('select.origin'), 'Upper Left')],
        done: () => on('Points').orientation === 'xr,yd' && on('Points').origin === 'ul',
        after: 'Now it looks like the camera picture: three small squares, one for each tag.',
      },
      {
        title: 'Colour them in groups of four',
        say: `<p>Four dots make one tag. Click the icon, choose <b>Group Size</b>, then <b>4</b>. Each tag gets its own colour.</p>`,
        do: () => style(P, 'TargetCorners', 'Group Size', '4'),
        done: () => of(on('Points'), '/Vision/TargetCorners')?.options.groupSize === '4',
      },
      {
        title: 'Change the symbol',
        say: `<p>Choose between <b>Plus</b>, <b>Cross</b> and <b>Circle</b>, and three sizes. Pick <b>Circle</b>.</p><p>If your X and Y values are two separate lists, add one list, then drag the other one onto it.</p>`,
        do: () => style(P, 'TargetCorners', 'Circle'),
        done: () => of(on('Points'), '/Vision/TargetCorners')?.type === 'circle',
      },
    ],
  },
  {
    id: 'joysticks',
    title: 'Joysticks',
    about: 'What the drivers pressed, and when',
    scene: {logs: ['match'], time: 60, tabs: [['Joysticks', ['None', 'None', 'None', 'None', 'None', 'None']], ['LineGraph', {}]]},
    steps: [
      {
        title: 'Choose the controllers',
        say: `<p>The log has the driver's sticks and buttons. Set <b>0:</b> to <b>Xbox Controller (White)</b>.</p>`,
        do: () => [choose(hub('.joystick-selector select', {nth: 0}), pad(/Xbox/))],
        done: () => /Xbox/.test(sticks()[0]),
      },
      {
        title: 'Add the operator',
        say: `<p>The second person uses a PlayStation controller. Set <b>1:</b> to it. If your controller is not in the list, choose <b>Generic Joystick</b>, which shows every button and axis in a grid.</p>`,
        do: () => [choose(hub('.joystick-selector select', {nth: 1}), pad(/PS4/))],
        done: () => /PS4/.test(sticks()[1]),
      },
      {
        title: 'Play it back',
        say: `<p>Press ${kbd('Space')} and watch the sticks move and the buttons light up.</p>`,
        before: () => (from = time()),
        do: () => [keys('Space'), wait(3000, 900), keys('Space')],
        done: () => from !== null && time() - from > 0.4 && sel().getMode() !== 2,
        why: '"I was pressing the button!" Now you can check, kindly. If the button lit up and nothing moved, look at the robot. If it did not, look at the driver station.',
      },
      {
        title: 'When there is no data',
        say: `<p>Joystick data is saved in WPILib logs (if joystick logging is on), AdvantageKit logs and Driver Station logs. It is <b>not</b> sent over a live NetworkTables connection by plain WPILib code.</p>`,
        code: {title: 'Turn on joystick logging', java: `// In your Robot constructor.
// Records NetworkTables, the driver station and the joysticks.
DataLogManager.start();
DriverStation.startDataLog(DataLogManager.getLog(), true);`},
      },
    ],
  },
  {
    id: 'metadata',
    title: 'Metadata',
    about: 'Which code was on the robot?',
    scene: {logs: ['match'], tabs: [['Metadata', null]]},
    steps: [
      {
        title: 'Facts about the log',
        say: `<p>This tab needs no setup. It lists every value in a table called <b>Metadata</b>: robot name, code version, who built it.</p>`,
        do: () => [point(hub('.metadata-table'), 1500)],
      },
      {
        title: 'Why save the code version?',
        say: `<p>Two weeks after an event, nobody remembers which code ran in match 14. If the log says so, you can open exactly that version.</p>`,
        code: {title: 'Save it in your code', java: `TelemetryTable metadata = Telemetry.getTable("Metadata");
metadata.log("RobotName", "Practice robot");
metadata.log("GitSHA", BuildConstants.GIT_SHA);
metadata.log("BuildDate", BuildConstants.BUILD_DATE);`},
        quiz: {options: ['The battery voltage', 'The Git version of the code', 'The score'], right: 1, because: 'Metadata is for facts that stay the same for the whole log.', hint: 'The question: which of these belongs in Metadata? It should not change during the match.'},
      },
    ],
  },
];
let from = null;
let swapped = false;
import {run} from './tools.js';
const pad = (re) => app.assets.joysticks.find((j) => re.test(j.name)).name;
const sticks = () => {
  const c = on('Joysticks');
  return Array.isArray(c) ? c : [];
};
