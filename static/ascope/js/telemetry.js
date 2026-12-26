// What the pretend robot code logs. The same list feeds the match log on disk and
// the live connection, so a field has the same name in both.
import {autoTrajectory, DT, MATCH, MODULES, Robot} from './robot.js';

// ---------------------------------------------------------------- packing values

const text = new TextEncoder();
const f64 = (...v) => new Uint8Array(new Float64Array(v).buffer);
const pose2 = (p) => [p.x, p.y, p.h];

/** WPILib struct layouts, as robot code publishes them under /.schema. */
export const STRUCTS = {
  Rotation2d: 'double value',
  Translation2d: 'double x;double y',
  Pose2d: 'Translation2d translation;Rotation2d rotation',
  Quaternion: 'double w;double x;double y;double z',
  Rotation3d: 'Quaternion q',
  Translation3d: 'double x;double y;double z',
  Pose3d: 'Translation3d translation;Rotation3d rotation',
  ChassisVelocities: 'double vx;double vy;double omega',
  SwerveModuleVelocity: 'double velocity;Rotation2d angle',
};

// A very small protobuf writer: enough for the command scheduler and its description.
const varint = (n) => {
  const out = [];
  while (n > 127) (out.push((n % 128) | 128), (n = Math.floor(n / 128)));
  return [...out, n];
};
const pInt = (id, n) => [...varint(id * 8), ...varint(n)];
const pBytes = (id, b) => [...varint(id * 8 + 2), ...varint(b.length), ...b];
const pText = (id, s) => pBytes(id, text.encode(s));
const pDouble = (id, v) => [...varint(id * 8 + 1), ...f64(v)];
const KIND = {double: 1, uint32: 13, string: 9, bool: 8, message: 11};
/** Describes messages the way protoc does (a FileDescriptorProto). */
function describe(file, pkg, messages) {
  return new Uint8Array([
    ...pText(1, file),
    ...pText(2, pkg),
    ...Object.entries(messages).flatMap(([name, fields]) =>
      pBytes(4, [
        ...pText(1, name),
        ...fields.flatMap(([field, id, type, repeated]) =>
          pBytes(2, [...pText(1, field), ...pInt(3, id), ...pInt(4, repeated ? 3 : 1), ...pInt(5, KIND[type] ?? KIND.message), ...(KIND[type] ? [] : pText(6, `.${pkg}.${type}`))]),
        ),
      ]),
    ),
    ...pText(12, 'proto3'),
  ]);
}
const SCHEDULER = describe('scheduler.proto', 'wpi.proto', {
  ProtobufMechanism: [['name', 1, 'string']],
  ProtobufCommand: [
    ['id', 1, 'uint32'],
    ['parentId', 2, 'uint32'],
    ['name', 3, 'string'],
    ['priority', 4, 'uint32'],
    ['requirements', 5, 'ProtobufMechanism', true],
    ['lastTimeMs', 6, 'double'],
    ['totalTimeMs', 7, 'double'],
    ['isDefaultCommand', 8, 'bool'],
  ],
  ProtobufScheduler: [
    ['queuedCommands', 1, 'ProtobufCommand', true],
    ['runningCommands', 2, 'ProtobufCommand', true],
    ['lastTimeMs', 3, 'double'],
  ],
});
const packScheduler = (robot) =>
  new Uint8Array([
    ...robot.commands.flatMap((c) =>
      pBytes(2, [
        ...pInt(1, c.id),
        ...(c.parentId === undefined ? [] : pInt(2, c.parentId)),
        ...pText(3, c.name),
        ...c.requirements.flatMap((r) => pBytes(5, pText(1, r))),
        ...pDouble(6, 0.08),
        ...pDouble(7, 4.2),
        ...(c.isDefault ? pInt(8, 1) : []),
      ]),
    ),
    ...pDouble(3, 0.31),
  ]);

const pack = {
  Pose2d: (p) => f64(...pose2(p)),
  'Pose2d[]': (list) => f64(...list.flatMap(pose2)),
  Pose3d: (p) => f64(...p.t, ...p.q),
  'Pose3d[]': (list) => f64(...list.flatMap((p) => [...p.t, ...p.q])),
  'Translation2d[]': (list) => f64(...list.flat()),
  'Translation3d[]': (list) => f64(...list.flat()),
  ChassisVelocities: (r) => f64(r.vx, r.vy, r.omega),
  'SwerveModuleVelocity[]': (list) => f64(...list.flatMap((m) => [m.v, m.a])),
};

// ---------------------------------------------------------------- the fields

const unit = (u) => ({unit: u});
const round = (v, n = 1000) => Math.round(v * n) / n;
let trajectory = null;

// Where the tags on the blue hub are, from the 2026 field layout: x, y, yaw in degrees.
const TAGS = {24: [4.271, 4.638, 90], 25: [4.022, 4.39, 180], 26: [4.022, 4.034, 180], 27: [4.271, 3.43, 270]};
const tagPose = (id) => {
  const [x, y, yaw] = TAGS[id];
  const half = (yaw * Math.PI) / 360;
  return {t: [x, y, 1.124], q: [Math.cos(half), 0, 0, Math.sin(half)]};
};

/** [topic, type, value(robot), properties, seconds between samples] */
const FIELDS = [
  ['/Drive/Pose', 'struct:Pose2d', (r) => r.estimate, {source: 'Pose estimator: wheels, gyro and camera together'}],
  ['/Drive/WheelOnlyPose', 'struct:Pose2d', (r) => r.odometry, {source: 'Wheels and gyro only'}],
  ['/Drive/Pose3d', 'struct:Pose3d', (r) => ({...r.pose3d, t: [r.estimate.x, r.estimate.y, r.pose.z]})],
  ['/Drive/Speeds', 'struct:ChassisVelocities', (r) => r],
  ['/Drive/ModuleStates', 'struct:SwerveModuleVelocity[]', (r) => r.states],
  ['/Drive/ModuleSetpoints', 'struct:SwerveModuleVelocity[]', (r) => r.setpoints],
  ['/Drive/Rotation', 'double', (r) => r.pose.h, unit('radians')],
  ['/Drive/Speed', 'double', (r) => Math.hypot(r.vx, r.vy), unit('meters per second')],
  ...MODULES.flatMap(([name], i) => [
    [`/Drive/${name}/DriveCurrent`, 'double', (r) => r.drive[i], unit('amps'), 0.04],
    [`/Drive/${name}/SteerCurrent`, 'double', (r) => r.channels[4 + i], unit('amps'), 0.04],
    [`/Drive/${name}/SteerErrorDegrees`, 'double', (r) => (r.steerError[i] * 180) / Math.PI, unit('degrees'), 0.04],
  ]),
  ['/Flywheel/Velocity', 'double', (r) => r.flywheel, unit('rotations per second')],
  ['/Flywheel/Setpoint', 'double', (r) => r.flywheelTarget, unit('rotations per second')],
  ['/Flywheel/AppliedVolts', 'double', (r) => r.volts, unit('volts')],
  ['/Flywheel/SupplyCurrent', 'double', (r) => r.flywheelCurrent, unit('amps')],
  ['/Flywheel/Temperature', 'double', (r) => r.temperature, unit('celsius'), 0.5],
  ['/Flywheel/AtSpeed', 'boolean', (r) => r.flywheelTarget > 1 && Math.abs(r.flywheelTarget - r.flywheel) < 3],
  ['/Hood/Angle', 'double', (r) => r.hood, unit('degrees')],
  ['/Hood/Setpoint', 'double', (r) => r.hoodTarget, unit('degrees')],
  ['/Intake/Angle', 'double', (r) => r.intake, unit('degrees')],
  ['/Intake/Setpoint', 'double', (r) => r.intakeTarget, unit('degrees')],
  ['/Intake/RollerVelocity', 'double', (r) => round(r.roller), unit('rotations per second')],
  ['/Hopper/FuelCount', 'int', (r) => r.fuel],
  ['/Hopper/FuelScored', 'int', (r) => r.scored],
  ['/Superstructure/State', 'string', (r) => (!r.enabled ? 'Disabled' : r.does === 'shoot' ? (r.ready ? 'Shooting' : 'Spinning up') : r.does === 'intake' ? 'Collecting' : 'Driving')],
  ['/Vision/HasTarget', 'boolean', (r) => r.sees],
  ['/Vision/TagIds', 'int[]', (r) => r.tags],
  ['/Vision/TagPoses', 'struct:Pose3d[]', (r) => r.tags.map(tagPose), {}, 0.04],
  ['/Vision/TargetCorners', 'struct:Translation2d[]', (r) => r.corners.map(([x, y]) => [round(x, 10), round(y, 10)]), {}, 0.04],
  ['/Vision/RobotPose', 'struct:Pose2d', (r) => (r.sees ? r.vision : undefined), {}, 0.04],
  ['/Vision/LatencyMs', 'double', (r) => r.latency, unit('milliseconds'), 0.04],
  ['/Field/FuelOnFloor', 'struct:Translation3d[]', (r) => r.floor, {}, 0.1],
  ['/Field/FuelInAir', 'struct:Translation3d[]', (r) => r.air.map((b) => b.p)],
  ['/Robot/ComponentPoses', 'struct:Pose3d[]', (r) => r.parts],
  ['/Auto/Trajectory', 'struct:Pose2d[]', () => (trajectory ??= autoTrajectory())],
  ['/Auto/Routine', 'string', () => 'Left bump, two cycles'],
  ['/Scheduler', 'proto:wpi.proto.ProtobufScheduler', (r) => r, {}, 0.1],
  ['/Power/BatteryVoltage', 'double', (r) => r.voltage, unit('volts')],
  ['/Power/TotalCurrent', 'double', (r) => r.current, unit('amps')],
  ['/Power/ChannelCurrents', 'double[]', (r) => r.channels.map((c) => round(c, 100)), unit('amps'), 0.1],
  ['/Power/EnergyUsed', 'double', (r) => r.energy, unit('joules'), 0.5],
  ['/Power/Brownout', 'boolean', (r) => r.brownout],
  ['/Robot/LoopTimeMs', 'double', (r) => r.loopMs, unit('milliseconds')],
  ['/Robot/Messages', 'string', null], // sent by the console code below
  // The 2D side view of the shooter and intake (WPILib Mechanism2d).
  ['/Superstructure/Mechanism/.type', 'string', () => 'Mechanism2d'],
  ['/Superstructure/Mechanism/backgroundColor', 'string', () => '#20242C'],
  ['/Superstructure/Mechanism/dims', 'double[]', () => [1.4, 1]],
  ...mechanism('Intake', [0.4, 0.2], 'Arm', (r) => 90 + r.intake * 0.85, () => 0.36, (r) => (r.intaking ? '#3FB950' : '#E3B341'), 8),
  ...mechanism('Shooter', [0.92, 0.42], 'Hood', (r) => 90 - r.hood, () => 0.3, (r) => (r.ready ? '#3FB950' : '#58A6FF'), 7),
  ...mechanism('Flywheel', [0.92, 0.42], 'Spoke', (r) => round((r.flywheel * r.t * 40) % 360, 1), () => 0.09, () => '#F85149', 5),
  ...mechanism('Frame', [0.35, 0.16], 'Chassis', () => 0, () => 0.7, () => '#8B949E', 12),
  // WPILib alerts.
  ['/Alerts/.type', 'string', () => 'Alerts'],
  ['/Alerts/errors', 'string[]', (r) => r.alerts.errors],
  ['/Alerts/warnings', 'string[]', (r) => r.alerts.warnings],
  ['/Alerts/infos', 'string[]', (r) => r.alerts.infos],
  // Which match this is.
  ['/DriverStation/EventName', 'string', () => 'PRACTICE'],
  ['/DriverStation/MatchType', 'int', () => 2],
  ['/DriverStation/MatchNumber', 'int', (r) => r.match ?? 14],
  ['/DriverStation/IsRedAlliance', 'boolean', () => false],
  ['/DriverStation/StationNumber', 'int', () => 2],
  ['/DriverStation/MatchTime', 'double', (r) => Math.ceil(r.clock), unit('seconds')],
  ['/DriverStation/ControlWord/enabled', 'boolean', (r) => r.enabled],
  ['/DriverStation/ControlWord/robotMode', 'string', (r) => (r.phase === 'auto' || (r.phase === 'disabled' && r.t < MATCH.auto) ? 'Autonomous' : 'Teleoperated')],
  // Build information for the Metadata tab.
  ['/Metadata/ProjectName', 'string', () => 'Rebuilt-2026'],
  ['/Metadata/BuildDate', 'string', () => '2026-12-20 18:04:11'],
  ['/Metadata/GitSHA', 'string', () => '2f6c1ab7d1c94b1f8a4c57b3f1f0f2f8d0e4b6a9'],
  ['/Metadata/GitBranch', 'string', () => 'main'],
  ['/Metadata/GitDirty', 'string', (r) => (r.match === 8 ? 'Uncommitted changes' : 'All changes committed')],
  ['/Metadata/Robot', 'string', () => 'Paraducks 9609 (simulated)'],
];

function mechanism(root, at, name, angle, length, color, weight) {
  const base = `/Superstructure/Mechanism/${root}`;
  return [
    [`${base}/x`, 'double', () => at[0]],
    [`${base}/y`, 'double', () => at[1]],
    [`${base}/${name}/.type`, 'string', () => 'line'],
    [`${base}/${name}/angle`, 'double', angle],
    [`${base}/${name}/length`, 'double', length],
    [`${base}/${name}/color`, 'string', color],
    [`${base}/${name}/weight`, 'double', () => weight],
  ];
}

const same = (a, b) => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/** Watches a robot and reports each field when its value changes. */
export class Telemetry {
  constructor(robot) {
    this.robot = robot;
    this.last = new Map();
    this.due = new Map();
    this.fields = FIELDS.map(([topic, type, value, properties = {}, every = DT]) => ({topic, type, value, properties, every}));
    if (robot.mode === 'live')
      for (const [topic, v] of Object.entries(robot.tuning)) this.fields.push({topic, type: typeof v === 'boolean' ? 'boolean' : 'double', value: (r) => r.tuning[topic], properties: {}, every: DT, tunable: true});
    this.schemas = [
      ...Object.entries(STRUCTS).map(([name, s]) => ({topic: `/.schema/struct:${name}`, type: 'structschema', bytes: text.encode(s)})),
      {topic: '/.schema/proto:scheduler.proto', type: 'proto:FileDescriptorProto', bytes: SCHEDULER},
    ];
  }
  /** Turns a value into what goes on the wire: plain for simple types, bytes for structs. */
  static wire(field, value) {
    if (field.type.startsWith('struct:')) return pack[field.type.slice(7)](value);
    if (field.type.startsWith('proto:')) return packScheduler(value);
    return value;
  }
  /** Calls emit(field, value) for everything that changed at this step. */
  sample(emit) {
    const {robot} = this;
    for (const f of this.fields) {
      if (!f.value || robot.t < (this.due.get(f) ?? 0)) continue;
      const raw = f.value(robot);
      if (raw === undefined) continue;
      const v = Telemetry.wire(f, raw);
      if (this.last.has(f) && same(v, this.last.get(f))) continue;
      this.last.set(f, v);
      this.due.set(f, robot.t + f.every - DT / 2);
      emit(f, v);
    }
    const messages = this.fields.find((f) => f.topic === '/Robot/Messages');
    for (const line of robot.console) emit(messages, line);
  }
}

// ---------------------------------------------------------------- WPILOG files

/** Writes WPILib's .wpilog format straight into one growing buffer. */
export class LogWriter {
  constructor(extra = '') {
    this.bytes = new Uint8Array(1 << 20);
    this.view = new DataView(this.bytes.buffer);
    this.n = 0;
    this.ids = new Map();
    this.previous = new Map();
    const e = text.encode(extra);
    this.put(text.encode('WPILOG'));
    this.put([0, 1]); // version 1.0
    this.u32(e.length);
    this.put(e);
  }
  room(n) {
    if (this.n + n <= this.bytes.length) return;
    const bigger = new Uint8Array(Math.max(this.bytes.length * 2, this.n + n));
    bigger.set(this.bytes);
    this.bytes = bigger;
    this.view = new DataView(bigger.buffer);
  }
  put(b) {
    this.room(b.length);
    this.bytes.set(b, this.n);
    this.n += b.length;
  }
  u32(v) {
    this.room(4);
    this.view.setUint32(this.n, v, true);
    this.n += 4;
  }
  record(id, time, payload) {
    this.room(16 + payload.length);
    const us = Math.round(time * 1e6);
    this.bytes[this.n++] = 1 | (3 << 2) | (3 << 4) | 0; // id 2 bytes, size 4 bytes, time 4 bytes
    this.view.setUint16(this.n, id, true);
    this.view.setUint32(this.n + 2, payload.length, true);
    this.view.setUint32(this.n + 6, us, true);
    this.n += 10;
    this.put(payload);
  }
  start(name, type, metadata, time) {
    const id = this.ids.size + 1;
    this.ids.set(name, id);
    const parts = [name, type, metadata].map((s) => text.encode(s));
    const out = new Uint8Array(17 + parts.reduce((a, b) => a + b.length, 0));
    const v = new DataView(out.buffer);
    v.setUint32(1, id, true);
    let at = 5;
    for (const p of parts) {
      v.setUint32(at, p.length, true);
      out.set(p, at + 4);
      at += 4 + p.length;
    }
    this.record(0, time, out);
    return id;
  }
  /** Adds a value. Repeats of the same value are left out unless "always" is set. */
  add(name, type, value, time, {metadata = '', always = false} = {}) {
    if (!always && this.previous.has(name) && same(value, this.previous.get(name))) return;
    this.previous.set(name, value);
    const id = this.ids.get(name) ?? this.start(name, type, metadata, time);
    this.record(id, time, LogWriter.encode(type, value));
  }
  static encode(type, v) {
    if (v instanceof Uint8Array) return v;
    const list = (T, items) => new Uint8Array(T.from(items).buffer);
    switch (type) {
      case 'boolean':
        return new Uint8Array([v ? 1 : 0]);
      case 'int':
      case 'int64':
        return list(BigInt64Array, [BigInt(Math.round(v))]);
      case 'float':
        return list(Float32Array, [v]);
      case 'double':
        return list(Float64Array, [v]);
      case 'string':
      case 'json':
        return text.encode(v);
      case 'boolean[]':
        return new Uint8Array(v.map(Number));
      case 'int[]':
      case 'int64[]':
        return list(BigInt64Array, v.map((x) => BigInt(Math.round(x))));
      case 'float[]':
        return list(Float32Array, v);
      case 'double[]':
        return list(Float64Array, v);
      case 'string[]': {
        const parts = v.map((s) => text.encode(s));
        const out = new Uint8Array(4 + parts.reduce((a, p) => a + 4 + p.length, 0));
        const d = new DataView(out.buffer);
        d.setUint32(0, parts.length, true);
        let at = 4;
        for (const p of parts) (d.setUint32(at, p.length, true), out.set(p, at + 4), (at += 4 + p.length));
        return out;
      }
    }
    throw new Error('No encoding for ' + type);
  }
  finish() {
    return this.bytes.slice(0, this.n);
  }
}

const START_OF_MATCH = Date.UTC(2026, 11, 26, 9, 2, 0) * 1000; // microseconds

/** The log robot code writes to its own disk (WPILib DataLogManager). */
export function robotLog({faults = true, match = 14, until = MATCH.length} = {}) {
  const robot = new Robot('match', {faults});
  robot.match = match;
  const telemetry = new Telemetry(robot);
  const log = new LogWriter();
  const coprocessor = ['Timestamp,Key,Value'];
  for (const s of telemetry.schemas) log.add('NT:' + s.topic, s.type, s.bytes, 0);
  for (let n = 0; robot.t < until; n++) {
    robot.step();
    const {t} = robot;
    telemetry.sample((f, v) => {
      if (f.topic === '/Robot/Messages') log.add('messages', 'string', v, t, {always: true});
      else log.add('NT:' + f.topic, f.type, v, t, {metadata: Object.keys(f.properties).length ? JSON.stringify({source: 'NT', ...f.properties}) : '{"source":"NT"}'});
    });
    if (n % 250 === 0) log.add('systemTime', 'int64', START_OF_MATCH + t * 1e6, t);
    log.add('DS:controlWord/enabled', 'boolean', robot.enabled, t);
    log.add('DS:controlWord/robotMode', 'string', robot.phase === 'auto' || t < MATCH.auto ? 'Autonomous' : 'Teleoperated', t);
    log.add('DS:opMode', 'string', robot.phase === 'auto' ? 'LeftBumpAuto' : 'Teleop', t);
    for (const [i, pad] of [robot.driver, robot.operator].entries()) {
      log.add(`DS:joystick${i}/axes`, 'float[]', pad.axes.map((a) => round(a, 100)), t);
      log.add(`DS:joystick${i}/buttons`, 'boolean[]', pad.buttons, t);
      log.add(`DS:joystick${i}/povs`, 'int64[]', pad.povs, t);
    }
    // The camera computer writes its own small CSV file. The robot code copies it into this log.
    if (n % 25 === 0 && t > 2) {
      const slow = faults && t > 75 && t < 87;
            const row = (key, value) => coprocessor.push(`${round(t)},${key},${value}`);
      row('FramesPerSecond', slow ? 0 : round(49 + 2 * Math.sin(t * 1.7), 10));
      row('CpuPercent', slow ? 4 : round(61 + 7 * Math.sin(t / 3), 10));
      row('Temperature', round(48 + 14 * (1 - Math.exp(-t / 70)), 10));
      row('State', slow ? '"Restarting"' : '"Running"');
      if (coprocessor.length > 40) log.add('Coprocessor', 'log:csv', text.encode(coprocessor.splice(0).join('\n') + '\n'), t, {always: true});
    }
  }
  log.add('Coprocessor', 'log:csv', text.encode(coprocessor.join('\n') + '\n'), robot.t, {always: true});
  return log.finish();
}

/** The log a CTRE Phoenix 6 device bus writes (.hoot), after Phoenix's owlet tool has converted it. */
export function hootLog() {
  const robot = new Robot('match');
  const log = new LogWriter();
  const offset = 41.6; // its clock did not start with the robot code's clock
  const devices = [...MODULES.map(([n], i) => [i + 1, n]), [15, 'Flywheel']];
  while (robot.t < 178) {
    robot.step();
    if (robot.t < 3) continue;
    const t = robot.t + offset;
    log.add('RobotEnable', 'boolean', robot.enabled, t);
    log.add('RobotMode', 'string', robot.phase === 'auto' || robot.t < MATCH.auto ? 'Autonomous' : 'Teleoperated', t);
    log.add('AllianceStation', 'string', 'Blue 2', t);
    for (const [id, name] of devices) {
      const fly = name === 'Flywheel';
      const i = id - 1;
      const p = `Phoenix6/TalonFX-${id}/`;
      const m = (u) => ({metadata: `Unit: ${u}`});
      const rps = fly ? robot.flywheel : robot.states[i].v * 21.6;
      log.add(p + 'RotorVelocity', 'double', round(rps), t, m('rotations per second'));
      log.add(p + 'StatorCurrent', 'double', round(fly ? robot.flywheelCurrent * 1.3 : robot.drive[i]), t, m('A'));
      log.add(p + 'SupplyCurrent', 'double', round(fly ? robot.flywheelCurrent : robot.drive[i] * 0.62), t, m('A'));
      log.add(p + 'MotorVoltage', 'double', round(fly ? robot.volts : Math.min(12, rps * 0.12 + robot.drive[i] * 0.02)), t, m('V'));
      if (Math.round(t * 50) % 25 === 0) log.add(p + 'DeviceTemp', 'double', round(fly ? robot.temperature : 32 + robot.t * 0.05, 10), t, m('C'));
    }
  }
  return log.finish();
}

const DS_CONSOLE = describe('dsconsole.proto', 'mrc.proto', {
  ErrorInfo: [
    ['Details', 1, 'string'],
    ['Location', 2, 'string'],
    ['CallStack', 3, 'string'],
    ['IsError', 4, 'bool'],
  ],
  ConsoleLineTimestamp: [
    ['Timestamp', 1, 'double'],
    ['ConsoleLine', 2, 'string'],
  ],
  ErrorInfoTimestamp: [
    ['Timestamp', 1, 'double'],
    ['ErrorInfo', 2, 'ErrorInfo'],
  ],
});

export const DS_SCHEMA = {topic: '/.schema/proto:dsconsole.proto', type: 'proto:FileDescriptorProto', bytes: DS_CONSOLE};

/**
 * Reports what the FIRST Driver Station app knows, once per robot step.
 * put(name, type, value, options) gets names without the "DS:" in front.
 */
export function driverStation(robot, {lag = 0} = {}) {
  const S = '/Dscomm/Status/';
  const C = '/Dscomm/Control/Robot/ControlData/';
  const connect = lag ? 2 : -1;
  let seed = 7;
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let n = -1;
  return (add) => {
    n++;
    const early = n * DT < lag;
    const t = n * DT;
    const {enabled, phase} = robot;
    const linked = t > connect;
    const auto = phase === 'auto' || robot.t < MATCH.auto;
    const put = (k, type, v) => add(S + k, type, v);
    add(C + 'ControlWord/enabled', 'boolean', !early && enabled);
    add(C + 'ControlWord/robotMode', 'string', auto ? 'Autonomous' : 'Teleoperated');
    add(C + 'ControlWord/eStop', 'boolean', false);
    add(C + 'ControlWord/fmsConnected', 'boolean', t > 4 || !lag);
    add(C + 'ControlWord/allianceStation', 'string', 'Blue 2');
    put('DriverStation/RobotState/state', 'string', !linked ? 'No Robot Communication' : early ? 'No Robot Code' : enabled ? (auto ? 'Autonomous Enabled' : 'Teleoperated Enabled') : 'Disabled');
    put('Connection/HasTcpConn', 'boolean', linked);
    put('Robot/HasUserCodeReady', 'boolean', !early);
    put('Robot/StatusWord/brownout', 'boolean', robot.brownout);
    put('Robot/WatchdogNotFed', 'boolean', robot.loopMs > 60);
    add('/Dscomm/Control/Robot/MatchInfo/EventName', 'string', 'PRACTICE');
    add('/Dscomm/Control/Robot/MatchInfo/MatchType', 'int', 2);
    add('/Dscomm/Control/Robot/MatchInfo/MatchNumber', 'int', 14);
    if (n % 2 === 0) put('Power/Battery', 'float', linked ? robot.voltage : 0);
    if (n % 5 === 0 && linked && !early) {
      robot.channels.forEach((c, i) => put(`Power/ChannelCurrents/${i}`, 'float', round(c, 10)));
      for (let i = robot.channels.length; i < 24; i++) put(`Power/ChannelCurrents/${i}`, 'float', 0);
    }
    put('Power/HighVoltageBattery', 'boolean', false);
    // The radio link goes bad for eight seconds late in the match.
    const bad = robot.t > MATCH.teleop + 110 && robot.t < MATCH.teleop + 118;
    if (n % 10 === 0) {
      put('Timing/PacketTime', 'double', linked ? round((bad ? 18 + noise() * 30 : 4 + noise() * 3) / 1000, 1e5) : 0);
      const lost = bad ? Math.round(6 + noise() * 20) : noise() < 0.03 ? 1 : 0;
      put('Timing/LostPackets', 'int', linked ? lost : 0);
      put('Connection/FmsTimes/tripTimeMs', 'double', round(3 + noise() * 2, 10));
      put('Connection/FmsTimes/lostPackets', 'int', 0);
    }
    if (n % 25 === 0) {
      put('Resources/CPU', 'float', early ? 12 : round(34 + noise() * 8 + (robot.sees ? 9 : 0) + (robot.loopMs > 30 ? 35 : 0), 10));
      put('Resources/FreeMemory', 'int', 6.2e9 - robot.t * 3e6);
      put('Resources/FreeStorage', 'int', 41e9 - robot.t * 5e5);
      [38, 21, 6, 0, 0].forEach((b, i) => put(`Resources/CanBusUtilizations/${i}`, 'float', b ? round(b + noise() * 4, 10) : 0));
      put('DriverStation/DsCpuUtilization', 'float', round(14 + noise() * 12, 10));
      put('DriverStation/DsMemoryUtilization', 'float', round(58 + noise(), 10));
      put('DriverStation/DsBattery', 'float', round(91 - t * 0.02, 10));
    }
    put('DriverStation/Ping/Robot', 'boolean', linked);
    put('DriverStation/Ping/Radio', 'boolean', t > 1);
    put('DriverStation/Ping/Fms', 'boolean', t > 4 || !lag);
    for (const [i, pad] of [robot.driver, robot.operator].entries()) {
      const p = `${C}Joysticks/${i}/`;
      add(p + 'AvailableButtons/high', 'int', 0);
      add(p + 'AvailableButtons/low', 'int', 0x7fff);
      add(p + 'Buttons/high', 'int', 0);
      add(p + 'Buttons/low', 'int', pad.buttons.reduce((a, b, k) => a + (b ? 2 ** k : 0), 0));
      add(p + 'AvailableAxes', 'int', 63);
      add(p + 'Axes', 'int[]', pad.axes.map((a) => Math.round(round(a, 100) * 32767)));
      add(p + 'POVCount', 'int', 1);
      add(p + 'POVs', 'int', pad.povs[0]);
    }
    if (early) return;
    for (const line of robot.console) {
      const error = line.startsWith('ERROR');
      if (error || line.startsWith('WARNING')) {
        const where = line.includes('Loop') ? 'org.wpilib.driverstation.internal.Watchdog.checkOverrun(Watchdog.java:214)' : 'frc.robot.Robot.robotPeriodic(Robot.java:118)';
        const info = [...pText(1, line.replace(/^\w+: /, '')), ...pText(2, where), ...pText(3, '  at ' + where), ...(error ? pInt(4, 1) : [])];
        add('/Dscomm/Console/ErrorInfo', 'proto:mrc.proto.ErrorInfoTimestamp', new Uint8Array([...pDouble(1, t), ...pBytes(2, info)]), {always: true});
      } else add('/Dscomm/Console/ConsoleLine', 'proto:mrc.proto.ConsoleLineTimestamp', new Uint8Array([...pDouble(1, t), ...pText(2, line)]), {always: true});
    }
    const alert = (group, level, id, what, active) => {
      add(`/Dscomm/Alerts/${group}/${level}/${id}/active`, 'boolean', active);
      add(`/Dscomm/Alerts/${group}/${level}/${id}/text`, 'string', what);
    };
    alert('Vision', 0, 'camera', 'Camera "front" is disconnected', !robot.cameraOn);
    alert('Power', 1, 'battery', 'Battery voltage is low', robot.voltage < 9);
    alert('Drive', 1, 'steering', 'FrontRight steering is not following its target', robot.alerts.warnings.some((w) => w.includes('steering')));
  };
}

/** The log the FIRST Driver Station app keeps on the drivers' laptop. */
export function dsLog() {
  const robot = new Robot('match');
  const log = new LogWriter('DS Log File');
  const lag = 6.2; // the laptop started logging before robot code did
  const sample = driverStation(robot, {lag});
  log.add('DS:' + DS_SCHEMA.topic, DS_SCHEMA.type, DS_SCHEMA.bytes, 0);
  for (let n = 0; robot.t < MATCH.length; n++) {
    if (n * DT >= lag) robot.step();
    sample((name, type, value, options) => log.add('DS:' + name, type, value, n * DT, options));
  }
  return log.finish();
}
