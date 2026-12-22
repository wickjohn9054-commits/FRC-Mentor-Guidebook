import React, {useEffect, useRef, useState} from 'react';
import {TRACKS} from '@site/src/data/visionSteps';
import useLoop from './vision/useLoop';
import * as S from './vision/scenes';

const SCENES = {ui: S.UiScene, wire: S.WireScene, tune: S.TuneScene, focus: S.FocusScene, bend: S.BendScene, anatomy: S.AnatomyScene, print: S.PrintScene, capture: S.CaptureScene, still: S.StillScene, result: S.ResultScene, mount: S.MountScene, field: S.FieldScene, tape: S.TapeScene};

// <Walkthrough /> : looping animated steps the reader clicks through. Tracks and text live in src/data/visionSteps.js.
export default function Walkthrough({start = 'limelight'}) {
  const [track, setTrack] = useState(start);
  const [at, setAt] = useState({});
  const [seen, setSeen] = useState({});
  const stage = useRef(null);
  const {steps} = TRACKS[track];
  const i = at[track] || 0, step = steps[i], key = `${track}-${i}`;
  const {t, playing, setPlaying, seek} = useLoop(step.secs, key, stage);
  const Scene = SCENES[step.scene];
  const go = (n) => {
    if (n < 0 || n >= steps.length) return;
    setSeen((s) => ({...s, [key]: true}));
    setAt((a) => ({...a, [track]: n}));
  };
  // Links such as #walkthrough-charuco open that track.
  useEffect(() => {
    const read = () => {const m = window.location.hash.match(/^#walkthrough-(\w+)/); if (m && TRACKS[m[1]]) {setTrack(m[1]); stage.current?.scrollIntoView({block: 'center'});}};
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const last = i === steps.length - 1;

  return (
    <section className="wt" aria-label="Vision walkthrough">
      <div className="wt__tracks" role="group" aria-label="Choose a walkthrough">
        {Object.entries(TRACKS).map(([k, v]) => <button key={k} aria-pressed={k === track} className={`wt__track ${k === track ? 'is-on' : ''}`} onClick={() => setTrack(k)}>{v.label}</button>)}
      </div>
      <ol className="wt__dots">
        {steps.map((s, n) => <li key={s.title}><button className={`wt__dot ${n === i ? 'is-on' : seen[`${track}-${n}`] ? 'is-seen' : ''}`} aria-current={n === i ? 'step' : undefined} aria-label={`Step ${n + 1}: ${s.title}`} title={s.title} onClick={() => go(n)}>{n + 1}</button></li>)}
      </ol>
      <div className="wt__stage" ref={stage}>
        <svg viewBox={`0 0 ${S.W} ${S.H}`} role="img" aria-label={`Animation: ${step.title}`}>
          <rect width={S.W} height={S.H} fill="#0d1734" />
          <Scene t={t} onHit={() => go(i + 1)} {...step.props} />
        </svg>
      </div>
      <div className="wt__bar">
        <button className="wt__play" onClick={() => setPlaying(!playing)} aria-label={playing ? 'Pause animation' : 'Play animation'}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d={playing ? 'M5 3h4v14H5zM11 3h4v14h-4z' : 'M5 3l12 7-12 7z'} fill="currentColor" /></svg>
        </button>
        <input type="range" min="0" max="1" step="0.005" value={t} onChange={(e) => seek(parseFloat(e.target.value))} aria-label="Scrub the animation" />
        <button className="wt__nav" onClick={() => go(i - 1)} disabled={i === 0}>Back</button>
        <button className="wt__nav wt__nav--next" onClick={() => go(i + 1)} disabled={last}>Next</button>
      </div>
      <div className="wt__text" aria-live="polite">
        <p className="wt__count">{TRACKS[track].label}, step {i + 1} of {steps.length}</p>
        <h3 className="wt__title">{step.title}</h3>
        <ul>{step.do.map((d) => <li key={d}>{d}</li>)}</ul>
        <p className="wt__watch"><strong>Watch out.</strong> {step.watch}</p>
        {step.link && <button className="wt__jump" onClick={() => {setTrack(step.link); setAt((a) => ({...a, [step.link]: 0}));}}>Open the ChArUco calibration steps</button>}
        {last && track !== 'charuco' && <p className="wt__done">That is the whole setup. Now take the quiz at the bottom of the page.</p>}
      </div>
    </section>
  );
}
