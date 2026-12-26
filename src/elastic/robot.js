// The practice robot: what it does, and what its code publishes for Elastic to show.
import {HUB, IN, SOLID} from './arena.js';
import {NtServer, doubles} from './nt.js';

export const TEAM = 9609;
export const RADIO_IP = '10.96.9.2';
export const FIELD = {w: 16.535, h: 8.069}; // metres, 2026 REBUILT
const TAU = Math.PI * 2,
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  wrap = (a) => a - TAU * Math.round(a / TAU),
  r3 = (x) => Math.round(x * 1000) / 1000;

export const AUTOS = {
  'Leave Only': [[4.75, 1.65], [2.2, 1.65]],
  'Left 2 Piece': [[4.75, 2.4], [5.1, 3.3], [3.6, 3.44], [2.2, 3.35], [0.7, 2.5], [2.1, 3.35], [3.6, 3.44], [5.1, 3.2], [5.3, 1.7]],
  'Center 3 Piece': [[4.75, 0], [5.7, -1.7], [5.1, -3.3], [3.6, -3.44], [2.2, -3.35], [0.75, -1.7], [0.65, 0], [0.75, 1.7], [2.2, 3.35], [3.6, 3.44], [5.1, 3.3], [5.6, 1.3]],
  'Do Nothing': [[4.75, 0]],
};
// Laps the robot drives by itself in Teleop, so there is always something to watch
const LAP = [[4.9, 1.7], [5.1, 3.25], [3.6, 3.44], [2.1, 3.35], [0.4, 2.6], [-0.7, 0], [0.4, -2.6], [2.1, -3.35], [3.6, -3.44], [5.1, -3.25], [5.9, 0]];
const MODULES = [[0.31, 0.31], [0.31, -0.31], [-0.31, 0.31], [-0.31, -0.31]]; // front left, front right, back left, back right
export const COMMANDS = ['Raise Elevator', 'Stow Elevator', 'Shoot', 'Zero Gyro', 'Check Swerve'];
const SCHEMAS = {
  Translation2d: 'double x;double y',
  Rotation2d: 'double value',
  Pose2d: 'Translation2d translation;Rotation2d rotation',
  SwerveModuleState: 'double speed;Rotation2d angle',
  ControlWord: 'uint64 opModeHash:56;enum{unknown=0,autonomous=1,teleoperated=2,utility=3} uint64 robotMode:2;bool enabled:1;bool eStop:1;bool fmsAttached:1;bool dsAttached:1;',
};
export const PREFS = {
  'Elevator High Goal': 1.05,
  'Elevator Low Goal': 0.35,
  'Shooter Idle RPM': 600,
  'Slow Mode Scale': 0.4,
  'Vision Enabled': true,
  'Robot Name': 'Practice Bot',
};

const smooth = (pts, u) => {
  // Catmull-Rom through the points, u from 0 to pts.length - 1
  const n = pts.length,
    i = Math.min(n - 2, Math.floor(u)),
    f = u - i,
    p = (k) => pts[clamp(k, 0, n - 1)],
    q = (d) => {
      const [a, b, c, e] = [p(i - 1)[d], p(i)[d], p(i + 1)[d], p(i + 2)[d]];
      return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - e) * f * f + (3 * b - a - 3 * c + e) * f ** 3);
    };
  return [q(0), q(1)];
};
const lengths = (pts) => {
  const s = [0];
  let last = pts[0];
  for (let i = 1; i <= (pts.length - 1) * 20; i++) {
    const p = smooth(pts, i / 20);
    s.push(s[i - 1] + Math.hypot(p[0] - last[0], p[1] - last[1]));
    last = p;
  }
  return s;
};
const along = (pts, s, d) => {
  let i = s.findIndex((x) => x > d);
  if (i < 0) return pts[pts.length - 1];
  i = Math.max(1, i);
  return smooth(pts, (i - 1 + (d - s[i - 1]) / Math.max(1e-6, s[i] - s[i - 1])) / 20);
};

export class Robot {
  constructor({seed = 7} = {}) {
    this.seed = seed;
    this.t = 0;
    this.epoch = 1.2e6;
    this.nt = new NtServer(() => Math.round(this.epoch + this.t * 1e6));
    this.sys = new NtServer(() => Math.round(this.epoch + this.t * 1e6));
    this.power = true;
    this.simOn = false; // desktop simulation on this laptop
    this.listeners = new Set();
    this.reset();
  }
  // Anything the page may want to know about: 'code', 'note', 'tab', 'command'
  onEvent(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  tell(kind, data) {
    for (const f of this.listeners) f(kind, data);
  }
  noise(k = 1) {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed / 2147483647 - 0.5) * 2 * k;
  }
  // Back to a known state. o can change anything a lesson needs
  reset(o = {}) {
    Object.assign(this, {
      mode: 'teleop', enabled: false, estop: false, alliance: 'blue', station: 2, fms: false, dsOn: true, dock: 0,
      match: {event: 'Practice Field', type: 1, number: 12, replay: 0}, clock: 0, modeT: 0, armed: null,
      x: 4.75, y: 0, h: Math.PI, vx: 0, vy: 0, w: 0, gyroZero: 0, stick: null, driver: 'demo', lap: 0,
      mods: MODULES.map(() => ({v: 0, a: 0, want: 0, wa: 0, roll: 0})),
      elev: {h: 0.1, v: 0, goal: 0.1, sum: 0, last: 0}, shoot: {rpm: 0, sum: 0, last: 0, volts: 0, acc: 0}, fuel: 3, balls: [], energy: 1,
      volts: 12.7, amps: 4, camera: true, cameraErr: false, faults: new Set(), scheduled: [], cmdId: 0,
      tune: {
        maxSpeed: 3.2, fieldRelative: true, auto: 'Center 3 Piece', start: 'Center',
        shoot: {p: 0.0012, i: 0, d: 0, setpoint: 3000}, elev: {p: 14, i: 0, d: 0.9}, led: '#2b7bff', spin: false,
      },
      prefs: {...PREFS}, autoTabs: false, notes: true, extras: true, files: {}, poseLate: 0,
    });
    const {tune, ...rest} = o;
    Object.assign(this, rest);
    Object.assign(this.tune, tune);
    this.x0 = null;
    this.boot();
  }
  // Robot code starts: every topic is published afresh
  boot() {
    this.nt.clear();
    this.sys.clear();
    this.nt.watch.clear();
    const {nt} = this,
      utf = new TextEncoder();
    for (const [k, v] of Object.entries(SCHEMAS)) nt.set('/.schema/struct:' + k, 'structschema', utf.encode(v));
    const kind = (path, type) => nt.set(path + '/.type', 'string', type);
    this.kind = kind;
    kind('/Telemetry/Field', 'Field2d');
    kind('/Telemetry/Swerve', 'SwerveDrive');
    // Tunables: whatever a dashboard writes is what the robot uses from then on
    kind('/Tunables/Auto Choice', 'Selectable');
    this.publishChooser();
    nt.on('/Tunables/Auto Choice/selected/tune', (n, v) => {
      if (!AUTOS[v]) return;
      this.tune.auto = v;
      this.x0 = null;
      nt.set('/Tunables/Auto Choice/selected/value', 'string', v);
    });
    const num = (name, key, lo, hi) => {
      nt.set('/Tunables/' + name, 'double', this.tune[key], {mutable: true});
      nt.on('/Tunables/' + name, (n, v) => (this.tune[key] = clamp(+v || 0, lo, hi)));
    };
    num('Max Speed', 'maxSpeed', 0, 5);
    nt.set('/Tunables/Field Relative', 'boolean', this.tune.fieldRelative, {mutable: true});
    nt.on('/Tunables/Field Relative', (n, v) => (this.tune.fieldRelative = !!v));
    nt.set('/Tunables/Spin Up Shooter', 'boolean', this.tune.spin, {mutable: true});
    nt.on('/Tunables/Spin Up Shooter', (n, v) => (this.tune.spin = !!v));
    nt.set('/Tunables/LED Color', 'string', this.tune.led, {mutable: true});
    nt.on('/Tunables/LED Color', (n, v) => /^#[0-9a-f]{6}$/i.test(v) && (this.tune.led = v));
    kind('/Tunables/Shooter PID', 'PIDController');
    for (const k of ['p', 'i', 'd', 'setpoint']) nt.set('/Tunables/Shooter PID/' + k, 'double', this.tune.shoot[k]);
    nt.on('/Tunables/Shooter PID/', (n, v) => {
      const k = n.split('/').pop();
      if (k in this.tune.shoot) this.tune.shoot[k] = +v || 0;
      if (k === 'i') this.shoot.sum = 0;
    });
    kind('/Tunables/Elevator PID', 'ProfiledPIDController');
    for (const k of ['p', 'i', 'd']) nt.set('/Tunables/Elevator PID/' + k, 'double', this.tune.elev[k]);
    nt.set('/Tunables/Elevator PID/goal', 'double', r3(this.elev.goal));
    nt.on('/Tunables/Elevator PID/', (n, v) => {
      const k = n.split('/').pop();
      if (k === 'goal') this.elev.goal = clamp(+v || 0, 0.1, 1.2);
      else if (k in this.tune.elev) this.tune.elev[k] = +v || 0;
      if (k === 'i') this.elev.sum = 0;
    });
    for (const c of COMMANDS) {
      kind('/Tunables/' + c, 'Command');
      nt.set(`/Tunables/${c}/name`, 'string', c);
      nt.set(`/Tunables/${c}/running`, 'boolean', false);
      nt.on(`/Tunables/${c}/running`, (n, v) => (v ? this.schedule(c) : this.cancel(c)));
    }
    kind('/Tunables/Scheduler', 'Scheduler');
    nt.on('/Tunables/Scheduler/Cancel', (n, v) => {
      for (const id of [].concat(v)) this.scheduled = this.scheduled.filter((s) => (s.id === Number(id) ? (this.ended(s), false) : true));
      nt.set('/Tunables/Scheduler/Cancel', 'int[]', []);
    });
    kind('/Tunables/Elevator', 'Subsystem');
    nt.set('/Tunables/Elevator/.default', 'string', 'Hold Position');
    // Preferences are kept on the robot
    kind('/Preferences', 'RobotPreferences');
    for (const [k, v] of Object.entries(this.prefs)) {
      const type = typeof v === 'number' ? 'double' : typeof v === 'boolean' ? 'boolean' : 'string';
      nt.set('/Preferences/' + k, type, v, {persistent: true});
      nt.on('/Preferences/' + k, (n, x) => (this.prefs[k] = x));
    }
    this.publishCameras();
    nt.set('/DriverStation/.type', 'string', 'DriverStation');
    if (this.extras) this.workshop();
    // The other server, on port 6810, belongs to the Systemcore itself
    this.sys.set('/Example/About', 'string', 'Practice values. A real Systemcore has its own list.');
    this.publish(true);
    this.tell('code', 'started');
  }
  publishChooser() {
    const {nt, tune} = this;
    nt.set('/Tunables/Auto Choice/options', 'string[]', Object.keys(AUTOS));
    nt.set('/Tunables/Auto Choice/default', 'string', 'Center 3 Piece');
    nt.set('/Tunables/Auto Choice/selected/value', 'string', tune.auto);
  }
  publishCameras() {
    const {nt} = this,
      cam = (name, source, streams) => {
        const p = '/CameraPublisher/' + name;
        nt.set(p + '/source', 'string', source);
        nt.set(p + '/description', 'string', name);
        nt.set(p + '/connected', 'boolean', this.camera);
        nt.set(p + '/mode', 'string', '640x480 MJPEG 30 fps');
        nt.set(p + '/modes', 'string[]', ['1280x720 MJPEG 30 fps', '640x480 MJPEG 30 fps', '320x240 MJPEG 30 fps']);
        nt.set(p + '/streams', 'string[]', streams);
      };
    cam('Front Camera', 'usb:0', [`mjpg:http://${RADIO_IP}:1181/?action=stream`]);
    cam('Hopper Camera', 'usb:1', [`mjpg:http://${RADIO_IP}:1182/?action=stream`, `whep:http://${RADIO_IP}:8889/hopper/whep`]);
  }
  // Values the robot's code publishes by hand, because WPILib 2027 does not send them in the form Elastic reads
  workshop() {
    const {nt, kind} = this,
      W = '/Workshop/';
    kind(W + 'Accelerometer', 'Accelerometer');
    kind(W + '3-Axis Accelerometer', '3AxisAccelerometer');
    kind(W + 'Drivetrain', 'DifferentialDrive');
    kind(W + 'Lift Encoder', 'Encoder');
    kind(W + 'Gyro', 'Gyro');
    kind(W + 'Intake Motor', 'Motor Controller');
    kind(W + 'Power', 'PowerDistribution');
    kind(W + 'Light Relay', 'Relay');
    kind(W + 'Range Finder', 'Ultrasonic');
    kind(W + 'Match Info', 'FMSInfo');
    kind(W + 'Alerts', 'Alerts');
    kind(W + 'Start Position', 'String Chooser');
    nt.set(W + 'Light Relay/Value', 'string', 'Off');
    nt.on(W + 'Light Relay/Value', () => {});
    nt.set(W + 'Drivetrain/Left Motor Speed', 'double', 0);
    nt.set(W + 'Drivetrain/Right Motor Speed', 'double', 0);
    nt.set(W + 'Intake Motor/Value', 'double', 0);
    nt.set(W + 'Start Position/options', 'string[]', ['Left', 'Center', 'Right']);
    nt.set(W + 'Start Position/default', 'string', 'Center');
    nt.set(W + 'Start Position/active', 'string', this.tune.start);
    nt.on(W + 'Start Position/selected', (n, v) => {
      if (!['Left', 'Center', 'Right'].includes(v)) return;
      this.tune.start = v;
      nt.set(W + 'Start Position/active', 'string', v);
      this.toStart();
    });
    nt.set(W + 'LED Strip', 'string[]', ['#2b7bff', '#2b7bff', '#ffffff', '#2b7bff', '#2b7bff']);
  }

  // The driver station's side -----------------------------------------------------------------------------
  toStart() {
    if (this.enabled) return;
    this.x = 4.75;
    this.y = {Left: 2.4, Center: 0, Right: -2.4}[this.tune.start];
    if (this.alliance === 'red') this.x *= -1;
    this.h = this.alliance === 'red' ? 0 : Math.PI;
    this.lap = 0;
    this.x0 = null;
  }
  enable(on = true) {
    if (on && (this.estop || !this.dsOn || !this.power)) return false;
    if (on === this.enabled) return true;
    this.enabled = on;
    this.modeT = 0;
    this.x0 = null;
    if (!on) for (const s of this.scheduled.splice(0)) this.ended(s);
    if (on && this.mode === 'auto') this.toPath(AUTOS[this.tune.auto]);
    if (on && this.mode === 'teleop') this.toPath(LAP);
    if (on && this.autoTabs) this.selectTab(this.mode === 'auto' ? 'Autonomous' : 'Teleoperated');
    this.tell('enabled', on);
    return true;
  }
  setMode(m) {
    if (m === this.mode) return;
    this.enable(false);
    this.mode = m;
    this.modeT = 0;
    this.tell('mode', m);
  }
  setAlliance(a) {
    this.alliance = a;
    if (!this.enabled) this.toStart();
  }
  eStop() {
    this.enable(false);
    this.estop = true;
  }
  // Auto, then a pause, then Teleop, as a match runs
  startMatch() {
    this.setMode('auto');
    this.toStart();
    this.armed = 'auto';
    this.enable(true);
  }
  toPath(pts) {
    const flip = this.alliance === 'red' ? -1 : 1,
      p = pts.map(([x, y]) => [x * flip, y * flip]);
    this.path = p;
    this.pathS = lengths(p);
    this.pathD = 0;
    this.dir = 1;
    this.join = [this.x, this.y];
  }

  // Commands ----------------------------------------------------------------------------------------------
  schedule(name) {
    if (this.scheduled.some((s) => s.name === name)) return;
    if (!this.enabled && name !== 'Zero Gyro') {
      // Commands do not run while the robot is disabled
      setTimeout(() => this.nt.set(`/Tunables/${name}/running`, 'boolean', false), 120);
      this.nt.topics.get(`/Tunables/${name}/running`).value = true;
      return;
    }
    if (/Elevator/.test(name)) for (const s of [...this.scheduled]) if (/Elevator/.test(s.name)) this.cancel(s.name);
    const s = {name, id: ++this.cmdId, t: 0};
    this.scheduled.push(s);
    this.nt.set(`/Tunables/${name}/running`, 'boolean', true);
    if (name === 'Raise Elevator') this.elev.goal = clamp(+this.prefs['Elevator High Goal'] || 0, 0.1, 1.2);
    if (name === 'Stow Elevator') this.elev.goal = 0.1;
    if (name === 'Zero Gyro') this.gyroZero = this.h;
    this.tell('command', name);
  }
  cancel(name) {
    const s = this.scheduled.find((x) => x.name === name);
    this.scheduled = this.scheduled.filter((x) => x !== s);
    if (s) this.ended(s);
    else this.nt.set(`/Tunables/${name}/running`, 'boolean', false);
  }
  ended(s) {
    this.nt.set(`/Tunables/${s.name}/running`, 'boolean', false);
  }
  runCommands(dt) {
    for (const s of [...this.scheduled]) {
      s.t += dt;
      const done =
        s.name === 'Zero Gyro' ? s.t > 0.4
        : s.name === 'Shoot' ? s.t > 2.5
        : s.name === 'Check Swerve' ? s.t > 6
        : s.t > 0.5 && Math.abs(this.elev.h - this.elev.goal) < 0.02 && Math.abs(this.elev.v) < 0.05;
      if (s.name === 'Shoot' && s.t > 1 && !s.shot && this.fuel) {
        s.shot = true;
        this.fuel--;
        this.tell('shot');
      }
      if (done) {
        this.scheduled = this.scheduled.filter((x) => x !== s);
        this.ended(s);
      }
    }
  }

  // ElasticLib --------------------------------------------------------------------------------------------
  notify({level = 'INFO', title, description, displayTime = 3000, width = 350, height = -1}) {
    this.nt.set('/Elastic/RobotNotifications', 'string', JSON.stringify({level, title, description, displayTime, width, height}));
    this.tell('note', {level, title, description});
  }
  selectTab(tab) {
    // The same tab twice in a row still has to count as news
    const t = this.nt.set('/Elastic/SelectedTab', 'string', String(tab));
    t.at = this.nt.now();
    for (const c of this.nt.clients) if (c.wants(t)) c.dirty.set(t.id, t);
    this.tell('tab', tab);
  }

  // Physics -----------------------------------------------------------------------------------------------
  step(dt) {
    this.t += dt;
    if (!this.power) return;
    const {tune} = this;
    this.modeT += this.enabled ? dt : 0;
    let want = [0, 0, 0]; // field speeds: x, y, turn
    const top = clamp(tune.maxSpeed, 0, 5);
    const check = this.scheduled.some((s) => s.name === 'Check Swerve');
    if (this.enabled && check) want = [0, 0, 1.5];
    else if (this.enabled && this.stick && this.mode !== 'auto') {
      const [f, l, turn] = this.stick,
        a = tune.fieldRelative ? (this.alliance === 'red' ? 0 : Math.PI) : this.h;
      want = [(f * Math.cos(a) - l * Math.sin(a)) * top, (f * Math.sin(a) + l * Math.cos(a)) * top, turn * 2.6];
    } else if (this.enabled && this.path && (this.mode === 'auto' || this.driver === 'demo')) {
      const total = this.pathS[this.pathS.length - 1];
      const speed = this.mode === 'auto' ? Math.min(2.6, top) : top * 0.75;
      // A target runs along the path and the robot chases it
      const gap = () => {
        const p = along(this.path, this.pathS, this.pathD);
        return [p[0] - this.x, p[1] - this.y];
      };
      let g = gap();
      // With the lift up it is too tall for the trench, so it waits in front of it
      const [px, py] = along(this.path, this.pathS, this.pathD + 0.5),
        low = this.elev.h < 0.35 || this.mode === 'auto' || Math.abs(Math.abs(px) - HUB / IN) > 1.1 || Math.abs(py) < 2.9;
      if (Math.hypot(...g) < 0.55 && low) this.pathD += speed * dt * 1.15;
      if (this.pathD >= total) {
        if (this.mode === 'auto') this.pathD = total;
        else this.toPath(this.mode === 'teleop' ? [...LAP.slice(1), LAP[0], LAP[1]] : LAP);
      }
      g = gap();
      const d = Math.hypot(...g),
        s = Math.min(speed, d * 3.2),
        aim = Math.atan2(-this.y, (this.alliance === 'red' ? -1 : 1) * 3.7 - this.x);
      want = d > 0.02 ? [(g[0] / d) * s, (g[1] / d) * s, clamp(wrap(aim - this.h) * 2.4, -2.5, 2.5)] : [0, 0, 0];
      this.target = along(this.path, this.pathS, this.pathD);
    }
    const slew = (a, b, k) => a + clamp(b - a, -k * dt, k * dt);
    this.vx = slew(this.vx, want[0], 9);
    this.vy = slew(this.vy, want[1], 9);
    this.w = slew(this.w, want[2], 22);
    const lx = FIELD.w / 2 - 0.5,
      ly = FIELD.h / 2 - 0.5;
    this.ax = -this.vx;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.abs(this.x) > lx) (this.x = clamp(this.x, -lx, lx)), (this.vx = 0);
    if (Math.abs(this.y) > ly) (this.y = clamp(this.y, -ly, ly)), (this.vy = 0);
    for (const [ox, oz, a, b] of SOLID) {
      const dx = this.x - ox / IN,
        dy = this.y + oz / IN,
        ex = a / IN + 0.44 - Math.abs(dx),
        ey = b / IN + 0.44 - Math.abs(dy);
      if (ex <= 0 || ey <= 0) continue;
      if (ex < ey) (this.x += (Math.sign(dx) || 1) * ex), (this.vx = 0);
      else (this.y += (Math.sign(dy) || 1) * ey), (this.vy = 0);
    }
    this.h = wrap(this.h + this.w * dt);
    const c = Math.cos(this.h),
      s = Math.sin(this.h),
      rel = (vx, vy) => [vx * c + vy * s, -vx * s + vy * c],
      now = rel(this.vx, this.vy),
      goal = rel(want[0], want[1]);
    MODULES.forEach(([mx, my], i) => {
      const m = this.mods[i],
        dv = [goal[0] - want[2] * my, goal[1] + want[2] * mx],
        cv = [now[0] - this.w * my, now[1] + this.w * mx];
      m.want = Math.hypot(...dv);
      if (m.want > 0.02) m.wa = Math.atan2(dv[1], dv[0]);
      m.v = Math.hypot(...cv);
      const turn = wrap((m.v > 0.05 ? Math.atan2(cv[1], cv[0]) : m.wa) - m.a);
      m.a = wrap(m.a + clamp(turn, -18 * dt, 18 * dt));
      m.roll += (m.v / 0.0508) * dt;
    });
    // Elevator: a real position loop with gravity, so bad gains look bad
    const e = this.elev,
      ge = tune.elev;
    let ea = -9 * e.v;
    if (this.enabled) {
      const err = e.goal - e.h;
      e.sum = clamp(e.sum + err * dt, -2, 2);
      const volts = clamp(ge.p * err + ge.i * e.sum - ge.d * e.v + 0.55, -12, 12);
      ea += (volts - 0.6) * 7;
      this.liftV = volts;
    } else {
      e.sum = 0;
      this.liftV = 0;
      ea -= e.h > 0.1 ? 1.4 : 0;
    }
    e.v += ea * dt;
    e.h += e.v * dt;
    if (e.h < 0.05) (e.h = 0.05), (e.v = Math.max(0, e.v));
    if (e.h > 1.22) (e.h = 1.22), (e.v = Math.min(0, e.v));
    // Shooter wheel: speed loop on motor output, 6000 rpm at full power
    const f = this.shoot,
      gs = tune.shoot,
      spin = this.enabled && (tune.spin || this.scheduled.some((k) => k.name === 'Shoot')),
      set = spin ? gs.setpoint : this.enabled ? clamp(+this.prefs['Shooter Idle RPM'] || 0, 0, 6000) : 0;
    f.set = set;
    const err = set - f.rpm;
    f.sum = spin ? clamp(f.sum + err * dt, -4000, 4000) : 0;
    const out = this.enabled ? clamp(set / 6000 * (spin ? 0.55 : 1) + (spin ? gs.p * err + gs.i * f.sum - gs.d * f.acc : 0), -1, 1) : 0;
    f.volts = out * 12;
    f.acc = (out * 6000 - f.rpm) / 0.55;
    f.rpm = Math.max(0, f.rpm + f.acc * dt);
    this.runCommands(dt);
    if (this.enabled && this.fuel < 8 && Math.abs(this.x) < 1.6 && (this.pick = (this.pick || 0) + dt) > 0.8) (this.pick = 0), this.fuel++;
    // Battery
    const sp = Math.hypot(this.vx, this.vy);
    this.amps = 4 + sp * 16 + Math.abs(this.w) * 5 + Math.abs(e.v) * 30 + Math.abs(f.volts * (out * 6000 - f.rpm)) / 900 + Math.abs(f.volts) * 0.8;
    this.energy = Math.max(0.25, this.energy - (this.amps * dt) / 90000);
    this.volts += (12.0 + this.energy * 0.75 - this.amps * 0.017 - this.volts) * Math.min(1, dt * 14);
    // Match clock
    if (this.enabled) {
      const len = this.mode === 'auto' ? 20 : 140;
      this.clock = Math.max(0, len - this.modeT);
      if (this.armed && this.clock <= 0) {
        this.enable(false);
        if (this.armed === 'auto') {
          this.armed = 'teleop';
          this.setMode('teleop');
          this.enable(true);
        } else this.armed = null;
      }
    } else if (!this.armed) this.clock = 0;
  }
  matchTime(s) {
    this.modeT = (this.mode === 'auto' ? 20 : 140) - s;
  }
  word() {
    const v = new DataView(new ArrayBuffer(8)),
      mode = {auto: 1, teleop: 2, utility: 3}[this.mode];
    v.setUint8(7, mode | (this.enabled ? 4 : 0) | (this.estop ? 8 : 0) | (this.fms ? 16 : 0) | (this.dsOn ? 32 : 0));
    return new Uint8Array(v.buffer);
  }
  // One pass of the robot's telemetry code
  publish(first) {
    if (!this.power) return;
    const {nt} = this,
      T = '/Telemetry/',
      d = (n, v) => nt.set(n, 'double', r3(v)),
      b = (n, v) => nt.set(n, 'boolean', v),
      s = (n, v) => nt.set(n, 'string', v),
      speed = Math.hypot(this.vx, this.vy),
      pose = doubles(this.x, this.y, this.h);
    d(T + 'Match Time', Math.ceil(this.clock * 10) / 10);
    d(T + 'Battery Voltage', this.volts + this.noise(0.015));
    d(T + 'Drive Speed', speed);
    d(T + 'Heading', (wrap(this.h - this.gyroZero) * 180) / Math.PI);
    d(T + 'Elevator/Height', this.elev.h);
    d(T + 'Elevator/Goal', this.elev.goal);
    b(T + 'Elevator/At Goal', Math.abs(this.elev.h - this.elev.goal) < 0.02);
    d(T + 'Shooter/Speed', this.shoot.rpm + this.noise(this.shoot.rpm > 50 ? 6 : 0));
    d(T + 'Shooter/Goal', this.shoot.set || 0);
    b(T + 'Shooter/Ready', this.shoot.set > 1000 && Math.abs(this.shoot.rpm - this.shoot.set) < 60);
    nt.set(T + 'Fuel Count', 'int', this.fuel);
    b(T + 'Has Fuel', this.fuel > 0);
    s(T + 'Robot State', this.estop ? 'E-STOPPED' : !this.enabled ? 'Disabled' : this.mode === 'auto' ? 'Running ' + this.tune.auto : this.mode === 'utility' ? 'Utility' : this.shoot.set > 1000 ? 'Shooting' : 'Driving');
    nt.set(T + 'Pose', 'struct:Pose2d', pose);
    nt.set(T + 'Field/Robot', 'struct:Pose2d', pose);
    nt.set(T + 'Field/Target', 'struct:Pose2d', this.target && this.enabled ? doubles(r3(this.target[0]), r3(this.target[1]), 0) : doubles(this.alliance === 'red' ? -3.7 : 3.7, 0, 0));
    const pathKey = this.mode + this.tune.auto + this.alliance;
    if (first || this.pathKey !== pathKey) {
      this.pathKey = pathKey;
      const flip = this.alliance === 'red' ? -1 : 1,
        pts = this.mode === 'auto' ? AUTOS[this.tune.auto] : LAP,
        out = [];
      for (let i = 0; i < 24; i++) {
        const [x, y] = smooth(pts, (i / 23) * (pts.length - 1) * 0.9999);
        out.push(x * flip, y * flip, 0);
      }
      nt.set(T + 'Field/Trajectory', 'struct:Pose2d[]', doubles(...out));
    }
    nt.set(T + 'Swerve/states/current', 'struct:SwerveModuleState[]', doubles(...this.mods.flatMap((m) => [r3(m.v), r3(m.a)])));
    nt.set(T + 'Swerve/states/desired', 'struct:SwerveModuleState[]', doubles(...this.mods.flatMap((m) => [r3(m.want), r3(m.wa)])));
    nt.set(T + 'Swerve/rotation', 'struct:Rotation2d', doubles(this.h));
    d(T + 'Swerve/maxModuleVelocity', 5);
    // Values a tunable reports back
    d('/Tunables/Elevator PID/goal', this.elev.goal);
    nt.set('/Tunables/Scheduler/Names', 'string[]', this.scheduled.map((x) => x.name));
    nt.set('/Tunables/Scheduler/Ids', 'int[]', this.scheduled.map((x) => x.id));
    s('/Tunables/Elevator/.command', this.enabled ? this.scheduled.find((x) => /Elevator/.test(x.name))?.name || 'Hold Position' : 'none');
    // What WPILib 2027 sends about the match
    const D = '/DriverStation/';
    s(D + 'EventName', this.match.event);
    b(D + 'IsRedAlliance', this.alliance === 'red');
    nt.set(D + 'MatchNumber', 'int', this.match.number);
    nt.set(D + 'MatchType', 'int', this.match.type);
    nt.set(D + 'ReplayNumber', 'int', this.match.replay);
    nt.set(D + 'StationNumber', 'int', this.station);
    nt.set(D + 'ControlWord', 'struct:ControlWord', this.word());
    for (const n of ['Front Camera', 'Hopper Camera']) b(`/CameraPublisher/${n}/connected`, this.camera);
    if (this.extras) this.publishWorkshop(d, b, s);
    this.sys.set('/Example/Battery Voltage', 'double', r3(this.volts));
  }
  publishWorkshop(d, b, s) {
    const {nt} = this,
      W = '/Workshop/',
      gx = this.enabled ? this.noise(0.25) : this.noise(0.01),
      M = W + 'Match Info/MatchState/';
    d(W + 'Accelerometer/Value', gx);
    d(W + '3-Axis Accelerometer/X', gx);
    d(W + '3-Axis Accelerometer/Y', this.enabled ? this.noise(0.2) : 0);
    d(W + '3-Axis Accelerometer/Z', 1 + this.noise(0.02));
    d(W + 'Lift Encoder/Distance', this.elev.h);
    d(W + 'Lift Encoder/Speed', this.elev.v);
    d(W + 'Intake Motor/Value', this.enabled ? 0.55 + 0.2 * Math.sin(this.lap * 9) : 0);
    d(W + 'Gyro/Value', (((-wrap(this.h - this.gyroZero) * 180) / Math.PI) + 360) % 360);
    d(W + 'Range Finder/Value', (FIELD.w / 2 - Math.abs(this.x)) * 39.37);
    s(M + 'EventName', this.match.event);
    b(M + 'IsRedAlliance', this.alliance === 'red');
    nt.set(M + 'MatchNumber', 'int', this.match.number);
    nt.set(M + 'MatchType', 'int', this.match.type);
    nt.set(M + 'ReplayNumber', 'int', this.match.replay);
    nt.set(M + 'StationNumber', 'int', this.station);
    nt.set(W + 'Match Info/ControlWord', 'struct:ControlWord', this.word());
    d(W + 'Power/Voltage', this.volts);
    d(W + 'Power/TotalCurrent', this.amps);
    const each = Math.hypot(this.vx, this.vy) * 4;
    for (let i = 0; i < 24; i++) {
      const a = [0, 1, 10, 11].includes(i) ? each : [2, 3, 12, 13].includes(i) ? each * 0.2 : i === 4 ? Math.abs(this.elev.v) * 30 : i === 5 ? Math.abs(this.shoot.volts) * 1.4 : i === 20 ? 1.1 : i === 21 ? 0.6 : 0;
      d(`${W}Power/Chan${i}`, a ? Math.max(0, a + this.noise(0.05 * a)) : 0);
    }
    const errors = [],
      warnings = [],
      infos = [];
    if (!this.camera) errors.push('Front camera is not answering');
    if (this.faults.has('can')) errors.push('Back left drive motor missing from CAN');
    if (this.volts < 11.6) warnings.push('Battery is below 11.6 V');
    if (this.faults.has('hot')) warnings.push('Shooter motor is hot (71 C)');
    if (!this.fms) infos.push('Not connected to a field');
    if (!this.enabled) infos.push('Auto chosen: ' + this.tune.auto);
    nt.set(W + 'Alerts/errors', 'string[]', errors);
    nt.set(W + 'Alerts/warnings', 'string[]', warnings);
    nt.set(W + 'Alerts/infos', 'string[]', infos);
  }
  // Runs the robot for dt seconds of real time, in 20 ms loops like the real thing
  run(dt) {
    this.left = Math.min(0.25, (this.left || 0) + dt);
    let n = 0;
    while (this.left >= 0.02) {
      this.left -= 0.02;
      this.step(0.02);
      n++;
    }
    if (n) this.publish();
    this.nt.flush();
    this.sys.flush();
  }
}
