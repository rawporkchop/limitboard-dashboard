import { fmtMs, ticks } from '../lib/plot.js';
import { useWidth } from '../lib/useWidth.js';

const AXIS = 20;

// One horizontal plot over the time range [t0, t1], drawn as inline SVG at the
// element's width. children(width, height) draws the content; the playhead is drawn
// on top while it is inside the range. Clicking moves the playhead there.
export default function Strip({ range, t, onSeek, height, axis = false, label, children }) {
  const [ref, width] = useWidth();
  const [t0, t1] = range;
  const span = t1 > t0 ? t1 - t0 : 1;
  const x = (tt) => ((tt - t0) / span) * width;
  const seek = (ev) => {
    const r = ev.currentTarget.getBoundingClientRect();
    if (onSeek && r.width) onSeek(t0 + ((ev.clientX - r.left) / r.width) * span);
  };
  const tk = axis && width ? ticks(t0, t1, Math.max(2, Math.floor(width / 110))) : [];
  const step = tk.length > 1 ? tk[1] - tk[0] : span;
  return (
    <div className="strip" ref={ref}>
      {width > 0 && (
        <svg width={width} height={height + (axis ? AXIS : 0)} role="img" aria-label={label} onClick={seek}>
          {children?.(width, height)}
          {axis && (
            <g className="axis">
              <line x1={0} x2={width} y1={height + 0.5} y2={height + 0.5} />
              {tk.map((v) => (
                <g key={v} transform={`translate(${x(v).toFixed(1)} ${height})`}>
                  <line y2={4} />
                  <text y={16} textAnchor={x(v) < 30 ? 'start' : x(v) > width - 30 ? 'end' : 'middle'}>{fmtMs(v, step)}</text>
                </g>
              ))}
            </g>
          )}
          {t >= t0 && t <= t1 && <line className="playhead" x1={x(t)} x2={x(t)} y1={0} y2={height} />}
        </svg>
      )}
    </div>
  );
}
