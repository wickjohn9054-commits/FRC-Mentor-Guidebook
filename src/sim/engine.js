// Electrical, thermal and CAN simulation. Pure JS: no DOM, no three.js.
// Nodal analysis (Norton form) each step, then wire heating, breaker/fuse overload, devices, motors and CAN.
import {AWG, WIRE_TYPES, FAMILIES, CONN, CABLES, CABLE_KINDS, fuseName, minGauge} from './data.js';
import {PARTS} from './parts.js';

const AMB = 25;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const num = (x, d = 1) => (Math.abs(x) >= 100 ? Math.round(x) : x.toFixed(d));

export class Sim {
  constructor() {
    this.reset();
  }
  reset() {
    this.parts = new Map();
    this.wires = new Map();
    this.mechs = [];
    this.pose = [0, 0, 0]; // floor position of the robot in inches, heading in radians
    this.speed = 0;
    this.stick = null;
    this.events = [];
    this.t = 0;
    this.topo = true;
    this.cmd = {};
    this.enabled = false;
    this.limits = true;
    this.batt = {R: 0.018, soc: 1};
    this.uid = 1;
    this.buses = [];
    this.short = null;
    this.fired = new Set();
    this.blocked = false;
    this.Itot = 0;
    this.Vbat = 0;
    this.nodeV = new Float64Array(0);
    this.jam = {};
    this.canT = 0;
    this.needRadio = false;
    this.enableAsk = false;
  }

  // ── building ────────────────────────────────────────────────
  addPart(type, id, o = {}) {
    const def = PARTS[type];
    id ||= `${type}${this.uid++}`;
    const p = {id, type, def, name: o.name || def.short, o, st: this.fresh(def, o)};
    this.parts.set(id, p);
    this.topo = true;
    return p;
  }
  fresh(def, o = {}) {
    const slots = {};
    def.slots.forEach((s) => {
      slots[s.id] = {fuse: null, th: 0, out: false, I: 0};
    });
    return {
      alive: true,
      on: false,
      boot: 0,
      V: 0,
      I: 0,
      T: AMB,
      slots,
      lever: false,
      plug: true,
      term: def.type === 'term' || !!def.term,
      w: 0,
      ang: 0,
      duty: 0,
      led: 'off',
      canOk: false,
      canId: o.canId,
      variant: o.variant || 'PNP',
      sees: false,
      regI: {},
      regTrip: {},
      shortT: 0,
      lost: 0,
      out: false,
      brown: 0,
    };
  }
  removePart(id) {
    for (const w of [...this.wires.values()]) if (w.a.p === id || w.b.p === id) this.wires.delete(w.id);
    this.parts.delete(id);
    this.topo = true;
  }
  replacePart(id) {
    const p = this.parts.get(id),
      old = p.st;
    p.st = this.fresh(p.def, p.o);
    p.st.canId = old.canId;
    p.st.variant = old.variant;
    p.st.term = old.term;
    p.st.lever = p.type === 'breaker' ? false : old.lever;
    for (const k in old.slots) p.st.slots[k].fuse = old.slots[k].fuse;
    this.forget(id);
    this.topo = true;
  }
  port(ref) {
    return this.parts.get(ref.p)?.def.ports.find((x) => x.id === ref.port);
  }
  wiresAt(p, port) {
    return [...this.wires.values()].filter(
      (w) => (w.a.p === p && (!port || w.a.port === port)) || (w.b.p === p && (!port || w.b.port === port)),
    );
  }

  // Which cable would a person pick for these two ports? Returns {cable, awg} or {error}.
  suggest(a, b) {
    const pa = this.port(a),
      pb = this.port(b);
    if (!pa || !pb) return {error: 'Pick two terminals.'};
    if (a.p === b.p && a.port === b.port) return {error: 'That is the same terminal.'};
    const ks = [pa.kind, pb.kind],
      has = (k) => ks.includes(k);
    if (has('eth')) return ks[0] === ks[1] ? {cable: 'eth'} : {error: 'An RJ45 plug only fits an Ethernet port.'};
    if (has('usbh') || has('usbd'))
      return has('usbh') && has('usbd') ? {cable: 'usb'} : {error: 'A USB cable runs from a computer’s USB port to a device.'};
    if (has('pos') || has('neg')) return {cable: has('neg') ? 'black' : 'red', awg: 6};
    if (has('sig')) return {cable: 'sig', awg: 22};
    if (ks[0] === 'led' && ks[1] === 'led') return {cable: 'led', awg: 18};
    if (has('can')) return {cable: 'can', awg: 22};
    if (ks[0] === 'io' || ks[1] === 'io') return {cable: 'sig', awg: 22};
    const cls = pa.cls || pb.cls,
      mot = [a, b].some((r) => this.parts.get(r.p).def.motor),
      mpm = [a, b].some((r) => this.parts.get(r.p).type === 'mpm' && r.port === 'in');
    if (mot) return {cable: 'pair', awg: 12};
    if (mpm) return {cable: 'pair', awg: 10};
    const small =
      this.pd()?.type !== 'pdp' &&
      this.pd()?.type !== 'pdp2' &&
      [a, b].some((r) => ['cancoder', 'canrange', 'candi', 'beamTx', 'beamRx', 'canivore'].includes(this.parts.get(r.p).type));
    return {cable: 'pair', awg: small ? 22 : 18, cls};
  }
  // Physical checks only. Electrically bad ideas are allowed on purpose.
  canConnect(a, b, awg) {
    const s = this.suggest(a, b);
    if (s.error) return s.error;
    for (const r of [a, b]) {
      const p = this.port(r),
        n = this.wiresAt(r.p, r.port).length;
      if (n >= (p.multi || 1)) return `${this.label(r)} already has a wire. ${CONN[p.conn].name}: one wire per terminal.`;
      const lim = p.awg || CONN[p.conn].awg;
      if (lim && awg && s.cable !== 'eth' && s.cable !== 'usb' && s.cable !== 'can' && s.cable !== 'sig') {
        if (awg < lim[1])
          return `${awg} AWG is too thick for the ${CONN[p.conn].name} on ${this.label(r)}. It takes ${lim[1]} to ${lim[0]} AWG.`;
        if (awg > lim[0])
          return `${awg} AWG is too thin for the ${CONN[p.conn].name} on ${this.label(r)}. It takes ${lim[1]} to ${lim[0]} AWG.`;
      }
    }
    return null;
  }
  label(r) {
    const p = this.parts.get(r.p);
    return p ? `${p.name} ${this.port(r)?.label || r.port}` : r.p;
  }
  // Kinds of USB, Ethernet or CAN cable that fit these two ends, the natural choice first
  kinds(cable, a, b) {
    const K = CABLE_KINDS[cable];
    if (!K) return [];
    if (cable !== 'usb') return Object.keys(K);
    const q = [a, b].map((r) => this.port(r)),
      i = q[0].kind === 'usbh' ? 0 : 1,
      dev = this.parts.get([a, b][1 - i].p).def,
      fit = Object.keys(K).filter((k) => K[k].ends[0] === q[i].conn),
      best = fit.includes(dev.usbKind) ? dev.usbKind : q[i].conn === 'usbc' ? 'lockc' : 'usb2';
    return [best, ...fit.filter((k) => k !== best)];
  }
  addWire(a, b, o = {}) {
    const s = this.suggest(a, b);
    if (s.error) return null;
    const cable = o.cable || s.cable,
      awg = o.awg || CABLES[cable].awg || s.awg || 22,
      kinds = this.kinds(cable, a, b),
      id = o.id || 'w' + this.uid++;
    const w = {
      id,
      a: {...a},
      b: {...b},
      cable,
      awg,
      ins: o.ins || 'pvc',
      kind: kinds.includes(o.kind) ? o.kind : kinds[0],
      swap: !!o.swap,
      slack: o.slack || 'normal',
      len: o.len || 1.5,
      loose: !!o.loose,
      st: null,
    };
    this.wires.set(id, w);
    this.freshWire(w);
    this.topo = true;
    return w;
  }
  freshWire(w) {
    w.st = {cond: CABLES[w.cable].colors.map(() => ({I: 0, T: AMB, ok: true})), melt: false, cut: false, endT: AMB, T: AMB, I: 0};
    this.forget(w.id);
    this.topo = true;
  }
  removeWire(id) {
    this.wires.delete(id);
    this.topo = true;
  }
  setFuse(p, slot, fuse) {
    const s = this.parts.get(p).st.slots[slot];
    s.fuse = fuse ? {...fuse} : null;
    s.th = 0;
    s.out = false;
    this.forget(p + slot);
  }
  // pin pairs [pinA, pinB, conductor index]
  pinMap(w) {
    const A = this.port(w.a),
      B = this.port(w.b);
    if (!A || !B) return [];
    let pb = B.pins,
      pa = A.pins;
    const pick = (P, o) => (P.kind === 'io' ? (o.length === 1 ? ['S'] : ['S', 'G']) : P.pins);
    if (w.cable === 'red') {
      pa = [pa.find((x) => x === '+' || x === '5V' || x === 'H') || pa[0]];
      pb = [pb.find((x) => x === '+' || x === '5V' || x === 'H') || pb[0]];
    } else if (w.cable === 'black') {
      pa = [pa.find((x) => x === '-' || x === 'G' || x === 'L') || pa[0]];
      pb = [pb.find((x) => x === '-' || x === 'G' || x === 'L') || pb[0]];
    } else {
      pa = pick(A, pb);
      pb = pick(B, A.pins);
    }
    const n = Math.min(pa.length, pb.length, CABLES[w.cable].colors.length),
      out = [];
    for (let i = 0; i < n; i++) out.push([pa[i], pb[w.swap && n > 1 ? (i === 0 ? 1 : i === 1 ? 0 : i) : i], i]);
    return out;
  }

  // ── nodes ───────────────────────────────────────────────────
  buildNodes() {
    const ix = new Map(),
      get = (k) => {
        let i = ix.get(k);
        if (i === undefined) {
          i = ix.size;
          ix.set(k, i);
        }
        return i;
      };
    this.nk = (pid, port, pin) => {
      const P = this.parts.get(pid).def.ports.find((x) => x.id === port);
      return `${pid}:${P.nm?.[pin] || port + '.' + pin}`;
    };
    for (const p of this.parts.values())
      for (const q of p.def.ports) if (!['eth', 'usbh', 'usbd'].includes(q.kind)) for (const pin of q.pins) get(this.nk(p.id, q.id, pin));
    for (const w of this.wires.values())
      w.map =
        CABLES[w.cable].kind === 'data' && (w.cable === 'eth' || w.cable === 'usb')
          ? []
          : this.pinMap(w).map(([a, b, i]) => [get(this.nk(w.a.p, w.a.port, a)), get(this.nk(w.b.p, w.b.port, b)), i]);
    this.ix = ix;
    this.N = ix.size;
    this.nodeV = new Float64Array(this.N);
    this.G = new Float64Array(this.N * this.N);
    this.J = new Float64Array(this.N);
    this.topo = false;
    const b = [...this.parts.values()].find((p) => p.type === 'battery');
    this.ref = b ? this.ix.get(b.id + ':b-') : 0;
  }
  node(pid, name) {
    return this.ix.get(pid + ':' + name);
  }
  devNode(p, spec) {
    const [port, pin] = [spec.slice(0, spec.lastIndexOf('.')), spec.slice(spec.lastIndexOf('.') + 1)];
    return this.ix.get(this.nk(p.id, port, pin));
  }
  V(n) {
    return n === undefined ? 0 : this.nodeV[n];
  }
  volts(ref, pin) {
    return this.V(this.ix?.get(this.nk(ref.p, ref.port, pin)));
  }

  solve() {
    const {G, J, N} = this;
    // LDLt-style elimination. The matrix is symmetric and diagonally dominant, so no pivoting is needed.
    for (let k = 0; k < N; k++) {
      const d = G[k * N + k];
      for (let i = k + 1; i < N; i++) {
        const f = G[i * N + k];
        if (f === 0) continue;
        const m = f / d;
        for (let j = k + 1; j < N; j++) {
          const g = G[k * N + j];
          if (g !== 0) G[i * N + j] -= m * g;
        }
        J[i] -= m * J[k];
      }
    }
    for (let i = N - 1; i >= 0; i--) {
      let s = J[i];
      for (let j = i + 1; j < N; j++) {
        const g = G[i * N + j];
        if (g !== 0) s -= g * this.nodeV[j];
      }
      this.nodeV[i] = s / G[i * N + i];
    }
  }

  step(dt) {
    if (this.topo) this.buildNodes();
    this.t += dt;
    const {G, J, N} = this;
    if (!N) return;
    G.fill(0);
    J.fill(0);
    const g = (a, b, y) => {
      if (a === b || a === undefined || b === undefined) return;
      G[a * N + a] += y;
      G[b * N + b] += y;
      G[a * N + b] -= y;
      G[b * N + a] -= y;
    };
    const src = (a, b, E, r) => {
      g(a, b, 1 / r);
      J[a] += E / r;
      J[b] -= E / r;
    };
    for (let i = 0; i < N; i++) G[i * N + i] = 1e-8;
    G[this.ref * N + this.ref] += 1e3;
    // parts
    for (const p of this.parts.values()) this.stamp(p, g, src, dt);
    // wires
    for (const w of this.wires.values()) {
      const base = AWG[w.awg].r * WIRE_TYPES[w.ins].k * w.len + 0.0006;
      w.map.forEach(([a, b, i]) => {
        const c = w.st.cond[i];
        c.g =
          c.ok && !w.st.cut
            ? 1 / (base * (1 + 0.0039 * (c.T - 20)) + (w.loose ? 0.02 + 0.03 * Math.abs(Math.sin(this.t * 23 + i)) : 0))
            : 0;
        if (c.g) g(a, b, c.g);
      });
      if (w.st.melt && w.map.length > 1 && !w.st.cut) g(w.map[0][1], w.map[1][1], 25);
    }
    if (this.short) {
      const pd = this.pd();
      if (pd) g(this.node(pd.id, 'bus'), this.node(pd.id, 'gnd'), 60);
    }
    this.solve();
    this.wireHeat(dt);
    this.fuses(dt);
    for (const p of this.parts.values()) this.device(p, dt);
    this.canT -= dt;
    if (this.canT <= 0) {
      this.canT = 0.1;
      this.can();
      this.links();
    }
    this.motion(dt);
    this.leds();
  }
  pd() {
    return [...this.parts.values()].find((p) => p.def.pd);
  }

  stamp(p, g, src, dt) {
    const d = p.def,
      s = p.st,
      n = (k) => this.node(p.id, k);
    if (p.type === 'battery') {
      if (s.plug) {
        const E = 11.9 + 0.95 * this.batt.soc;
        src(n('b+'), n('b-'), E, this.batt.R);
        s.E = E;
      }
      return;
    }
    if (p.type === 'breaker') {
      if (s.lever) g(n('in'), n('out'), 1 / 0.0004);
      return;
    }
    for (const sl of d.slots) {
      const q = s.slots[sl.id];
      if (q.fuse && !q.out) g(n('bus'), n(sl.to), 1 / (sl.type === 'atm' ? 0.006 : 0.0016));
    }
    if (d.term && s.term) {
      const h = n('H') ?? n('can0.H'),
        l = n('L') ?? n('can0.L');
      if (h !== undefined) g(h, l, 1 / 120);
    }
    if (d.ctrl) {
      for (const q of d.ports) if (q.bus) g(this.devNode(p, q.id + '.H'), this.devNode(p, q.id + '.L'), 1 / 120);
      const gnd = this.devNode(p, 'pwr.-');
      g(n('g'), gnd, 500);
      if (s.on) {
        const rail = n('3v3') ?? n('5v');
        if (rail !== undefined) src(rail, gnd, d.pullup ? 5 : 3.3, 0.4);
      }
      for (const q of d.ports)
        if (q.kind === 'io') {
          const io = n(q.id);
          if (d.pullup) {
            if (s.on) src(io, gnd, 5, 10000);
          } else g(io, gnd, 1 / 4700);
        }
    }
    if (d.dev) {
      const a = this.devNode(p, d.dev.p),
        b = this.devNode(p, d.dev.n),
        V = this.V(a) - this.V(b);
      s.n = [a, b];
      if (d.can) {
        g(n('L') ?? a, b, 1 / 60000);
        g(n('H') ?? a, b, 1 / 60000);
      }
      let y = 1e-6;
      if (s.shortT > 0) {
        y = s.shortY || 6;
        s.shortT -= dt;
      } else if (s.alive) {
        if (V < -0.8 && d.dev.rev === 'burn') y = 5;
        else if (V > 0.3) {
          let I = V >= d.dev.vmin * 0.9 ? d.dev.I : d.dev.I * 0.2;
          if (d.dev.P && s.on) I = d.dev.P / Math.max(V, 6);
          if (s.host) I += s.host * 0.35;
          for (const r of d.regs || []) I += ((s.regI[r.o] || 0) * r.V) / 0.88 / Math.max(V, 4);
          I += s.Im || 0;
          y = I / Math.max(V, 1);
        }
        for (const r of d.regs || []) if (s.on && !(s.regTrip[r.o] > 0)) src(n(r.o), b, r.V, 0.04);
        if (p.type === 'candi') {
          src(n('s1'), b, s.on ? 5 : 0, 10000);
          src(n('s2'), b, s.on ? 5 : 0, 10000);
        }
        if (d.beam && s.on) {
          if (s.out) s.variant === 'NPN' ? g(n('out'), b, 0.1) : g(n('out'), a, 0.1);
        }
      }
      s.y = s.y === undefined ? y : s.y + (y - s.y) * (s.shortT > 0 || V < 0 ? 1 : 0.6);
      g(a, b, Math.max(s.y, 1e-7));
    }
  }

  // ── heat, fuses ─────────────────────────────────────────────
  wireHeat(dt) {
    for (const w of this.wires.values()) {
      const G = AWG[w.awg],
        ty = WIRE_TYPES[w.ins],
        st = w.st;
      if (!w.map.length) continue;
      const R = G.r * ty.k,
        Rth = 60 / (G.amp * G.amp * G.r),
        C = 340 * G.d * G.d * 1.6 * 1.1 + 0.25;
      let Tm = AMB,
        Im = 0;
      for (const [a, b, i] of w.map) {
        const c = st.cond[i];
        c.I = c.g ? (this.V(a) - this.V(b)) * c.g : 0;
        const P = c.I * c.I * R * (1 + 0.0039 * (c.T - 20));
        const Teq = AMB + P * Rth,
          k = Math.exp(-dt / (Rth * C));
        c.T = Math.min(Teq + (c.T - Teq) * k, 1300);
        if (c.ok && c.T > 750) {
          c.ok = false;
          this.event(
            'bad',
            'burn',
            `${this.wname(w)} burned through`,
            `The copper itself melted at about ${num(Math.abs(c.I))} A.`,
            'Replace the wire. Then fix whatever let that much current flow: the fuse size, a short, or swapped wires.',
            w.id,
          );
        }
        Tm = Math.max(Tm, c.T);
        Im = Math.max(Im, Math.abs(c.I));
      }
      if (w.loose) {
        const P = Im * Im * 0.035,
          Teq = AMB + P * 7;
        st.endT += (Teq - st.endT) * (1 - Math.exp(-dt / 8));
      } else st.endT = Tm;
      if (w.loose && st.endT > 120)
        this.once(
          w.id + 'loose',
          'bad',
          'hot',
          `Hot connector on ${this.wname(w)}`,
          `A loose joint has high resistance. At ${num(Im)} A it heats up right at the terminal, and no breaker trips because the current is normal.`,
          'Re-crimp or reseat the wire and tug-test it.',
          w.id,
        );
      st.T = Tm;
      st.I = Im;
      if (Tm > ty.soft)
        this.once(
          w.id + 'soft',
          'warn',
          'hot',
          `${this.wname(w)} is overheating`,
          `${w.awg} AWG is carrying ${num(Im)} A. Its insulation is rated to ${ty.soft} °C.`,
          'Use thicker wire, or a smaller breaker so it trips before the wire is hurt.',
          w.id,
        );
      if (Tm > ty.smoke)
        this.once(
          w.id + 'smoke',
          'bad',
          'smoke',
          `${this.wname(w)} is smoking`,
          `The conductor passed ${ty.smoke} °C.`,
          'Hit the main breaker now. Then replace the wire with the right gauge.',
          w.id,
        );
      if (Tm > ty.fail && !st.melt) {
        st.melt = true;
        if (w.map.length > 1)
          this.event(
            'bad',
            'burn',
            `Insulation melted on ${this.wname(w)}`,
            'The red and black conductors can now touch, so an overload has become a short circuit.',
            'Replace the wire. Heat damage cannot be repaired with tape.',
            w.id,
          );
      }
    }
  }
  fuses(dt) {
    for (const p of this.parts.values()) {
      const s = p.st;
      if (p.type === 'breaker') {
        s.I = s.lever ? (this.V(this.node(p.id, 'in')) - this.V(this.node(p.id, 'out'))) / 0.0004 : 0;
        this.Itot = Math.abs(s.I);
        s.V = this.V(this.node(p.id, 'out'));
        const x = Math.abs(s.I) / 120;
        s.th = Math.max(0, (s.th || 0) + (x > 1.1 ? (x * x - 1.21) * dt : -(s.th || 0) * dt * 0.1));
        if (s.th > 45) {
          s.lever = false;
          s.th = 20;
          this.event(
            'bad',
            'trip',
            'Main breaker tripped',
            `Total current reached ${num(Math.abs(s.I))} A. The whole robot just lost power.`,
            'Find the short or the overload before you push the lever back in.',
            p.id,
          );
        }
        continue;
      }
      for (const sl of p.def.slots) {
        const q = s.slots[sl.id],
          f = q.fuse;
        if (!f) {
          q.I = 0;
          continue;
        }
        const F = FAMILIES[f.fam];
        q.I = q.out ? 0 : (this.V(this.node(p.id, 'bus')) - this.V(this.node(p.id, sl.to))) / (sl.type === 'atm' ? 0.006 : 0.0016);
        const x = Math.abs(q.I) / f.amps;
        if (!q.out) {
          q.th = Math.max(0, q.th + (x > 1.1 ? (x * x - 1.21) * dt : -q.th * dt * 0.35));
          if (q.th > F.K) {
            q.out = true;
            q.trips = (q.trips || 0) + 1;
            const what = this.fed(p.id, sl.id);
            this.once(
              p.id + sl.id + 'trip' + (F.reset ? Math.min(q.trips, 2) : ''),
              'bad',
              F.reset ? 'trip' : 'blow',
              `${fuseName(f)} ${F.reset ? 'tripped' : 'blew'} in ${p.name} ${sl.label.toLowerCase()}`,
              `${num(Math.abs(q.I))} A went through it${what ? ` to ${what}` : ''}.${F.reset ? ' It resets when it cools, then trips again if the fault is still there.' : ''}`,
              F.reset
                ? 'Look for a stalled motor, a short or a reversed device on that channel.'
                : 'Fix the cause first, then fit a new fuse of the same rating. Never fit a bigger one.',
              p.id,
            );
          }
        } else if (F.reset) {
          q.th -= q.th * dt * 0.35;
          if (q.th < F.K * 0.35) q.out = false;
        }
      }
    }
  }
  fed(pid, slot) {
    const ports = this.parts
      .get(pid)
      .def.ports.filter((q) => q.slot === slot)
      .map((q) => q.id);
    const w = [...this.wires.values()].find(
      (x) => (x.a.p === pid && ports.includes(x.a.port)) || (x.b.p === pid && ports.includes(x.b.port)),
    );
    if (!w) return '';
    const o = w.a.p === pid ? w.b : w.a;
    return this.parts.get(o.p)?.name || '';
  }

  // ── devices ─────────────────────────────────────────────────
  kill(p, title, why, fix) {
    const s = p.st;
    if (!s.alive) return;
    s.alive = false;
    s.on = false;
    s.boot = 0;
    s.dead = title;
    s.T = 320;
    this.event('bad', 'burn', `${p.name} ${title}`, why, fix, p.id);
  }
  device(p, dt) {
    const d = p.def,
      s = p.st;
    if (p.type === 'battery') {
      s.V = this.V(this.node(p.id, 'b+')) - this.V(this.node(p.id, 'b-'));
      this.Vbat = s.plug ? s.V : 0;
      s.I = s.plug ? (s.E - s.V) / this.batt.R : 0;
      this.batt.soc = clamp(this.batt.soc - (s.I * dt) / (18 * 3600), 0, 1);
      if (s.I > 250) s.T = Math.min(90, s.T + dt * 3);
      else s.T += (AMB - s.T) * dt * 0.05;
      return;
    }
    if (d.usbPowered && !s.usbV && !d.dev) {
      s.on = false;
      return;
    }
    if (!d.dev) {
      if (d.slots.length) s.V = this.V(this.node(p.id, 'bus')) - this.V(this.node(p.id, 'gnd'));
      if (!d.motor && !d.usbPowered) s.on = s.V > 5;
      return;
    }
    const [a, b] = s.n,
      V = this.V(a) - this.V(b);
    s.V = V;
    s.I = V * Math.max(s.y || 0, 0);
    if (!s.alive) {
      s.T += (AMB - s.T) * dt * 0.12;
      return;
    }
    if (V < -3 && d.dev.rev === 'burn') {
      s.T = 400;
      s.shortT = 0.8;
      this.kill(
        p,
        'burned out: power reversed',
        `It saw ${num(V)} V. Red and black were swapped, so current went backwards through the electronics.`,
        'Replace the part. Before power-up, check red to + and black to − at both ends of every wire.',
      );
      return;
    }
    if (V < -3)
      this.once(
        p.id + 'rev',
        'warn',
        'rev',
        `${p.name} has reversed power`,
        `It sees ${num(V)} V. This device has reverse-polarity protection, so it survives but will not start.`,
        'Swap the two wires at one end.',
        p.id,
      );
    if (V > d.dev.vabs) {
      s.shortT = 0.6;
      s.shortY = 0.9;
      this.kill(
        p,
        'burned out: too much voltage',
        `It got ${num(V)} V but can only take ${d.dev.vabs} V.`,
        'Replace it and feed it from the right output.',
      );
      return;
    }
    for (const r of d.regs || []) {
      const vo = this.V(this.node(p.id, r.o)) - this.V(b);
      if (vo > r.V + 3 && !(s.on && r.V > 12)) {
        this.kill(
          p,
          'destroyed: power fed into its output',
          `${num(vo)} V arrived on its ${r.V} V output.`,
          'Outputs only connect to loads. Replace the module and rewire it.',
        );
        return;
      }
      const I = s.on && !(s.regTrip[r.o] > 0) ? (r.V - vo) / 0.04 : 0;
      s.regI[r.o] = clamp(I, 0, 60);
      if (s.regTrip[r.o] > 0) s.regTrip[r.o] -= dt;
      else if (I > r.lim * 1.25) {
        s.ov = (s.ov || 0) + dt;
        if (s.ov > 0.15) {
          s.regTrip[r.o] = 2.5;
          s.ov = 0;
          this.once(
            p.id + r.o,
            'warn',
            'trip',
            `${p.name} ${r.V} V output is overloaded`,
            `The load wants ${num(I)} A but this output gives ${r.lim} A. It shuts down, cools and tries again.`,
            'Move the load to a bigger supply.',
            p.id,
          );
        }
      }
    }
    const was = s.on,
      up = V >= d.dev.vmin || (d.canHost && s.usbOk);
    if (up) {
      s.boot += dt;
      s.on = s.boot >= d.dev.boot;
      s.low = 0;
      if (s.on) s.ever = true;
    } else {
      s.low = (s.low || 0) + dt;
      if (s.low > 0.02) {
        if (was && V > 2) {
          this.once(
            p.id + 'bo',
            'warn',
            'brown',
            `${p.name} browned out`,
            `Its supply dipped to ${num(V)} V and it needs ${d.dev.vmin} V. It must boot again.`,
            p.type === 'jetson'
              ? 'Feed the Jetson from a boost converter, not straight from the battery.'
              : 'Reduce the load, fix the thin or loose wire, or use a fresher battery.',
            p.id,
          );
        }
        s.on = false;
        s.boot = 0;
      }
    }
    if (!d.motor) s.T += (AMB + (s.on ? s.I * V * 0.6 : 0) - s.T) * dt * 0.15;
    if (d.ctrl) s.brown = s.on && V < d.brown ? 0.4 : Math.max(0, s.brown - dt);
    if (d.ctrl && s.brown > 0.39)
      this.once(
        'ctrlbo',
        'warn',
        'brown',
        `Brownout: ${p.name} cut the motors`,
        `Its input fell to ${num(V)} V, so it switched outputs off to stay alive.`,
        'Lower the current limits, use a fresh battery and check the main battery joints.',
        p.id,
      );
  }

  // ── CAN ─────────────────────────────────────────────────────
  can() {
    const par = Array.from({length: this.N}, (_, i) => i),
      find = (x) => {
        while (par[x] !== x) {
          par[x] = par[par[x]];
          x = par[x];
        }
        return x;
      };
    for (const w of this.wires.values())
      for (const [a, b, i] of w.map) if (w.st.cond[i].ok && !w.st.cut && !(w.loose && Math.sin(this.t * 9) > 0.2)) par[find(a)] = find(b);
    const devs = [...this.parts.values()].filter((p) => p.def.can),
      terms = [...this.parts.values()].filter((p) => p.def.term && p.st.term && !p.def.canHost);
    const old = new Map(this.buses.map((b) => [b.id, b]));
    this.buses = [];
    for (const d of devs) {
      d.st.canWas = d.st.canOk;
      d.st.canOk = false;
      d.st.bus = null;
      d.st.canWhy = 'open';
    }
    for (const h of this.parts.values())
      for (const q of h.def.ports)
        if (q.bus) {
          const H = this.devNode(h, q.id + '.H'),
            L = this.devNode(h, q.id + '.L'),
            fh = find(H),
            fl = find(L);
          const bus = {
            id: h.id + '.' + q.id,
            name: `${h.name} ${q.label}`,
            host: h,
            devs: [],
            swapped: [],
            term: h.def.ctrl || h.st.term ? 1 : 0,
            state: 'idle',
          };
          for (const t of terms) {
            const a = find(this.node(t.id, 'H')),
              b = find(this.node(t.id, 'L'));
            if ((a === fh && b === fl) || (a === fl && b === fh)) bus.term++;
          }
          for (const d of devs) {
            const a = find(this.node(d.id, 'H')),
              b = find(this.node(d.id, 'L'));
            if (a === fh && b === fl) bus.devs.push(d);
            else if (a === fl && b === fh) {
              bus.swapped.push(d);
              d.st.canWhy = 'swap';
            } else if (a === fh || b === fl || a === fl || b === fh) d.st.canWhy = 'half';
          }
          const dup = new Map();
          bus.devs.forEach((d) => {
            const k = d.type.replace(/x\d\d/, 'talon') + d.st.canId;
            dup.set(k, (dup.get(k) || 0) + 1);
          });
          const mixed = [...this.wires.values()].some((w) => [w.a, w.b].filter((x) => this.port(x)?.kind === 'can').length === 1);
          const vH = this.V(H) - this.V(this.devNode(h, 'pwr.-') ?? 0),
            any = bus.devs.length + bus.swapped.length;
          if (any)
            bus.state =
              fh === fl
                ? 'short'
                : mixed && (vH > 5.5 || vH < -3)
                  ? 'hot'
                  : bus.term < 2
                    ? 'noterm'
                    : bus.term > 2
                      ? 'overterm'
                      : bus.swapped.length
                        ? 'swap'
                        : 'ok';
          const live = h.st.on && h.st.alive && (!h.def.canHost || h.st.usbOk);
          for (const d of bus.devs) {
            d.st.bus = bus;
            const bad = bus.state === 'short' || bus.state === 'hot';
            d.st.dup = dup.get(d.type.replace(/x\d\d/, 'talon') + d.st.canId) > 1;
            d.st.canOk =
              live &&
              d.st.on &&
              d.st.alive &&
              !bad &&
              !d.st.dup &&
              !(
                (bus.state === 'noterm' || bus.state === 'swap' || bus.state === 'overterm') &&
                Math.sin(this.t * 7.3 + d.id.length * 2.1 + (d.st.canId || 0)) > 0.75
              );
            d.st.canWhy = bad ? bus.state : d.st.dup ? 'dup' : '';
          }
          bus.R = any || bus.term > 1 ? 120 / Math.max(1, bus.term) : 120;
          if (bus.state === 'hot')
            this.once(
              bus.id + 'hot',
              'bad',
              'can',
              `Battery voltage on ${bus.name}`,
              `CANH sits at ${num(vH)} V. A power wire is touching a CAN wire, so the whole bus is dead.`,
              'Trace the yellow and green pair and move the wrong wire off it.',
              h.id,
            );
          this.buses.push(bus);
          old.delete(bus.id);
        }
  }
  links() {
    for (const p of this.parts.values()) {
      p.st.host = 0;
      p.st.usbOk = p.st.usbV = false;
      p.st.gbps = 0;
      p.st.link = false;
    }
    for (const w of this.wires.values()) {
      if (w.st.cut) continue;
      const A = this.parts.get(w.a.p),
        B = this.parts.get(w.b.p);
      if (w.cable === 'usb') {
        const [h, d] = this.port(w.a).kind === 'usbh' ? [A, B] : [B, A];
        if (h.st.on && h.st.alive) {
          const host = this.port(h === A ? w.a : w.b).gbps ?? 10;
          h.st.host++;
          d.st.usbV = true;
          d.st.gbps = Math.min(CABLE_KINDS.usb[w.kind].gbps, host);
          d.st.usbOk = d.st.gbps > 0;
          if (!d.def.dev) d.st.on = true;
        }
      }
      if (w.cable === 'eth' && A.st.on && B.st.on && A.st.alive && B.st.alive) {
        A.st.link = B.st.link = true;
      }
    }
    const c = this.ctrl(),
      r = [...this.parts.values()].find((p) => p.type === 'radio');
    this.comms = !!(
      c &&
      c.st.on &&
      (!r ||
        (r.st.on &&
          [...this.wires.values()].some(
            (w) => w.cable === 'eth' && !w.st.cut && [w.a.p, w.b.p].includes(r.id) && [w.a.p, w.b.p].includes(c.id),
          )))
    );
    if (this.enabled && !this.comms) {
      this.enabled = false;
      this.event(
        'warn',
        'info',
        'Robot disabled',
        this.enableBlock() || 'Communication was lost.',
        'Restore power and the controller-to-radio link, then enable again.',
      );
    }
  }
  ctrl() {
    return [...this.parts.values()].find((p) => p.def.ctrl);
  }
  enableBlock() {
    const c = this.ctrl(),
      r = [...this.parts.values()].find((p) => p.type === 'radio');
    if (!c) return 'There is no robot controller in this build.';
    if (!c.st.alive) return `${c.name} is damaged.`;
    if (!c.st.on) return c.st.boot > 0 ? `${c.name} is still booting.` : `${c.name} has no power.`;
    if (r && !r.st.on)
      return r.st.boot > 0 ? 'The radio is still booting.' : r.st.alive ? 'The radio has no power.' : 'The radio is damaged.';
    if (r && !this.comms) return `No Ethernet link between ${c.name} and the radio.`;
    return null;
  }

  // ── swerve ──────────────────────────────────────────────────
  modules() {
    return this.mechs.filter((m) => m.type === 'swerveDrive').map((d) => ({d, s: this.mechs.find((x) => x.id === d.steer)}));
  }
  // Turn a joystick request (right, back, turn: each -1 to 1) into eight motor commands
  swerve() {
    const c = this.stick,
      mods = this.modules();
    if (!c || !mods.length) return;
    const r = Math.hypot(...mods[0].d.at),
      go = mods.map(({d}) => [c.x + (c.w * d.at[1]) / r, c.z - (c.w * d.at[0]) / r]),
      top = Math.max(1, ...go.map((v) => Math.hypot(...v)));
    mods.forEach(({d, s}, i) => {
      const [x, z] = go[i],
        v = Math.hypot(x, z) / top,
        [dm] = d.motors,
        [sm] = s.motors;
      if (v < 0.03) {
        this.cmd[dm] = this.cmd[sm] = 0;
        return;
      }
      // With no working CANcoder the code guesses the wheel starts straight, and it does not
      const seen = s.pos + (this.limitOk(s) ? 0 : 63),
        err = (((((Math.atan2(x, z) * 180) / Math.PI - seen) % 360) + 540) % 360) - 180,
        flip = Math.abs(err) > 90,
        e = flip ? err - Math.sign(err) * 180 : err;
      if (!this.limitOk(s) && this.enabled)
        this.once(
          d.id + 'blind',
          'warn',
          'hot',
          `${d.name.slice(0, 2)} module is pointing the wrong way`,
          'Its CANcoder is not answering, so the code does not know which way the wheel faces. It fights the other three.',
          'Fix that CANcoder’s power and CAN wiring.',
          s.sensor,
        );
      this.cmd[sm] = clamp(e * 0.011 - s.vel * 0.00035, -1, 1);
      this.cmd[dm] = v * (flip ? -1 : 1) * Math.max(0, Math.cos((e * Math.PI) / 180));
    });
  }
  odometry(dt) {
    const mods = this.modules();
    if (!mods.length) return;
    let x = 0,
      z = 0,
      w = 0;
    for (const {d, s} of mods) {
      const v = (d.vel || 0) * (Math.PI / 180) * 2,
        a = (s.pos * Math.PI) / 180,
        vx = (v * Math.sin(a)) / mods.length,
        vz = (v * Math.cos(a)) / mods.length;
      x += vx;
      z += vz;
      w += (d.at[1] * vx - d.at[0] * vz) / (d.at[0] ** 2 + d.at[1] ** 2);
    }
    const p = this.pose,
      c = Math.cos(p[2]),
      n = Math.sin(p[2]);
    p[0] += (x * c + z * n) * dt;
    p[1] += (z * c - x * n) * dt;
    p[2] += w * dt;
    this.speed = Math.hypot(x, z) / 12;
  }

  // ── motors and mechanisms ───────────────────────────────────
  motion(dt) {
    this.swerve();
    const c = this.ctrl(),
      live = this.enabled && c && c.st.on && !(c.st.brown > 0);
    for (const p of this.parts.values()) {
      const m = p.def.motor,
        s = p.st;
      if (!m) continue;
      const mech = this.mechs.find((x) => x.motors.includes(p.id));
      const want = live && s.on && s.alive && s.canOk ? clamp(this.cmd[p.id] || 0, -1, 1) : 0;
      const slew = this.stick && mech?.type === 'swerveSteer' ? 40 : 1.6;
      // Ramp commands like a real driver-control slew limit. Losing the enable cuts output at once.
      s.u = want === 0 && !live ? 0 : (s.u || 0) + clamp(want - (s.u || 0), -dt * slew, dt * slew);
      let u = s.u;
      if (mech && u) {
        const at = mech.pos >= mech.max - 0.01 && u > 0 ? 1 : mech.pos <= mech.min + 0.01 && u < 0 ? -1 : 0;
        if (at && this.limitOk(mech)) u = 0;
        s.lim = !!at && u === 0;
      } else s.lim = false;
      if (s.hotCut > 0) {
        s.hotCut -= dt;
        u = 0;
      }
      const V = Math.max(0, s.V),
        R = 12 / m.stallI,
        ke = 12 / m.rpm,
        kt = m.stallT / m.stallI;
      const jam = this.jam[p.id] || (mech && ((mech.pos >= mech.max && u > 0) || (mech.pos <= mech.min && u < 0)));
      if (jam) s.w = 0;
      const lim = this.limits ? 100 : 1e4,
        slim = this.limits ? 40 : 1e4;
      let Is = u ? (u * V - ke * s.w) / R : 0;
      Is = clamp(Is, -lim, lim);
      const duty = u ? clamp((Is * R + ke * s.w) / Math.max(V, 1), -1, 1) : 0;
      let Iin = Math.abs(Is * duty);
      if (Iin > slim) {
        Is *= slim / Iin;
        Iin = slim;
      }
      const load = mech ? mech.load * m.stallT : m.stallT * 0.03;
      const T = Is * kt;
      if (!jam) {
        const fr = Math.sign(s.w) * (load + 0.004 * m.stallT) + (s.w / m.rpm) * m.stallT * 0.03;
        s.w += ((T - fr) * dt * m.rpm) / (m.stallT * 0.28);
        if (!u && Math.abs(s.w) < 60) s.w = 0;
      }
      s.w = clamp(s.w, -m.rpm * 1.05, m.rpm * 1.05);
      s.Im = u ? Iin + m.free * Math.abs(duty) : 0;
      s.duty = u ? u : 0;
      s.ang += (s.w / 60) * Math.PI * 2 * dt;
      s.Is = Is;
      const P = Is * Is * R,
        Cth = p.type === 'x44' ? 110 : 190;
      if (s.alive) s.T += (P / Cth - (s.T - AMB) * 0.004) * dt * 2.2;
      if (s.alive && s.T > 110 && this.limits) {
        if (!(s.hotCut > 0))
          this.once(
            p.id + 'hot',
            'warn',
            'hot',
            `${p.name} reached its thermal limit`,
            'It has been pushing hard without turning, so it shut itself off to cool. Offset orange lights mean this.',
            'Free the mechanism, change the gearing or lower the stator limit.',
            p.id,
          );
        s.hotCut = 4;
      }
      if (s.alive && s.T > 190)
        this.kill(
          p,
          'burned out: stalled too long',
          `It held ${num(Math.abs(Is))} A of stator current without turning.`,
          'Replace it, turn current limits on and find what jammed.',
        );
    }
    this.odometry(dt);
    for (const m of this.mechs) {
      const ms = m.motors.map((id) => this.parts.get(id)).filter(Boolean);
      if (!ms.length) continue;
      const w = ms.reduce((a, p) => a + p.st.w, 0) / ms.length,
        v0 = (w / 60) * m.ratio;
      m.pos = m.free ? m.pos + v0 * dt : clamp(m.pos + v0 * dt, m.min, m.max);
      m.vel = v0;
      if (!m.free && ((m.pos >= m.max && w > 0) || (m.pos <= m.min && w < 0)))
        ms.forEach((p) => {
          p.st.w = 0;
        });
      if (!m.free && !this.limitOk(m) && ms.some((p) => p.st.duty) && (m.pos >= m.max || m.pos <= m.min))
        this.once(
          m.id + 'stop',
          'warn',
          'hot',
          `${m.name} hit its hard stop`,
          `Without a working ${this.parts.get(m.sensor)?.name || 'position sensor'}, the code cannot tell where it is, so the motors stall against the stop.`,
          'Fix the sensor’s power and CAN wiring so soft limits work.',
          m.motors[0],
        );
    }
    for (const w of this.wires.values())
      if (!w.st.cut)
        for (const m of this.crosses(w)) {
          // Stiff cable has no give, so it acts like one with no slack
          const lim = m.snapAt?.[CABLE_KINDS[w.cable]?.[w.kind]?.stiff ? 'tight' : w.slack];
          if (lim && Math.abs(m.pos) > lim) {
            this.snap(w);
            this.topo = true;
          }
        }
    const tx = [...this.parts.values()].find((p) => p.type === 'beamTx');
    for (const p of this.parts.values())
      if (p.def.beam) {
        p.st.sees = !!(tx && tx.st.on && !this.blocked);
        p.st.out = p.st.on && p.st.sees;
      }
  }
  // Mechanisms whose moving part this wire has to follow
  crosses(w) {
    return this.mechs.filter((m) => !!m.carries?.includes(w.a.p) !== !!m.carries?.includes(w.b.p));
  }
  limitOk(m) {
    if (!m.sensor) return false;
    const s = this.parts.get(m.sensor)?.st;
    return !!(s && s.canOk);
  }
  snap(w) {
    if (w.st.cut) return;
    w.st.cut = true;
    this.event(
      'bad',
      'snap',
      `${this.wname(w)} was pulled apart`,
      'The mechanism moved further than the cable could reach.',
      'Leave a service loop, or run the cable through a chain. Replace the cable with more slack.',
      w.id,
    );
  }

  // Resistance between two pins with power off, as a multimeter would read it
  ohms(a, pa, b, pb) {
    if (this.topo) this.buildNodes();
    const N = this.N,
      {G, J} = this,
      i = this.ix.get(this.nk(a.p, a.port, pa)),
      j = this.ix.get(this.nk(b.p, b.port, pb));
    if (i === j) return 0;
    G.fill(0);
    J.fill(0);
    const g = (x, y, k) => {
      if (x === y || x === undefined || y === undefined) return;
      G[x * N + x] += k;
      G[y * N + y] += k;
      G[x * N + y] -= k;
      G[y * N + x] -= k;
    };
    for (let k = 0; k < N; k++) G[k * N + k] = 1e-9;
    for (const p of this.parts.values()) {
      const n = (k) => this.node(p.id, k);
      if (p.type === 'breaker' && p.st.lever) g(n('in'), n('out'), 2000);
      for (const s of p.def.slots) {
        const q = p.st.slots[s.id];
        if (q.fuse && !q.out) g(n('bus'), n(s.to), 500);
      }
      if (p.def.term && p.st.term) g(n('H') ?? n('can0.H'), n('L') ?? n('can0.L'), 1 / 120);
      if (p.def.ctrl) for (const q of p.def.ports) if (q.bus) g(this.devNode(p, q.id + '.H'), this.devNode(p, q.id + '.L'), 1 / 120);
    }
    for (const w of this.wires.values()) for (const [x, y, k] of w.map) if (w.st.cond[k].ok && !w.st.cut) g(x, y, w.loose ? 3 : 200);
    J[i] = 1e-3;
    J[j] = -1e-3;
    const keep = this.nodeV.slice();
    this.solve();
    const r = (this.nodeV[i] - this.nodeV[j]) / 1e-3;
    this.nodeV.set(keep);
    return r > 5e5 ? Infinity : Math.max(0, r);
  }

  // Digital input reading for a beam receiver's destination
  readSignal(rx) {
    const w = this.wiresAt(rx.id, 'out')[0];
    if (!w || w.st.cut) return {ok: false, why: 'The black signal wire is not connected.'};
    const o = w.a.p === rx.id ? w.b : w.a,
      P = this.parts.get(o.p),
      pin = this.port(o).pins[0],
      V = this.volts(o, pin) - this.V(this.devNode(P, (P.def.dev?.p || 'pwr.+').replace('+', '-')) ?? 0);
    if (!P.st.on) return {ok: false, why: `${P.name} is off.`};
    const up = P.def.pullup;
    if (!up && rx.st.variant === 'NPN')
      return {ok: false, why: 'This input pulls down and an NPN sensor can only pull down, so it always reads low.'};
    if (up && rx.st.variant === 'PNP')
      return {
        ok: false,
        why: 'This input pulls up and a PNP sensor drives it high, so it always reads high. It also puts 12 V on the pin.',
      };
    return {ok: rx.st.on, high: V > 2.25, V, why: rx.st.on ? '' : 'The receiver has no power.'};
  }

  leds() {
    for (const p of this.parts.values()) {
      const s = p.st,
        d = p.def;
      let k = 'off';
      if (!s.alive) k = 'off';
      else if (d.motor) {
        if (s.on)
          k = !s.canOk
            ? 'nocan'
            : s.hotCut > 0
              ? 'thermal'
              : !this.enabled
                ? 'dis'
                : s.lim
                  ? 'limit'
                  : s.duty > 0.02
                    ? 'fwd'
                    : s.duty < -0.02
                      ? 'rev'
                      : 'neutral';
      } else if (p.type === 'cancoder') k = !s.on ? 'off' : s.canOk ? 'good' : 'nocan';
      else if (p.type === 'canrange') k = !s.on ? 'off' : s.canOk ? (this.blocked ? 'good' : 'dis2') : 'nocan';
      else if (p.type === 'candi') k = !s.on ? 'off' : s.canOk ? 'good' : 'nocan';
      else if (p.type === 'candle') k = !s.on ? 'off' : !s.canOk ? 'nocan1' : this.enabled ? 'good1' : 'dis1';
      else if (p.type === 'canivore') k = !s.on ? 'off' : s.usbOk ? 'good' : 'dbl';
      else if (d.cam && d.usbPowered) k = !s.on ? 'off' : s.usbOk ? 'on' : 'nodata';
      else if (p.type === 'pdh') k = !s.on ? 'off' : s.canOk ? 'green' : 'blue';
      else if (d.ctrl) k = s.V < d.dev.vmin ? 'off' : !s.on ? 'boot' : this.enabled ? 'en' : 'disabled';
      else if (d.dev) k = s.V < d.dev.vmin ? 'off' : !s.on ? 'boot' : 'on';
      else k = s.on ? 'on' : 'off';
      s.led = k;
    }
  }

  // ── events ──────────────────────────────────────────────────
  wname(w) {
    const f = (r) => {
      const p = this.parts.get(r.p);
      return p ? (p.def.pd || p.type === 'mpm' ? `${p.name} ${this.port(r).label.replace('Channel ', 'ch ')}` : p.name) : '?';
    };
    const n = w.cable === 'can' ? 'CAN' : w.cable === 'eth' ? 'Ethernet' : w.cable === 'usb' ? 'USB' : `${w.awg} AWG`;
    return `${n} wire, ${f(w.a)} to ${f(w.b)}`;
  }
  event(sev, kind, title, why, fix, ref) {
    const e = {t: this.t, sev, kind, title, why, fix, ref};
    this.events.push(e);
    if (this.events.length > 200) this.events.shift();
    this.onEvent?.(e);
    return e;
  }
  once(key, ...a) {
    if (this.fired.has(key)) return;
    this.fired.add(key);
    this.event(...a);
  }
  forget(prefix) {
    for (const k of [...this.fired]) if (k.startsWith(prefix)) this.fired.delete(k);
  }

  // Compact frame for the renderer and the replay timeline
  frame() {
    const P = {},
      W = {},
      r1 = (x) => Math.round(x * 100) / 100;
    for (const p of this.parts.values()) {
      const s = p.st,
        sl = {};
      for (const k in s.slots) {
        const q = s.slots[k];
        sl[k] = !q.fuse ? 0 : q.out ? 2 : 1;
      }
      P[p.id] = {
        led: s.led,
        V: r1(s.V),
        I: r1(s.I),
        T: Math.round(s.T),
        alive: s.alive,
        ang: s.ang,
        duty: s.duty,
        lever: s.lever,
        plug: s.plug,
        sl,
        on: s.on,
        sees: s.sees,
        smoke: s.shortT > 0 || (!s.alive && s.T > 120),
      };
    }
    for (const w of this.wires.values())
      W[w.id] = {
        T: Math.round(w.st.T),
        E: Math.round(w.st.endT),
        I: r1(w.st.I),
        cut: w.st.cut || w.st.cond.some((c) => !c.ok),
        melt: w.st.melt,
      };
    return {
      t: this.t,
      V: r1(this.Vbat),
      I: r1(this.Itot),
      en: this.enabled,
      P,
      W,
      M: this.mechs.map((m) => m.pos),
      C: [...this.pose],
      v: this.speed,
      short: !!this.short,
      blocked: this.blocked,
    };
  }

  save(pos) {
    return {
      v: 1,
      parts: [...this.parts.values()].map((p) => ({
        id: p.id,
        type: p.type,
        o: {...p.o, ...(pos?.(p.id) || {})},
        canId: p.st.canId,
        variant: p.st.variant,
        term: p.st.term,
        fuses: Object.fromEntries(
          Object.entries(p.st.slots)
            .filter(([, s]) => s.fuse)
            .map(([k, s]) => [k, s.fuse]),
        ),
      })),
      wires: [...this.wires.values()].map((w) => ({
        id: w.id,
        a: w.a,
        b: w.b,
        cable: w.cable,
        awg: w.awg,
        ins: w.ins,
        kind: w.kind,
        swap: w.swap,
        slack: w.slack,
        loose: w.loose,
      })),
    };
  }
}

// ── inspection: what a good mentor would flag before power-up ─────────────
export function inspect(sim) {
  const out = [],
    add = (sev, title, fix, ref, rule) => out.push({sev, title, fix, ref, rule});
  const wires = [...sim.wires.values()],
    parts = [...sim.parts.values()];
  const other = (w, p) => (w.a.p === p ? w.b : w.a);
  // upstream protection for every power wire, followed through splices
  const seen = new Set();
  const walk = (w, from, f, ch) => {
    if (seen.has(w.id)) return;
    seen.add(w.id);
    const need = minGauge(f);
    if (w.cable !== 'red' && w.cable !== 'black' && w.awg > need)
      add(
        'bad',
        `${sim.wname(w)}: too thin for a ${fuseName(f)}`,
        `Use ${need} AWG or thicker, or fit smaller protection.`,
        w.id,
        f.amps >= 20 ? 'R622' : 'Wire table',
      );
    const o = other(w, from),
      P = sim.parts.get(o.p);
    if (P.type === 'splice') sim.wiresAt(P.id).forEach((x) => walk(x, P.id, f, ch));
    return P;
  };
  for (const p of parts) {
    for (const sl of p.def.slots) {
      const q = p.st.slots[sl.id],
        fed = p.def.ports.filter((x) => x.slot === sl.id).flatMap((x) => sim.wiresAt(p.id, x.id));
      if (q.fuse && q.fuse.amps > sl.max)
        add(
          'bad',
          `${p.name} ${sl.label}: ${fuseName(q.fuse)} is above the ${sl.max} A limit`,
          `Fit ${sl.max} A or less.`,
          p.id,
          'R619–R620',
        );
      if (q.fuse && p.def.pd && q.fuse.fam === 'ato-f' && q.fuse.amps > 10)
        add(
          'warn',
          `${p.name} ${sl.label}: ATO fuses above 10 A are not allowed`,
          'Use a snap-action breaker of the same rating.',
          p.id,
          'R620',
        );
      if (!fed.length) continue;
      if (!q.fuse)
        add('bad', `${p.name} ${sl.label} is empty`, `${sim.fed(p.id, sl.id)} gets no power until you fit a fuse or breaker.`, p.id);
      else {
        if (q.out && !FAMILIES[q.fuse.fam].reset)
          add('bad', `${p.name} ${sl.label}: fuse is blown`, 'Find the cause, then replace it with the same rating.', p.id);
        for (const w of fed) {
          const P = walk(w, p.id, q.fuse);
          if (!P) continue;
          const A = q.fuse.amps;
          if (P.def.motor && A < 30)
            add(
              'warn',
              `${P.name}: ${A} A protection is small for this motor`,
              'Use a 40 A breaker, or expect trips when it works hard.',
              P.id,
            );
          if (P.def.motor && sl.type === 'atm')
            add('bad', `${P.name} is on a low-current channel`, 'Move it to a high-current channel.', P.id);
          if (P.def.ctrl && A > 10) add('bad', `${P.name} needs a 10 A fuse, not ${A} A`, 'Fit a 10 A fuse.', p.id, 'R615');
          if ((P.type === 'radio' || P.type === 'limelight') && A > 10)
            add('warn', `${P.name}: use 10 A protection, not ${A} A`, 'Fit a 10 A fuse.', p.id);
          if (P.type === 'mpm' && A < 40)
            add('warn', `Mini Power Module is limited by a ${A} A device`, 'Feed it from a 40 A channel.', p.id);
        }
      }
    }
  }
  for (const w of wires) {
    if (w.swap && ['pair', 'led'].includes(w.cable))
      add(
        'bad',
        `${sim.wname(w)}: red and black are swapped`,
        'Swap the two conductors at one end before you turn power on.',
        w.id,
        'R624',
      );
    if (w.swap && w.cable === 'can')
      add('bad', `${sim.wname(w)}: yellow and green are swapped`, 'CANH is yellow and CANL is green at every device.', w.id);
    if (w.loose) add('hidden', `${sim.wname(w)}: loose connection`, 'Reseat it and tug-test.', w.id);
    if (w.st.cut || w.st.cond.some((c) => !c.ok)) add('bad', `${sim.wname(w)}: broken`, 'Replace the wire.', w.id);
    else if (w.st.melt) add('bad', `${sim.wname(w)}: insulation is melted`, 'Replace the wire.', w.id);
    if (
      ['red', 'black'].includes(w.cable) &&
      w.awg > 6 &&
      parts.some((p) => ['battery', 'breaker'].includes(p.type) && [w.a.p, w.b.p].includes(p.id))
    )
      add('bad', `${sim.wname(w)}: battery leads must be 6 AWG or thicker`, 'Use 6 AWG or 4 AWG.', w.id, 'R609');
    const [A, B] = [sim.port(w.a), sim.port(w.b)],
      ks = [A.kind, B.kind];
    if (ks.includes('can') && ks.some((k) => ['pair', 'pos', 'neg', 'led'].includes(k)))
      add('bad', `${sim.wname(w)}: power joined to CAN`, 'Yellow and green only go to other CAN terminals.', w.id);
    const ck = CABLE_KINDS[w.cable]?.[w.kind];
    if (ck) {
      const cam = [w.a, w.b].map((r) => sim.parts.get(r.p)).find((p) => p.def.cam && p.def.usbPowered);
      if (w.cable === 'usb' && !ck.gbps) add('bad', `${sim.wname(w)}: this cable only charges`, 'Use a USB cable that carries data.', w.id);
      else if (cam?.def.gbps > ck.gbps)
        add(
          'warn',
          `${cam.name} needs USB 3.0 for full frame rate`,
          'Use a USB 3.0 cable, which has a blue tongue in the USB-A plug.',
          w.id,
        );
      if (cam && !ck.lock)
        add('warn', `${sim.wname(w)}: nothing locks the USB-C plug`, 'Use the locking cable that comes with the camera.', w.id);
      if (ck.flat) add('warn', `${sim.wname(w)}: the pair is not twisted`, 'Use twisted CAN wire so motor noise cancels out.', w.id);
      if (w.cable === 'eth' && ck.gbps < 1)
        add('warn', `${sim.wname(w)}: only 100 Mbps`, 'Use Cat5e or better with all eight wires.', w.id);
      if (w.kind === 'solid')
        add('warn', `${sim.wname(w)}: solid-core cable cracks when it shakes`, 'Use a stranded patch cable on a robot.', w.id);
      else if (ck.stiff && sim.crosses(w).length)
        add('warn', `${sim.wname(w)}: too stiff for a moving joint`, 'Use a slim or Cat5e patch cable here.', w.id);
    }
    if (sim.crosses(w).some((m) => w.slack === 'tight' || (m.needLoop && w.slack !== 'loop')))
      add('warn', `${sim.wname(w)}: not enough slack across a moving joint`, 'Set its slack to “Service loop”.', w.id);
    const bat = [w.a, w.b].find((r) => sim.parts.get(r.p).type === 'battery' && r.port === '+');
    if (bat && sim.parts.get(other(w, bat.p).p).type !== 'breaker')
      add('bad', 'Battery + skips the main breaker', 'Red goes battery → BAT stud, then AUX stud → power hub.', w.id, 'R612');
  }
  for (const p of parts) {
    if (!p.st.alive) add('bad', `${p.name} is damaged`, 'Fix the cause, then replace the part.', p.id);
    if (p.def.dev && !p.def.pd && !p.def.canHost) {
      const q = p.def.dev.p.slice(0, p.def.dev.p.lastIndexOf('.'));
      if (!sim.wiresAt(p.id, q).length) add('todo', `${p.name} has no power wire`, 'Connect its power.', p.id);
    }
    if (p.def.can && !p.def.pd && !sim.wiresAt(p.id).some((w) => w.cable === 'can'))
      add('todo', `${p.name} is not on a CAN bus`, 'Add it to a CAN chain.', p.id);
    if (p.def.cam && !sim.wiresAt(p.id).some((w) => w.cable === 'eth' || w.cable === 'usb'))
      add('todo', `${p.name} has no data cable`, 'Connect Ethernet or USB.', p.id);
    if (p.def.beam) {
      const w = sim.wiresAt(p.id, 'out')[0];
      if (!w) add('todo', `${p.name}: black signal wire is not connected`, 'Run it to a digital input.', p.id);
      else {
        const o = sim.parts.get(other(w, p.id).p);
        if (o.def.ctrl || o.type === 'candi') {
          const need = o.def.pullup ? 'NPN' : 'PNP';
          if (p.st.variant !== need)
            add(
              'bad',
              `${p.name}: ${p.st.variant} output does not suit ${o.name}`,
              `Use the ${need} version. Change it in the part panel.`,
              p.id,
            );
        }
      }
    }
    if (p.st.dup) add('bad', `${p.name}: CAN ID ${p.st.canId} is used twice`, 'Give each device of the same type its own ID.', p.id);
  }
  for (const b of sim.buses) {
    if (b.state === 'noterm')
      add(
        'bad',
        `${b.name}: only one 120 Ω terminator`,
        'Add a terminator at the far end of the chain, or finish at the PDH with its termination on.',
        b.host.id,
      );
    if (b.state === 'overterm')
      add('bad', `${b.name}: ${b.term} terminators`, 'Keep one at each end only. Turn the extra one off.', b.host.id);
    if (b.state === 'short') add('bad', `${b.name}: CANH and CANL are shorted`, 'Find where yellow and green touch.', b.host.id);
  }
  return out;
}
