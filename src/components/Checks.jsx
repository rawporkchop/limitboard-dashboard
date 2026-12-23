import { checkSummary } from '../lib/timeline.js';

const ms = (t) => `${t.toFixed(t < 10 ? 2 : 1)} ms`;

// How the case's checks came out, how many had been made by the playhead, and
// each failed one (click to go to it).
export default function Checks({ m, t, state, onSeek }) {
  const all = checkSummary(m);
  if (!all.total) return null;
  const failed = m.checks.filter((c) => !c.ok);
  const sofar = state.checks;
  return (
    <section className={`checks${all.failed ? ' fail' : ''}`} aria-label="Checks">
      <p className="check-sum">
        <span>Checks</span>
        <span>{all.passed} passed</span>
        <span className="failed">{all.failed} failed</span>
        {sofar.total < all.total && <span className="sofar">by now {sofar.passed} passed, {sofar.failed} failed</span>}
      </p>
      {failed.length > 0 && (
        <ul className="check-fails">
          {failed.slice(0, 8).map((c) => (
            <li key={c.i} className={c.t <= t ? '' : 'later'}>
              <button type="button" onClick={() => onSeek(c.t)}>
                <span className="et">{ms(c.t)}</span>
                <span>{'\u2717'} {c.name}{c.detail ? `: ${c.detail}` : ''}</span>
              </button>
            </li>
          ))}
          {failed.length > 8 && <li className="more">and {failed.length - 8} more (filter the list by check)</li>}
        </ul>
      )}
    </section>
  );
}
