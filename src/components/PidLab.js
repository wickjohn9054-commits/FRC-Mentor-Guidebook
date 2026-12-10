import React, {useMemo, useState} from 'react';

// Interactive flywheel: feedforward + PID against a simulated motor, with a game piece shot at t = 2 s.
// The "true" plant: V = kS·sgn(ω) + kV·ω + kA·dω/dt  (ω in rotations/s).
const TRUE = {kS: 0.25, kV: 0.12, kA: 0.03};
const T = 4, DT = 0.005;

function simulate({target, kS, kV, kP, kI, shot}) {
  let w = 0, integ = 0;
  const pts = [];
  for (let t = 0; t <= T; t += DT) {
    if (shot && Math.abs(t - 2) < DT / 2) w *= 0.65; // a game piece steals energy
    const e = target - w;
    integ += e * DT;
    let v = kS * Math.sign(target) + kV * target + kP * e + kI * integ;
    v = Math.max(-12, Math.min(12, v));
    const fric = Math.abs(w) > 1e-3 ? TRUE.kS * Math.sign(w) : (Math.abs(v) < TRUE.kS ? v : TRUE.kS * Math.sign(v));
    const acc = (v - fric - TRUE.kV * w) / TRUE.kA;
    w += acc * DT;
    pts.push([t, w, v]);
  }
  return pts;
}

const Slider = ({label, value, set, min, max, step, hint}) => (
  <label className="lab__sl">
    <span className="lab__sl-top"><span>{label}</span><output>{value.toFixed(step < 0.01 ? 3 : 2)}</output></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(parseFloat(e.target.value))} />
    {hint && <span className="lab__hint">{hint}</span>}
  </label>
);

export default function PidLab() {
  const [target, setTarget] = useState(60);
  const [kS, setKS] = useState(0);
  const [kV, setKV] = useState(0);
  const [kP, setKP] = useState(0.2);
  const [kI, setKI] = useState(0);
  const [shot, setShot] = useState(true);
  const pts = useMemo(() => simulate({target, kS, kV, kP, kI, shot}), [target, kS, kV, kP, kI, shot]);
  const W = 640, H = 260, pad = 34;
  const ymax = 100;
  const R = 40;
  const x = (t) => pad + ((W - pad - R) * t) / T;
  const y = (w) => H - pad - ((H - pad - 10) * Math.max(-5, Math.min(ymax, w))) / ymax;
  const yv = (v) => H - pad - ((H - pad - 10) * (v + 12)) / 24;
  const line = (f) => pts.filter((_, i) => i % 4 === 0).map((p) => `${x(p[0]).toFixed(1)},${f(p).toFixed(1)}`).join(' ');
  const last = pts[Math.floor(1.95 / DT)];
  const err = target - last[1];
  const t90 = (pts.find((p) => p[1] >= 0.9 * target) || [null])[0];
  const preset = (name) => {
    if (name === 'p') {setKS(0); setKV(0); setKP(0.2); setKI(0);}
    if (name === 'ff') {setKS(0.25); setKV(0.12); setKP(0); setKI(0);}
    if (name === 'both') {setKS(0.25); setKV(0.12); setKP(0.3); setKI(0);}
    if (name === 'i') {setKS(0); setKV(0); setKP(0.2); setKI(1.2);}
  };
  return (
    <div className="lab">
      <div className="lab__plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Flywheel speed against time, with target line and applied voltage">
          {[0, 25, 50, 75, 100].map((g) => <g key={g}><line x1={pad} x2={W - R} y1={y(g)} y2={y(g)} className="lab__grid" /><text x={pad - 6} y={y(g) + 4} className="lab__ax" textAnchor="end">{g}</text></g>)}
          {[0, 1, 2, 3, 4].map((g) => <text key={g} x={x(g)} y={H - pad + 16} className="lab__ax" textAnchor="middle">{g}s</text>)}
          {[-12, 0, 12].map((v) => <text key={v} x={W - R + 6} y={yv(v) + 4} className="lab__ax lab__axv">{v > 0 ? '+' : ''}{v} V</text>)}
          {shot && <g><line x1={x(2)} x2={x(2)} y1={10} y2={H - pad} className="lab__shot" /><text x={x(2) + 4} y={22} className="lab__ax">piece fired</text></g>}
          <polyline points={line((p) => yv(p[2]))} className="lab__volt" />
          <line x1={pad} x2={W - R} y1={y(target)} y2={y(target)} className="lab__target" />
          <polyline points={line((p) => y(p[1]))} className="lab__speed" />
        </svg>
        <div className="lab__legend"><span className="k k--target">target</span><span className="k k--speed">flywheel speed (rot/s)</span><span className="k k--volt">motor voltage (±12 V)</span></div>
      </div>
      <div className="lab__ctl">
        <div className="lab__presets">
          <span>Try:</span>
          <button onClick={() => preset('p')}>P only</button>
          <button onClick={() => preset('i')}>P + I</button>
          <button onClick={() => preset('ff')}>Feedforward only</button>
          <button onClick={() => preset('both')}>Feedforward + P</button>
        </div>
        <Slider label="Target speed (rot/s)" value={target} set={setTarget} min={10} max={90} step={1} />
        <Slider label="kS (volts to beat friction)" value={kS} set={setKS} min={0} max={0.6} step={0.01} />
        <Slider label="kV (volts per rot/s)" value={kV} set={setKV} min={0} max={0.2} step={0.002} hint="The real motor needs 0.12" />
        <Slider label="kP (volts per rot/s of error)" value={kP} set={setKP} min={0} max={1.5} step={0.01} />
        <Slider label="kI" value={kI} set={setKI} min={0} max={3} step={0.05} />
        <label className="lab__chk"><input type="checkbox" checked={shot} onChange={(e) => setShot(e.target.checked)} /> Fire a game piece at 2 s</label>
        <dl className="lab__stats">
          <div><dt>Error just before the shot</dt><dd>{err.toFixed(1)} rot/s</dd></div>
          <div><dt>Time to 90%</dt><dd>{t90 === null ? 'never' : `${t90.toFixed(2)} s`}</dd></div>
        </dl>
      </div>
    </div>
  );
}
