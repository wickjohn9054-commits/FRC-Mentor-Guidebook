// A pretend robot network. AdvantageScope opens real WebSockets and web requests;
// inside this page they are answered by the simulated robot instead. The message
// formats are the published ones: NetworkTables 4.1, CTRE's diagnostic server,
// FTC Dashboard and AdvantageKit's RLOG stream.
import {MsgpackDecoder, MsgpackEncoder} from '../app/bundles/lib.js';
import {DT, MODULES, Robot} from './robot.js';
import {DS_SCHEMA, driverStation, dsLog, hootLog, LogWriter, robotLog, Telemetry} from './telemetry.js';

const encoder = new MsgpackEncoder();
const decoder = new MsgpackDecoder();
const text = new TextEncoder();

/** The robot side of the walkthrough. The lessons switch parts of it on and off. */
export const world = {
  robotOn: true,
  simOn: true,
  dsOn: true,
  code: 'wpilib', // or "akit": a robot program that uses AdvantageKit
  robot: null,
  clients: new Set(),
  onEvent: null,
  timer: null,
  reset() {
    Object.assign(world, {robotOn: true, simOn: true, dsOn: true, code: 'wpilib', robot: null});
    for (const c of [...world.clients]) c.drop();
    world.servers = {};
  },
  servers: {},
};
const event = (name, data) => world.onEvent?.(name, data);

const HOSTS = {'127.0.0.1': 'sim', localhost: 'sim'};
/** Which switch keeps this address alive. */
const alive = (host) => (HOSTS[host] ? world.simOn || world.dsOn : world.robotOn);

function tick() {
  const now = performance.now() / 1000;
  world.robot ??= new Robot('live');
  world.started ??= now - world.robot.t;
  if (now - world.started - world.robot.t > 1.5) world.started = now - world.robot.t - DT; // the page was asleep
  while (world.robot.t < now - world.started) {
    world.robot.step();
    for (const s of Object.values(world.servers)) s.sample();
  }
  for (const c of world.clients) c.flush();
  if (!world.clients.size) {
    clearInterval(world.timer);
    world.timer = null;
  }
}
function join(client) {
  if (!world.robot || !world.timer) world.started = null;
  world.clients.add(client);
  tick();
  world.timer ??= setInterval(tick, 20);
}
const serverTime = () => Math.round((performance.now() / 1000 - (world.started ?? 0)) * 1e6);

// ---------------------------------------------------------------- NetworkTables 4

const TYPES = {boolean: 0, double: 1, int: 2, float: 3, string: 4, json: 4, 'boolean[]': 16, 'double[]': 17, 'int[]': 18, 'float[]': 19, 'string[]': 20};

class NtServer {
  constructor(kind) {
    this.kind = kind;
    this.topics = new Map();
    this.clients = new Set();
    this.nextId = 1;
    const robot = world.robot;
    if (kind === 'ds') {
      const feed = driverStation(robot);
      this.set(DS_SCHEMA.topic, DS_SCHEMA.type, DS_SCHEMA.bytes);
      this.sample = () => feed((name, type, v, o) => this.set(name, type, v, {}, o?.always));
    } else if (kind === 'systemcore') {
      this.sample = () => this.systemcore();
    } else {
      const telemetry = new Telemetry(robot);
      this.telemetry = telemetry;
      const akit = kind === 'akit';
      const place = (topic) => (!akit || topic.startsWith('/Tuning') ? topic : topic.startsWith('/DriverStation') ? '/AdvantageKit' + topic : topic.startsWith('/.schema') ? '/AdvantageKit' + topic : topic.startsWith('/Metadata') ? '/AdvantageKit/RealMetadata' + topic.slice(9) : '/AdvantageKit/RealOutputs' + topic);
      for (const s of telemetry.schemas) this.set(place(s.topic), s.type, s.bytes);
      this.sample = () => {
        telemetry.sample((f, v) => this.set(place(f.topic), f.type, v, f.properties));
        if (akit) {
          this.set('/AdvantageKit/DriverStation/Enabled', 'boolean', true);
          this.set('/AdvantageKit/DriverStation/RobotMode', 'string', 'Teleoperated');
          this.set('/AdvantageKit/Timestamp', 'int', Math.round(robot.t * 1e6));
        }
      };
    }
  }
  /** What a SystemCore controller reports about itself. */
  systemcore() {
    const r = world.robot;
    if (Math.round(r.t * 50) % 10) return;
    const n = (v) => Math.round(v * 100) / 100;
    this.set('/sys/battery', 'double', n(r.voltage));
    this.set('/sys/usage/cpu', 'double', n(36 + Math.sin(r.t) * 6));
    this.set('/sys/usage/ram', 'double', n(41 + Math.sin(r.t / 9)));
    this.set('/sys/temperature', 'double', n(52 + Math.sin(r.t / 20) * 2));
    for (let i = 0; i < 5; i++) this.set(`/sys/can/${i}/utilization`, 'double', i < 3 ? n([38, 21, 6][i] + Math.sin(r.t + i) * 2) : 0);
    this.set('/Netcomm/Control/ControlWord/enabled', 'boolean', true);
  }
  set(name, type, value, properties = {}, always = false) {
    let t = this.topics.get(name);
    if (!t) {
      t = {id: this.nextId++, name, type, properties, value, time: serverTime()};
      this.topics.set(name, t);
      for (const c of this.clients) c.announce(t);
    } else if (!always && t.value === value && typeof value !== 'object') return;
    t.value = value;
    t.time = Math.round(world.robot.t * 1e6);
    for (const c of this.clients) c.value(t);
  }
}

class NtClient {
  constructor(socket, server) {
    Object.assign(this, {socket, server, subs: new Map(), pubs: new Map(), out: [], known: new Set(), size: 0});
    server.clients.add(this);
    join(this);
    this.beat = 0;
  }
  matches(t, values) {
    for (const s of this.subs.values()) {
      if (values && s.options?.topicsonly) continue;
      if (s.topics.some((p) => (s.options?.prefix ? t.name.startsWith(p) : t.name === p))) return true;
    }
    return false;
  }
  announce(t, pubuid) {
    if (this.known.has(t.id) || (!this.matches(t) && pubuid === undefined)) return;
    this.known.add(t.id);
    this.socket.deliver(JSON.stringify([{method: 'announce', params: {id: t.id, name: t.name, type: t.type, properties: t.properties, ...(pubuid === undefined ? {} : {pubuid})}}]));
  }
  value(t) {
    if (t.value === undefined || !this.known.has(t.id) || !this.matches(t, true)) return;
    this.out.push(encoder.encode([t.id, t.time, TYPES[t.type] ?? 5, t.value]));
  }
  flush() {
    if (!this.out.length) {
      if (++this.beat % 20 === 0) this.socket.deliver(encoder.encode([-1, serverTime(), 2, Date.now() * 1000]));
      return;
    }
    const all = new Uint8Array(this.out.reduce((a, b) => a + b.length, 0));
    let at = 0;
    for (const b of this.out) (all.set(b, at), (at += b.length));
    this.out = [];
    this.socket.deliver(all);
  }
  receive(data) {
    if (typeof data !== 'string') {
      for (const [id, time, type, value] of decoder.decodeMulti(data)) {
        if (id === -1) {
          this.socket.deliver(encoder.encode([-1, serverTime(), 2, value]));
          continue;
        }
        const t = this.pubs.get(id);
        if (!t) continue;
        const {tuning} = world.robot;
        if (t.name in tuning) {
          tuning[t.name] = value;
          event('tune', {topic: t.name, value});
        } else event('publish', t.name);
        this.server.set(t.name, t.type, value);
      }
      return;
    }
    for (const {method, params: p} of JSON.parse(data)) {
      if (method === 'subscribe') {
        this.subs.set(p.subuid, p);
        const mine = {options: p.options, topics: p.topics};
        for (const t of this.server.topics.values()) {
          if (!mine.topics.some((x) => (p.options?.prefix ? t.name.startsWith(x) : t.name === x))) continue;
          this.announce(t);
          if (!p.options?.topicsonly) this.value(t);
        }
      } else if (method === 'unsubscribe') this.subs.delete(p.subuid);
      else if (method === 'publish') {
        let t = this.server.topics.get(p.name);
        if (!t) {
          t = {id: this.server.nextId++, name: p.name, type: p.type, properties: p.properties ?? {}, value: undefined, time: 0};
          this.server.topics.set(p.name, t);
        }
        this.pubs.set(p.pubuid, t);
        this.announce(t, p.pubuid);
      } else if (method === 'unpublish') this.pubs.delete(p.pubuid);
    }
  }
  drop() {
    this.server.clients.delete(this);
    world.clients.delete(this);
    this.socket.shut();
  }
}

/** Time questions only; AdvantageScope keeps them on their own connection. */
class RttClient {
  constructor(socket) {
    this.socket = socket;
  }
  receive(data) {
    for (const [, , , value] of decoder.decodeMulti(data)) this.socket.deliver(encoder.encode([-1, serverTime(), 2, value]));
  }
  drop() {}
}

// ---------------------------------------------------------------- FTC Dashboard

const DASHBOARD = {Flywheel: {kP: ['double', 0.05], kV: ['double', 0.1], TargetRPS: ['double', 60]}, Drive: {SpeedScale: ['double', 1]}, Vision: {Enabled: ['boolean', true]}};
class DashboardClient {
  constructor(socket) {
    this.socket = socket;
    this.n = 0;
    join(this);
    this.config = structuredClone(DASHBOARD);
    setTimeout(() => this.sendConfig(), 60);
  }
  sendConfig() {
    const custom = (v) => ({__type: 'custom', __value: v});
    const root = custom(Object.fromEntries(Object.entries(this.config).map(([g, o]) => [g, custom(Object.fromEntries(Object.entries(o).map(([k, [type, v]]) => [k, {__type: type, __value: v, __newValue: v, __valid: true}])))])));
    this.socket.deliver(JSON.stringify({type: 'RECEIVE_CONFIG', configRoot: root}));
  }
  receive(data) {
    const m = JSON.parse(data);
    if (m.type === 'GET_ROBOT_STATUS')
      this.socket.deliver(JSON.stringify({type: 'RECEIVE_ROBOT_STATUS', status: {enabled: true, available: true, activeOpMode: 'TeleOp: Main', activeOpModeStatus: 'RUNNING', warningMessage: '', errorMessage: '', batteryVoltage: world.robot.voltage}}));
    else if (m.type === 'SAVE_CONFIG') {
      const walk = (node, group) => {
        for (const [k, v] of Object.entries(node?.__value ?? {})) {
          if (v.__type === 'custom') walk(v, k);
          else if (this.config[group]?.[k]) {
            this.config[group][k][1] = v.__value;
            const topic = `/Tuning/${group}/${k}`;
            if (topic in world.robot.tuning) world.robot.tuning[topic] = v.__value;
            event('tune', {topic, value: v.__value});
          }
        }
      };
      walk(m.configDiff);
      this.sendConfig();
    }
  }
  flush() {
    if (++this.n % 3) return;
    const r = world.robot;
    const inch = 39.3701;
    // FTC robots use a small square field with the origin in the middle.
    const x = Math.sin(r.t * 0.5) * 48;
    const y = Math.sin(r.t * 0.8) * 40;
    const heading = (Math.atan2(Math.cos(r.t * 0.8) * 32, Math.cos(r.t * 0.5) * 24) * 180) / Math.PI;
    const data = {x: x.toFixed(2), y: y.toFixed(2), 'heading (deg)': heading.toFixed(1), flywheelRPS: r.flywheel.toFixed(2), targetRPS: String(r.flywheelTarget), battery: r.voltage.toFixed(2), distanceIn: (Math.hypot(x, y) / inch).toFixed(2), state: r.ready ? 'SHOOTING' : 'DRIVING'};
    this.socket.deliver(JSON.stringify({type: 'RECEIVE_TELEMETRY', telemetry: [{timestamp: Date.now(), data, log: [], field: {ops: []}, fieldOverlay: {ops: []}}]}));
  }
  drop() {
    world.clients.delete(this);
    this.socket.shut();
  }
}

// ---------------------------------------------------------------- CTRE diagnostic server

const TALONS = [...MODULES.map(([n], i) => [i + 1, n + ' Drive', (r) => [r.states[i].v * 21.6, r.drive[i], r.drive[i] * 0.62, r.states[i].v * 2.6 + r.drive[i] * 0.02, 34 + i]]), [15, 'Flywheel', (r) => [r.flywheel, r.flywheelCurrent * 1.3, r.flywheelCurrent, r.volts, r.temperature]]];
const SIGNALS = [
  ['RotorVelocity', 'rotations per second'],
  ['StatorCurrent', 'A'],
  ['SupplyCurrent', 'A'],
  ['MotorVoltage', 'V'],
  ['DeviceTemp', 'C'],
].map(([Name, Units], i) => ({Id: 100 + i, Name, Summary: Name.replace(/([a-z])([A-Z])/g, '$1 $2'), Units}));
let ordinal = 0;
function phoenix(query) {
  const ok = {Error: 0, ErrorMessage: ''};
  const id = Number(query.get('id'));
  const device = TALONS.find(([n]) => n === id);
  switch (query.get('action')) {
    case 'getdevices':
      return {GeneralReturn: ok, BusUtilPerc: 38, DeviceArray: TALONS.map(([ID, Name]) => ({CANbus: 'rio', CANivoreDevName: '', ID, Model: 'Talon FX vers. C', Name, IsPROApplication: true, SoftStatus: 'Running Application.'}))};
    case 'getsignals':
      return {GeneralReturn: ok, Signals: SIGNALS};
    case 'plotpro': {
      const values = device[2](world.robot);
      const wanted = (query.get('signals') ?? '').split(',').map(Number);
      return {GeneralReturn: ok, Count: 1, Points: [{Ordinal: ordinal++, Timestamp: world.robot.t, Signals: Object.fromEntries(wanted.map((s) => [s, values[s - 100]]))}]};
    }
  }
  return {GeneralReturn: {Error: -1, ErrorMessage: 'unknown'}};
}
/** Keeps the robot moving while something polls it. */
const watcher = {flush() {}, drop: () => world.clients.delete(watcher)};
let watching;

// ---------------------------------------------------------------- plugging it into a page

const fail = () => Promise.reject(new TypeError('Failed to fetch'));

/** The phone asks the computer for 3D models. They are stored here gzipped, with .bin at the end. */
async function model(path, get) {
  const r = await get(path + '.bin');
  if (!r.ok) return r;
  const data = await r.arrayBuffer();
  if (new Uint8Array(data)[0] !== 0x1f) return new Response(data);
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip')));
}

export function attachNetwork(frame) {
  const realFetch = frame.fetch.bind(frame);
  frame.fetch = async (input, options) => {
    const url = String(input?.url ?? input);
    const u = new URL(url, frame.location.href);
    if (u.origin === frame.location.origin && u.pathname === '/asset') return model(u.searchParams.get('path'), realFetch);
    if (u.origin === frame.location.origin || !/^(\d+|robot|localhost|roborio)/.test(u.hostname)) return realFetch(input, options);
    await new Promise((r) => setTimeout(r, 8));
    const port = Number(u.port);
    const here = HOSTS[u.hostname];
    if (!alive(u.hostname)) return fail();
    if (port === 5810 && (here ? world.simOn : true)) return {ok: true, url: u.href, text: async () => 'NetworkTables'};
    if (port === 6767 && here && world.dsOn) return {ok: true, url: u.href, text: async () => 'Driver Station'};
    if (port === 6810 && !here) return {ok: true, url: u.href, text: async () => 'SystemCore'};
    if (port === 1250) {
      join(watcher);
      clearTimeout(watching);
      watching = setTimeout(watcher.drop, 3000);
      const body = phoenix(u.searchParams);
      return {ok: true, url: u.href, json: async () => body};
    }
    return fail();
  };

  frame.WebSocket = class FakeSocket extends frame.EventTarget {
    static CONNECTING = 0;
    static OPEN = 1;
    static CLOSING = 2;
    static CLOSED = 3;
    constructor(url, protocols = []) {
      super();
      this.url = url;
      this.readyState = 0;
      this.binaryType = 'blob';
      this.protocol = '';
      setTimeout(() => this.open([protocols].flat()), 25);
    }
    emit(event) {
      this.dispatchEvent(event);
      this['on' + event.type]?.(event);
    }
    open(protocols) {
      if (this.readyState !== 0) return;
      const u = new URL(this.url);
      const port = Number(u.port);
      if (!alive(u.hostname) || ![5810, 6767, 6810, 8000].includes(port)) {
        this.readyState = 3;
        this.emit(new frame.Event('error'));
        this.emit(new frame.CloseEvent('close'));
        return;
      }
      this.readyState = 1;
      this.protocol = protocols[0] ?? '';
      world.robot ??= new Robot('live');
      this.emit(new frame.Event('open'));
      if (port === 8000) this.client = new DashboardClient(this);
      else if (this.protocol.startsWith('rtt')) this.client = new RttClient(this);
      else {
        const kind = port === 6767 ? 'ds' : port === 6810 ? 'systemcore' : world.code;
        if (!world.timer) tick();
        this.client = new NtClient(this, (world.servers[kind] ??= new NtServer(kind)));
        event('connected', kind);
      }
      for (const m of this.waiting ?? []) this.client.receive(m);
      this.waiting = null;
    }
    deliver(data) {
      if (this.readyState !== 1) return;
      const mine = typeof data === 'string' ? data : new frame.Uint8Array(data).buffer;
      this.emit(new frame.MessageEvent('message', {data: mine}));
    }
    send(data) {
      const mine = typeof data === 'string' ? data : Uint8Array.from(data.byteLength === undefined ? data : new frame.Uint8Array(data.buffer ?? data, data.byteOffset ?? 0, data.byteLength));
      if (this.client) this.client.receive(mine);
      else (this.waiting ??= []).push(mine);
    }
    /** The robot went away. */
    shut() {
      if (this.readyState === 3) return;
      this.readyState = 3;
      this.emit(new frame.CloseEvent('close'));
    }
    close() {
      if (this.readyState === 3) return;
      this.client?.drop?.();
      this.shut();
    }
  };
}

/** Unplugs (or plugs in) the robot, the simulator or the Driver Station. */
export function setPower(what, on) {
  world[what] = on;
  if (!on) for (const c of [...world.clients]) if (c.socket && !alive(new URL(c.socket.url).hostname)) c.drop();
}
export function setRobotCode(code) {
  world.code = code;
  for (const c of [...world.clients]) if (c.server && ['wpilib', 'akit'].includes(c.server.kind)) c.drop();
}

// ---------------------------------------------------------------- RLOG stream

export function rlogConnect({address, port}, reply) {
  if (!alive(address) || port !== 5800) {
    const timer = setTimeout(() => reply({success: false}), 300);
    return {stop: () => clearTimeout(timer)};
  }
  const ids = new Map();
  let telemetry;
  let parts = [];
  const i16 = (n) => [(n >> 8) & 255, n & 255];
  const clock = (t) => {
    const b = new Uint8Array(8);
    new DataView(b.buffer).setFloat64(0, t);
    return b;
  };
  const put = (name, type, value) => {
    if (!ids.has(name)) {
      ids.set(name, ids.size);
      const [k, ty] = [text.encode(name), text.encode(type)];
      parts.push([1, ...i16(ids.get(name)), ...i16(k.length), ...k, ...i16(ty.length), ...ty]);
    }
    let bytes = LogWriter.encode(type, value);
    // This older format stores numbers the other way round.
    const width = {double: 8, int: 8, int64: 8, float: 4, 'double[]': 8, 'int[]': 8, 'float[]': 4}[type];
    if (width) for (let i = 0; i < bytes.length; i += width) bytes.subarray(i, i + width).reverse();
    if (type === 'string[]') {
      bytes = Uint8Array.from([...be32(value.length), ...value.flatMap((s) => { const e = text.encode(s); return [...be32(e.length), ...e]; })]);
    }
    parts.push([2, ...i16(ids.get(name)), ...i16(bytes.length)], bytes);
  };
  const be32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  let last = -1;
  const client = {
    flush() {
      const r = world.robot;
      if (r.t === last) return;
      telemetry ??= new Telemetry(r);
      parts = last < 0 ? [[2, 0]] : [];
      parts.push([...(last < 0 ? [] : [0]), ...clock(r.t)]);
      if (last < 0) for (const s of telemetry.schemas) if (s.type === 'structschema') put('/.schema' + s.topic.slice(8), s.type, s.bytes);
      last = r.t;
      telemetry.sample((f, v) => put('/RealOutputs' + f.topic, f.type, v));
      put('/DriverStation/Enabled', 'boolean', true);
      const raw = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
      let at = 0;
      for (const p of parts) (raw.set(p, at), (at += p.length));
      reply({success: true, raw});
    },
    drop() {
      world.clients.delete(client);
      reply({success: false});
    },
    socket: {url: `ws://${address}:5800`},
  };
  join(client);
  return {stop: () => world.clients.delete(client)};
}

// ---------------------------------------------------------------- files on the robot

const memo = (f) => {
  let v;
  return () => (v ??= f());
};
/** The logs of the practice event, both on the robot and on the laptop. */
export const FILES = {
  match: {name: 'WPILIB_20261226_090200_PRACTICE_Q14.wpilog', size: 7.1e6, make: memo(() => robotLog())},
  earlier: {name: 'WPILIB_20261226_074500_PRACTICE_Q8.wpilog', size: 7.0e6, make: memo(() => robotLog({faults: false, match: 8}))},
  hoot: {name: 'rio_2026-12-26_09-01-18.hoot', size: 2.5e6, make: memo(hootLog)},
  ds: {name: 'DSLOG_20261226_090154_PRACTICE_Q14.wpilog', size: 0.5e6, make: memo(dsLog)},
};
const ROBOT = {
  '/U/logs': [FILES.match, FILES.earlier, {name: 'WPILIB_20261226_070210.wpilog', size: 1.9e6, make: memo(() => robotLog({faults: false, match: 0, until: 50}))}, {...FILES.hoot}, {name: 'old', size: 0, isFolder: true}],
  '/home/systemcore/logs': [{name: 'WPILIB_20261224_161502.wpilog', size: 1.9e6, make: memo(() => robotLog({faults: false, match: 0, until: 50}))}],
  '/U': [{name: 'logs', size: 0, isFolder: true}],
};
export function robotFiles(address, folder) {
  if (!alive(address)) return 'Error: Timed out while waiting for handshake';
  const path = folder.replace(/\/+$/, '') || '/';
  return ROBOT[path] ?? `Error: No such file ${folder}`;
}
