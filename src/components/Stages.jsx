import { label } from '../lib/format.js';

const STATE = { pass: 'Pass', fail: 'Fail', empty: 'No tests', planned: 'Planned' };
const CASE = { pass: 'Pass', fail: 'Fail', skip: 'Skip', xfail: 'Known' };

function Cases({ stage }) {
  const cases = stage.suites.flatMap((su) => su.cases.map((c) => ({ ...c, group: c.group || su.name })));
  const grouped = new Set(cases.map((c) => c.group)).size > 1;
  const rows = [];
  cases.forEach((c, i) => {
    if (grouped && c.group !== cases[i - 1]?.group) {
      rows.push(<li key={`g-${c.group}`} className="group">{label(c.group)}</li>);
    }
    rows.push(
      <li key={`${c.group}-${c.name}`} className={c.status}>
        <span>{label(c.name)}</span>
        <span className="st">{CASE[c.status]}</span>
        {c.message && c.status !== 'pass' && <span className="msg">{c.message}</span>}
      </li>,
    );
  });
  return <ul className="cases">{rows}</ul>;
}

function Stage({ stage }) {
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
      <Cases stage={stage} />
    </details>
  );
}

function StageList({ stages, label }) {
  return (
    <section className="stages" aria-label={label}>
      {stages.map((s) => <Stage key={`${s.team}-${s.id}`} stage={s} />)}
    </section>
  );
}

// Schema 2 groups stages by team; schema 1 has no teams and renders as one list.
export default function Stages({ stages, teams }) {
  if (!teams?.length) return <StageList stages={stages} label="Stages" />;
  return teams.map((t) => (
    <div className="team" key={t.id}>
      <h2>{t.name}</h2>
      <StageList stages={stages.filter((s) => s.team === t.id)} label={t.name} />
    </div>
  ));
}
