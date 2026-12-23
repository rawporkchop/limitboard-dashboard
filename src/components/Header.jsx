import { when } from '../lib/format.js';

export default function Header({ team, status }) {
  const run = status?.run;
  return (
    <header>
      <h1><a href={location.search || '.'} className="home">LIMIT-1</a></h1>
      <p className="meta">
        <span>{team.name}</span>
        {status && <span>{status.hardware.revision}</span>}
        {run?.commit && (run.url ? <a href={run.url}>{run.commit}</a> : <span>{run.commit}</span>)}
        {run && <span>{when(run.time)}</span>}
      </p>
    </header>
  );
}
