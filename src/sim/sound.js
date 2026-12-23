// Small synthesised sound set. Starts only after a tap, as browsers require.
export class Sound {
  constructor() {
    this.on = false;
  }
  start() {
    if (this.ac) return;
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const ac = (this.ac = new A());
    this.out = ac.createGain();
    this.out.gain.value = 0.5;
    this.out.connect(ac.destination);
    const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
      d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.nb = n;
    this.o = ac.createOscillator();
    this.o.type = 'sawtooth';
    this.og = ac.createGain();
    this.og.gain.value = 0;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    this.o.connect(f).connect(this.og).connect(this.out);
    this.o.start();
    const s = ac.createBufferSource();
    s.buffer = n;
    s.loop = true;
    this.sg = ac.createGain();
    this.sg.gain.value = 0;
    const h = ac.createBiquadFilter();
    h.type = 'highpass';
    h.frequency.value = 3200;
    s.connect(h).connect(this.sg).connect(this.out);
    s.start();
  }
  toggle(v) {
    this.on = v;
    if (v) {
      this.start();
      this.ac?.resume();
    } else if (this.ac) {
      this.og.gain.value = this.sg.gain.value = 0;
    }
  }
  hit(f, t, g = 0.5, type = 'noise') {
    if (!this.on || !this.ac) return;
    const a = this.ac,
      e = a.createGain(),
      n = a.currentTime;
    e.gain.setValueAtTime(g, n);
    e.gain.exponentialRampToValueAtTime(0.001, n + t);
    e.connect(this.out);
    if (type === 'noise') {
      const s = a.createBufferSource();
      s.buffer = this.nb;
      const q = a.createBiquadFilter();
      q.type = 'bandpass';
      q.frequency.value = f;
      q.Q.value = 0.8;
      s.connect(q).connect(e);
      s.start(n, Math.random() * 0.5, t);
    } else {
      const o = a.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f, n);
      o.frequency.exponentialRampToValueAtTime(f * 0.4, n + t);
      o.connect(e);
      o.start(n);
      o.stop(n + t);
    }
  }
  click() {
    this.hit(2600, 0.05, 0.5);
  }
  clunk() {
    this.hit(180, 0.14, 0.8, 'triangle');
    this.hit(1500, 0.07, 0.5);
  }
  pop() {
    this.hit(900, 0.25, 1);
    this.hit(120, 0.2, 0.7, 'triangle');
  }
  bad() {
    this.hit(330, 0.16, 0.25, 'square');
  }
  update(w, sizzle) {
    if (!this.on || !this.ac) return;
    const n = this.ac.currentTime;
    this.o.frequency.setTargetAtTime(60 + w * 0.075, n, 0.05);
    this.og.gain.setTargetAtTime(w > 30 ? 0.05 + Math.min(0.07, w / 60000) : 0, n, 0.08);
    this.sg.gain.setTargetAtTime(sizzle ? 0.12 : 0, n, 0.1);
  }
}
