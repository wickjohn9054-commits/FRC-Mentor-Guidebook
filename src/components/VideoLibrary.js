import React, {useMemo, useState} from 'react';
import R, {LEARNFRC} from '@site/src/data/resources';
import Video from './Video';

const BLOCKS = {A: 'Orientation', B: 'Electrical', C: 'Toolchain & Java', D: 'Motors & sensors', E: 'Command-based', F: 'Control & swerve', G: 'Mechanisms', H: 'Autonomous', I: 'Vision', J: 'Logging & sim', M: 'Mentoring & team'};

export function LearnFRCGrid({block}) {
  const list = LEARNFRC.filter(([, , b]) => !block || b === block);
  return <div className="vid-grid">{list.map(([id, t]) => <Video key={id} yt={id} title={t} by="LearnFRC" compact />)}</div>;
}

export default function VideoLibrary() {
  const [b, setB] = useState('');
  const [src, setSrc] = useState('');
  const items = useMemo(() => {
    const fromSheet = R.filter((r) => r.yt || r.pl || r.vimeo).map((r) => ({key: r.id, yt: r.yt, pl: r.pl, vimeo: r.vimeo, title: r.title, by: r.by, note: r.note, blocks: r.blocks || [], src: r.topics.includes('systemcore') ? 'sc' : 'sheet'}));
    const lf = LEARNFRC.map(([id, t, blk]) => ({key: id, yt: id, title: t, by: 'LearnFRC', blocks: [blk], src: 'lf'}));
    return [...fromSheet, ...lf].filter((v) => (!b || v.blocks.includes(b)) && (!src || v.src === src));
  }, [b, src]);
  return (
    <div className="lib">
      <div className="lib__bar">
        <div className="lib__row"><span className="lib__lbl">Block</span>{Object.entries(BLOCKS).map(([k, v]) => <button key={k} className={`fchip ${b === k ? 'fchip--on' : ''}`} onClick={() => setB(b === k ? '' : k)} aria-pressed={b === k}>{k !== 'M' ? `${k} · ` : ''}{v}</button>)}</div>
        <div className="lib__row"><span className="lib__lbl">From</span>{[['sheet', 'Our resource sheet'], ['lf', 'LearnFRC explainers'], ['sc', 'SystemCore library']].map(([k, v]) => <button key={k} className={`fchip ${src === k ? 'fchip--on' : ''}`} onClick={() => setSrc(src === k ? '' : k)} aria-pressed={src === k}>{v}</button>)}</div>
        <div className="lib__count">{items.length} videos and playlists</div>
      </div>
      <div className="vid-grid">{items.map((v) => <Video key={v.key} {...v} compact />)}</div>
    </div>
  );
}
