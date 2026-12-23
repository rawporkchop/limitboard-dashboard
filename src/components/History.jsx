import { when } from '../lib/format.js';

export default function History({ runs }) {
  if (runs.length < 2) return null;
  return (
    <section className="history" aria-label="History">
      <h2>History</h2>
      <div className="ticks">
        {runs.map((h) => (
          <span
            key={`${h.commit}-${h.time}`}
            className={h.fail ? 'fail' : 'pass'}
            title={`${h.commit}  ${when(h.time)}  ${h.pass} pass  ${h.fail} fail`}
          />
        ))}
      </div>
    </section>
  );
}
