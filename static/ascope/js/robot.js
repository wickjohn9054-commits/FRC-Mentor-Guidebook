// The pretend robot. One model drives everything the walkthrough shows: the match
// log, the Driver Station log, the live connection and the video. It steps at
// 50 Hz like real robot code and is fully repeatable, so the lessons can point at
// exact moments. Coordinates are WPILib's: metres, blue corner origin.

export const DT = 0.02;
export const FIELD = [16.541, 8.069];
export const HUB = [4.626, 4.035];
const G = 9.81;
const TRACK = 0.5461; // module spacing, metres
export const MODULES = [
  ['FrontLeft', TRACK / 2, TRACK / 2],
  ['FrontRight', TRACK / 2, -TRACK / 2],
  ['BackLeft', -TRACK / 2, TRACK / 2],
  ['BackRight', -TRACK / 2, -TRACK / 2],
];
/** Where each phase of the recorded match falls in the log, in seconds. */
export const MATCH = {auto: 12, autoEnd: 32, teleop: 35, end: 175, length: 180};
/** The faults hidden in the match, for students to find. */
export const FAULTS = {
  brownout: MATCH.teleop + 62,
  steering: MATCH.teleop + 95,
  camera: [MATCH.teleop + 40, MATCH.teleop + 52],
  slowLoop: MATCH.teleop + 27,
  packets: MATCH.teleop + 110,
};
export const DEFAULT_TUNING = {
  '/Tuning/Flywheel/kP': 0.05,
  '/Tuning/Flywheel/kI': 0,
  '/Tuning/Flywheel/kV': 0.1,
  '/Tuning/Flywheel/TargetRPS': 60,
  '/Tuning/Hood/ExtraDegrees': 0,
  '/Tuning/Drive/SpeedScale': 1,
  '/Tuning/Flywheel/Enabled': true,
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const deg = (d) => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;

/** Same numbers every time, so every student sees the same match. */
function randomizer(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const aim = (x, y) => Math.atan2(HUB[1] - y, HUB[0] - x);

/**
 * The drive plan: [time, x, y, heading, what the robot is doing on the way to the next point].
 * The shooter faces the front (+x) and the intake is on the back, so it drives into fuel backwards.
 */
function plan(phases) {
  const p = [];
  const add = (t, x, y, h, does = '') => p.push({t, x, y, h, does});
  for (const {start, end, from, auto} of phases) {
    if (auto) {
      add(start - 12, 3.55, 5.56, aim(3.55, 5.56));
      add(start, 3.55, 5.56, aim(3.55, 5.56), 'shoot');
      add(start + 0.6, 3.5, 5.6, aim(3.5, 5.6), 'shoot');
      add(start + 3.4, 3.5, 5.6, aim(3.5, 5.6));
      add(start + 4.6, 3.6, 5.56, Math.PI);
      add(start + 5.9, 5.9, 5.56, Math.PI, 'intake');
      add(start + 7.2, 7.7, 5.5, Math.PI, 'intake');
      add(start + 9.2, 8.0, 4.0, deg(100), 'intake');
      add(start + 10.6, 7.6, 5.2, deg(150));
      add(start + 12, 5.9, 5.56, deg(180));
      add(start + 13.2, 3.6, 5.56, deg(-100));
      add(start + 14.2, 2.9, 5.2, aim(2.9, 5.2), 'shoot');
      add(end - 1, 2.9, 5.2, aim(2.9, 5.2));
      add(end, 2.9, 5.2, aim(2.9, 5.2));
      continue;
    }
    let t = start;
    let [x, y] = from ?? [2.9, 5.2];
    let k = 0;
    add(t, x, y, aim(x, y));
    while (t + 22 <= end) {
      const by = k % 2 ? 5.56 : 2.51; // which bump
      const s = k % 2 ? -1 : 1;
      const wob = Math.sin(k * 2.3) * 0.35;
      add(t + 2.1, 3.5, by, Math.PI);
      add(t + 3.4, 5.9, by, Math.PI, 'intake');
      add(t + 5, 7.8, by - s * 0.6, Math.PI + s * 0.5, 'intake');
      add(t + 7.4, 8.4 + wob, by + s * 0.8, deg(-90) * s, 'intake');
      add(t + 9.4, 7.9 + wob, 4.03 + s * 0.4, deg(-100) * s, 'intake');
      add(t + 11.2, 7.3, by + s * 0.3, deg(-150) * s);
      add(t + 12.7, 5.9, by, Math.PI);
      add(t + 14, 3.5, by, deg(k % 2 ? -110 : 110));
      const sx = 2.4 + 0.5 * ((k * 7) % 3);
      const sy = by + s * 0.45;
      add(t + 15.6, sx, sy, aim(sx, sy), 'shoot');
      add(t + 20.4, sx, sy, aim(sx, sy));
      [x, y] = [sx, sy];
      t += 21.4;
      add(t, x, y, aim(x, y));
      k++;
    }
    add(end, x, y, aim(x, y));
  }
  // Unwind headings so the robot always turns the short way.
  for (let i = 1; i < p.length; i++) p[i].h = p[i - 1].h + wrap(p[i].h - p[i - 1].h);
  return p;
}

const tangent = (p, i, k) => {
  if (i <= 0 || i >= p.length - 1) return 0;
  const a = (p[i][k] - p[i - 1][k]) / (p[i].t - p[i - 1].t);
  const b = (p[i + 1][k] - p[i][k]) / (p[i + 1].t - p[i].t);
  return a * b <= 0 ? 0 : (2 * a * b) / (a + b); // never overshoots a stop
};

function follow(p, t, from = 0) {
  let i = from;
  while (i < p.length - 2 && t >= p[i + 1].t) i++;
  const a = p[i];
  const b = p[i + 1];
  const T = b.t - a.t;
  const u = clamp((t - a.t) / T, 0, 1);
  const out = {i, does: a.does};
  for (const k of ['x', 'y', 'h']) {
    const m0 = tangent(p, i, k) * T;
    const m1 = tangent(p, i + 1, k) * T;
    out[k] = (2 * u ** 3 - 3 * u ** 2 + 1) * a[k] + (u ** 3 - 2 * u ** 2 + u) * m0 + (3 * u ** 2 - 2 * u ** 3) * b[k] + (u ** 3 - u ** 2) * m1;
  }
  return out;
}

/** Height of the floor: the two bumps beside each hub. */
export function floorHeight(x, y) {
  const near = x > FIELD[0] / 2 ? FIELD[0] - x : x;
  const side = Math.abs(y - HUB[1]);
  if (side < 0.6 || side > 2.45) return 0;
  return Math.max(0, 0.165 * (1 - Math.abs(near - HUB[0]) / 0.564));
}

const quat = (yaw, pitch) => [Math.cos(yaw / 2) * Math.cos(pitch / 2), -Math.sin(yaw / 2) * Math.sin(pitch / 2), Math.cos(yaw / 2) * Math.sin(pitch / 2), Math.sin(yaw / 2) * Math.cos(pitch / 2)];

export class Robot {
  /** mode "match" plays Qualification 14; "live" drives cycles for ever and answers to tuning. */
  constructor(mode = 'match', {faults = true} = {}) {
    this.mode = mode;
    this.faulty = mode === 'match' && faults;
    this.random = randomizer(9609);
    this.tuning = mode === 'live' ? {...DEFAULT_TUNING} : {...DEFAULT_TUNING, '/Tuning/Flywheel/kP': 0.4, '/Tuning/Flywheel/kV': 0.118};
    this.path =
      mode === 'match'
        ? plan([{start: MATCH.auto, end: MATCH.autoEnd, auto: true}, {start: MATCH.teleop, end: MATCH.end}])
        : plan([{start: 0, end: 86}]);
    this.loop = this.path[this.path.length - 1].t;
    if (mode === 'live') this.path[this.path.length - 1] = {...this.path[0], t: this.loop, h: this.path[this.path.length - 1].h + wrap(this.path[0].h - this.path[this.path.length - 1].h)};
    this.reset();
  }

  reset() {
    Object.assign(this, {
      t: 0, index: 0, vx: 0, vy: 0, omega: 0, flywheel: 0, integral: 0, volts: 0, hood: 20, intake: 0, roller: 0, fuel: 8, scored: 0, shotTimer: 0,
      temperature: 34, voltage: 12.7, current: 2, energy: 0, brownout: false, cameraOn: true, loopMs: 7.2, driftX: 0, driftY: 0, driftH: 0, moduleAngles: [0, 0, 0, 0], drive: [0, 0, 0, 0],
      air: [], floor: [], floorVersion: 0, console: [], runs: {}, nextRun: 1, commands: [], packets: 0,
    });
    for (let i = 0; i < 96; i++) this.floor.push([7.35 + 0.17 * (i % 12) + this.random() * 0.05, 2.6 + 0.36 * Math.floor(i / 12) + this.random() * 0.1, 0.075]);
    this.pose = {x: this.path[0].x, y: this.path[0].y, h: this.path[0].h, z: 0, pitch: 0};
    this.estimate = {...this.pose};
    this.vision = {...this.pose};
    this.say('Robot code started. Team 9609, build 2f6c1ab (main)');
    this.say('Phoenix 6: 13 devices found on CAN bus "rio"');
    this.say('PhotonVision: camera "front" connected, 60 fps');
  }

  say(text) {
    this.console.push(text);
  }

  get phase() {
    if (this.mode === 'live') return 'teleop';
    const t = this.t;
    return t >= MATCH.auto && t < MATCH.autoEnd ? 'auto' : t >= MATCH.teleop && t < MATCH.end ? 'teleop' : 'disabled';
  }
  get enabled() {
    return this.phase !== 'disabled';
  }
  /** Seconds left, as the real match clock shows it. */
  get clock() {
    const p = this.phase;
    return p === 'auto' ? MATCH.autoEnd - this.t : p === 'teleop' ? (this.mode === 'live' ? 140 : MATCH.end - this.t) : this.t < MATCH.auto ? 20 : this.t < MATCH.teleop ? 140 : 0;
  }

  step() {
    this.console = [];
    const was = this.phase;
    this.t += DT;
    const {t} = this;
    const now = this.phase;
    if (now !== was) {
      if (now === 'auto') this.say('Auto started: "Left bump, two cycles"');
      else if (now === 'teleop') this.say('Teleop started');
      else this.say(`Disabled. Fuel scored so far: ${this.scored}`);
    }
    const drives = this.mode === 'live' ? t % this.loop : t;
    if (this.mode === 'live' && drives < DT) this.index = 0;
    const next = follow(this.path, drives, Math.max(0, this.index - 1));
    this.index = next.i;
    const last = this.pose;
    const scale = this.mode === 'live' ? clamp(this.tuning['/Tuning/Drive/SpeedScale'], 0, 1) : 1;
    let {x, y, h} = next;
    if (scale < 1) [x, y, h] = [mix(last.x, x, scale), mix(last.y, y, scale), last.h + wrap(h - last.h) * mix(0.02, 1, scale)];
    const z = floorHeight(x, y);
    const c = Math.cos(h);
    const s = Math.sin(h);
    const reach = 0.3;
    const pitch = -Math.atan2(floorHeight(x + c * reach, y + s * reach) - floorHeight(x - c * reach, y - s * reach), 2 * reach);
    const ax = (x - last.x) / DT;
    const ay = (y - last.y) / DT;
    const vx = ax * c + ay * s;
    const vy = -ax * s + ay * c;
    const omega = wrap(h - last.h) / DT;
    const accel = Math.hypot(vx - this.vx, vy - this.vy) / DT;
    Object.assign(this, {vx, vy, omega, does: this.enabled ? next.does : ''});
    this.pose = {x, y, h, z, pitch};

    this.stepShooter();
    this.stepFuel();
    this.stepDrive(accel);
    this.stepVision();
    this.stepPower(accel);
    this.stepFaults();
    this.stepCommands();
  }

  stepShooter() {
    const d = Math.hypot(HUB[0] - this.pose.x, HUB[1] - this.pose.y);
    const shooting = this.does === 'shoot';
    const coming = this.enabled && this.pose.x < 5 && !shooting;
    const T = this.tuning;
    const live = this.mode === 'live';
    const target = live ? (T['/Tuning/Flywheel/Enabled'] ? T['/Tuning/Flywheel/TargetRPS'] : 0) : !this.enabled ? 0 : shooting || coming ? 52 + d * 6 : 30;
    this.flywheelTarget = target;
    const error = target - this.flywheel;
    this.integral = target > 1 ? clamp(this.integral + error * DT, -40, 40) : 0;
    this.volts = target > 1 ? clamp(T['/Tuning/Flywheel/kV'] * target + T['/Tuning/Flywheel/kP'] * error + T['/Tuning/Flywheel/kI'] * this.integral + 0.15, 0, Math.min(12, this.voltage)) : 0;
    // A real flywheel: volts push it, back-EMF (0.12 V per rps) and drag hold it back.
    this.flywheel = Math.max(0, this.flywheel + (this.volts - 0.12 * this.flywheel - (this.flywheel > 0.5 ? 0.2 : 0)) * 14 * DT);
    this.flywheelCurrent = clamp((this.volts - 0.12 * this.flywheel) * 22, -10, 120) + (this.flywheel > 1 ? 4 : 0);
    this.hoodTarget = this.enabled ? clamp(18 + (d - 1.5) * 9 + (live ? T['/Tuning/Hood/ExtraDegrees'] : 0), 15, 50) : 20;
    this.hood += clamp(this.hoodTarget - this.hood, -60 * DT, 60 * DT);
    this.ready = shooting && Math.abs(error) < 3 && Math.abs(this.hoodTarget - this.hood) < 1.5;
    this.shotTimer -= DT;
    if (shooting && this.fuel > 0 && this.shotTimer <= 0 && (this.ready || (live && Math.abs(error) < 8))) {
      this.shotTimer = 0.16;
      this.fuel--;
      this.flywheel *= 0.955;
      this.shoot(d);
    }
    const intaking = this.does === 'intake';
    this.intaking = intaking;
    this.intakeTarget = intaking ? 95 : 0;
    this.intake += clamp(this.intakeTarget - this.intake, -240 * DT, 240 * DT);
    this.roller = mix(this.roller, intaking ? 45 : 0, 0.12);
    this.temperature += (this.flywheelCurrent > 0 ? this.flywheelCurrent * 0.0002 : 0) - (this.temperature - 30) * 0.0004;
  }

  shoot(d) {
    const {x, y, h} = this.pose;
    const z0 = 0.55;
    const T = 0.62 + d * 0.13;
    const [sx, sy] = [x + 0.25 * Math.cos(h), y + 0.25 * Math.sin(h)];
    const wide = (this.random() - 0.5) * 0.35;
    this.air.push({p: [sx, sy, z0], v: [(HUB[0] + wide - sx) / T, (HUB[1] + wide * 0.5 - sy) / T, (1.83 - z0 + 0.5 * G * T * T) / T]});
  }

  stepFuel() {
    const keep = [];
    for (const b of this.air) {
      b.v[2] -= G * DT;
      for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * DT;
      const inHub = b.v[2] < 0 && b.p[2] < 1.8 && Math.hypot(b.p[0] - HUB[0], b.p[1] - HUB[1]) < 0.75;
      if (inHub && !b.back) {
        this.scored++;
        // The hub drops scored fuel back into the middle of the field.
        Object.assign(b, {back: true, p: [HUB[0] + 0.65, HUB[1] + (this.random() - 0.5) * 0.7, 1], v: [1.3 + this.random() * 2, (this.random() - 0.5) * 1.6, 0]});
      } else if (b.p[2] < 0.075) {
        this.floor.push([b.p[0] + b.v[0] * 0.3, b.p[1] + b.v[1] * 0.3, 0.075]);
        this.floorVersion++;
        continue;
      }
      keep.push(b);
    }
    this.air = keep;
    if (this.intaking && this.intake > 70 && this.fuel < 40) {
      const {x, y, h} = this.pose;
      const [ix, iy] = [x - 0.55 * Math.cos(h), y - 0.55 * Math.sin(h)];
      const before = this.floor.length;
      this.floor = this.floor.filter((f) => Math.hypot(f[0] - ix, f[1] - iy) > 0.42 || this.fuel++ > 40);
      if (this.floor.length !== before) this.floorVersion++;
    }
  }

  stepDrive(accel) {
    const {vx, vy, omega} = this;
    this.setpoints = MODULES.map(([, mx, my], i) => {
      const [ux, uy] = [vx - omega * my, vy + omega * mx];
      const v = Math.hypot(ux, uy);
      return {v, a: v > 0.03 ? Math.atan2(uy, ux) : (this.setpoints?.[i].a ?? 0)};
    });
    // A module never turns more than a quarter turn: it drives backwards instead (WPILib's "optimize").
    this.setpoints = this.setpoints.map((p, i) => (Math.abs(wrap(p.a - this.moduleAngles[i])) > Math.PI / 2 ? {v: -p.v, a: wrap(p.a + Math.PI)} : p));
    const bad = this.faulty && this.t > FAULTS.steering;
    this.states = this.setpoints.map((p, i) => {
      const slow = bad && i === 1;
      const e = wrap(p.a - this.moduleAngles[i]);
      this.moduleAngles[i] = wrap(this.moduleAngles[i] + e * (slow ? 0.012 : 0.55));
      const follow = p.v * Math.cos(wrap(p.a - this.moduleAngles[i])) * 0.8;
      return {v: (slow ? follow : p.v) * (1 + (this.random() - 0.5) * 0.015), a: this.moduleAngles[i]};
    });
    this.steerError = this.setpoints.map((p, i) => {
      const e = Math.abs(wrap(p.a - this.moduleAngles[i]));
      return Math.abs(p.v) < 0.1 ? 0 : Math.min(e, Math.PI - e);
    });
    this.drive = this.states.map((m, i) => clamp(Math.abs(m.v) * 6 + accel * 2.4 + (bad && i === 1 ? 14 : 0) + this.random() * 2, 0, 80) * (this.enabled ? 1 : 0));
    // Wheels slip, so the pose from wheel counts slowly drifts away from the truth.
    const slip = Math.hypot(vx, vy) * DT * (bad ? 0.02 : 0.004) + (this.pose.z > 0.02 ? 0.0012 : 0);
    this.driftX = clamp(this.driftX + slip * 0.8, -1.5, 1.5);
    this.driftY = clamp(this.driftY - slip * 0.55, -1.5, 1.5);
    if (this.mode === 'live' && this.driftX > 0.6) this.driftX = this.driftY = 0;
    this.odometry = {x: this.pose.x + this.driftX, y: this.pose.y + this.driftY, h: this.pose.h + this.driftX * 0.06};
  }

  stepVision() {
    const [off, on] = FAULTS.camera;
    const {x, y, h} = this.pose;
    const was = this.cameraOn;
    this.cameraOn = !(this.faulty && this.t > off && this.t < on);
    if (was && !this.cameraOn) this.say('WARNING: PhotonVision camera "front" stopped sending frames');
    if (!was && this.cameraOn) this.say('PhotonVision: camera "front" reconnected');
    const facing = Math.cos(wrap(aim(x, y) - h));
    const d = Math.hypot(HUB[0] - x, HUB[1] - y);
    this.sees = this.cameraOn && facing > 0.55 && d < 5.5;
    if (this.sees) {
      const n = d * 0.012;
      this.vision = {x: x + (this.random() - 0.5) * n, y: y + (this.random() - 0.5) * n, h: h + (this.random() - 0.5) * 0.02};
      this.driftFix = [mix(this.driftFix?.[0] ?? 0, this.driftX, 0.12), mix(this.driftFix?.[1] ?? 0, this.driftY, 0.12)];
    }
    const [fx, fy] = this.driftFix ?? [0, 0];
    this.estimate = {x: this.odometry.x - fx, y: this.odometry.y - fy, h};
    this.tags = this.sees ? (d < 3 ? [25, 26] : [25, 26, 27, 24].slice(0, d < 4.2 ? 3 : 4)) : [];
    // Four corners for each tag in a 1280x800 picture.
    const bear = wrap(aim(x, y) - h);
    this.corners = this.tags.flatMap((id, i) => {
      const px = 640 - bear * 900 + (i - (this.tags.length - 1) / 2) * (430 / d) + (id === 24 ? 40 : 0);
      const py = 380 - (1.12 - 0.4) * (300 / d);
      const half = 75 / d + 6;
      const skew = 1 - 0.25 * Math.abs(Math.sin(bear + i * 0.4));
      return [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [px + a * half * skew, py + b * half + a * b * i * 1.5]);
    });
    this.latency = 18 + this.random() * 6 + (this.t % 9 < 0.3 ? 14 : 0);
  }

  stepPower(accel) {
    const drive = this.drive.reduce((a, b) => a + b, 0) * 0.62;
    let load = 2 + drive + Math.max(0, this.flywheelCurrent) + (this.intaking ? 28 : 0) + (this.shotTimer > 0 ? 22 : 0);
    const spike = this.faulty ? this.t - FAULTS.brownout : -1;
    const slam = spike > 0 && spike < 0.6;
    if (slam) load = 330 - Math.abs(spike - 0.3) * 120;
    this.current = mix(this.current, load, 0.35);
    this.energy += this.current * this.voltage * DT;
    const rest = 12.75 - this.energy / 210000;
    this.voltage = clamp(rest - this.current * 0.0195 + (this.random() - 0.5) * 0.04, 5.8, 13);
    const was = this.brownout;
    this.brownout = this.voltage < 6.8 || (was && this.voltage < 7.4);
    if (this.brownout && !was) this.say('ERROR: Brownout! Battery at ' + this.voltage.toFixed(1) + ' V. Motor outputs disabled');
    this.slam = slam;
    this.channels = [
      ...this.drive.map((c) => c * 0.62 + (slam ? 35 : 0)),
      ...this.omegaCurrents(),
      Math.max(0, this.flywheelCurrent) * (slam ? 1.6 : 1),
      this.intaking || slam ? 24 + this.random() * 6 : 0,
      this.shotTimer > 0 ? 18 + this.random() * 6 : 0,
      Math.abs(this.hoodTarget - this.hood) > 0.5 ? 6 : 0.4,
      1.6,
      2.1,
      0,
      0,
    ];
  }
  omegaCurrents() {
    return this.steerError.map((e, i) => (this.enabled ? 1 + e * 14 + (i === 1 && this.faulty && this.t > FAULTS.steering ? 19 : 0) : 0));
  }

  stepFaults() {
    const late = this.t - FAULTS.slowLoop;
    const slow = this.faulty && late > 0 && late < 3 && Math.floor(late / 0.5) !== Math.floor((late - DT) / 0.5);
    this.loopMs = slow ? 46 + this.random() * 20 : 6.6 + this.random() * 1.8 + (this.sees ? 1.2 : 0);
    if (slow) this.say(`WARNING: Loop time of 0.02s overrun: ${(this.loopMs / 1000).toFixed(3)}s in VisionSubsystem.periodic()`);
    if (this.faulty && Math.abs(this.t - FAULTS.steering - 1.5) < DT / 2) this.say('WARNING: FrontRight steering is more than 15 degrees from its target');
    this.alerts = {
      errors: this.cameraOn ? [] : ['Camera "front" is disconnected'],
      warnings: [this.voltage < 9 && 'Battery voltage is low', this.faulty && this.t > FAULTS.steering + 1.5 && 'FrontRight steering is not following its target'].filter(Boolean),
      infos: ['Auto selected: Left bump, two cycles'],
    };
  }

  /** WPILib commands v3: what the scheduler is running, with a run number for each start. */
  stepCommands() {
    const want = [];
    const auto = this.phase === 'auto';
    if (this.enabled) {
      if (auto) want.push(['LeftBumpTwoCycles', null, []]);
      const root = auto ? 'LeftBumpTwoCycles' : null;
      if (this.does === 'shoot') {
        want.push(['ShootAll', root, ['Flywheel', 'Hood']], ['SpinUp', 'ShootAll', ['Flywheel']], ['AimHood', 'ShootAll', ['Hood']]);
        if (this.ready || this.shotTimer > 0) want.push(['Feed', 'ShootAll', ['Hopper']]);
        if (!auto) want.push(['AimAtHub', null, ['Drivetrain']]);
      } else if (!auto) want.push(['DriveWithJoysticks', null, ['Drivetrain'], true]);
      if (auto) want.push(['FollowTrajectory', root, ['Drivetrain']]);
      if (this.intaking) want.push(['CollectFuel', root, ['Intake']]);
      else want.push(['StowIntake', null, ['Intake'], true]);
    }
    const runs = {};
    this.commands = want.map(([name, parent, requirements, isDefault]) => {
      runs[name] = this.runs[name] ?? this.nextRun++;
      return {name, id: runs[name], parentId: parent ? runs[parent] : undefined, requirements, isDefault: !!isDefault};
    });
    const changed = JSON.stringify(runs) !== JSON.stringify(this.runs);
    this.runs = runs;
    this.commandsChanged = changed;
  }

  get pose3d() {
    const {x, y, z, h, pitch} = this.pose;
    return {t: [x, y, z], q: quat(h, pitch)};
  }
  /** Moving parts of the 9609 robot, in the robot's own frame: intake, hood, hopper. */
  get parts() {
    return [
      {t: [-0.2539, 0, 0.1776], q: quat(0, deg(95 - this.intake))},
      {t: [0.267, 0, 0.4849], q: quat(0, deg(this.hood - 20))},
      {t: [0.2 * (1 - this.intake / 95), 0, 0], q: [1, 0, 0, 0]},
    ];
  }
  /** Controller 0, numbered the way SDL numbers an Xbox controller. */
  get driver() {
    const {h} = this.pose;
    const [wx, wy] = [this.vx * Math.cos(h) - this.vy * Math.sin(h), this.vx * Math.sin(h) + this.vy * Math.cos(h)];
    const on = this.phase === 'teleop';
    const axis = (v) => (on ? clamp(v, -1, 1) : 0);
    const buttons = Array(15).fill(false);
    buttons[0] = on && this.does === 'shoot';
    buttons[10] = on && this.intaking;
    buttons[3] = on && this.t % 31 < 0.4;
    return {axes: [axis(-wy / 4.4), axis(-wx / 4.4), axis(-this.omega / 6), 0, on && this.intaking ? 1 : 0, on && this.does === 'shoot' ? 0.9 : 0], buttons, povs: [on && this.t % 43 < 0.6 ? 1 : 0]};
  }
  /** Controller 1: the second driver's PS4 pad. */
  get operator() {
    const on = this.phase === 'teleop';
    const buttons = Array(15).fill(false);
    buttons[1] = on && this.hoodTarget - this.hood > 1;
    buttons[9] = on && this.flywheelTarget > 40;
    return {axes: [0, on ? clamp((this.hood - 25) / 30, -1, 1) : 0, 0, 0, 0, 0], buttons, povs: [0]};
  }
}

/** The auto path as the robot code would publish it, for the "Trajectory" view. */
export function autoTrajectory(step = 0.2) {
  const p = plan([{start: MATCH.auto, end: MATCH.autoEnd, auto: true}]);
  const out = [];
  for (let t = MATCH.auto; t < MATCH.autoEnd - 1; t += step) out.push(follow(p, t));
  return out;
}
