// Finds things inside the running Elastic by the words on them, and moves the mouse there.
const ICONS = { // Material icon font
  check: 0xe156, warning: 0xe6cb, priority_high: 0xe4ec, clear: 0xe168, error: 0xe237, info: 0xe33c,
  close: 0xe16a, add: 0xe047, settings: 0xe57f, rotate_cw: 0xf055e, rotate_ccw: 0xe53e,
  lock_outline: 0xe3b1, help_outline: 0xe30b, west: 0xe6e2, warning_amber: 0xe6cc, update_outlined: 0xf476,
  update: 0xe692, save_outlined: 0xf334, save_as_outlined: 0xf065a, paste_outlined: 0xef82,
  minimize: 0xe3e8, menu: 0xe3dc, lock_open: 0xe3b0, info_outline: 0xe33d, help: 0xe309,
  folder_outlined: 0xf091, folder_open_outlined: 0xf090, exit_to_app: 0xe243, edit_outlined: 0xf00d,
  east: 0xe216, drag_handle: 0xe206, download: 0xe201, delete_outlined: 0xefaa, delete: 0xe1b9,
  crop_square: 0xe1ae, copy_outlined: 0xef7f, cancel: 0xe139, cancel_outlined: 0xef28, arrow_right: 0xe09e, arrow_drop_down: 0xe098,
};
const APPBAR = 36,
  TOP = 72; // app bar and tab bar, in the app's own pixels

const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
const mid = (r) => [r[0] + r[2] / 2, r[1] + r[3] / 2];
const has = (o, i) => i[0] >= o[0] - 1 && i[1] >= o[1] - 1 && i[0] + i[2] <= o[0] + o[2] + 1 && i[1] + i[3] <= o[1] + o[3] + 1;

export class App {
  constructor(win) {
    this.win = win;
    this.g = win.elasticGuide;
    this.at = [700, 420];
    this.stamp = 0;
  }
  state() {
    return JSON.parse(this.g.state());
  }
  nodes(fresh) {
    const now = performance.now();
    if (fresh || !this.list || now - this.stamp > 90) {
      this.list = JSON.parse(this.g.nodes());
      this.list.forEach((n, i) => (n.i = i));
      this.stamp = performance.now();
    }
    return this.list;
  }
  up(n, test) {
    for (let p = n.p; p > 0; p = this.list[p].p) if (test(this.list[p])) return this.list[p];
    return null;
  }
  // The window in front: a dialog, the Add Widget panel, or the dashboard
  front() {
    const L = this.nodes();
    return [...L].reverse().find((n) => n.k === 'dialog') || null;
  }
  // q is text on screen, or kind:name. "place > q" looks only inside a widget (by title) or 'dialog'
  find(q, L = this.nodes()) {
    if (Array.isArray(q)) return {x: q[0], y: q[1], r: [q[0] - 14, q[1] - 14, 28, 28], i: -1};
    let scope = null;
    const cut = q.indexOf(' > ');
    if (cut > 0) {
      const w = q.slice(0, cut);
      q = q.slice(cut + 3);
      scope = w === 'dialog' ? this.front() : w === 'panel' ? L.find((n) => n.k === 'panel' && L[n.p].k === 'root') || this.panel(L) : [...L].reverse().find((n) => n.k === 'widget' && n.t === w);
      if (!scope) return null;
    }
    const inside = (n) => !scope || has(scope.r, n.r);
    const m = /^(icon|field|toggle|drop|widget|title|edge|row|fold|tab|tabx|cell|at|slider|switch|text|part|tip|edit|beside):(.*)$/s.exec(q),
      kind = m ? m[1] : 'text',
      name = m ? m[2] : q,
      pt = (n, x, y, r = n.r) => ({x, y, r, i: n.i, n}),
      centre = (n, r = n.r) => pt(n, ...mid(r), r),
      last = (f) => [...L].reverse().find((n) => inside(n) && f(n));
    const label = () => last((n) => n.k === 'text' && (n.t === name || n.t === name + ':')) || last((n) => (n.k === 'field' || n.k === 'text') && n.t === name);
    switch (kind) {
      case 'text': {
        let n = last((n) => n.k === 'text' && n.t === name);
        // The label over a widget's title bar is not a button; prefer anything pressable
        const b = [...L].reverse().find((c) => c.k === 'text' && c.t === name && inside(c) && this.up(c, (p) => p.k === 'button'));
        n = b || n;
        if (!n) return null;
        const show = (n) => {
          const hold = this.up(n, (p) => p.k === 'button');
          return hold && hold.r[2] < 420 && hold.r[3] < 90 ? pt(n, ...mid(n.r), hold.r) : centre(n);
        };
        // The same words can be in two places, such as a menu over a button
        return Object.assign(show(n), {more: L.filter((c) => c !== n && c.k === 'text' && c.t === name && inside(c)).reverse().map(show)});
      }
      case 'part': {
        const n = last((n) => n.k === 'text' && n.t.includes(name));
        return n && centre(n);
      }
      case 'icon': {
        const [ic, nth] = name.split('#'),
          c = String.fromCodePoint(ICONS[ic] || 0),
          all = L.filter((n) => n.k === 'text' && n.t === c && inside(n)),
          n = nth === 'top' ? all.sort((a, b) => a.r[1] - b.r[1])[0] : all[nth ? +nth : all.length - 1];
        return n ? centre(n) : null;
      }
      case 'tip': {
        const n = last((n) => n.k === 'tip' && n.t.startsWith(name));
        return n && centre(n);
      }
      case 'field': {
        // Some boxes carry their label as a separate piece of text
        const n = last((n) => n.k === 'field' && n.t === name) || last((n) => n.k === 'field' && !n.t && L.some((t) => t.k === 'text' && t.t === name && has([n.r[0] - 12, n.r[1] - 12, n.r[2] + 24, n.r[3] + 24], t.r)));
        return n && centre(n);
      }
      case 'edit': {
        const all = L.filter((n) => n.k === 'edit' && inside(n)),
          n = all[+name || 0];
        return n ? centre(n) : null;
      }
      case 'switch': {
        const n = L.filter((n) => n.k === 'switch' && inside(n))[+name || 0];
        return n ? centre(n) : null;
      }
      case 'slider': {
        // slider:0.3 is the point 30% along
        const n = last((n) => n.k === 'slider');
        if (!n || !name) return n && centre(n);
        const x = n.r[0] + 24 + (n.r[2] - 48) * +name,
          y = mid(n.r)[1];
        return pt(n, x, y, [x - 14, y - 14, 28, 28]);
      }
      case 'beside': {
        // beside:Words:icon is the icon on the same line as those words
        const [, w, ic] = /^(.*):(\w+)$/.exec(name),
          t = last((n) => n.k === 'text' && n.t === w),
          c = String.fromCodePoint(ICONS[ic] || 0);
        if (!t) return null;
        const y = mid(t.r)[1],
          n = L.filter((n) => (ic === 'button' ? n.k === 'button' : n.k === 'text' && n.t === c) && n.r[0] > t.r[0] && Math.abs(mid(n.r)[1] - y) < 40).sort((a, b) => Math.abs(mid(a.r)[1] - y) - Math.abs(mid(b.r)[1] - y) || a.r[0] - b.r[0])[0];
        return n ? centre(n) : null;
      }
      case 'toggle': {
        const t = label();
        if (!t) return null;
        const [, y] = mid(t.r),
          n = L.filter((s) => s.k === 'switch' && inside(s) && Math.abs(mid(s.r)[1] - y) < 26 && s.r[0] > t.r[0]).sort((a, b) => a.r[0] - b.r[0])[0];
        return n && centre(n);
      }
      case 'drop': {
        const drops = L.filter((d) => d.k === 'drop' && inside(d));
        if (!name) return drops.length ? centre(drops[drops.length - 1]) : null;
        const t = label();
        if (!t) return null;
        const [tx, ty] = mid(t.r),
          cost = (d) => {
            const dy = mid(d.r)[1] - ty,
              dx = Math.max(0, d.r[0] - tx, tx - d.r[0] - d.r[2]);
            return dy < -14 ? 1e6 : dy + dx * 0.6;
          },
          n = drops.sort((a, b) => cost(a) - cost(b))[0];
        return n && centre(n);
      }
      case 'widget': {
        const n = last((n) => n.k === 'widget' && n.t === name);
        return n && centre(n);
      }
      case 'title': {
        const n = last((n) => n.k === 'widget' && n.t === name);
        return n && pt(n, n.r[0] + n.r[2] / 2, n.r[1] + 20, [n.r[0] + 5, n.r[1] + 5, n.r[2] - 10, 32]);
      }
      case 'at': {
        const [, w, a, b] = /^(.*):([\d.]+),([\d.]+)$/.exec(name),
          n = last((n) => n.k === 'widget' && n.t === w);
        if (!n) return null;
        const x = n.r[0] + n.r[2] * a,
          y = n.r[1] + n.r[3] * b;
        return pt(n, x, y, [x - 16, y - 16, 32, 32]);
      }
      case 'edge': {
        const [, w, side] = /^(.*):(\w+)$/.exec(name),
          n = last((n) => n.k === 'widget' && n.t === w);
        if (!n) return null;
        const [x, y, a, b] = n.r,
          sx = /right|corner/.test(side) ? x + a - 4 : side === 'left' ? x + 4 : x + a / 2,
          sy = /bottom|corner/.test(side) ? y + b - 4 : side === 'top' ? y + 4 : y + b / 2;
        return pt(n, sx, sy, side === 'right' || side === 'left' ? [sx - 7, y + 8, 14, b - 16] : side === 'corner' ? [sx - 14, sy - 14, 28, 28] : [x + 8, sy - 7, a - 16, 14]);
      }
      case 'row':
      case 'fold': {
        const n = last((n) => n.k === 'row' && n.t === name);
        if (!n) return null;
        const t = L.find((x) => x.k === 'text' && x.p >= n.i && has(n.r, x.r) && x.t === name.split('/').pop());
        const f = L.find((x) => x.k === 'button' && has(n.r, x.r));
        if (kind === 'fold' && f) return pt(f, ...mid(f.r), f.r);
        return t ? pt(n, t.r[0] + Math.min(30, t.r[2] / 2), mid(t.r)[1], n.r) : centre(n);
      }
      case 'tab': {
        const n = L.find((n) => n.k === 'text' && n.t === name && n.r[1] > APPBAR && n.r[1] + n.r[3] < TOP + 1);
        return n && pt(n, ...mid(n.r), [n.r[0] - 10, n.r[1] - 6, n.r[2] + 42, n.r[3] + 12]);
      }
      case 'tabx': {
        const t = L.find((n) => n.k === 'text' && n.t === name && n.r[1] > APPBAR && n.r[1] + n.r[3] < TOP + 1);
        if (!t) return null;
        const n = L.filter((b) => b.k === 'button' && b.r[1] > APPBAR && b.r[1] < TOP && b.r[0] > t.r[0] + t.r[2]).sort((a, b) => a.r[0] - b.r[0])[0];
        return n && centre(n, [n.r[0] - 3, n.r[1] - 3, n.r[2] + 6, n.r[3] + 6]);
      }
      case 'cell': {
        // Column and row on the grid, from 0. The middle of that square
        const [c, r] = name.split(',').map(Number),
          g = this.state().layout.grid_size;
        return {x: (c + 0.5) * g, y: TOP + (r + 0.5) * g, r: [c * g, TOP + r * g, g, g], i: -1};
      }
    }
    return null;
  }
  panel(L) {
    // The Add Widget panel has no frame of its own in the list: it is the card around its title
    const t = L.find((n) => n.k === 'text' && n.t === 'Add Widget' && n.r[1] > TOP);
    return t ? {i: t.i, r: [t.r[0] - 420, t.r[1] - 40, 1000, 900]} : null;
  }
  // The scrolling list of topics, when q is a row of it that is out of sight
  tree(q) {
    if (typeof q !== 'string' || !/^(row|fold):/.test(q)) return null;
    const rows = this.list.filter((n) => n.k === 'row'),
      base = this.list.find((n) => n.k === 'text' && n.t === 'Network Tables');
    if (!rows.length || !base) return null;
    const field = this.list.find((n) => n.k === 'field' && n.t === 'Search' && n.r[1] > base.r[1]),
      top = base.r[1] + 40,
      r = [rows[0].r[0], top, rows[0].r[2], (field ? field.r[1] : top + 300) - top - 6];
    // Is the wanted row above or below what is shown?
    return {r, x: r[0] + r[2] / 2, y: r[1] + r[3] / 2, i: -1};
  }
  // Is it there, and would a press land on it?
  ready(q) {
    const f = this.find(q);
    return f && [f, ...(f.more || [])].find((x) => this.hits(q, x)) || null;
  }
  hits(q, f) {
    // An edge is a thin strip that belongs to the drag handles, so ask about the widget itself
    const [x, y] = /edge:/.test(q) ? mid(f.n.r) : [f.x, f.y];
    return f.i < 0 || this.g.reaches(f.i, x, y);
  }
  async wait(q, sec = 4) {
    const end = performance.now() + sec * 1000;
    let hidden = 0,
      seen = null;
    for (;;) {
      this.nodes(true);
      const f = this.ready(q);
      // Wait until it has stopped moving: lists scroll and tabs slide in
      if (f && seen && Math.hypot(seen.x - f.x, seen.y - f.y) < 1) return f;
      seen = f;
      const g = this.find(q);
      // In the list but scrolled out of sight
      if (!f && g?.i >= 0 && ++hidden % 6 === 2) this.g.ensure(g.i);
      // Rows of the topic tree only exist while they are near the visible part
      if (!g && this.tree(q)) {
        const [x, y, w, h] = this.tree(q).r;
        const down = performance.now() < end - sec * 500;
        this.pointer('scroll', x + w / 2, y + h / 2, 0, down ? 130 : -160);
      }
      if (performance.now() > end) return null;
      await sleep(f ? 0.035 : 0.06);
    }
  }
  pointer(kind, x, y, buttons = 1, wheel = 0) {
    this.at = [x, y];
    this.g.pointer(kind, x, y, buttons, wheel);
  }
  key(combo) {
    const k = combo.split('+');
    for (const x of k) this.g.key(x, true);
    for (const x of k.reverse()) this.g.key(x, false);
  }
}
export {sleep};
