import React from 'react';
import Link from '@docusaurus/Link';
import Layout from '@theme/Layout';
import s from './index.module.css';

const BLOCKS = [
  ['A', 'Orientation', 'a-orientation'], ['B', 'Electrical craft', 'b-electrical'], ['C', 'Toolchain', 'c-toolchain'],
  ['D', 'Motors & current', 'd-motors-sensors'], ['E', 'Command-based', 'e-command-based'], ['F', 'Control & swerve', 'f-control-swerve'],
  ['G', 'Mechanisms', 'g-mechanisms'], ['H', 'Autonomous', 'h-autonomous'], ['I', 'Vision', 'i-vision'], ['J', 'Logging & sim', 'j-logging-sim'],
];

function Road() {
  // A winding road with ten stops; the finish is "teach it".
  const pts = [[50, 300], [145, 235], [245, 275], [340, 200], [440, 240], [530, 160], [625, 205], [715, 130], [805, 170], [890, 100]];
  const d = pts.map((p, i) => (i ? `S${p[0] - 50},${p[1] + (i % 2 ? -30 : 30)} ${p[0]},${p[1]}` : `M${p[0]},${p[1]}`)).join(' ');
  return (
    <svg className={s.road} viewBox="0 0 980 360" role="img" aria-label="The training road: ten blocks from orientation to logging and simulation, each ending in a gate">
      <path d={d + " L948,98"} fill="none" stroke="#0e1d45" strokeWidth="34" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#11b7d6" strokeWidth="4" strokeDasharray="14 12" strokeLinecap="round" />
      {pts.map(([x, y], i) => (
        <Link key={i} to={`/guide/path/${BLOCKS[i][2]}`} aria-label={`Block ${BLOCKS[i][0]}: ${BLOCKS[i][1]}`}>
          <g className={s.pin}>
            <path d={`M${x},${y - 6} c-16,-20 -16,-42 0,-42 s16,22 0,42z`} fill="#fad117" stroke="#0e1d45" strokeWidth="2" />
            <text x={x} y={y - 27} textAnchor="middle" className={s.pinT}>{BLOCKS[i][0]}</text>
            <rect x={x - BLOCKS[i][1].length * 3.6 - 8} y={y + 22} width={BLOCKS[i][1].length * 7.2 + 16} height={22} rx={11} fill="#0e1d45" opacity=".85" />
            <text x={x} y={y + 37} textAnchor="middle" className={s.pinL}>{BLOCKS[i][1]}</text>
          </g>
        </Link>
      ))}
      <g transform="translate(948 98)"><rect x="-6" y="-58" width="4" height="56" fill="#fff" /><path d="M-2 -58h34l-8 10 8 10h-34z" fill="#fad117" /></g>
      <text x="40" y="44" className={s.roadNote}>Every block: read → build → pass the gate → teach it</text>
    </svg>
  );
}

const PARTS = [
  {to: '/guide/mentoring/role', t: 'Being a mentor', d: 'What the role is, what it takes, how to teach so students think, how to run a session, and what to do in each part of the season.'},
  {to: '/guide/path/overview', t: 'The training path', d: 'Ten blocks, about 120 hours, from rulebook to logs. Each has hardware and simulation practice and an honest gate.'},
  {to: '/guide/systemcore/overview', t: 'SystemCore 2027', d: 'The new controller: ports, wiring traps, first boot, the VH-109 radio, OpModes and Commands v3.'},
  {to: '/wiring-sim', t: 'Wiring simulator', d: 'Wire a robot in 3D, from the battery to swerve and vision. Swap fuses, measure, burn things safely, and replay what went wrong.'},
  {to: '/ascope-sim', t: 'AdvantageScope walkthrough', d: 'Learn to read robot logs click by click, in the real program: graphs, the 3D field, swerve, live data, our own robot model, XR and a fault hunt.'},
  {to: '/guide/library/resources', t: 'Resources & videos', d: '120 links from our resource sheet, sorted and searchable, with every video playable on the page.'},
];

export default function Home() {
  return (
    <Layout title="FRC mentor training guidebook" description="How to teach, how to mentor, and the full electronics and programming path for FRC mentors.">
      <header className={s.hero}>
        <div className={s.heroText}>
          <h1>Zero to Mentor</h1>
          <p>The FRC mentor guidebook for our electronics and programming team. It covers how to teach, how to mentor, and everything you need to master first. It starts from zero and ends with you running sessions.</p>
          <div className={s.cta}>
            <Link className="button button--primary button--lg" to="/guide/start-here">Start here</Link>
            <Link className="button button--secondary button--lg" to="/guide/library/videos">Watch the videos</Link>
          </div>
        </div>
        <Road />
      </header>
      <main className={s.parts}>
        {PARTS.map((p) => (
          <Link key={p.to} to={p.to} className={s.part}>
            <h2>{p.t}</h2>
            <p>{p.d}</p>
          </Link>
        ))}
      </main>
    </Layout>
  );
}
