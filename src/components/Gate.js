import React, {useEffect, useState} from 'react';

// Checkpoint gate. Ticks are saved in this browser only.
export default function Gate({id, title = 'Gate: can you do this unaided?', items}) {
  const key = `gate:${id}`;
  const [done, setDone] = useState({});
  useEffect(() => {try {setDone(JSON.parse(localStorage.getItem(key) || '{}'));} catch (e) {}}, [key]);
  const toggle = (i) => {
    const next = {...done, [i]: !done[i]};
    setDone(next);
    try {localStorage.setItem(key, JSON.stringify(next));} catch (e) {}
  };
  const n = items.filter((_, i) => done[i]).length;
  return (
    <section className="gate" aria-label={title}>
      <header className="gate__head"><strong>{title}</strong><span className="gate__count">{n} / {items.length}</span></header>
      <div className="gate__bar"><span style={{width: `${(100 * n) / items.length}%`}} /></div>
      <ul className="gate__list">
        {items.map((t, i) => (
          <li key={i}><label><input type="checkbox" checked={!!done[i]} onChange={() => toggle(i)} /> <span>{t}</span></label></li>
        ))}
      </ul>
      <footer className="gate__foot">{n === items.length ? 'Passed. Now teach this block to someone.' : 'Can\'t tick one honestly? Repeat the practice, not the reading.'}</footer>
    </section>
  );
}
