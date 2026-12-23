import { label } from '../lib/format.js';
import { caseHref } from '../lib/route.js';

const STATE = { pass: 'Pass', fail: 'Fail', empty: 'No tests', planned: 'Planned' };
export const CASE = { pass: 'Pass', fail: 'Fail', skip: 'Skip', xfail: 'Known' };

export const stageCases = (stage) =>
  stage.suites.flatMap((su) => su.cases.map((c) => ({ ...c, group: c.group || su.name })));

function Cases({ team, stage }) {
  const cases = stageCases(stage);
  const grouped = new Set(cases.map((c) => c.group)).size > 1;
  const rows = [];
  cases.forEach((c, i) => {
    if (grouped && c.group !== cases[i - 1]?.group) {
      rows.push(<li key={`g-${c.group}`} className="group">{label(c.group)}</li>);
    }
    rows.push(
      <li key={`${c.group}-${c.name}`} className={c.status}>
        <a href={caseHref(team, stage.owner, stage.id, c)}>
          <span>{label(c.name)}</span>
          <span className="st">{CASE[c.status]}</span>
          {c.message && c.status !== 'pass' && <span className="msg">{c.message}</span>}
        </a>
      </li>,
    );
  });
  return <ul className="cases">{rows}</ul>;
}

function Stage({ team, stage }) {
  const n = stage.counts;
  const total = n.pass + n.fail + n.skip + n.xfail;
  const planned = stage.state === 'planned';
  const head = (
    <>
      <span className="name">{stage.name}</span>
      <span className="state">{STATE[stage.state] ?? stage.state}</span>
      <span className="count">{total ? `${n.pass + n.xfail}/${total}` : ''}</span>
    </>
  );
  if (planned) return <div className={`stage planned`}><div className="row">{head}</div></div>;
  return (
    <details className={`stage ${stage.state}`} open={stage.state === 'fail'}>
      <summary className="row">{head}</summary>
      <Cases team={team} stage={stage} />
    </details>
  );
}

function StageList({ team, stages, label }) {
  return (
    <section className="stages" aria-label={label}>
      {stages.map((s) => <Stage key={`${s.owner}-${s.id}`} team={team} stage={s} />)}
    </section>
  );
}

// One section per owner: "Shared" first, then the team.
export default function Stages({ team, stages, owners }) {
  return owners.map((o) => {
    const mine = stages.filter((s) => s.owner === o.id);
    return (
      <div className="team" key={o.id}>
        <h2>{o.name}</h2>
        {mine.length ? <StageList team={team} stages={mine} label={o.name} /> : <p className="empty">No stages yet.</p>}
      </div>
    );
  });
}
