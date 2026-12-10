import React from 'react';

// "Ask, don't tell": questions a mentor asks instead of giving the answer.
export default function Ask({children, title = 'Ask, don\'t tell'}) {
  return (
    <aside className="ask">
      <div className="ask__title">{title}</div>
      <div className="ask__body">{children}</div>
    </aside>
  );
}

export function Analogy({children, title}) {
  return (
    <aside className="analogy">
      <div className="ask__title">Analogy{title ? `: ${title}` : ''}</div>
      <div className="ask__body">{children}</div>
    </aside>
  );
}

export function TeachBack({children}) {
  return (
    <aside className="teachback">
      <div className="ask__title">Teaching it to students</div>
      <div className="ask__body">{children}</div>
    </aside>
  );
}
