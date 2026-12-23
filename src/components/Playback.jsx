import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { model, stateAt } from '../lib/timeline.js';
import Checks from './Checks.jsx';
import EventList from './EventList.jsx';
import Lanes from './Lanes.jsx';

const PLAY_SECONDS = 6; // a whole timeline plays in about this long, however short it really was

const ms = (t) => `${t.toFixed(t < 10 ? 2 : 1)} ms`;

export default function Playback({ timeline, gpio, onState }) {
  const m = useMemo(() => model(timeline), [timeline]);
  const { start, end } = m;
  const [t, setT] = useState(end);
  const [playing, setPlaying] = useState(false);
  const frame = useRef(0);

  useEffect(() => {
    if (!playing) return undefined;
    let last = performance.now();
    const step = (now) => {
      const dt = ((now - last) / 1000) * ((end - start) / PLAY_SECONDS);
      last = now;
      setT((cur) => {
        const next = cur + dt;
        if (next >= end) {
          setPlaying(false);
          return end;
        }
        return next;
      });
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame.current);
  }, [playing, start, end]);

  const state = useMemo(() => stateAt(m, t, gpio, Math.max((end - start) * 0.03, 0.5)), [m, t, gpio, start, end]);
  useEffect(() => onState(state), [state, onState]);

  const play = () => {
    if (t >= end) setT(start);
    setPlaying((p) => !p);
  };
  const seek = useCallback((to) => {
    setPlaying(false);
    setT(Math.min(end, Math.max(start, to)));
  }, [start, end]);

  return (
    <section className="playback" aria-label="Playback">
      <div className="transport">
        <button type="button" onClick={play} disabled={end <= start}>{playing ? 'Pause' : 'Play'}</button>
        <input
          type="range"
          min={start}
          max={end > start ? end : start + 1}
          step="any"
          value={t}
          aria-label="Time"
          onChange={(e) => seek(Number(e.target.value))}
        />
        <span className="time">{ms(t)}</span>
      </div>
      <Checks m={m} t={t} state={state} onSeek={seek} />
      <Lanes m={m} t={t} state={state} onSeek={seek} />
      <EventList m={m} index={state.index} gpio={gpio} onSeek={seek} />
      {m.truncated && <p className="message">Truncated at {m.events.length} events.</p>}
    </section>
  );
}
