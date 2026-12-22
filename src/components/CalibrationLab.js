import React, {useMemo, useState} from 'react';
import {boardPaths, cellsOf, inFrame, lens, wallPaths} from './vision/board';
import {Board, COVER, Heat} from './vision/scenes';

// Practice capturing a calibration set. It judges coverage and variety only. It does not calculate a calibration.
const W = 640, H = 400;
const cam = lens({cx: 320, cy: 200, f: 422});
const WALL = wallPaths(cam);
const START = {x: 0, y: 0, z: 14, rx: 0, ry: 0, rz: 0};
const corners = (p) => boardPaths(p, cam).corners.filter((c) => inFrame(c, W, H));
const tilt = (p) => Math.hypot(p.rx, p.ry);
const GOOD = [...COVER, ...COVER.map((p) => ({...p, rx: -p.rx, ry: p.ry * 0.7}))].filter((p) => corners(p).length >= 6);
const FLAT = Array.from({length: 54}, (_, i) => ({...START, x: Math.sin(i) * 0.6, y: Math.cos(i * 2) * 0.4}));

export default function CalibrationLab() {
  const [pose, setPose] = useState(START);
  const [shots, setShots] = useState([]);
  const [msg, setMsg] = useState('Drag the board around the picture, tilt it, then take a snapshot.');
  const set = (k) => (e) => setPose({...pose, [k]: parseFloat(e.target.value)});
  const move = (e) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
    setPose((p) => ({...p, x: ((px - 320) / 422) * p.z, y: ((py - 200) / 422) * p.z}));
  };
  const n = corners(pose).length;
  const snap = () => {
    if (n < 6) {setMsg('Too few corners in view. Bring the board further into the picture.'); return;}
    setShots([...shots, pose]);
    setMsg(tilt(pose) < 8 ? 'Saved, but the board was head-on. Tilt the next one.' : `Saved with ${n} corners. Now try a different place or tilt.`);
  };
  const load = (list, m) => {setShots(list); setPose(list[list.length - 1]); setMsg(m);};
  const counts = useMemo(() => {const m = {}; shots.forEach((p) => cellsOf(corners(p), W, H).forEach((c) => {m[c] = (m[c] || 0) + 1;})); return m;}, [shots]);
  const cover = Object.keys(counts).length / 40, tilted = shots.length ? shots.filter((p) => tilt(p) >= 15).length / shots.length : 0;
  const near = shots.some((p) => p.z <= 12), far = shots.some((p) => p.z >= 19);
  const checks = [
    [shots.length >= 50, `Shots: ${shots.length} of 50`],
    [cover >= 0.9, `Image covered: ${Math.round(cover * 100)}% (aim for 90%)`],
    [tilted >= 0.5, `Clearly tilted shots: ${Math.round(tilted * 100)}% (aim for half)`],
    [near && far, `Near and far shots: ${near && far ? 'both' : near ? 'no far ones yet' : far ? 'no near ones yet' : 'neither yet'}`],
  ];
  const all = checks.every(([ok]) => ok);
  const sl = (k, label, min, max, unit) => (
    <label className="lab__sl"><span className="lab__sl-top"><span>{label}</span><output>{Math.round(pose[k] * 10) / 10}{unit}</output></span><input type="range" min={min} max={max} step="0.5" value={pose[k]} onChange={set(k)} /></label>
  );
  return (
    <div className="lab">
      <div className="lab__plot cal__view">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Simulated camera view with a ChArUco board" onPointerDown={move} onPointerMove={move}>
          <rect width={W} height={H} fill="#b2bcc4" /><path d={WALL} fill="none" stroke="#98a3ac" strokeWidth="2.5" />
          <Board pose={pose} project={cam} w={W} h={H} />
        </svg>
      </div>
      <div className="cal__side">
        <svg viewBox="0 0 320 200" role="img" aria-label={`Coverage map: ${Math.round(cover * 100)} percent`}><rect width="320" height="200" rx="6" fill="#0d1734" /><Heat counts={counts} x={4} y={4} w={312} h={192} /></svg>
        <ul className="cal__checks">{checks.map(([ok, s]) => <li key={s} className={ok ? 'is-ok' : ''}><span aria-hidden="true">{ok ? '✓' : '○'}</span> {s}</li>)}</ul>
      </div>
      <p className="cal__msg" role="status">{all ? 'This is a set worth calibrating with. Same habits, real camera.' : msg}</p>
      <div className="lab__ctl">
        <div className="lab__presets">
          <button className="cal__snap" onClick={snap}>Take snapshot</button>
          <button onClick={() => load(GOOD, 'A good set: every region, every tilt, near and far.')}>Show a good set</button>
          <button onClick={() => load(FLAT, 'A bad set: 54 shots, one place, no tilt. In our simulated test, the focal length came out 15% wrong.')}>Show a bad set</button>
          <button onClick={() => {setShots([]); setPose(START); setMsg('Cleared. Start with the corners.');}}>Clear</button>
        </div>
        {sl('ry', 'Tilt left / right', -45, 45, '°')}{sl('rx', 'Tilt up / down', -45, 45, '°')}
        {sl('z', 'Distance (squares)', 9, 26, '')}{sl('x', 'Move left / right', -14, 14, '')}{sl('y', 'Move up / down', -9, 9, '')}
      </div>
    </div>
  );
}
