// Close-up view: one part or one swerve module on its own, with labels and, for modules, a take-apart control.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const KIND = {hi: '40 A channels', mid: '30 A channels', lo: '15 A channels', mpm: 'Fused outputs'};
const NS = 'http://www.w3.org/2000/svg';

// One label per connector. Rows of the same connector share one
function portTags(b) {
  const def = b.p.def,
    groups = new Map();
  for (const q of def.ports) {
    const [, stem] = /^([a-z]+?)\d*$/i.exec(q.id) || [0, q.id],
      key = q.slot && KIND[q.cls] && /^c\d/.test(q.id) ? q.cls : /\d$/.test(q.id) ? stem : q.id;
    groups.set(key, [...(groups.get(key) || []), q]);
  }
  const out = [];
  for (const [key, list] of groups) {
    const show = list.length > 2 || KIND[key] ? [list[Math.floor(list.length / 2)]] : list;
    for (const q of show) {
      const last = list[list.length - 1].label.match(/\S+$/)[0],
        text = show.length === list.length ? q.label : KIND[key] || `${list[0].label} to ${last}`;
      out.push({text, o: b.group, at: q.pos.map((v, i) => v + (q.mk ? q.mk[i] * 0.4 : 0))});
    }
  }
  for (const [t, text] of [
    ['ato', 'Breaker slots'],
    ['atm', 'Mini fuse slots'],
  ]) {
    const s = def.slots.filter((x) => x.type === t);
    if (s.length) out.push({text, o: b.group, at: s[Math.floor(s.length / 2)].pos});
  }
  return out;
}

export class Inspector {
  constructor(view, t) {
    this.view = view;
    this.t = t;
    this.v = 0;
    const mod = (this.mod = t.module && view.reg.modules?.[t.module]),
      ids = mod ? mod.parts.map((p) => p[0]) : [t.part],
      parts = (this.parts = ids.map((i) => view.pv.get(i)).filter(Boolean)),
      keep = new Set(parts.map((b) => b.group));
    this.name = mod ? `${mod.name} swerve module` : parts[0].p.def.name;
    this.y0 = parts.map((b) => b.group.position.y);
    this.hid = [];
    if (mod) keep.add(mod.node);
    // Keep the bench surface under a part that sits on it
    else if (!parts[0].p.o.on) keep.add(view.root.children[0]);
    this.keep = keep;
    const walk = (o) => {
      for (const c of o.children) {
        if (keep.has(c)) continue;
        let has = false;
        c.traverse((x) => (has ||= keep.has(x)));
        if (has) walk(c);
        else if (c.visible) {
          c.visible = false;
          this.hid.push(c);
        }
      }
    };
    walk(view.root);
    this.tags = mod
      ? [
          ...mod.tags,
          ...parts.map((b, i) => ({
            text: ['Drive motor', 'Steering motor', 'CANcoder'][i],
            o: b.group,
            at: i < 2 ? [0, 0, -0.4] : [0, 0.3, 0],
          })),
        ]
      : [...portTags(parts[0]), ...(parts[0].p.def.tags || []).map((t) => ({...t, o: parts[0].group}))];
    this.el = document.createElement('div');
    this.el.className = 'fs-tags';
    this.svg = document.createElementNS(NS, 'svg');
    this.el.append(this.svg);
    for (const g of this.tags) {
      g.el = document.createElement('span');
      g.el.textContent = g.text;
      g.line = document.createElementNS(NS, 'path');
      g.dot = document.createElementNS(NS, 'circle');
      g.dot.setAttribute('r', 3);
      this.svg.append(g.line, g.dot);
      this.el.append(g.el);
      g.w = 0;
    }
    view.el.append(this.el);
    this.near = [view.cam.near, view.ctl.minDistance];
    view.cam.near = 0.12;
    view.cam.updateProjectionMatrix();
    view.ctl.minDistance = 1.2;
    this.fly();
    view.shadow();
  }
  box() {
    const b = new THREE.Box3();
    this.view.root.updateMatrixWorld(true);
    if (this.mod) b.expandByObject(this.mod.node);
    this.parts.forEach((p) => b.expandByObject(p.group));
    return b;
  }
  fly(now) {
    const {view} = this,
      b = this.box(),
      c = b.getCenter(new V3()),
      r = b.getSize(new V3()).length() / 2,
      f = Math.tan((view.cam.fov * Math.PI) / 360) * Math.min(1, view.cam.aspect * 0.8),
      dir = this.mod ? new V3(-Math.sign(c.x) * 0.75, 0.42, Math.sign(c.z) * 0.9) : view.cam.position.clone().sub(view.ctl.target);
    if (this.mod) dir.x *= -1;
    else {
      dir.normalize();
      // Start on the side with the most connectors, a little off to whichever side the camera was on
      const g = this.parts[0].group,
        side = new V3();
      for (const p of this.parts[0].p.def.ports) side.add(new V3(...p.dir).transformDirection(g.matrixWorld));
      side.divideScalar(this.parts[0].p.def.ports.length || 1).setY(0);
      if (side.length() > 0.45) {
        side.normalize();
        const turn = Math.sign(side.z * dir.x - side.x * dir.z) || 1;
        dir.copy(side.applyAxisAngle(new V3(0, 1, 0), turn * 0.6));
      }
      // Cable samples show their plugs towards the front of the bench
      if (this.parts[0].p.def.sample) dir.set(0.12, 0.85, 1);
      dir.y = Math.max(dir.y, 0.6);
    }
    view.fly(c.clone().addScaledVector(dir.normalize(), (r / f) * 1.12), c, now);
  }
  // 0 is assembled, 1 is fully apart
  apart(v) {
    if (!this.mod) return;
    this.v = v;
    this.mod.explode(v);
    this.parts.forEach((b, i) => {
      b.group.position.y = this.y0[i] + this.mod.parts[i][1] * v;
    });
    this.view.root.updateMatrixWorld(true);
    this.view.shadow();
  }
  // Labels sit in two columns beside the part, each with a leader line
  draw() {
    const {view} = this,
      W = view.w,
      H = view.h,
      p = new V3(),
      small = W < 560,
      pad = small ? 6 : 14,
      right = W - (small ? 64 : 92);
    let lo = 1e9,
      hi = -1e9;
    for (const g of this.tags) {
      p.set(...g.at)
        .applyMatrix4(g.o.matrixWorld)
        .project(view.cam);
      g.x = (p.x * 0.5 + 0.5) * W;
      g.y = (-p.y * 0.5 + 0.5) * H;
      g.on = p.z < 1 && g.x > 0 && g.x < W && g.y > 0 && g.y < H;
      g.w ||= g.el.offsetWidth;
      if (g.on) {
        lo = Math.min(lo, g.x);
        hi = Math.max(hi, g.x);
      }
    }
    const mid = (lo + hi) / 2,
      live = this.tags.filter((g) => g.on).sort((a, b) => a.x - b.x),
      half = live.length / 2;
    live.forEach((g, i) => {
      g.s = Math.abs(g.x - mid) < (hi - lo) * 0.12 ? (i < half ? -1 : 1) : g.x < mid ? -1 : 1;
    });
    for (const s of [-1, 1]) {
      const col = live.filter((g) => g.s === s).sort((a, b) => a.y - b.y),
        gap = small ? 26 : 30,
        t0 = small ? 96 : 74,
        t1 = H - (small ? 70 : 84);
      let y = t0;
      for (const g of col) y = g.ly = Math.max(g.y, y + gap);
      // Push back up if the column ran past the bottom
      y = t1 + gap;
      for (const g of [...col].reverse()) y = g.ly = Math.min(g.ly, y - gap);
      for (const g of col) {
        const lx = s < 0 ? Math.max(pad, lo - (small ? 14 : 70) - g.w) : Math.min(right - g.w, hi + (small ? 14 : 70)),
          a = s < 0 ? lx + g.w : lx;
        g.el.style.transform = `translate(${lx.toFixed(1)}px,${(g.ly - 12).toFixed(1)}px)`;
        g.line.setAttribute(
          'd',
          `M${a.toFixed(1)} ${g.ly.toFixed(1)}L${(a - s * 12).toFixed(1)} ${g.ly.toFixed(1)}L${g.x.toFixed(1)} ${g.y.toFixed(1)}`,
        );
        g.dot.setAttribute('cx', g.x.toFixed(1));
        g.dot.setAttribute('cy', g.y.toFixed(1));
      }
    }
    for (const g of this.tags) g.el.style.visibility = g.line.style.visibility = g.dot.style.visibility = g.on ? '' : 'hidden';
  }
  close() {
    const {view} = this;
    this.apart(0);
    for (const o of this.hid) o.visible = true;
    this.el.remove();
    [view.cam.near, view.ctl.minDistance] = this.near;
    view.cam.updateProjectionMatrix();
    view.shadow();
  }
}
