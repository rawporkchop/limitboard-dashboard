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

export default function Stages({ stages }) {
  return (
    <section className="stages" aria-label="Stages">
      {stages.map((s) => <Stage key={s.id} stage={s} />)}
    </section>
  );
}
