import { Component, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { label } from '../lib/format.js';
import { teamHref } from '../lib/route.js';
import { loadBoard, loadTimeline } from '../lib/source.js';
import { useStatus } from '../lib/useStatus.js';
import Header from './Header.jsx';
import TokenForm from './TokenForm.jsx';
import Playback from './Playback.jsx';
import { CASE, stageCases } from './Stages.jsx';

// three.js only loads when a result is opened.
const Board3D = lazy(() => import('./Board3D.jsx'));

const EMPTY = new Set();

// A WebGL or model failure shows a line of text instead of taking the page down.
class BoardBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e) { console.error('board', e); }
  render() { return this.state.failed ? <p className="message">Board unavailable.</p> : this.props.children; }
}

function useLoad(fn, deps) {
  const [value, setValue] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setValue(null);
    setError('');
    fn().then((v) => live && setValue(v), (e) => live && setError(e.message));
    return () => { live = false; };
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, error];
}

const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));

function Result({ team, stage, c }) {
  const [board, boardError] = useLoad(loadBoard, []);
  const [timeline, timelineError] = useLoad(
    () => (c.timeline ? loadTimeline(team.id, c.timeline) : Promise.resolve(null)),
    [team.id, c.timeline],
  );
  const [live, setLive] = useState({ high: EMPTY, active: EMPTY });
  // Playback reports its state every frame; the board only needs to redraw when
  // the nets driven high or the parts spoken to change.
  const onState = useCallback((s) => setLive((cur) => (
    sameSet(cur.high, s.high) && sameSet(cur.active, s.active) ? cur : { high: s.high, active: s.active }
  )), []);
  const targets = c.targets ?? [];

  return (
    <>
      <p className="crumb"><a href={teamHref(team.id)}>{stage.name}</a></p>
      <h2 className="case-name">{label(c.name)}</h2>
      <p className={`case-state ${c.status}`}>{CASE[c.status]}</p>
      {c.message && <p className="case-msg">{c.message}</p>}
      {targets.length > 0 && <p className="targets">{targets.map((t) => t.replace(/^net:/, '')).join('   ')}</p>}

      {board ? (
        <BoardBoundary>
          <Suspense fallback={<p className="message">Loading board</p>}>
            <Board3D board={board} targets={targets} high={live.high} active={live.active} />
          </Suspense>
        </BoardBoundary>
      ) : (
        <p className="message">{boardError ? 'Board unavailable.' : 'Loading board'}</p>
      )}

      {timeline && (board || boardError) && <Playback key={c.timeline} timeline={timeline} gpio={board?.gpio} onState={onState} />}
      {timelineError && <p className="message">Playback unavailable.</p>}
    </>
  );
}

export default function CasePage({ team, owner, stageId, group, name }) {
  const { status, error, signIn } = useStatus(team.id);
  const stage = status?.stages.find((s) => s.owner === owner && s.id === stageId);
  const c = stage && stageCases(stage).find((x) => x.group === group && x.name === name);

  return (
    <main className="case">
      <Header team={team} status={status} />
      {c && <Result team={team} stage={stage} c={c} />}
      {status && !c && <p className="message">No such result.</p>}
      {error?.auth && <TokenForm onSubmit={signIn} />}
      {error?.message && <p className="message">{error.message}</p>}
    </main>
  );
}
