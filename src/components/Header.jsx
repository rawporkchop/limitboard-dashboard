import { when } from '../lib/format.js';

export default function Header({ status }) {
  const run = status?.run;
  return (
    <header>
      <h1>LIMIT-1</h1>
      {status && (
        <p className="meta">
          <span>{status.hardware.revision}</span>
          {run.commit && (run.url ? <a href={run.url}>{run.commit}</a> : <span>{run.commit}</span>)}
          <span>{when(run.time)}</span>
        </p>
      )}
    </header>
  );
}
