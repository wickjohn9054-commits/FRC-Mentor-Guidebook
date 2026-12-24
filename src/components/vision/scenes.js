import React from 'react';
import {boardPaths, cellsOf, inFrame, lens, wallPaths} from './board';

// Every scene is a pure function of t (0 to 1), drawn on a 640 x 360 stage. That makes each one loop like a GIF.
export const W = 640, H = 360;
const C = {bg: '#0d1734', panel: '#1a2a58', deep: '#0a1230', text: '#ffffff', mute: '#b4c1e2', cyan: '#2cc4e2', yellow: '#fad117', ok: '#3dc97a', bad: '#ff7a6e', wall: '#b2bcc4', wallLine: '#98a3ac'};
const clamp = (x) => Math.min(1, Math.max(0, x));
/** Eased progress of t between a and b. */
const seg = (t, a, b) => {const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x);};
const mix = (a, b, x) => a + (b - a) * x;

const T = ({x, y, s = 18, w = 600, fill = C.text, a = 'start', mono, children}) => (
  <text x={x} y={y} fontSize={s} fontWeight={w} fill={fill} textAnchor={a} dominantBaseline="central" className={mono ? 'wt-mono' : 'wt-text'}>{children}</text>
);
const Tick = ({x, y, ok = true, r = 13}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill={ok ? C.ok : C.bad} />
    <path d={ok ? 'M-6 0l4 5 8-9' : 'M-5-5l10 10M5-5l-10 10'} fill="none" stroke={C.deep} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);
const Cursor = ({x, y, press}) => (
  <g transform={`translate(${x} ${y})`} className="wt-pass">
    {press > 0 && press < 1 && <circle r={8 + press * 22} fill="none" stroke={C.yellow} strokeWidth="3" opacity={1 - press} />}
    <path d="M0 0v22l6-5 4 9 5-2-4-9h8z" fill="#fff" stroke="#0a1230" strokeWidth="1.5" strokeLinejoin="round" />
  </g>
);
/** The control the reader clicks to move on. */
const Hot = ({x, y, w, h, onHit, label, r = 10}) => (
  <g onClick={onHit} className="wt-hot">
    <title>{label}</title>
    <rect x={x - 4} y={y - 4} width={w + 8} height={h + 8} rx={r + 4} className="wt-hot__ring" />
  </g>
);

// ── A simplified settings window: the cursor fills each row, then presses the button ──
export function UiScene({t, onHit, title, tabs, tab, rows, button, done}) {
  const x0 = 176, n = rows.length, gap = Math.min(52, 208 / n), y0 = 84;
  const slot = 0.62 / n;
  const at = rows.map((_, i) => 0.06 + i * slot);
  const pressAt = 0.76;
  const pts = [[0, 420, 330], ...rows.map((_, i) => [at[i] + slot * 0.45, 560, y0 + i * gap + 6]), [pressAt - 0.03, 500, 322], [1, 500, 322]];
  let k = 0;
  while (k < pts.length - 2 && t >= pts[k + 1][0]) k++;
  const e = seg(t, pts[k][0], pts[k + 1][0]);
  const cx = mix(pts[k][1], pts[k + 1][1], e), cy = mix(pts[k][2], pts[k + 1][2], e);
  const pressed = t > pressAt;
  return (
    <g>
      <rect x="10" y="10" width="620" height="340" rx="14" fill={C.panel} />
      <path d="M10 48V24a14 14 0 0 1 14-14h592a14 14 0 0 1 14 14v24z" fill={C.deep} />
      {[0, 1, 2].map((i) => <circle key={i} cx={30 + i * 18} cy="29" r="5" fill={C.panel} />)}
      <T x={90} y={29} s={17} mono fill={C.mute}>{title}</T>
      {tabs.map((name, i) => (
        <g key={name}>
          {name === tab && <rect x="18" y={62 + i * 42} width="142" height="34" rx="8" fill={C.cyan} />}
          <T x={30} y={79 + i * 42} s={17} fill={name === tab ? C.deep : C.mute}>{name}</T>
        </g>
      ))}
      <line x1="168" x2="168" y1="56" y2="342" stroke={C.deep} strokeWidth="2" />
      {rows.map(([label, value], i) => {
        const on = t > at[i] + slot * 0.5, y = y0 + i * gap, w = Math.max(96, String(value).length * 10.4 + 24);
        return (
          <g key={label}>
            <T x={x0 + 8} y={y} s={18} fill={on ? C.text : C.mute}>{label}</T>
            <rect x={616 - w} y={y - 17} width={w} height="34" rx="8" fill={C.deep} stroke={on ? C.ok : '#44578f'} strokeWidth="2" />
            {on && <T x={604} y={y} s={17} a="end" mono>{value}</T>}
          </g>
        );
      })}
      <rect x="290" y="293" width="226" height="42" rx="10" fill={pressed ? C.ok : C.yellow} />
      <T x={403} y={314} s={18} w={700} a="middle" fill={C.deep}>{pressed ? done : button}</T>
      <Hot x={290} y={293} w={226} h={42} onHit={onHit} label="Click to do this step" />
      <Cursor x={cx} y={cy} press={clamp((t - pressAt) / 0.08)} />
    </g>
  );
}

// ── Wiring diagram with flowing power (yellow) and data (cyan) ──
export function WireScene({t, onHit, nodes, links, dip}) {
  const by = Object.fromEntries(nodes.map((n) => [n.id, n]));
  return (
    <g>
      {links.map(([a, b, kind, label], i) => {
        const A = by[a], B = by[b], shown = seg(t, 0.05 + i * 0.13, 0.16 + i * 0.13);
        const x = mix(A.x, B.x, shown), y = mix(A.y, B.y, shown), col = kind === 'power' ? C.yellow : C.cyan;
        const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, q = (t * 6 + i * 0.3) % 1;
        const flat = Math.abs(B.x - A.x) > Math.abs(B.y - A.y);
        return (
          <g key={i}>
            <line x1={A.x} y1={A.y} x2={x} y2={y} stroke={col} strokeWidth="6" strokeLinecap="round" />
            {shown === 1 && <circle cx={mix(A.x, B.x, q)} cy={mix(A.y, B.y, q)} r="6" fill="#fff" />}
            {shown === 1 && label && <T x={flat ? mx : mx + 14} y={flat ? my - 20 : my} s={17} fill={col} a={flat ? 'middle' : 'start'}>{label}</T>}
          </g>
        );
      })}
      {nodes.map((n) => (
        <g key={n.id}>
          <rect x={n.x - 68} y={n.y - 32} width="136" height="64" rx="12" fill={n.main ? C.cyan : C.panel} stroke={n.main ? C.cyan : '#44578f'} strokeWidth="2" />
          <T x={n.x} y={n.sub ? n.y - 10 : n.y} s={18} w={700} a="middle" fill={n.main ? C.deep : C.text}>{n.name}</T>
          {n.sub && <T x={n.x} y={n.y + 13} s={15} a="middle" fill={n.main ? C.deep : C.mute}>{n.sub}</T>}
          {n.main && <Hot x={n.x - 68} y={n.y - 32} w={136} h={64} onHit={onHit} label="Click to do this step" />}
        </g>
      ))}
      {dip && [0, 1].map((i) => {
        const off = seg(t, 0.62 + i * 0.1, 0.7 + i * 0.1), x = dip.x + i * 44;
        return (
          <g key={i}>
            <rect x={x} y={dip.y} width="32" height="54" rx="6" fill={C.deep} stroke={off === 1 ? C.ok : C.bad} strokeWidth="3" />
            <rect x={x + 6} y={dip.y + 6 + off * 22} width="20" height="20" rx="4" fill={off === 1 ? C.ok : C.bad} />
            <T x={x + 16} y={dip.y + 70} s={16} a="middle" fill={C.mute}>{i + 1}</T>
          </g>
        );
      })}
      {dip && <T x={dip.x} y={dip.y - 24} s={19} w={700} fill={t > 0.8 ? C.ok : C.bad}>{t > 0.8 ? 'PoE switches OFF' : 'PoE switches ON'}</T>}
    </g>
  );
}

// ── Pieces of the camera view ──
const VIEW = {cx: 320, cy: 180, f: 400};
const bent = lens(VIEW), straight = lens({...VIEW, k1: 0});
const WALL = wallPaths(bent), FLATWALL = wallPaths(straight);
const Wall = ({d = WALL}) => <g><rect width={W} height={H} fill={C.wall} /><path d={d} fill="none" stroke={C.wallLine} strokeWidth="2.5" /></g>;
export const Board = ({pose, project = bent, dots = true, w = W, h = H, blur = 0}) => {
  const p = boardPaths(pose, project);
  return (
    <g>
      <g style={blur ? {filter: `blur(${blur}px)`} : undefined}>
        <path d={p.paper} fill="#fff" /><path d={p.black} fill="#0b0d12" /><path d={p.white} fill="#fff" />
      </g>
      {dots && p.corners.filter((c) => inFrame(c, w, h)).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="4" fill="#4be04b" stroke="#0d3d12" />)}
    </g>
  );
};
const Tag = ({x, y, s, blur = 0}) => (
  <g style={blur ? {filter: `blur(${blur}px)`} : undefined} transform={`translate(${x - s / 2} ${y - s / 2}) scale(${s / 10})`}>
    <rect width="10" height="10" fill="#fff" /><rect x="1" y="1" width="8" height="8" fill="#0b0d12" />
    <path d="M2 2h2v1h1v1h2v-2h1v3h-2v1h1v2h-2v-1h-1v1h-2v-2h1v-2h-1z" fill="#fff" />
  </g>
);
const Banner = ({children, tone = C.text, y = 332}) => (
  <g><rect x="0" y={y - 26} width={W} height={H - y + 26} fill={C.deep} opacity=".92" /><T x={320} y={y + 1} s={20} w={700} a="middle" fill={tone}>{children}</T></g>
);
const FullHot = ({onHit}) => <rect width={W} height={H} fill="transparent" onClick={onHit} className="wt-hot"><title>Click to do this step</title></rect>;

// ── Exposure tuning ──
export function TuneScene({t, onHit}) {
  const e = t < 0.45 ? seg(t, 0.08, 0.4) : 1 + 0.35 * seg(t, 0.5, 0.62) - 0.35 * seg(t, 0.74, 0.84); // slides past the sweet spot, then back
  const x = 200 + 90 * Math.sin(t * Math.PI * 8);
  const over = e > 1.12, good = e > 0.9 && !over;
  const dim = clamp(0.1 + e * 0.45);
  return (
    <g>
      <rect x="14" y="14" width="400" height="286" rx="10" fill="#c5ccd6" />
      <Tag x={x} y={157} s={120} blur={Math.max(0, (1 - e) * 7)} />
      <rect x="14" y="14" width="400" height="286" rx="10" fill="#050812" opacity={dim} />
      {!over && e > 0.55 && <rect x={x - 66} y={91} width="132" height="132" fill="none" stroke={C.ok} strokeWidth="5" />}
      <T x={436} y={42} s={18} fill={C.mute}>Exposure</T>
      <rect x="436" y="66" width="184" height="10" rx="5" fill={C.panel} />
      <circle cx={436 + 184 * (1 - e * 0.68)} cy="71" r="14" fill={C.yellow} />
      <T x={436} y={122} s={18} fill={C.mute}>Motion blur</T>
      <T x={436} y={148} s={22} w={700} fill={e > 0.75 ? C.ok : C.bad}>{e > 0.75 ? 'low' : 'high'}</T>
      <T x={436} y={194} s={18} fill={C.mute}>Tag tracking</T>
      <T x={436} y={220} s={22} w={700} fill={good ? C.ok : C.bad}>{over ? 'lost: too dark' : e > 0.55 ? (good ? 'steady' : 'patchy') : 'smeared'}</T>
      <Banner tone={good ? C.ok : C.text}>{good ? 'Stop here: just before tracking drops' : over ? 'Too far. Go back up a little' : 'Lower the exposure while the tag moves'}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── Focus ──
export function FocusScene({t, onHit}) {
  const p = t < 0.5 ? seg(t, 0.05, 0.45) * 1.25 : 1.25 - 0.25 * seg(t, 0.52, 0.72); // turns past the peak, then back
  const off = Math.abs(1 - p), locked = t > 0.78;
  return (
    <g>
      <svg x="14" y="14" width="400" height="286" viewBox="120 40 400 286"><Wall /><Board pose={{z: 15, rx: 12, ry: -18}} dots={false} blur={off * 7} /></svg>
      <g transform={`translate(526 92) rotate(${p * 200})`}>
        <circle r="54" fill={C.panel} stroke={C.mute} strokeWidth="3" /><circle r="30" fill={C.deep} stroke={C.cyan} strokeWidth="5" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} y1="-53" y2="-42" stroke={C.mute} strokeWidth="4" transform={`rotate(${a})`} />)}
        <circle cy="-40" r="4" fill={C.yellow} />
      </g>
      <T x={526} y={172} s={17} a="middle" fill={C.mute}>turn the lens</T>
      <T x={436} y={212} s={17} fill={C.mute}>Sharpness</T>
      <rect x="436" y="230" width="184" height="20" rx="6" fill={C.panel} /><rect x="436" y="230" width={184 * (1 - off * 0.85)} height="20" rx="6" fill={off < 0.06 ? C.ok : C.yellow} />
      {locked && <T x={436} y={278} s={18} w={700} fill={C.ok}>Lens locked</T>}
      <Banner tone={locked ? C.ok : C.text}>{locked ? 'Sharpest point. Lock it, then calibrate' : p > 1.02 && t < 0.52 ? 'Past the peak. Turn back' : 'Turn until the image is sharpest'}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── Why lenses need calibrating ──
export function BendScene({t, onHit}) {
  const x = W * (seg(t, 0.3, 0.55) - seg(t, 0.92, 1));
  const pose = {x: -5, y: 0.5, z: 15, rx: 6, ry: -22, rz: 4};
  return (
    <g>
      <Wall /><Board pose={pose} dots={false} />
      <clipPath id="wt-wipe"><rect width={x} height={H} /></clipPath>
      <g clipPath="url(#wt-wipe)"><Wall d={FLATWALL} /><Board pose={pose} project={straight} dots={false} /></g>
      {x > 2 && x < W - 2 && <line x1={x} x2={x} y2={H} stroke={C.yellow} strokeWidth="4" />}
      <Banner tone={x > 320 ? C.ok : C.text}>{x > 320 ? 'After calibration: straight again' : 'Raw image: straight lines look bent'}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── What a ChArUco board is ──
export function AnatomyScene({t, onHit}) {
  const flat = ([x, y]) => [250 + x * 32, 152 + y * 32];
  const phase = t < 0.3 ? 0 : t < 0.6 ? 1 : 2;
  const p = boardPaths({z: 1}, flat);
  const cover = seg(t, 0.62, 0.72);
  return (
    <g>
      <path d={p.paper} fill="#fff" /><path d={p.black} fill="#0b0d12" /><path d={p.white} fill="#fff" />
      {phase === 0 && p.corners.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill={C.ok} stroke={C.deep} strokeWidth="2" opacity={clamp((t - 0.03 - i * 0.003) * 20)} />)}
      {phase === 1 && [0, 9, 18, 27].map((id, k) => {
        const r = Math.floor(id / 4), c = (id % 4) * 2 + (r % 2 ? 0 : 1);
        return <g key={id} opacity={clamp((t - 0.32 - k * 0.04) * 20)}><rect x={122 + c * 32} y={24 + r * 32} width="32" height="32" fill="none" stroke={C.yellow} strokeWidth="5" /><rect x={122 + c * 32 + 34} y={24 + r * 32 + 2} width="46" height="28" rx="6" fill={C.yellow} /><T x={122 + c * 32 + 57} y={24 + r * 32 + 17} s={17} w={700} a="middle" fill={C.deep}>#{id}</T></g>;
      })}
      {phase === 2 && <g>
        {p.corners.filter(([x]) => x < 250).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill={C.ok} stroke={C.deep} strokeWidth="2" />)}
        <rect x={mix(420, 252, cover)} y="0" width="200" height="306" fill={C.panel} /><T x={mix(520, 352, cover)} y={150} s={18} a="middle" fill={C.mute}>hidden</T>
      </g>}
      {[['Chess corners', 'give exact points'], ['ArUco markers', 'give each one an ID'], ['So half a board', 'still works']].map(([a, b], i) => (
        <g key={a} opacity={phase === i ? 1 : 0.35}><T x={458} y={56 + i * 88} s={20} w={700} fill={phase === i ? C.yellow : C.text}>{a}</T><T x={458} y={82 + i * 88} s={17} fill={C.mute}>{b}</T></g>
      ))}
      <Banner>ChArUco = Chessboard + ArUco markers</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── Print, measure, flatten ──
export function PrintScene({t, onHit}) {
  const k = t < 0.34 ? 0 : t < 0.68 ? 1 : 2, u = seg(t, 0.38, 0.5), bow = 50 * (1 - seg(t, 0.74, 0.86));
  const p = boardPaths({z: 1}, ([x, y]) => [150 + x * 30, 150 + y * 30]);
  const curve = `M330 ${232}Q470 ${232 - 2 * bow} 610 232`;
  return (
    <g>
      <path d={p.paper} fill="#fff" /><path d={p.black} fill="#0b0d12" /><path d={p.white} fill="#fff" />
      {k === 0 && <g>
        {[['100% scale', true], ['Fit to page', false]].map(([s, ok], i) => <g key={s}><rect x="330" y={80 + i * 84} width="280" height="62" rx="12" fill={C.panel} stroke={ok ? C.ok : C.bad} strokeWidth="3" /><Tick x={364} y={111 + i * 84} ok={ok} /><T x={392} y={112 + i * 84} s={22}>{s}</T></g>)}
      </g>}
      {k === 1 && <g>
        <path d={`M90 62v-10h${30 * u}v10`} fill="none" stroke={C.yellow} strokeWidth="5" />
        <path d={`M93.75 88v10h${22.5 * u}v-10`} fill="none" stroke={C.cyan} strokeWidth="5" />
        <rect x="350" y="70" width="110" height="110" fill="#fff" /><rect x="363.75" y="83.75" width="82.5" height="82.5" fill="#0b0d12" /><path d="M391 97h28v14h-14v28h-14zM419 125h14v28h-14z" fill="#fff" />
        <path d="M350 60h110M350 52v16M460 52v16" stroke={C.yellow} strokeWidth="4" fill="none" /><T x={478} y={60} s={20} w={700} fill={C.yellow}>square</T>
        <path d="M363.75 194h82.5M363.75 186v16M446.25 186v16" stroke={C.cyan} strokeWidth="4" fill="none" /><T x={478} y={194} s={20} w={700} fill={C.cyan}>marker</T>
        <T x={350} y={246} s={18} fill={C.mute}>Type in what you measure</T>
      </g>}
      {k === 2 && <g>
        <rect x="322" y="238" width="296" height="18" rx="3" fill="#7787b5" /><path d={curve} fill="none" stroke="#fff" strokeWidth="8" />
        <T x={470} y={130} s={26} w={700} a="middle" fill={bow > 4 ? C.bad : C.ok}>{bow > 4 ? 'bowed' : 'flat'}</T><T x={470} y={280} s={17} a="middle" fill={C.mute}>seen from the side</T>
      </g>}
      <Banner>{['Print at 100% scale', 'Measure square and marker with calipers', 'Glue or clip it to something rigid'][k]}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── Capturing: coverage, tilt, stillness ──
const CW = 440, CH = 275;
const capLens = lens({cx: 220, cy: 137, f: 290});
const CAPWALL = wallPaths(capLens);
const COVER = [];
[[11, 30], [16, 34], [22, 32]].forEach(([z, a], k) => [-1, 0, 1].forEach((gy, r) => [-1, 0, 1].forEach((gx0) => {
  const gx = r % 2 ? -gx0 : gx0;
  COVER.push({x: gx * z * (z < 12 ? 0.62 : 0.52), y: gy * z * (z < 12 ? 0.4 : 0.3), z, rx: a * ((gx + gy + k) % 2 ? 1 : -1) * 0.8, ry: -a * (gx || 1) * 0.8, rz: gx * gy * 14});
})));
const TILTS = [{z: 14, rx: 0, ry: 0}, {z: 14, rx: 0, ry: 40}, {z: 14, rx: 0, ry: -40}, {z: 14, rx: 38, ry: 0}, {z: 14, rx: -38, ry: 0}, {z: 14, rx: 28, ry: 28, rz: 12}];
export {COVER};
const lerpPose = (a, b, e) => Object.fromEntries(['x', 'y', 'z', 'rx', 'ry', 'rz'].map((k) => [k, mix(a[k] || 0, b[k] || 0, e)]));
export function Heat({counts, x, y, w, h, nx = 8, ny = 5}) {
  return <g>{Array.from({length: nx * ny}, (_, i) => <rect key={i} x={x + (i % nx) * (w / nx) + 1} y={y + Math.floor(i / nx) * (h / ny) + 1} width={w / nx - 2} height={h / ny - 2} rx="2" fill={counts[i] ? C.ok : C.panel} opacity={counts[i] ? 0.4 + 0.2 * Math.min(3, counts[i]) : 1} />)}</g>;
}
const countCells = (poses) => {const m = {}; poses.forEach((p) => cellsOf(boardPaths(p, capLens).corners, CW, CH).forEach((c) => {m[c] = (m[c] || 0) + 1;})); return m;};
const COVER_COUNTS = COVER.map((_, i) => countCells(COVER.slice(0, i + 1)));
export function CaptureScene({t, onHit, mode}) {
  const list = mode === 'tilt' ? TILTS : COVER, f = Math.min(list.length - 0.001, t * list.length * 1.04), i = Math.floor(f), u = f - i;
  const pose = lerpPose(list[Math.max(0, i - 1)], list[i], seg(u, 0, 0.55)), snapped = u > 0.7, n = snapped ? i + 1 : i;
  const head = mode === 'tilt' && i === 0;
  return (
    <g>
      <svg x="10" y="14" width={CW} height={CH} viewBox={`0 0 ${CW} ${CH}`}>
        <rect width={CW} height={CH} fill={C.wall} /><path d={CAPWALL} fill="none" stroke={C.wallLine} strokeWidth="2" />
        <Board pose={pose} project={capLens} w={CW} h={CH} />
        {snapped && u < 0.84 && <rect width={CW} height={CH} fill="#fff" opacity=".5" />}
      </svg>
      <rect x="10" y="14" width={CW} height={CH} fill="none" stroke={snapped ? (head ? C.bad : C.ok) : '#44578f'} strokeWidth="4" />
      {mode === 'tilt' ? <g>
        <T x={466} y={44} s={18} fill={C.mute}>Tilt</T><T x={466} y={84} s={42} w={800}>{Math.round(Math.hypot(pose.rx, pose.ry))}°</T>
        <T x={466} y={140} s={19} w={700} fill={head ? C.bad : C.ok}>{head ? 'head-on' : 'useful'}</T>
        <T x={466} y={196} s={17} fill={C.mute}>Aim for a mix,</T><T x={466} y={220} s={17} fill={C.mute}>up to about 45°</T>
      </g> : <g>
        <T x={466} y={36} s={18} fill={C.mute}>Shots</T><T x={466} y={72} s={42} w={800}>{n}</T>
        <T x={466} y={120} s={18} fill={C.mute}>Coverage</T><Heat counts={n ? COVER_COUNTS[n - 1] : {}} x={466} y={138} w={160} h={100} />
        <T x={466} y={262} s={17} fill={C.mute}>Fill every box</T>
      </g>}
      <Banner tone={head ? C.bad : C.text}>{mode === 'tilt' ? (head ? 'Avoid shots straight at the camera' : 'Tilt left, right, up and down') : i < 9 ? 'Close: let it run off the edges' : i < 18 ? 'Middle distance: every region again' : 'Far: every region once more'}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}
export function StillScene({t, onHit}) {
  const moving = t < 0.5, x = moving ? Math.sin(t * 40) * 2.5 : 0;
  return (
    <g>
      <svg x="10" y="14" width={CW} height={CH} viewBox={`0 0 ${CW} ${CH}`}>
        <rect width={CW} height={CH} fill={C.wall} /><path d={CAPWALL} fill="none" stroke={C.wallLine} strokeWidth="2" />
        <Board pose={{x, z: 14, rx: 14, ry: -24}} project={capLens} w={CW} h={CH} dots={t > 0.6} blur={moving ? 5 : 0} />
      </svg>
      <T x={466} y={44} s={18} fill={C.mute}>Corners</T><T x={466} y={84} s={42} w={800} fill={t > 0.6 ? C.ok : C.bad}>{t > 0.6 ? 49 : 0}</T>
      <T x={466} y={140} s={19} w={700} fill={moving ? C.bad : C.ok}>{moving ? 'moving' : 'held still'}</T>
      <Banner tone={moving ? C.bad : C.ok}>{moving ? 'Blurred: no corners, wasted shot' : 'Pause, wait for the dots, then shoot'}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── Reading the result ──
export function ResultScene({t, onHit}) {
  const rows = [['Mean error', 'under 1 px', '0.26', '0.28', true], ['Coverage', 'whole image', 'full', 'centre', false], ['Focal length', 'true: 880 px', '880', '1014', false]];
  return (
    <g>
      <T x={390} y={30} s={19} w={700} a="middle" fill={C.ok}>Good set</T><T x={546} y={30} s={19} w={700} a="middle" fill={C.bad}>All flat shots</T>
      {rows.map(([a, b, g, x, ok], i) => t > 0.06 + i * 0.2 && (
        <g key={a}><rect x="14" y={52 + i * 82} width="612" height="72" rx="12" fill={C.panel} /><T x={34} y={76 + i * 82} s={21} w={700}>{a}</T><T x={34} y={104 + i * 82} s={17} fill={C.mute}>{b}</T>
          <T x={390} y={88 + i * 82} s={26} w={800} a="middle" fill={C.ok}>{g}</T><T x={546} y={88 + i * 82} s={26} w={800} a="middle" fill={ok ? C.ok : C.bad}>{x}</T></g>
      ))}
      <Banner>{t > 0.6 ? 'A low error alone does not prove it is good' : 'Read more than one number'}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── Where the camera sits on the robot ──
export function MountScene({t, onHit}) {
  const a = seg(t, 0.08, 0.2), b = seg(t, 0.32, 0.44), c = seg(t, 0.56, 0.68);
  return (
    <g>
      <line x1="30" x2="610" y1="270" y2="270" stroke={C.mute} strokeWidth="3" />
      <rect x="130" y="196" width="280" height="50" rx="8" fill={C.panel} stroke="#44578f" strokeWidth="2" />
      {[170, 370].map((x) => <circle key={x} cx={x} cy="250" r="20" fill={C.deep} stroke={C.mute} strokeWidth="4" />)}
      <line x1="370" x2="370" y1="196" y2="104" stroke={C.mute} strokeWidth="8" />
      <path d="M382 96L620 -10V130z" fill={C.cyan} opacity={0.1 + 0.15 * c} transform="rotate(4 382 96)" />
      <rect x="352" y="80" width="40" height="28" rx="5" fill={C.yellow} transform="rotate(-20 372 94)" />
      <circle cx="270" cy="270" r="8" fill={C.bad} /><T x={270} y={292} s={16} a="middle" fill={C.mute}>robot centre, on the floor</T>
      {a > 0 && <g><path d={`M270 180h${102 * a}`} stroke={C.ok} strokeWidth="5" /><path d="M270 262V172" stroke={C.ok} strokeWidth="2" strokeDasharray="5 5" /><T x={262} y={166} s={19} w={700} fill={C.ok} a="end">1 forward</T></g>}
      {b > 0 && <g><path d={`M440 270v${-176 * b}`} stroke={C.yellow} strokeWidth="5" /><T x={454} y={206} s={19} w={700} fill={C.yellow}>2 up</T></g>}
      {c > 0 && <g><path d="M396 94h96" stroke="#fff" strokeWidth="2" strokeDasharray="5 5" /><path d={`M470 94A98 98 0 0 0 ${372 + 98 * Math.cos(0.35 * c)} ${94 - 98 * Math.sin(0.35 * c)}`} fill="none" stroke="#fff" strokeWidth="4" /><T x={506} y={76} s={19} w={700}>3 pitch</T></g>}
      <Banner>Measure from robot centre, in metres and degrees</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── Vision correcting odometry on the field ──
export function FieldScene({t, onHit}) {
  const u = seg(t, 0.03, 0.9), x = mix(80, 500, u), y = 200 - 90 * Math.sin(u * Math.PI * 0.8);
  const fix = seg(t, 0.55, 0.64), drift = Math.min(u, 0.62) * 80 * (1 - fix), sees = t > 0.5;
  const Bot = ({x: bx, y: by, ghost}) => <rect x={bx - 24} y={by - 24} width="48" height="48" rx="7" fill={ghost ? 'none' : C.yellow} stroke={ghost ? C.cyan : C.yellow} strokeWidth="4" strokeDasharray={ghost ? '7 5' : undefined} />;
  return (
    <g>
      <rect x="16" y="16" width="608" height="280" rx="8" fill={C.panel} stroke={C.mute} strokeWidth="3" />
      <line x1="320" x2="320" y1="16" y2="296" stroke="#44578f" strokeWidth="2" />
      {[80, 220].map((ty) => <g key={ty}>{sees && <line x1={x} y1={y} x2="608" y2={ty} stroke={C.ok} strokeWidth="3" strokeDasharray="8 6" />}<rect x="604" y={ty - 18} width="14" height="36" fill="#fff" /></g>)}
      <Bot x={x} y={y} /><Bot x={x} y={y + drift} ghost />
      <rect x="28" y="28" width="16" height="16" fill={C.yellow} rx="3" /><T x={54} y={37} s={16}>real robot</T><rect x="160" y="28" width="16" height="16" fill="none" stroke={C.cyan} strokeWidth="3" rx="3" /><T x={186} y={37} s={16}>where code thinks it is</T>
      <Banner tone={fix === 1 ? C.ok : C.text}>{sees ? 'Tags seen: vision pulls the pose back' : 'Wheels only: the estimate drifts'}</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}

// ── The tape measure test ──
export function TapeScene({t, onHit}) {
  const k = Math.min(2, Math.floor(t * 3)), d = [1, 2, 4][k], u = seg(t * 3 - k, 0.05, 0.45), len = [130, 260, 480][k], show = t * 3 - k > 0.55;
  return (
    <g>
      <line x1="20" x2="620" y1="230" y2="230" stroke={C.mute} strokeWidth="3" />
      <rect x={560 - len - 60} y="180" width="60" height="40" rx="6" fill={C.panel} stroke={C.cyan} strokeWidth="3" /><rect x={560 - len - 18} y="160" width="18" height="18" rx="3" fill={C.yellow} />
      <rect x="574" y="90" width="10" height="140" fill="#44578f" /><rect x="560" y="120" width="14" height="56" fill="#fff" />
      <rect x={560 - len * u} y="238" width={len * u} height="16" fill={C.yellow} /><T x={560 - len / 2} y={276} s={18} w={700} a="middle" fill={C.yellow}>tape: {d.toFixed(2)} m</T>
      <T x={26} y={42} s={18} fill={C.mute}>Camera says</T><T x={26} y={78} s={36} w={800} fill={C.ok}>{show ? `${[1.0, 2.01, 4.03][k].toFixed(2)} m` : '…'}</T>
      {show && <Tick x={176} y={78} />}
      <Banner>Check near, middle and far. They should agree</Banner>
      <FullHot onHit={onHit} />
    </g>
  );
}
