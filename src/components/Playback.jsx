import { useEffect, useMemo, useRef, useState } from 'react';
import { describe, duration, stateAt } from '../lib/timeline.js';

const PLAY_SECONDS = 6; // a whole timeline plays in about this long, however short it really was

const ms = (t) => `${t.toFixed(t < 10 ? 2 : 1)} ms`;

export default function Playback({ timeline, gpio, onState }) {
  const end = duration(timeline);
  const [t, setT] = useState(end);
  const [playing, setPlaying] = useState(false);
  const frame = useRef(0);

  useEffect(() => {
    if (!playing) return undefined;
    let last = performance.now();
    const step = (now) => {
      const dt = ((now - last) / 1000) * (end / PLAY_SECONDS);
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
  }, [playing, end]);

  const state = useMemo(() => stateAt(timeline, t, gpio, Math.max(end * 0.03, 0.5)), [timeline, t, gpio, end]);
  useEffect(() => onState(state), [state, onState]);

  const play = () => {
    if (t >= end) setT(0);
    setPlaying((p) => !p);
  };

  return (
    <section className="playback" aria-label="Playback">
      <div className="transport">
        <button type="button" onClick={play} disabled={!end}>{playing ? 'Pause' : 'Play'}</button>
        <input
          type="range"
          min={0}
          max={end || 1}
          step="any"
          value={t}
          aria-label="Time"
          onChange={(e) => { setPlaying(false); setT(Number(e.target.value)); }}
        />
        <span className="time">{ms(t)}</span>
      </div>
      <ol className="events">
        {timeline.events.map((e, i) => (
          <li key={i} className={i === state.index ? 'now' : i > state.index ? 'later' : ''}>
            <button type="button" onClick={() => { setPlaying(false); setT(e[0]); }}>
              <span className="et">{ms(e[0])}</span>
              <span>{describe(e, gpio)}</span>
            </button>
          </li>
        ))}
      </ol>
      {timeline.truncated && <p className="message">Truncated at {timeline.events.length} events.</p>}
    </section>
  );
}
