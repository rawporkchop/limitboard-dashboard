import { memo, useMemo } from 'react';
import { decimate, extent, linePath, lonePoints, stepPath } from '../lib/plot.js';
import { lastAt, num, seriesAt } from '../lib/timeline.js';
import Strip from './Strip.jsx';

const PAD = 4; // px above and below a plotted line

const scaleY = (lo, hi, h) => (v) => h - PAD - ((v - lo) / (hi - lo)) * (h - 2 * PAD);
const scaleX = ([t0, t1], w) => (t) => ((t - t0) / (t1 > t0 ? t1 - t0 : 1)) * w;

// A state machine as boxes, one per value it held; the one at the playhead is filled.
// Memoised so it redraws only when the playhead moves into another box.
const StateBoxes = memo(function StateBoxes({ track, range, now, w, h }) {
  const x = scaleX(range, w);
  return track.map((p, k) => {
    const x0 = x(p.t);
    const x1 = x(track[k + 1]?.t ?? range[1]);
    const bw = Math.max(1, x1 - x0);
    const cur = k === now;
    return (
      <g key={k} className={cur ? 'seg now' : 'seg'}>
        <rect x={x0 + 0.5} y={0.5} width={Math.max(0, bw - 1)} height={h - 1} />
        {bw > p.v.length * 8.5 + 8 && <text x={x0 + 4} y={h / 2 + 5}>{p.v}</text>}
      </g>
    );
  });
});

const AnalogLine = memo(function AnalogLine({ track, range, w, h }) {
  const d = useMemo(() => {
    const [lo, hi] = extent(track.map((p) => p.v));
    return { path: stepPath(track, range[1], scaleX(range, w), scaleY(lo, hi, h)), lo, hi };
  }, [track, range, w, h]);
  return (
    <>
      <path className="line" d={d.path} />
      <text className="scale" x={3} y={11}>{num(d.hi)}</text>
      <text className="scale" x={3} y={h - 2}>{num(d.lo)}</text>
    </>
  );
});

const SeriesLine = memo(function SeriesLine({ s, w, h }) {
  const d = useMemo(() => {
    const [lo, hi] = extent(s.values);
    const y = scaleY(lo, hi, h);
    const span = s.values.length > 1 ? s.values.length - 1 : 1;
    const x = (i) => (i / span) * w;
    const pts = decimate(s.values, w);
    const dots = lonePoints(pts).map(([a, v]) => [x(a), y(v)]);
    return { path: linePath(pts, x, y), dots, zero: lo < 0 && hi > 0 ? y(0) : null, lo, hi };
  }, [s, w, h]);
  return (
    <>
      {d.zero !== null && <line className="zero" x1={0} x2={w} y1={d.zero} y2={d.zero} />}
      <path className="line" d={d.path} />
      {d.dots.map(([cx, cy], k) => <circle key={k} className="dot" cx={cx} cy={cy} r={2} />)}
      <text className="scale" x={3} y={11}>{num(d.hi)} {s.unit}</text>
      <text className="scale" x={3} y={h - 2}>{num(d.lo)} {s.unit}</text>
    </>
  );
});

function Row({ name, sub, value, children }) {
  return (
    <div className="lane">
      <div className="lane-name">{name}{sub && <span className="lane-sub">{sub}</span>}</div>
      <div className="lane-value">{value}</div>
      {children}
    </div>
  );
}

function SeriesRow({ s, t, onSeek }) {
  const v = seriesAt(s, t);
  const sub = `${s.unit ? `${s.unit}, ` : ''}${s.values.length} points`;
  if (!s.values.length) {
    return <Row name={s.name} sub={sub} value=""><p className="lane-empty">No samples.</p></Row>;
  }
  const range = [s.t0, s.end > s.t0 ? s.end : s.t0 + s.dt];
  return (
    <Row name={s.name} sub={sub} value={v === undefined ? '\u2013' : `${num(v)} ${s.unit}`}>
      <Strip range={range} t={t} onSeek={onSeek} height={72} axis label={`${s.name} over time`}>
        {(w, h) => <SeriesLine s={s} w={w} h={h} />}
      </Strip>
    </Row>
  );
}

// State machines, analog nets and sampled waveforms, each with its value at the
// playhead. State and analog share the timeline's range; a series has its own.
export default function Lanes({ m, t, state, onSeek }) {
  const range = useMemo(() => [m.start, m.end > m.start ? m.end : m.start + 1], [m]);
  const machines = [...m.states];
  const nets = [...m.analog];
  if (!machines.length && !nets.length && !m.series.length) return null;
  return (
    <section className="lanes" aria-label="Signals">
      {machines.length > 0 && <h3>State</h3>}
      {machines.map(([name, track]) => {
        const now = lastAt(track, t);
        const cur = track[now];
        return (
          <Row key={name} name={name} value={cur ? cur.v : '\u2013'}>
            <Strip range={range} t={t} onSeek={onSeek} height={22} label={`${name} states`}>
              {(w, h) => <StateBoxes track={track} range={range} now={now} w={w} h={h} />}
            </Strip>
          </Row>
        );
      })}
      {nets.length > 0 && <h3>Analog</h3>}
      {nets.map(([name, track]) => {
        const cur = state.analog.get(name);
        const { label, unit } = m.units.get(name) ?? { label: name, unit: 'V' };
        return (
          <Row key={name} name={label} sub={unit} value={cur ? `${num(cur.v)} ${unit}` : '\u2013'}>
            <Strip range={range} t={t} onSeek={onSeek} height={40} label={`${label}, ${unit}, over time`}>
              {(w, h) => <AnalogLine track={track} range={range} w={w} h={h} />}
            </Strip>
          </Row>
        );
      })}
      {(machines.length > 0 || nets.length > 0) && (
        <Row name="" value="ms">
          <Strip range={range} t={t} onSeek={onSeek} height={0} axis label="Time, ms" />
        </Row>
      )}
      {m.series.length > 0 && <h3>Waveforms</h3>}
      {m.series.map((s, i) => <SeriesRow key={i} s={s} t={t} onSeek={onSeek} />)}
    </section>
  );
}
