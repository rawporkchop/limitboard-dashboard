import { memo, useMemo, useState } from 'react';
import { describe, isOk, rawText } from '../lib/timeline.js';

const ms = (t) => `${t.toFixed(t < 10 ? 2 : 1)} ms`;

const mark = (e) => {
  if (e[1] === 'check') return isOk(e[3]) ? 'pass' : 'fail';
  if (e[1] === 'i2c' && (e[7] === 0 || e[7] === false)) return 'fail';
  return '';
};

const Row = memo(function Row({ e, when, gpio, onSeek }) {
  const m = mark(e);
  const check = e[1] === 'check';
  return (
    <li className={`${when} k-${e[1]} ${m}`.trim()}>
      <button type="button" title={rawText(e)} onClick={() => onSeek(e[0])}>
        <span className="et">{ms(e[0])}</span>
        <span className="ek">{check ? (m === 'pass' ? '\u2713' : '\u2717') : e[1]}</span>
        <span>{describe(e, gpio)}</span>
      </button>
    </li>
  );
});

// Every event, newest bold, later ones italic. Kind buttons narrow it to the
// kinds picked (none picked shows all).
export default function EventList({ m, index, gpio, onSeek }) {
  const [shown, setShown] = useState(() => new Set());
  const toggle = (k) => setShown((cur) => {
    const next = new Set(cur);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    return next;
  });
  const rows = useMemo(
    () => m.events.map((e, i) => [e, i]).filter(([e]) => !shown.size || shown.has(e[1])),
    [m, shown],
  );
  const kinds = [...m.kinds].sort((a, b) => b[1] - a[1]);
  return (
    <>
      {kinds.length > 1 && (
        <div className="kinds" role="group" aria-label="Show kinds">
          <button type="button" aria-pressed={!shown.size} onClick={() => setShown(new Set())}>All</button>
          {kinds.map(([k, n]) => (
            <button key={k} type="button" aria-pressed={shown.has(k)} onClick={() => toggle(k)}>
              {k} <span className="n">{n}</span>
            </button>
          ))}
        </div>
      )}
      <ol className="events">
        {rows.map(([e, i]) => (
          <Row key={i} e={e} when={i === index ? 'now' : i > index ? 'later' : ''} gpio={gpio} onSeek={onSeek} />
        ))}
        {!rows.length && <li className="none">No events{shown.size ? ' of these kinds' : ''}.</li>}
      </ol>
    </>
  );
}
