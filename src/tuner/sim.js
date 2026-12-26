// The robot behind the walkthrough: Talon FX firmware behaviour, motor physics, three rigs and a CAN bus.
// No drawing and no page code here, so `npm run check:tuner` can test it in Node.
import {CONTROLS, FAULTS, LATEST, YEAR, defaults} from './data.js';

const TAU = Math.PI * 2,
  G = 9.81,
  IN = 0.0254;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

// Kraken X60 published figures: trapezoidal, and with field oriented control
const MOTOR = {
  trap: {kt: 7.09 / 366, R: 12 / 366, kv: 0.1194},
  foc: {kt: 9.37 / 483, R: 12 / 483, kv: 0.1235},
};
export const ELEV = {ratio: 9, drum: 1, travel: 42, mass: 7.5, ball: 1.6}; // drum radius and travel in inches, mass in kg
export const SWERVE = {drive: 5.9028, steer: 18.75, wheel: 2, track: 24.26};
export const MODS = ['FL', 'FR', 'BL', 'BR'],
  MOD_NAME = {FL: 'Front Left', FR: 'Front Right', BL: 'Back Left', BR: 'Back Right'};
const MOD_AT = {FL: [-1, 1], FR: [1, 1], BL: [-1, -1], BR: [1, -1]}; // [right, forward]

let serial = 7;
const hex = () => {
  let s = '';
  for (let i = 0; i < 14; i++) s += ((serial = (serial * 16807) % 2147483647) % 256).toString(16).padStart(2, '0');
  return '000E0' + s.toUpperCase().slice(0, 25);
};

class Device {
  constructor(world, model, id, bus, o = {}) {
    Object.assign(this, {world, model, id, bus, key: o.key, fw: o.fw || LATEST, lic: !!o.lic, serial: hex(), hw: o.hw || '1.2', made: o.made || 'Aug 14, 2025'});
    this.name = o.name || `${model} (Device ID ${id})`;
    this.cfg = defaults(model);
    this.sticky = {};
    this.faults = {};
    this.blinkUntil = -1;
    this.boot = 0; // seconds left in the bootloader during an update
  }
  get year() {
    return +this.fw.split('.')[0];
  }
  get duplicate() {
    return this.world.devices.some((d) => d !== this && d.bus === this.bus && d.id === this.id && d.model === this.model);
  }
  // Same colours as the Tuner X device list
  get card() {
    if (this.duplicate) return ['red', 'This device has a duplicate ID.'];
    if (this.fw === LATEST) return ['green', ''];
    if (this.year > YEAR || this.beta) return ['purple', 'An unknown or beta firmware version is currently active.'];
    return ['yellow', 'A new firmware version is available.'];
  }
  get pro() {
    return this.lic || !!this.world.busOf(this.bus)?.lic;
  }
  set(group, k, v) {
    this.cfg[group][k] = v;
  }
  blink() {
    this.blinkUntil = this.world.t + 2.2;
  }
  led() {
    const w = this.world;
    if (this.boot > 0) return 'boot';
    if (w.t < this.blinkUntil) return 'blink';
    if (!w.server) return 'noServer';
    return this.ledState ? this.ledState() : 'disabled';
  }
  signal() {
    return 0;
  }
  step() {}
}

export class Talon extends Device {
  constructor(world, id, bus, o) {
    super(world, 'Talon FX', id, bus, o);
    this.plant = o.plant; // {kind, ...}
    this.pos = o.pos || 0; // rotor turns
    this.off = 0; // position offset set by zeroing
    this.vel = 0;
    this.req = {mode: 'NeutralOut', val: 0, tog: {EnableFOC: true}};
    this.on = false; // enabled from Tuner
    this.V = this.I = this.supply = this.duty = 0;
    this.temp = 31;
    this.ref = this.refV = this.refA = 0;
    this.integ = 0;
    this.lastErr = 0;
    this.out = {p: 0, i: 0, d: 0, ff: 0, sum: 0};
    this.hist = [];
    this.low = 0;
    this.lim = 0;
    this.acc = 0;
    this.noise = 0;
  }
  get ratio() {
    const f = this.cfg.Feedback;
    return (f.SensorToMechanismRatio || 1) * (f.FeedbackSensorSource === 'RotorSensor' ? 1 : f.RotorToSensorRatio || 1);
  }
  get inv() {
    return this.cfg['Motor Output'].Inverted === 'Clockwise_Positive' ? -1 : 1;
  }
  // Mechanism position and velocity as the device reports them
  get mpos() {
    return (this.pos * this.inv) / this.ratio + this.off;
  }
  get mvel() {
    return (this.vel * this.inv) / this.ratio;
  }
  setPosition(p) {
    this.off += p - this.mpos;
    this.ref = p;
  }
  control(mode, val, tog) {
    const def = CONTROLS.find((c) => c.name === mode),
      fresh = mode !== this.req.mode;
    this.req = {mode, val, tog: tog || this.req.tog};
    if (fresh) this.resetLoop();
    return def;
  }
  enable(on) {
    if (on && !this.on) this.resetLoop();
    this.on = on;
  }
  resetLoop() {
    this.ref = this.mpos;
    this.refV = this.mvel;
    this.refA = 0;
    this.integ = 0;
    this.lastErr = null;
    this.hist = [];
  }
  get active() {
    const w = this.world;
    // A leader's output still reaches a follower that was enabled with it
    return this.on && w.server && w.ds.enabled && !w.ds.estop && this.boot <= 0;
  }
  limits() {
    const h = this.cfg['Hardware Limit Switch'],
      s = this.cfg['Software Limit Switch'],
      t = this.req.tog || {},
      hit = (d) => {
        if (!h[`${d}LimitEnable`] || t.IgnoreHardwareLimits) return false;
        const src = h[`${d}LimitSource`],
          id = h[`${d}LimitRemoteSensorID`];
        if (src !== 'RemoteCANrange') return false;
        const c = this.world.devices.find((q) => q.model === 'CANrange' && q.id === id && q.bus === this.bus);
        return c ? c.detected !== (h[`${d}LimitType`] === 'NormallyClosed') : false;
      };
    return {
      fh: hit('Forward') || t.LimitForwardMotion,
      rh: hit('Reverse') || t.LimitReverseMotion,
      fs: s.ForwardSoftLimitEnable && !t.IgnoreSoftwareLimits && this.mpos >= s.ForwardSoftLimitThreshold,
      rs: s.ReverseSoftLimitEnable && !t.IgnoreSoftwareLimits && this.mpos <= s.ReverseSoftLimitThreshold,
    };
  }
  // Motion profile for one millisecond. Returns the moving target
  profile(kind, goal, dt) {
    const m = this.cfg['Motion Magic'],
      cruise = m.MotionMagicCruiseVelocity,
      A = m.MotionMagicAcceleration;
    let v = this.refV;
    if (kind === 'mmv') {
      if (A <= 0) return;
      const a = clamp(goal - v, -A * dt, A * dt);
      this.refV = v + a;
      this.refA = a / dt;
      return;
    }
    const d = goal - this.ref,
      dir = sgn(d);
    if (kind === 'expo') {
      // Exponential profile: what a motor with these kV and kA would do at 12 V
      const kv = m.MotionMagicExpo_kV,
        ka = m.MotionMagicExpo_kA,
        vmax = Math.min(12 / kv, cruise || 1e9);
      const speed = v * dir,
        brake = (s) => {
          // distance to stop from speed s with −12 V applied: solves ka·a = −12 − kv·v
          const c = 12 / kv;
          return s <= 0 ? 0 : (ka / kv) * (s - c * Math.log(1 + s / c));
        };
      const a = brake(speed) >= Math.abs(d) ? -(12 + kv * speed) / ka : speed >= vmax ? 0 : (12 - kv * speed) / ka;
      this.move(v, a * dir, goal, dt, vmax);
      return;
    }
    if (A <= 0 || cruise <= 0) return;
    const speed = v * dir,
      stop = (speed * speed) / (2 * A),
      a = speed < 0 ? A : stop >= Math.abs(d) - Math.abs(speed) * dt * 0.5 ? (-speed * speed) / (2 * Math.max(Math.abs(d), 1e-6)) : speed < cruise ? A : speed > cruise + A * dt ? -A : 0;
    this.move(v, clamp(a, -A * 1.05, A) * dir, goal, dt, cruise);
  }
  move(v, a, goal, dt, vmax) {
    let nv = v + a * dt;
    if (Math.abs(nv) > vmax && Math.abs(nv) > Math.abs(v)) nv = sgn(nv) * vmax;
    const np = this.ref + (v + nv) * 0.5 * dt,
      left = goal - np;
    if (Math.abs(goal - this.ref) < 1e-5 || (sgn(left) !== sgn(goal - this.ref) && Math.abs(nv) <= Math.abs(a) * dt * 30 + 1e-3)) {
      this.ref = goal;
      this.refV = this.refA = 0;
    } else {
      this.refA = (nv - v) / dt;
      this.ref = np;
      this.refV = nv;
    }
  }
  // Closed loop. Returns volts or amps
  loop(def, dt) {
    const g = this.cfg['Slot 0'],
      goal = this.req.val,
      pos = def.loop === 'pos' || def.loop === 'mm' || def.loop === 'expo';
    let r, rv, ra;
    if (def.loop === 'pos') {
      this.ref = goal;
      this.refV = this.refA = 0;
      [r, rv, ra] = [goal, 0, 0];
    } else if (def.loop === 'vel') {
      this.ref = this.refV = goal;
      this.refA = 0;
      [r, rv, ra] = [goal, goal, 0];
    } else {
      this.profile(def.loop, goal, dt);
      [r, rv, ra] = [this.ref, this.refV, this.refA];
      const jerk = this.cfg['Motion Magic'].MotionMagicJerk,
        A = this.cfg['Motion Magic'].MotionMagicAcceleration;
      // Jerk limit: averaging a trapezoid over accel/jerk seconds gives the exact S-curve
      if (jerk > 0 && A > 0 && def.loop !== 'expo') {
        const len = clamp(Math.round(A / jerk / dt), 1, 1500),
          h = this.hist;
        if (!h.length) for (let i = 0; i < len; i++) h.push([r, rv, ra]);
        h.push([r, rv, ra]);
        while (h.length > len) h.shift();
        const s = [0, 0, 0];
        for (const q of h) for (let i = 0; i < 3; i++) s[i] += q[i] / h.length;
        [r, rv, ra] = s;
      }
      if (def.loop === 'mmv') r = rv;
      if (def.loop === 'mmv') this.ref = rv;
    }
    this.shown = [r, pos ? rv : ra];
    const err = r - (pos ? this.mpos : this.mvel),
      derr = pos ? rv - this.mvel : this.lastErr == null ? 0 : (err - this.lastErr) / dt;
    this.dF = (this.dF || 0) * 0.9 + derr * 0.1;
    this.lastErr = err;
    this.integ += err * g.kI * dt;
    const cap = def.out === 'A' ? 120 : 12;
    this.integ = clamp(this.integ, -cap, cap);
    const sign = g.StaticFeedforwardSign === 'UseClosedLoopSign' && pos ? (Math.abs(err) > 0.002 ? sgn(err) : 0) : Math.abs(rv) > 1e-4 ? sgn(rv) : 0,
      kg = g.kG * (g.GravityType === 'Arm_Cosine' ? Math.cos(this.mpos * TAU) : 1);
    this.err = err;
    const o = this.out;
    o.p = g.kP * err;
    o.i = this.integ;
    o.d = g.kD * (pos ? derr : this.dF);
    o.ff = g.kS * sign + g.kV * rv + g.kA * ra + kg;
    o.sum = o.p + o.i + o.d + o.ff;
    return o.sum;
  }
  // Decide output for this millisecond, before physics
  think(dt) {
    const w = this.world,
      bat = w.bat,
      mo = this.cfg['Motor Output'];
    this.mode = 'neutral';
    this.unlic = false;
    this.lim = 0;
    let volts = 0;
    if (this.active) {
      let req = this.req,
        def = CONTROLS.find((c) => c.name === req.mode),
        flip = 1;
      if (def.out === 'follow') {
        const L = w.devices.find((d) => d.model === 'Talon FX' && d.id === Math.round(req.val) && d.bus === this.bus && d !== this);
        this.fault('FollowerMissingLeader', !L);
        if (L && L.active) {
          this.mode = 'drive';
          // Followers copy the leader's shaft output, reversed if they face the other way
          volts = L.V * L.inv * this.inv * (req.opposed ? -1 : 1);
        }
      } else if (def.out === 'tone') {
        this.mode = 'tone';
      } else if (def.out === 'coast') this.mode = 'coast';
      else if (def.out === 'brake') this.mode = 'brake';
      else if (def.out !== 'neutral') {
        if (def.pro && !this.pro) {
          this.unlic = true;
          this.fault('UnlicensedFeatureInUse', true);
        } else {
          let u = def.loop ? this.loop(def, dt) : req.val * (def.name === 'DutyCycleOut' ? bat : 1);
          if (def.out === 'A') {
            const t = this.cfg['Torque Current'];
            u = clamp(u, t.PeakReverseTorqueCurrent, t.PeakForwardTorqueCurrent);
            this.wantI = u;
            const m = MOTOR.foc;
            volts = u * m.R + this.vel * this.inv * m.kv;
            this.mode = 'torque';
          } else {
            const v = this.cfg.Voltage;
            volts = clamp(u, v.PeakReverseVoltage, v.PeakForwardVoltage);
            this.mode = 'drive';
          }
          volts = clamp(volts, mo.PeakReverseDutyCycle * bat, mo.PeakForwardDutyCycle * bat);
          const ramp = this.cfg[def.loop ? 'Closed Loop Ramps' : 'Open Loop Ramps'],
            per = ramp[`${def.name === 'DutyCycleOut' ? 'DutyCycle' : def.out === 'A' ? 'Torque' : 'Voltage'}${def.loop ? 'Closed' : 'Open'}LoopRampPeriod`];
          if (per > 0) volts = clamp(volts, this.V - (12 / per) * dt, this.V + (12 / per) * dt);
          if (Math.abs(volts) < 0.001 && !def.loop) this.mode = 'neutral';
        }
      }
      if (this.mode === 'drive' || this.mode === 'torque') {
        const L = this.limits();
        this.fault('ForwardHardLimit', L.fh);
        this.fault('ReverseHardLimit', L.rh);
        this.fault('ForwardSoftLimit', L.fs);
        this.fault('ReverseSoftLimit', L.rs);
        if ((volts > 0 && (L.fh || L.fs)) || (volts < 0 && (L.rh || L.rs))) {
          this.lim = sgn(volts);
          volts = 0;
          this.mode = 'neutral';
          this.integ = 0;
        }
        void flip;
      }
      if (!this.unlic) this.faults.UnlicensedFeatureInUse = false;
    } else {
      this.shown = null;
      this.err = 0;
    }
    if (this.mode === 'neutral') this.mode = (this.req.tog?.OverrideBrakeDurNeutral && this.active) || mo.NeutralMode === 'Brake' ? 'brake' : 'coast';
    this.want = volts;
  }
  fault(k, on) {
    this.faults[k] = !!on;
    if (on) this.sticky[k] = true;
  }
  // Winding current and torque at the rotor for the volts decided above. Physical sign, counter-clockwise positive
  drive(dt) {
    const c = this.cfg['Current Limits'],
      foc = this.mode === 'torque' || (this.pro && this.req.tog?.EnableFOC !== false),
      m = foc ? MOTOR.foc : MOTOR.trap,
      bat = this.world.bat,
      bemf = this.vel * m.kv;
    let V = 0,
      I = 0;
    if (this.mode === 'drive' || this.mode === 'torque') {
      V = clamp(this.want, -bat, bat) * this.inv;
      I = (V - bemf) / m.R;
      if (this.mode === 'torque') I = clamp(I, -Math.abs(this.wantI) - 0.01, Math.abs(this.wantI) + 0.01);
      if (c.StatorCurrentLimitEnable) {
        const q = clamp(I, -c.StatorCurrentLimit, c.StatorCurrentLimit);
        this.fault('StatorCurrLimit', Math.abs(q - I) > 0.5);
        I = q;
      } else this.fault('StatorCurrLimit', false);
      V = I * m.R + bemf;
      let sup = (I * V) / bat;
      if (c.SupplyCurrentLimitEnable) {
        const lim = this.low > c.SupplyCurrentLowerTime ? Math.min(c.SupplyCurrentLowerLimit, c.SupplyCurrentLimit) : c.SupplyCurrentLimit;
        const hit = sup > lim;
        this.low = sup > c.SupplyCurrentLowerLimit - 1 ? this.low + dt : 0;
        this.fault('SupplyCurrLimit', hit);
        if (hit) {
          // Largest current with I·(I·R + bemf) = lim·bat
          const s = sgn(I),
            bm = bemf * s,
            P = lim * bat;
          I = (s * (-bm + Math.sqrt(bm * bm + 4 * m.R * P))) / (2 * m.R);
          V = I * m.R + bemf;
        }
      }
    } else if (this.mode === 'brake') {
      I = clamp(-bemf / m.R, -140, 140);
      V = 0;
    } else V = bemf;
    this.V = V * this.inv;
    this.I = I * this.inv;
    this.duty = this.mode === 'coast' ? 0 : this.V / bat;
    this.supply = this.mode === 'coast' || this.mode === 'brake' ? 0 : (I * V) / bat;
    this.torque = I * m.kt;
    this.temp += ((I * I * m.R) / 900 - (this.temp - 29) / 420) * dt;
    return this.torque;
  }
  ledState() {
    if (this.unlic && this.active) return 'unlicensed';
    if (this.lim) return 'limit';
    if (!this.active) return 'disabled';
    if (Math.abs(this.duty) < 0.004 || this.mode === 'coast' || this.mode === 'brake') return 'neutral';
    return this.duty > 0 ? 'forward' : 'reverse';
  }
  signal(k) {
    const w = this.world,
      o = this.out,
      z = Math.sin(w.t * 913 + this.id) * Math.sin(w.t * 377.7 + 1.3),
      nz = (a) => (this.mode === 'coast' && !this.active ? 0 : z * a);
    if (k.startsWith('Fault_')) return this.faults[k.slice(6)] ? 1 : 0;
    if (k.startsWith('StickyFault_')) return this.sticky[k.slice(12)] ? 1 : 0;
    const L = k.endsWith('Limit') ? this.limits() : null;
    switch (k) {
      case 'Position':
        return this.mpos;
      case 'Velocity':
        return this.mvel + nz(0.02 / this.ratio);
      case 'Acceleration':
        return (this.acc * this.inv) / this.ratio;
      case 'RotorPosition':
        return this.pos * this.inv;
      case 'RotorVelocity':
        return this.vel * this.inv + nz(0.02);
      case 'MotorVoltage':
        return this.mode === 'coast' ? 0 : this.V;
      case 'SupplyVoltage':
        return w.bat + z * 0.01;
      case 'StatorCurrent':
        return this.I + nz(0.25);
      case 'TorqueCurrent':
        return this.I + nz(0.25);
      case 'SupplyCurrent':
        return this.supply + nz(0.06);
      case 'DutyCycle':
        return this.duty;
      case 'DeviceTemp':
        return Math.round(this.temp);
      case 'ProcessorTemp':
        return Math.round(33 + (this.temp - 30) * 0.3);
      case 'ClosedLoopReference':
        return this.shown ? this.shown[0] : 0;
      case 'ClosedLoopReferenceSlope':
        return this.shown ? this.shown[1] : 0;
      case 'ClosedLoopError':
        return this.err || 0;
      case 'PIDMotorVoltage_Output':
        return this.shown ? o.sum : 0;
      case 'PIDMotorVoltage_ProportionalOutput':
        return this.shown ? o.p : 0;
      case 'PIDMotorVoltage_IntegratedOutput':
        return this.shown ? o.i : 0;
      case 'PIDMotorVoltage_DerivativeOutput':
        return this.shown ? o.d : 0;
      case 'PIDMotorVoltage_FeedForward':
        return this.shown ? o.ff : 0;
      case 'MotorKT':
        return 0.0194;
      case 'MotorKV':
        return 500;
      case 'MotorStallCurrent':
        return this.pro ? 483 : 366;
      case 'AppliedRotorPolarity':
        return this.inv > 0 ? 0 : 1;
      case 'IsProLicensed':
        return this.pro ? 1 : 0;
      case 'DeviceEnable':
        return this.active ? 1 : 0;
      case 'RobotEnable':
        return w.ds.enabled ? 1 : 0;
      case 'ForwardLimit':
        return L.fh ? 1 : 0;
      case 'ReverseLimit':
        return L.rh ? 1 : 0;
      case 'MotionMagicIsRunning':
        return this.active && /^MotionMagic/.test(this.req.mode) ? 1 : 0;
      case 'MotionMagicAtTarget':
        return this.active && /^MotionMagic/.test(this.req.mode) && Math.abs(this.ref - this.req.val) < 1e-4 ? 1 : 0;
      case 'BridgeOutput':
        return {coast: 0, brake: 1, drive: 5, torque: 6, tone: 7}[this.mode] ?? 0;
      case 'ControlMode':
        return this.active ? CONTROLS.findIndex((c) => c.name === this.req.mode) + 1 : 0;
      case 'MotorOutputStatus':
        return this.mode === 'coast' || this.mode === 'brake' ? 0 : Math.abs(this.vel) < 0.2 ? 2 : 3;
      case 'ConnectedMotor':
        return 1;
    }
    return 0;
  }
}

class CANcoder extends Device {
  constructor(world, id, bus, o) {
    super(world, 'CANcoder', id, bus, o);
    this.mod = o.mod;
    this.magnet = o.magnet;
  }
  get abs() {
    const a = this.world.swerve.angle(this.mod) + this.magnet + this.cfg['Magnet Sensor'].MagnetOffset;
    return a - Math.round(a);
  }
  ledState() {
    return 'sensor';
  }
  signal(k) {
    const s = this.world.motor('s' + this.mod);
    if (k === 'AbsolutePosition') return this.abs;
    if (k === 'Position') return this.world.swerve.angle(this.mod) + this.magnet + this.cfg['Magnet Sensor'].MagnetOffset;
    if (k === 'Velocity') return -s.vel / SWERVE.steer;
    if (k === 'MagnetHealth') return 3;
    if (k === 'SupplyVoltage') return this.world.bat;
    return 0;
  }
}

class Pigeon extends Device {
  constructor(world, id, bus, o) {
    super(world, 'Pigeon 2', id, bus, o);
    this.mount = {pitch: 1.86, roll: -2.41}; // it was bolted on slightly crooked
    this.tilt = 0;
    this.cal = null;
  }
  get pitch() {
    return this.mount.pitch - this.cfg['Mount Pose'].MountPosePitch;
  }
  get roll() {
    return this.mount.roll + this.tilt - this.cfg['Mount Pose'].MountPoseRoll;
  }
  beginCal() {
    this.cal = {t: 0, state: 'run', pitch: this.mount.pitch, roll: this.mount.roll + this.tilt};
  }
  step(dt) {
    const c = this.cal;
    if (!c || c.state !== 'run') return;
    c.t += dt;
    if (this.tilt >= 20) {
      c.state = 'ok';
      c.done = this.world.t;
      this.cfg['Mount Pose'].MountPosePitch = +c.pitch.toFixed(3);
      this.cfg['Mount Pose'].MountPoseRoll = +c.roll.toFixed(3);
    } else if (c.t > 8) c.state = 'timeout';
  }
  ledState() {
    if (this.cal?.state === 'run') return 'blink';
    if (this.cal?.state === 'ok' && this.world.t - this.cal.done < 3) return 'calOk';
    return 'disabled';
  }
  signal(k) {
    const z = Math.sin(this.world.t * 611) * 0.004;
    if (k === 'Pitch') return this.pitch + z;
    if (k === 'Roll') return this.roll + z;
    if (k === 'Yaw') return (this.world.swerve.pose[2] * 180) / Math.PI + z;
    if (k === 'AngularVelocityZWorld') return (this.world.swerve.v[2] * 180) / Math.PI + z;
    if (k === 'AccelerationZ') return Math.cos((this.tilt * Math.PI) / 180) + z;
    if (k === 'AccelerationY') return Math.sin((this.roll * Math.PI) / 180) + z;
    if (k === 'AccelerationX') return -Math.sin((this.pitch * Math.PI) / 180) + z;
    if (k === 'Temperature') return 34;
    if (k === 'SupplyVoltage') return this.world.bat;
    return 0;
  }
}

class CANrange extends Device {
  // Looks up at the carriage from the elevator base
  get distance() {
    return (this.world.elev.y + 2.2) * IN;
  }
  get detected() {
    return this.distance < this.cfg['Proximity Params'].ProximityThreshold;
  }
  ledState() {
    return this.detected ? 'sensor' : 'disabled';
  }
  signal(k) {
    const z = Math.sin(this.world.t * 411) * 0.0008;
    return {Distance: this.distance + z, DistanceStdDev: 0.0011, IsDetected: +this.detected, SignalStrength: 21000 - this.distance * 9000, AmbientSignal: 14, SupplyVoltage: this.world.bat}[k] || 0;
  }
}

class CANdle extends Device {
  constructor(world, id, bus, o) {
    super(world, 'CANdle', id, bus, o);
    this.count = 20;
    this.anim = {type: 'None', color: '#22b8e8', speed: 0.5, bright: 1};
    this.on = false;
  }
  // Colour of one LED as [r, g, b], 0 to 1
  led3(i) {
    const a = this.anim,
      n = this.count,
      t = this.world.t,
      sp = 0.15 + a.speed * 1.6;
    if (!this.on || !this.world.server) return [0, 0, 0];
    const c = [1, 3, 5].map((q) => parseInt(a.color.slice(q, q + 2), 16) / 255),
      k = a.bright * this.cfg['LED Features'].BrightnessScalar,
      m = (v) => c.map((q) => q * v * k),
      hue = (h) => [0, 2 / 3, 1 / 3].map((o) => clamp(Math.abs((((h + o) % 1) + 1) % 1 * 6 - 3) - 1, 0, 1) * k);
    const seed = (q) => {
      const s = Math.sin(q * 127.1) * 43758.5453;
      return s - Math.floor(s);
    };
    switch (a.type) {
      case 'SolidColor':
        return m(1);
      case 'ColorFlow':
        return m(Math.floor((t * sp * n * 0.7) % (2 * n)) > i === Math.floor((t * sp * n * 0.7) % (2 * n)) < n + i ? 1 : 0);
      case 'Rainbow':
        return hue(i / n + t * sp * 0.5);
      case 'RgbFade':
        return hue(t * sp * 0.2);
      case 'SingleFade':
        return m((Math.sin(t * sp * 4) + 1) / 2);
      case 'Strobe':
        return m((t * sp * 6) % 1 < 0.5 ? 1 : 0);
      case 'Larson': {
        const p = Math.abs(((t * sp * 0.9) % 2) - 1) * (n - 1);
        return m(Math.max(0, 1 - Math.abs(p - i) / 2.6));
      }
      case 'Fire': {
        const f = seed(i + Math.floor(t * 14) * 7.7) * 0.5 + 0.8 - i / n;
        return [clamp(f * 1.6, 0, 1) * k, clamp(f * 0.9 - 0.25, 0, 0.6) * k, 0];
      }
      case 'Twinkle':
        return m(Math.max(0, Math.sin(t * sp * 5 * (0.5 + seed(i)) + seed(i + 9) * 6)) ** 4);
      case 'TwinkleOff':
        return m(1 - Math.max(0, Math.sin(t * sp * 5 * (0.5 + seed(i)) + seed(i + 9) * 6)) ** 4);
    }
    return [0, 0, 0];
  }
  signal(k) {
    let a = 0;
    for (let i = 0; i < this.count; i++) a += this.led3(i).reduce((x, y) => x + y, 0) * 0.02;
    return {OutputCurrent: a, FiveVRailVoltage: 5.02, SupplyVoltage: this.world.bat, DeviceTemp: 36}[k] || 0;
  }
}
export const ANIMS = ['None', 'SolidColor', 'ColorFlow', 'Fire', 'Larson', 'Rainbow', 'RgbFade', 'SingleFade', 'Strobe', 'Twinkle', 'TwinkleOff'];

class Swerve {
  constructor(w) {
    this.w = w;
    this.pose = [0, 0, 0]; // right, forward (inches), heading counter-clockwise (rad)
    this.v = [0, 0, 0];
    this.mode = 'blocks'; // blocks or drive
    this.cmd = [0, 0, 0];
    this.hand = {};
    this.kin = {}; // wheel speeds while driving, turns per second
  }
  // At angle 0 every bevel gear faces right, and positive motor output rolls the wheel forward.
  // Facing the centre line therefore means 0 on the left side and half a turn on the right side
  bevel(m) {
    return m[1] === 'L' ? 0 : 0.5;
  }
  // Module angle in turns, counter-clockwise from straight ahead, seen from above
  angle(m) {
    return -this.w.motor('s' + m).pos / SWERVE.steer;
  }
  setAngle(m, turns) {
    const s = this.w.motor('s' + m);
    s.pos = -turns * SWERVE.steer;
    s.vel = 0;
  }
  // Turn a wheel by hand to an angle, in turns
  turn(m, to) {
    this.hand[m] = to;
  }
  aligned(m, a = this.angle(m)) {
    const d = a - this.bevel(m);
    return Math.abs(d - Math.round(d)) < 0.012;
  }
  wheel(m) {
    return this.w.motor('d' + m).pos / SWERVE.drive;
  }
  start() {
    this.mode = 'drive';
    this.pose = [0, 0, 0];
  }
  // Field-centric drive with the generated project
  step(dt) {
    for (const [m, to] of Object.entries(this.hand)) {
      const now = this.angle(m);
      let d = to - now;
      d -= Math.round(d);
      if (Math.abs(d) < 0.0004) {
        this.setAngle(m, now + d);
        delete this.hand[m];
      } else {
        const v = clamp(d * 8, -0.55, 0.55);
        this.setAngle(m, now + (Math.abs(v) < 0.02 ? sgn(d) * 0.02 : v) * dt);
        this.w.motor('s' + m).vel = -v * SWERVE.steer;
      }
    }
    if (this.mode !== 'drive') return;
    const w = this.w,
      on = w.ds.enabled,
      max = [168, 168, 7.5],
      acc = [330, 330, 26];
    for (let i = 0; i < 3; i++) {
      const want = on ? this.cmd[i] * max[i] : 0;
      this.v[i] += clamp(want - this.v[i], -acc[i] * dt, acc[i] * dt);
    }
    const [vx, vy, om] = this.v,
      h = this.pose[2],
      c = Math.cos(-h),
      s = Math.sin(-h),
      rx = vx * c - vy * s,
      ry = vx * s + vy * c;
    this.pose[2] += om * dt;
    const next = [this.pose[0] + vx * dt, this.pose[1] + vy * dt],
      box = [-30, 56, -92, 34]; // room to drive between the bench, the elevator and the counter
    if (next[0] < box[0] || next[0] > box[1]) this.v[0] = 0;
    if (next[1] < box[2] || next[1] > box[3]) this.v[1] = 0;
    this.pose[0] = clamp(next[0], box[0], box[1]);
    this.pose[1] = clamp(next[1], box[2], box[3]);
    for (const m of MODS) {
      const [a, b] = MOD_AT[m],
        k = SWERVE.track / 2,
        x = rx - om * b * k,
        y = ry + om * a * k,
        sp = Math.hypot(x, y),
        st = w.motor('s' + m),
        dr = w.motor('d' + m);
      if (sp > 1) {
        const now = this.angle(m);
        let t = Math.atan2(-x, y) / TAU - now;
        t -= Math.round(t);
        let dir = 1;
        if (Math.abs(t) > 0.25) {
          t -= sgn(t) * 0.5;
          dir = -1;
        }
        const mv = clamp(t * 14, -3.4, 3.4);
        this.setAngle(m, now + mv * dt);
        st.vel = -mv * SWERVE.steer;
        this.kin[m] = (dir * sp * Math.cos(t * TAU)) / (TAU * SWERVE.wheel);
      } else {
        st.vel = 0;
        this.kin[m] = (this.kin[m] || 0) * (1 - 12 * dt);
      }
      dr.vel = this.kin[m] * SWERVE.drive;
      dr.pos += dr.vel * dt;
      dr.V = dr.vel * 0.12 * dr.inv + sgn(dr.vel) * 0.2;
      dr.I = sp > 1 ? 9 + (Math.abs(this.cmd[0]) + Math.abs(this.cmd[1])) * 16 : 0;
      dr.duty = dr.V / w.bat;
      dr.supply = Math.abs(dr.I * dr.duty);
      dr.mode = sp > 1 ? 'drive' : 'brake';
    }
  }
}

export class World {
  constructor() {
    this.t = 0;
    // How this person set up the modules. way: the motors sit along the side or the front/back rail.
    // angle: each wheel in turns, starting straight with the bevel gear to the centre line. A reset keeps both
    this.place = {way: {FL: 'side', FR: 'side', BL: 'side', BR: 'side'}, angle: {FL: 0, FR: 0.5, BL: 0, BR: 0.5}};
    this.reset();
  }
  // Back to a robot that has just been wired: one shared CAN ID, two motors on old firmware
  reset() {
    this.byKey = null;
    this.acc = 0;
    this.bat = 12.6;
    this.ds = {enabled: false, estop: false, mode: 'Teleoperated'};
    this.net = {target: '', link: false}; // link: the laptop can reach the controller
    this.server = null; // null, 'temp' or 'program'
    this.team = 9609;
    this.devices = [];
    this.swerve = new Swerve(this);
    this.elev = {y: 0, v: 0, ball: false, hand: null, hit: 0};
    this.fly = {drag: 0, ball: 0};
    const add = (d) => (this.devices.push(d), d);
    const old = '26.1.1.0',
      cv = 'Drivetrain',
      s2 = 'can_s2';
    MODS.forEach((m, i) => {
      add(new Talon(this, i * 2 + 1, cv, {key: 'd' + m, name: `${MOD_NAME[m]} Drive`, plant: {kind: 'drive', J: 0.0011, fc: 0.09, fv: 0.00035}, fw: m === 'BR' ? old : LATEST}));
      add(new Talon(this, i * 2 + 2, cv, {key: 's' + m, name: `${MOD_NAME[m]} Steer`, plant: {kind: 'steer', J: 0.00035, fc: 0.11, fv: 0.0004}, pos: -this.place.angle[m] * SWERVE.steer}));
    });
    MODS.forEach((m, i) => add(new CANcoder(this, i + 1, cv, {key: 'c' + m, name: MOD_NAME[m], mod: m, magnet: [0.2137, -0.3384, 0.0913, 0.4402][i], hw: '1.1'})));
    add(new Pigeon(this, 0, cv, {key: 'pigeon'}));
    add(new Talon(this, 20, s2, {key: 'elevL', name: 'Elevator Left', plant: {kind: 'elev'}}));
    add(new Talon(this, 20, s2, {key: 'elevR', plant: {kind: 'elev'}}));
    add(new Talon(this, 0, s2, {key: 'fly', plant: {kind: 'fly', J: 0.0062, fc: 0.17, fv: 0.0006}, fw: old}));
    add(new CANrange(this, 'CANrange', 4, s2, {key: 'range'}));
    add(new CANdle(this, 5, s2, {key: 'candle'}));
    this.canivores = [{name: 'Drivetrain', key: 'canivore', serial: '2B189E6333533853202020343838', fw: LATEST, hw: '1.5', boot: '1.9', lic: false, term: true, esp: false, load: 18, blinkUntil: -1}];
  }
  get(key) {
    return this.devices.find((d) => d.key === key);
  }
  motor(key) {
    return (this.byKey ||= Object.fromEntries(this.devices.map((d) => [d.key, d])))[key];
  }
  busOf(name) {
    return this.canivores.find((c) => c.name === name);
  }
  get online() {
    return this.net.link && !!this.server;
  }
  enable(on) {
    this.ds.enabled = on && !!this.server && !this.ds.estop;
    if (!this.ds.enabled) for (const d of this.devices) d.resetLoop?.();
  }
  // A ball going through the shooter takes some of the wheel's speed with it
  shot() {
    this.motor('fly').vel *= 0.88;
    this.shots = (this.shots || 0) + 1;
  }
  // Advance by real seconds in 1 ms steps, like the 1 kHz loop on a Talon FX. onMs runs after each step
  step(sec, onMs) {
    this.acc = Math.min(this.acc + sec, 0.12);
    const dt = 0.001;
    let n = 0;
    while (this.acc >= dt) {
      this.acc -= dt;
      this.t += dt;
      this.tick(dt);
      onMs?.(this.t);
      n++;
    }
    return n;
  }
  tick(dt) {
    let amps = 1.6;
    const drive = this.swerve.mode === 'drive';
    for (const d of this.devices) {
      if (d.boot > 0) d.boot -= dt;
      if (!(d instanceof Talon)) {
        d.step(dt);
        continue;
      }
      if (drive && (d.plant.kind === 'drive' || d.plant.kind === 'steer')) continue;
      d.think(dt);
    }
    for (const d of this.devices) {
      if (!(d instanceof Talon) || d.plant.kind === 'elev') continue;
      if (drive && d.plant.kind !== 'fly') continue;
      const p = d.plant,
        T = d.drive(dt),
        w = d.vel * TAU;
      let load = 0;
      if (p.kind === 'fly') load = this.fly.drag;
      // Coulomb friction that cannot reverse the motion by itself
      const f = p.fc + load + p.fv * Math.abs(w),
        a = Math.abs(w) < 0.4 && Math.abs(T) <= p.fc * 1.15 + load ? -w / dt : (T - (Math.abs(w) < 0.4 ? sgn(T) : sgn(w)) * f) / p.J,
        nw = w + a * dt;
      d.acc = a / TAU;
      d.vel = (Math.abs(w) >= 0.4 && sgn(nw) !== sgn(w) && Math.abs(T) < f ? 0 : nw) / TAU;
      d.pos += d.vel * dt;
      amps += Math.max(0, d.supply);
    }
    amps += this.elevator(dt);
    this.swerve.step(dt);
    this.amps = amps;
    // Battery sag: 12.7 V behind about 18 mΩ
    this.bat += (12.7 - amps * 0.018 - this.bat) * Math.min(1, dt * 60);
  }
  // Two Krakens on one gearbox. Both shafts face the same way, so equal inverts work together
  elevator(dt) {
    const e = this.elev,
      L = this.motor('elevL'),
      R = this.motor('elevR'),
      N = ELEV.ratio,
      r = ELEV.drum * IN,
      m = ELEV.mass + (e.ball ? ELEV.ball : 0),
      Jm = m * (r / N) ** 2 + 2 * 0.00009;
    const T = L.drive(dt) + R.drive(dt),
      w = L.vel * TAU,
      grav = (m * G * r) / N,
      fc = 0.09,
      f = fc + 0.0003 * Math.abs(w);
    if (e.hand != null) {
      // Moved by hand during calibration
      const v = clamp((e.hand - e.y) * 6, -14, 14);
      this.elevSet(e.y + v * dt, v);
    } else {
      let net = T - grav,
        a;
      if (Math.abs(w) < 0.3 && Math.abs(net) < fc * 1.2) a = -w / dt;
      else a = (net - (Math.abs(w) < 0.3 ? sgn(net) : sgn(w)) * f) / Jm;
      const nw = w + a * dt,
        v = (nw / N) * ELEV.drum;
      let y = e.y + v * dt,
        vv = v;
      L.acc = R.acc = a / TAU;
      if (y < 0 || y > ELEV.travel) {
        if (Math.abs(v) > 6) e.hit = this.t;
        y = clamp(y, 0, ELEV.travel);
        vv = Math.abs(v) > 3 ? -v * 0.12 : 0;
      }
      this.elevSet(y, vv);
    }
    return Math.max(0, L.supply) + Math.max(0, R.supply);
  }
  elevSet(y, v) {
    const e = this.elev,
      d = ((y - e.y) / (TAU * ELEV.drum)) * ELEV.ratio,
      w = (v / (TAU * ELEV.drum)) * ELEV.ratio;
    e.y = y;
    e.v = v;
    for (const k of ['elevL', 'elevR']) {
      const q = this.motor(k);
      q.pos += d;
      q.vel = w;
    }
  }
}
export {FAULTS};
