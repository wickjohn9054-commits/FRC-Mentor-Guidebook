import React, {useState} from 'react';

// <Quiz questions={[{q, options:[...], answer: index, why}]} />
export default function Quiz({title = 'Check yourself', questions}) {
  const [picked, setPicked] = useState({});
  const score = questions.filter((qq, i) => picked[i] === qq.answer).length;
  const answered = Object.keys(picked).length;
  return (
    <section className="quiz">
      <header className="quiz__head"><strong>{title}</strong>{answered > 0 && <span>{score} / {questions.length} correct</span>}</header>
      {questions.map((qq, i) => (
        <div className="quiz__q" key={i}>
          <p className="quiz__text">{i + 1}. {qq.q}</p>
          <div className="quiz__opts">
            {qq.options.map((o, j) => {
              const st = picked[i] === undefined ? '' : j === qq.answer ? 'ok' : picked[i] === j ? 'bad' : 'dim';
              return <button key={j} className={`quiz__opt quiz__opt--${st}`} disabled={picked[i] !== undefined} onClick={() => setPicked({...picked, [i]: j})}>{o}</button>;
            })}
          </div>
          {picked[i] !== undefined && <p className={`quiz__why ${picked[i] === qq.answer ? 'is-ok' : 'is-bad'}`}>{picked[i] === qq.answer ? 'Right. ' : 'Not quite. '}{qq.why}</p>}
        </div>
      ))}
      {answered > 0 && <button className="quiz__reset" onClick={() => setPicked({})}>Start again</button>}
    </section>
  );
}
