// A small NetworkTables 4.1 server, close enough to a robot's that the real Elastic can't tell the difference.
const TYPE_ID = {boolean: 0, double: 1, int: 2, float: 3, string: 4, json: 4, 'boolean[]': 16, 'double[]': 17, 'int[]': 18, 'float[]': 19, 'string[]': 20};
const idOf = (type) => TYPE_ID[type] ?? 5;

// MessagePack ---------------------------------------------------------------------------------------------
export function pack(items) {
  let b = new Uint8Array(1024),
    v = new DataView(b.buffer),
    n = 0;
  const room = (k) => {
      if (n + k <= b.length) return;
      const c = new Uint8Array(Math.max(b.length * 2, n + k));
      c.set(b);
      b = c;
      v = new DataView(b.buffer);
    },
    u8 = (x) => (room(1), (b[n++] = x)),
    int = (x) => {
      room(9);
      if (x >= 0 && x < 128) b[n++] = x;
      else if (x < 0 && x >= -32) b[n++] = x + 256;
      else if (x >= 0 && x <= 0xffffffff) {
        b[n++] = 0xce;
        v.setUint32(n, x);
        n += 4;
      } else {
        b[n++] = 0xd3;
        v.setBigInt64(n, BigInt(Math.round(x)));
        n += 8;
      }
    },
    f64 = (x) => {
      room(9);
      b[n++] = 0xcb;
      v.setFloat64(n, x);
      n += 8;
    },
    str = (s) => {
      const u = new TextEncoder().encode(s);
      if (u.length < 32) u8(0xa0 | u.length);
      else {
        u8(0xda);
        u8(u.length >> 8);
        u8(u.length & 255);
      }
      room(u.length);
      b.set(u, n);
      n += u.length;
    },
    arr = (k) => (k < 16 ? u8(0x90 | k) : (u8(0xdc), u8(k >> 8), u8(k & 255))),
    val = (t, x) => {
      if (t.endsWith('[]') && !t.startsWith('struct')) {
        arr(x.length);
        for (const y of x) val(t.slice(0, -2), y);
      } else if (t === 'boolean') u8(x ? 0xc3 : 0xc2);
      else if (t === 'int') int(x);
      else if (t === 'double' || t === 'float') f64(x);
      else if (t === 'string' || t === 'json') str(x);
      else {
        u8(0xc5);
        u8(x.length >> 8);
        u8(x.length & 255);
        room(x.length);
        b.set(x, n);
        n += x.length;
      }
    };
  for (const [id, at, type, x] of items) {
    arr(4);
    int(id);
    int(at);
    int(idOf(type));
    val(type, x);
  }
  return b.slice(0, n);
}
export function* unpack(bytes) {
  const b = new Uint8Array(bytes),
    v = new DataView(b.buffer);
  let i = 0;
  const take = (n) => b.slice(i, (i += n)),
    big = (k, get) => {
      const x = v[get](i);
      i += k;
      return Number(x);
    };
  const one = () => {
    const c = b[i++];
    if (c < 0x80) return c;
    if (c >= 0xe0) return c - 256;
    if (c >= 0xa0 && c < 0xc0) return new TextDecoder().decode(take(c & 31));
    if (c >= 0x90 && c < 0xa0) return Array.from({length: c & 15}, one);
    switch (c) {
      case 0xc0: return null;
      case 0xc2: return false;
      case 0xc3: return true;
      case 0xc4: return take(big(1, 'getUint8'));
      case 0xc5: return take(big(2, 'getUint16'));
      case 0xc6: return take(big(4, 'getUint32'));
      case 0xca: return big(4, 'getFloat32');
      case 0xcb: return big(8, 'getFloat64');
      case 0xcc: return big(1, 'getUint8');
      case 0xcd: return big(2, 'getUint16');
      case 0xce: return big(4, 'getUint32');
      case 0xcf: return big(8, 'getBigUint64');
      case 0xd0: return big(1, 'getInt8');
      case 0xd1: return big(2, 'getInt16');
      case 0xd2: return big(4, 'getInt32');
      case 0xd3: return big(8, 'getBigInt64');
      case 0xd9: return new TextDecoder().decode(take(big(1, 'getUint8')));
      case 0xda: return new TextDecoder().decode(take(big(2, 'getUint16')));
      case 0xdb: return new TextDecoder().decode(take(big(4, 'getUint32')));
      case 0xdc: return Array.from({length: big(2, 'getUint16')}, one);
      default: throw new Error('msgpack ' + c.toString(16));
    }
  };
  while (i < b.length) yield one();
}

// Struct values, as WPILib lays them out: little-endian doubles one after another
export const doubles = (...n) => {
  const v = new DataView(new ArrayBuffer(n.length * 8));
  n.forEach((x, i) => v.setFloat64(i * 8, x, true));
  return new Uint8Array(v.buffer);
};

const same = (a, b) => {
  if (a === b) return true;
  if (a == null || b == null || typeof a !== 'object' || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

export class NtServer {
  constructor(now) {
    this.now = now; // microseconds
    this.topics = new Map();
    this.byId = new Map();
    this.clients = new Set();
    this.ids = 0;
    this.watch = new Map();
  }
  // What the robot code does -------------------------------------------------------------------------------
  set(name, type, value, props) {
    let t = this.topics.get(name);
    if (t && t.type !== type) this.drop(name), (t = null);
    if (!t) t = this.make(name, type, props);
    t.robot = true;
    if (same(t.value, value)) return t;
    t.value = value;
    t.at = this.now();
    for (const c of this.clients) if (c.wants(t)) c.dirty.set(t.id, t);
    return t;
  }
  get(name) {
    return this.topics.get(name)?.value;
  }
  // Called with every value a dashboard writes under this name
  on(prefix, fn) {
    this.watch.set(prefix, fn);
  }
  drop(name) {
    const t = this.topics.get(name);
    if (!t) return;
    this.topics.delete(name);
    this.byId.delete(t.id);
    for (const c of this.clients) if (c.told.delete(t.id)) c.say('unannounce', {name, id: t.id});
  }
  clear() {
    for (const n of [...this.topics.keys()]) this.drop(n);
  }
  make(name, type, props = {}) {
    const t = {name, type, id: ++this.ids, value: undefined, at: 0, props: {...props}, pubs: new Set()};
    this.topics.set(name, t);
    this.byId.set(t.id, t);
    for (const c of this.clients) c.meet(t);
    return t;
  }
  // What a dashboard does ----------------------------------------------------------------------------------
  join(send) {
    const c = new Client(this, send);
    this.clients.add(c);
    return c;
  }
  leave(c) {
    this.clients.delete(c);
    for (const t of c.pubs.values()) {
      t.pubs.delete(c);
      if (!t.robot && !t.pubs.size && !t.props.persistent && !t.props.retained) this.drop(t.name);
    }
  }
  flush() {
    for (const c of this.clients) c.flush();
  }
}

class Client {
  constructor(srv, send) {
    Object.assign(this, {srv, send, subs: new Map(), pubs: new Map(), told: new Set(), dirty: new Map(), text: []});
  }
  match(t, topicsOnly) {
    for (const s of this.subs.values()) {
      if (!topicsOnly && s.topicsonly) continue;
      for (const n of s.topics) if (s.prefix ? t.name.startsWith(n) : t.name === n) return true;
    }
    return false;
  }
  wants(t) {
    return this.match(t, false);
  }
  say(method, params) {
    this.text.push({method, params});
  }
  meet(t, pubid) {
    if (this.told.has(t.id) && pubid === undefined) return;
    if (pubid === undefined && !this.match(t, true)) return;
    this.told.add(t.id);
    this.say('announce', {name: t.name, id: t.id, type: t.type, properties: t.props, ...(pubid === undefined ? {} : {pubuid: pubid, pubid})});
  }
  read(data) {
    const srv = this.srv;
    if (typeof data === 'string') {
      for (const {method, params: p} of JSON.parse(data)) {
        if (method === 'subscribe') {
          const s = {topics: p.topics, prefix: !!p.options?.prefix, topicsonly: !!p.options?.topicsonly};
          this.subs.set(p.subuid, s);
          for (const t of srv.topics.values()) {
            if (!s.topics.some((n) => (s.prefix ? t.name.startsWith(n) : t.name === n))) continue;
            this.meet(t);
            if (!s.topicsonly && t.value !== undefined) this.dirty.set(t.id, t);
          }
        } else if (method === 'unsubscribe') this.subs.delete(p.subuid);
        else if (method === 'publish') {
          const t = srv.topics.get(p.name) || srv.make(p.name, p.type, p.properties);
          t.pubs.add(this);
          this.pubs.set(p.pubuid, t);
          this.meet(t, p.pubuid);
        } else if (method === 'unpublish') {
          const t = this.pubs.get(p.pubuid);
          this.pubs.delete(p.pubuid);
          if (!t) continue;
          if (![...this.pubs.values()].includes(t)) t.pubs.delete(this);
          if (!t.robot && !t.pubs.size && !t.props.persistent && !t.props.retained) srv.drop(t.name);
        } else if (method === 'setproperties') {
          const t = srv.topics.get(p.name);
          if (!t) continue;
          for (const [k, x] of Object.entries(p.update || {})) x === null ? delete t.props[k] : (t.props[k] = x);
          this.say('properties', {name: p.name, ack: true, update: p.update});
        }
      }
      return this.flush();
    }
    for (const [id, at, , value] of unpack(data)) {
      if (id === -1) {
        this.send(pack([[-1, srv.now(), 'int', value]]));
        continue;
      }
      const t = this.pubs.get(id);
      if (!t) continue;
      t.value = value;
      t.at = Math.max(at, t.at + 1);
      for (const c of srv.clients) if (c !== this && c.wants(t)) c.dirty.set(t.id, t);
      let best = null;
      for (const k of srv.watch.keys()) if (t.name.startsWith(k) && (!best || k.length > best.length)) best = k;
      if (best) srv.watch.get(best)(t.name, value, t);
      srv.heard?.(t.name, value);
    }
  }
  flush() {
    if (this.text.length) this.send(JSON.stringify(this.text.splice(0)));
    if (!this.dirty.size) return;
    const out = [];
    for (const t of this.dirty.values()) if (this.told.has(t.id) && t.value !== undefined) out.push([t.id, t.at, t.type, t.value]);
    this.dirty.clear();
    if (out.length) this.send(pack(out));
  }
}
