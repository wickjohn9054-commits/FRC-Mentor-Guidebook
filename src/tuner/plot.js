// The live plotter. One vertical axis per signal, or one per group, like the one in Tuner X.
const COLORS = ['#d147a3', '#4a9cf5', '#f2a33a', '#97d700', '#a78bfa', '#3ad6c5', '#ff6b5e', '#e8d44d'];
const nice = (span, n) => {
  const r = span / n,
    p = 10 ** Math.floor(Math.log10(r)),
    k = r / p;
  return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * p;
};
const num = (v, step) => v.toFixed(Math.max(0, Math.min(5, -Math.floor(Math.log10(step) + 1e-9))));

export class Plot {
  constructor(world) {
    this.w = world;
    this.items = []; // {id, dev, sig, unit, color, on, group, t, v, min, max, lock, marker, grid}
    this.groups = [];
    this.play = true;
    this.track = true;
    this.minutes = 10;
    this.rate = 50;
    this.last = -1;
    this.reset();
    this.pick = null;
    this.box = null;
    this.hover = null;
    this.n = 0;
  }
  reset() {
    this.span = 12;
    this.end = this.w.t;
    this.track = true;
    for (const s of this.items) if (!s.lock) s.view = null;
  }
  has(dev, sig) {
    return this.items.find((s) => s.dev === dev && s.sig === sig);
  }
  add(dev, sig, unit = '') {
    if (this.has(dev, sig)) return this.has(dev, sig);
    const s = {id: ++this.n, dev, sig, unit, color: COLORS[(this.n - 1) % COLORS.length], on: true, group: null, t: [], v: [], view: null, lock: null, marker: 'None', grid: true};
    this.items.push(s);
    this.pick = s.id;
    return s;
  }
  remove(s) {
    this.items = this.items.filter((q) => q !== s);
    if (this.pick === s.id) this.pick = this.items[0]?.id ?? null;
  }
  toggle(dev, sig, unit) {
    const s = this.has(dev, sig);
    s ? this.remove(s) : this.add(dev, sig, unit);
  }
  clear() {
    for (const s of this.items) s.t.length = s.v.length = 0;
    this.reset();
  }
  // Called after every simulated millisecond. The device sends a frame every 10 ms
  sample(t) {
    if (!this.play || t - this.last < 0.0099) return;
    this.last = t;
    const cut = t - this.minutes * 60;
    for (const s of this.items) {
      s.t.push(t);
      s.v.push(+s.dev.signal(s.sig));
      if (s.t.length > 4000 && s.t[2000] < cut) {
        s.t.splice(0, 2000);
        s.v.splice(0, 2000);
      }
    }
  }
  at(s, t) {
    let a = 0,
      b = s.t.length - 1;
    if (b < 0 || t < s.t[0] || t > s.t[b] + 0.2) return -1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      s.t[m] <= t ? (a = m) : (b = m);
    }
    return t - s.t[a] < s.t[b] - t ? a : b;
  }
  first(s, t) {
    let a = 0,
      b = s.t.length;
    while (a < b) {
      const m = (a + b) >> 1;
      s.t[m] < t ? (a = m + 1) : (b = m);
    }
    return a;
  }
  // Axes: signals in the same group share one
  axes() {
    const m = new Map();
    for (const s of this.items) {
      if (!s.on) continue;
      const k = s.group == null ? 's' + s.id : 'g' + s.group;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(s);
    }
    return [...m.values()];
  }
  range(list, t0, t1) {
    const own = list.find((s) => s.lock || s.view);
    if (own) return own.lock || own.view;
    let lo = Infinity,
      hi = -Infinity;
    for (const s of list) for (let i = Math.max(0, this.first(s, t0) - 1); i < s.t.length && s.t[i] <= t1; i++) {
        if (s.v[i] < lo) lo = s.v[i];
        if (s.v[i] > hi) hi = s.v[i];
      }
    if (lo > hi) return [-1, 1];
    const pad = Math.max((hi - lo) * 0.08, Math.abs(hi) * 0.001, 0.05);
    return hi - lo < 0.02 ? [lo - 1, hi + 1] : [lo - pad, hi + pad];
  }
  stats(s) {
    const a = this.first(s, this.end - this.span),
      b = this.first(s, this.end),
      v = s.v.slice(a, b),
      n = v.length;
    if (n < 2) return null;
    let sum = 0,
      mn = Infinity,
      mx = -Infinity,
      d0 = Infinity,
      d1 = -Infinity,
      ds = 0;
    v.forEach((q, i) => {
      sum += q;
      mn = Math.min(mn, q);
      mx = Math.max(mx, q);
      if (i) {
        const d = Math.abs(q - v[i - 1]);
        d0 = Math.min(d0, d);
        d1 = Math.max(d1, d);
        ds += d;
      }
    });
    const av = sum / n;
    return {Count: n, Min: mn, Average: av, Max: mx, 'Std Dev': Math.sqrt(v.reduce((q, x) => q + (x - av) ** 2, 0) / n), 'Min Delta': d0, 'Average Delta': ds / (n - 1), 'Max Delta': d1};
  }
  csv() {
    const on = this.items.filter((s) => s.on);
    if (!on.length) return '';
    const rows = ['Timestamp,' + on.map((s) => `${s.dev.name} - ${s.sig}`.replace(/,/g, '')).join(',')];
    on[0].t.forEach((t) => rows.push([t.toFixed(3), ...on.map((s) => { const i = this.at(s, t); return i < 0 ? '' : s.v[i].toFixed(6); })].join(',')));
    return rows.join('\n');
  }

  // Drawing and mouse ----------------------------------------------------------------------------------
  attach(cv) {
    this.cv = cv;
    const pos = (e) => {
      const r = cv.getBoundingClientRect(),
        k = cv.offsetWidth / r.width;
      return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
    };
    cv.onwheel = (e) => {
      e.preventDefault();
      const [x, y] = pos(e),
        k = Math.exp(Math.sign(e.deltaY || e.deltaX) * 0.14);
      this.zoom(x, y, k, e.shiftKey);
    };
    cv.onpointerdown = (e) => {
      cv.setPointerCapture?.(e.pointerId);
      const [x, y] = pos(e);
      this.drag = {x, y, end: this.end, ctrl: e.ctrlKey, box: e.button === 2 || e.altKey, views: e.ctrlKey ? this.freeze() : null};
      if (this.drag.box) this.box = [x, y, x, y];
    };
    cv.oncontextmenu = (e) => e.preventDefault();
    cv.onpointermove = (e) => {
      const [x, y] = pos(e),
        d = this.drag;
      this.hover = [x, y];
      if (!d) return;
      if (d.box) this.box = [d.x, d.y, x, y];
      else if (d.ctrl) d.views.forEach(([s, v]) => { const k = ((y - d.y) / this.ph) * (v[1] - v[0]); s.view = [v[0] + k, v[1] + k]; });
      else if (Math.abs(x - d.x) > 3) this.pan(d.end - ((x - d.x) / this.pw) * this.span);
    };
    cv.onpointerup = () => {
      const b = this.box;
      if (b && Math.abs(b[2] - b[0]) > 8) this.zoomBox(b);
      this.box = this.drag = null;
    };
    cv.onpointerleave = () => (this.hover = null);
  }
  freeze() {
    return this.axes().flatMap((l) => l.map((s) => [s, [...this.range(l, this.end - this.span, this.end)]]));
  }
  pan(end) {
    this.end = end;
    this.track = false;
    this.onChange?.();
  }
  zoom(x, y, k, shift) {
    if (shift) {
      const ax = this.axes(),
        hit = x < this.px ? Math.floor((x - 4) / this.aw) : -1;
      ax.forEach((l, i) => {
        if (hit >= 0 && hit !== i) return;
        const [a, b] = this.range(l, this.end - this.span, this.end),
          c = b - (y / this.ph) * (b - a);
        for (const s of l) s.view = [c + (a - c) * k, c + (b - c) * k];
      });
      return;
    }
    const span = Math.min(600, Math.max(0.2, this.span * k));
    if (!this.track) {
      const f = 1 - Math.max(0, x - this.px) / this.pw;
      this.end += (span - this.span) * f;
    }
    this.span = span;
  }
  zoomBox([x0, y0, x1, y1]) {
    const f = (x) => this.end - this.span + ((x - this.px) / this.pw) * this.span,
      a = f(Math.min(x0, x1)),
      b = f(Math.max(x0, x1));
    this.freeze().forEach(([s, [lo, hi]]) => { s.view = [hi - (Math.max(y0, y1) / this.ph) * (hi - lo), hi - (Math.min(y0, y1) / this.ph) * (hi - lo)]; });
    this.span = b - a;
    this.pan(b);
  }
  draw(scale = 1) {
    const cv = this.cv;
    if (!cv?.isConnected) return;
    const W = cv.offsetWidth,
      H = cv.offsetHeight,
      k = Math.min(2.5, (window.devicePixelRatio || 1) * Math.max(scale, 0.6));
    if (!W || !H) return;
    if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) {
      cv.width = Math.round(W * k);
      cv.height = Math.round(H * k);
    }
    const g = cv.getContext('2d');
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#1b1a1f';
    g.fillRect(0, 0, W, H);
    if (this.track && this.play) this.end = this.w.t;
    const ax = this.axes(),
      aw = (this.aw = 54),
      px = (this.px = Math.max(16, 4 + ax.length * aw)),
      pw = (this.pw = W - px - 10),
      ph = (this.ph = H - 26),
      t0 = this.end - this.span,
      X = (t) => px + ((t - t0) / this.span) * pw;
    g.font = '11px "Open Sans","Segoe UI",sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 1;
    const sx = nice(this.span, Math.max(3, pw / 90));
    for (let t = Math.ceil(t0 / sx) * sx; t <= this.end; t += sx) {
      g.strokeStyle = '#4a4950';
      g.beginPath();
      g.moveTo(X(t), 0);
      g.lineTo(X(t), ph);
      g.stroke();
      g.fillStyle = '#d6d6da';
      g.fillText(num(t, sx), X(t), ph + 17);
    }
    g.strokeStyle = '#77767e';
    g.strokeRect(px, 0.5, pw, ph);
    const lines = [];
    ax.forEach((list, i) => {
      const [lo, hi] = this.range(list, t0, this.end),
        Y = (v) => ph - ((v - lo) / (hi - lo)) * ph,
        x = 4 + (i + 1) * aw,
        sy = nice(hi - lo, Math.max(3, ph / 42));
      g.strokeStyle = '#8b8a92';
      g.beginPath();
      g.moveTo(x - 4, 0);
      g.lineTo(x - 4, ph);
      g.stroke();
      g.textAlign = 'right';
      for (let v = Math.ceil(lo / sy) * sy; v <= hi; v += sy) {
        const y = Y(v);
        if (y < 6 || y > ph - 2) continue;
        if (i === 0 && list[0].grid) {
          g.strokeStyle = '#2f2e35';
          g.beginPath();
          g.moveTo(px, y);
          g.lineTo(px + pw, y);
          g.stroke();
        }
        g.fillStyle = '#d6d6da';
        g.fillText(num(Math.abs(v) < sy / 1e6 ? 0 : v, sy), x - 9, y + 4);
        g.strokeStyle = '#8b8a92';
        g.beginPath();
        g.moveTo(x - 7, y);
        g.lineTo(x - 4, y);
        g.stroke();
      }
      g.save();
      g.translate(x - aw + 11, ph / 2);
      g.rotate(-Math.PI / 2);
      g.textAlign = 'center';
      g.font = '600 11px "Open Sans","Segoe UI",sans-serif';
      const label = list.length > 1 ? list.map((s) => s.sig).join(', ') : `${list[0].dev.name} - ${list[0].sig}`;
      g.fillStyle = list[0].color;
      g.fillText(label.length > 62 ? label.slice(0, 60) + '…' : label, 0, 0, ph);
      g.restore();
      for (const s of list) {
        lines.push([s, Y]);
        g.save();
        g.beginPath();
        g.rect(px, 0, pw, ph);
        g.clip();
        g.strokeStyle = g.fillStyle = s.color;
        g.lineWidth = s.id === this.pick ? 2 : 1.6;
        g.beginPath();
        const a = Math.max(0, this.first(s, t0) - 1),
          b = Math.min(s.t.length, this.first(s, this.end) + 1),
          per = (b - a) / pw;
        if (per > 2.5) {
          // Many samples per pixel: draw each column's lowest and highest
          let c = -1,
            mn = 0,
            mx = 0;
          for (let j = a; j < b; j++) {
            const q = X(s.t[j]) | 0;
            if (q !== c) {
              if (c >= 0) (g.lineTo(c, Y(mn)), g.lineTo(c, Y(mx)));
              c = q;
              mn = mx = s.v[j];
            } else (mn = Math.min(mn, s.v[j])), (mx = Math.max(mx, s.v[j]));
          }
          g.lineTo(c, Y(mx));
        } else for (let j = a; j < b; j++) g.lineTo(X(s.t[j]), Y(s.v[j]));
        g.stroke();
        if (s.marker !== 'None') {
          const st = Math.max(1, Math.round(14 / Math.max(pw / Math.max(1, b - a), 0.01)));
          for (let j = a - (a % st) + st; j < b; j += st) {
            const x1 = X(s.t[j]),
              y1 = Y(s.v[j]);
            g.beginPath();
            s.marker === 'Circle' ? g.arc(x1, y1, 3, 0, 7) : (g.moveTo(x1, y1 - 4), g.lineTo(x1 + 4, y1 + 3), g.lineTo(x1 - 4, y1 + 3));
            g.fill();
          }
        }
        g.restore();
      }
    });
    if (!this.items.length) {
      g.fillStyle = '#8b8a92';
      g.textAlign = 'center';
      g.font = '13px "Open Sans","Segoe UI",sans-serif';
      g.fillText('Tick a signal in the Signals tab to plot it here.', px + pw / 2, ph / 2);
    }
    if (this.box) {
      const [a, b, c, d] = this.box;
      g.fillStyle = 'rgba(151,215,0,.14)';
      g.strokeStyle = '#97d700';
      g.fillRect(a, b, c - a, d - b);
      g.strokeRect(a, b, c - a, d - b);
    } else if (this.hover && this.hover[0] > px && this.hover[0] < px + pw && this.hover[1] < ph && lines.length) {
      const [x, y] = this.hover,
        t = t0 + ((x - px) / pw) * this.span;
      g.setLineDash([5, 4]);
      g.strokeStyle = '#d6d6da';
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, ph);
      g.stroke();
      g.setLineDash([]);
      const rows = lines.map(([s, Y]) => [s, this.at(s, t), Y]).filter((r) => r[1] >= 0);
      if (rows.length) {
        g.font = '600 11.5px "Open Sans","Segoe UI",sans-serif';
        const tx = rows.map(([s, i]) => `${s.dev.name} - ${s.sig}   ${s.v[i].toFixed(4)}`),
          w = Math.max(...tx.map((q) => g.measureText(q).width)) + 34,
          h = rows.length * 19 + 8,
          bx = x + 12 + w > px + pw ? x - 12 - w : x + 12,
          by = Math.max(2, Math.min(ph - h - 2, y - h / 2));
        g.fillStyle = 'rgba(58,57,66,.96)';
        g.beginPath();
        g.roundRect(bx, by, w, h, 5);
        g.fill();
        g.textAlign = 'left';
        rows.forEach(([s, i, Y], j) => {
          g.fillStyle = s.color;
          g.beginPath();
          g.arc(bx + 13, by + 14 + j * 19, 4, 0, 7);
          g.arc(X(s.t[i]), Y(s.v[i]), 3.5, 0, 7);
          g.fill();
          g.fillStyle = '#fff';
          g.fillText(tx[j], bx + 24, by + 18 + j * 19);
        });
      }
    }
  }
}
export {COLORS};
