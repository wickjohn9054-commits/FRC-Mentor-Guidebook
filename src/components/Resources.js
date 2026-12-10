import React, {useMemo, useState} from 'react';
import R, {TOPICS, KINDS, LEVELS} from '@site/src/data/resources';
import Video from './Video';
import Embed from './Embed';

const byId = Object.fromEntries(R.map((r) => [r.id, r]));
export const isVideo = (r) => r.yt || r.pl || r.vimeo;

export function ResourceCard({r, play = true}) {
  if (!r) return null;
  return (
    <article className={`res ${r.dead ? 'res--dead' : ''}`}>
      <div className="res__meta">
        <span className={`chip chip--${r.kind}`}>{KINDS[r.kind]}</span>
        <span className={`chip chip--lvl-${r.level}`}>{LEVELS[r.level]}</span>
        {r.internal && <span className="chip chip--internal">Internal</span>}
        {r.dead && <span className="chip chip--dead">Link may be dead</span>}
      </div>
      <h4 className="res__title"><a href={r.url} target="_blank" rel="noopener noreferrer">{r.title} ↗</a></h4>
      <div className="res__by">{r.by}</div>
      <p className="res__note">{r.note}</p>
      {play && isVideo(r) && <Video yt={r.yt} pl={r.pl} vimeo={r.vimeo} title={r.title} compact />}
      {play && r.embed && <Embed src={r.embed} href={r.url} title={r.title} />}
    </article>
  );
}

// Inline list for a page: <Resources ids={['a','b']} /> or <Resources block="F" /> or <Resources topic="vision" />
export function Resources({ids, block, topic, kind, exclude = []}) {
  let list = ids ? ids.map((i) => byId[i]).filter(Boolean) : R.filter((r) =>
    (!block || (r.blocks || []).includes(block)) && (!topic || r.topics.includes(topic)) && (!kind || r.kind === kind));
  list = list.filter((r) => !exclude.includes(r.id));
  const order = {start: 0, core: 1, advanced: 2};
  if (!ids) list = [...list].sort((a, b) => order[a.level] - order[b.level]);
  return <div className="res-grid">{list.map((r) => <ResourceCard key={r.id} r={r} />)}</div>;
}

export function R1({id}) {
  const r = byId[id];
  return r ? <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a> : <code>{id}?</code>;
}

// The full filterable library
export function ResourceLibrary() {
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('');
  const [kind, setKind] = useState('');
  const [level, setLevel] = useState('');
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return R.filter((r) => (!topic || r.topics.includes(topic)) && (!kind || r.kind === kind) && (!level || r.level === level) &&
      (!s || `${r.title} ${r.by} ${r.note} ${r.url}`.toLowerCase().includes(s)));
  }, [q, topic, kind, level]);
  const Chip = ({val, cur, set, label}) => (
    <button className={`fchip ${cur === val ? 'fchip--on' : ''}`} onClick={() => set(cur === val ? '' : val)} aria-pressed={cur === val}>{label}</button>
  );
  return (
    <div className="lib">
      <div className="lib__bar">
        <input className="lib__search" type="search" placeholder="Search 120 resources: try swerve, CANcoder, PhotonVision, git…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search resources" />
        <div className="lib__row"><span className="lib__lbl">Topic</span>{Object.entries(TOPICS).map(([k, v]) => <Chip key={k} val={k} cur={topic} set={setTopic} label={v} />)}</div>
        <div className="lib__row"><span className="lib__lbl">Type</span>{Object.entries(KINDS).map(([k, v]) => <Chip key={k} val={k} cur={kind} set={setKind} label={v} />)}</div>
        <div className="lib__row"><span className="lib__lbl">Level</span>{Object.entries(LEVELS).map(([k, v]) => <Chip key={k} val={k} cur={level} set={setLevel} label={v} />)}</div>
        <div className="lib__count">{list.length} of {R.length} shown{(q || topic || kind || level) && <button className="lib__clear" onClick={() => {setQ(''); setTopic(''); setKind(''); setLevel('');}}>Clear filters</button>}</div>
      </div>
      <div className="res-grid">{list.map((r) => <ResourceCard key={r.id} r={r} />)}</div>
      {!list.length && <p>Nothing matches. Clear a filter or try a shorter word.</p>}
    </div>
  );
}
