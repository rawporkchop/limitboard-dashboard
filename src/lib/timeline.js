// Timeline playback helpers. Format: shared/tools/TIMELINE.md in the private repo.
//   [t_ms, 'pin', gpio, level] | [t_ms, 'in', gpio, level] | [t_ms, 'adc', ch, raw]
//   [t_ms, 'i2c', bus, addr, ref, write_hex, read_hex, ack] | [t_ms, 'log', text]
//   [t_ms, 'state', machine, value] | [t_ms, 'pd', dir, msg_type, hex, note]
//   [t_ms, 'analog', net, volts] | [t_ms, 'check', name, ok, detail]
// plus an optional top-level "series": [{ name, unit, t0_ms, dt_ms, values }].
// Unknown kinds are kept and shown raw. Nothing here throws on old, truncated or odd input.

const hex = (n) => (Number.isFinite(Number(n)) ? `0x${Number(n).toString(16).padStart(2, '0')}` : '?');
const str = (v) => (v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v));
const q = (v) => str(v) || '?'; // a field that should be there

// A short number: 4 significant digits, no trailing zeros.
export function num(v) {
  const n = Number(v);
  if (typeof v === 'number' && !Number.isFinite(v)) return '?';
  if (typeof v === 'boolean' || v === null || v === '' || !Number.isFinite(n)) return str(v) || '?';
  if (n === 0) return '0';
  return String(Number(n.toPrecision(Math.abs(n) >= 1e4 ? 6 : 4)));
}

export const isOk = (v) => v === true || v === 1 || v === 'pass' || v === 'ok';

// An analog net's label and unit. TIMELINE.md says analog values are volts, but some
// writers put another unit at the end of the net name ("I(U21 discharge) mA"), and an
// optional fifth field may name it outright. Volts if neither.
const UNIT = /^(.*\S)\s+((?:[pnu\u00B5mkM]?(?:V|A|W|Hz|\u03A9))|%|\u00B0C)$/;
export function analogUnit(net, unit) {
  const name = str(net);
  if (typeof unit === 'string' && unit.trim()) return { label: name, unit: unit.trim() };
  const m = UNIT.exec(name);
  return m ? { label: m[1], unit: m[2] } : { label: name, unit: 'V' };
}

export const rawText = (e) => {
  try { return JSON.stringify(e); } catch { return ''; }
};

export function describe(e, gpio) {
  const [, kind] = e;
  const net = (n) => gpio?.[n] ?? `GP${q(n)}`;
  switch (kind) {
    case 'pin': return `${net(e[2])} ${e[3] ? 'high' : 'low'}`;
    case 'in': return `${net(e[2])} ${e[3] ? 'high' : 'low'} (input)`;
    case 'adc': return `ADC${q(e[2])} ${q(e[3])}`;
    case 'i2c': {
      const [, , bus, addr, ref, w, r, ack] = e;
      const dev = ref || `I2C${q(bus)} ${hex(addr)}`;
      return `${dev} ${w ? `write ${w}` : ''}${r ? ` read ${r}` : ''}${ack || ack === undefined ? '' : ' no ack'}`.trim();
    }
    case 'log': return str(e[2]);
    case 'state': return `${q(e[2])} \u2192 ${q(e[3])}`;
    case 'pd': {
      const [, , dir, type, , note] = e;
      const arrow = dir === 'rx' ? '\u25C4 rx' : dir === 'tx' ? '\u25BA tx' : q(dir);
      return `${arrow}  ${q(type)}${note ? `  (${str(note)})` : ''}`;
    }
    case 'analog': {
      const { label, unit } = analogUnit(e[2], e[4]);
      return `${label || '?'} ${num(e[3])} ${unit}`;
    }
    case 'check': {
      const detail = str(e[4]);
      return `${isOk(e[3]) ? 'pass' : 'FAIL'}  ${q(e[2])}${detail ? `: ${detail}` : ''}`;
    }
    default: return `${kind} ${rawText(e.slice(2))}`;
  }
}

const validEvent = (e) => Array.isArray(e) && Number.isFinite(e[0]) && typeof e[1] === 'string';

function cleanSeries(s, i) {
  if (!s || typeof s !== 'object') return null;
  const values = Array.isArray(s.values) ? s.values.map((v) => (v === null || v === '' ? NaN : Number(v))) : [];
  const t0 = Number.isFinite(Number(s.t0_ms)) ? Number(s.t0_ms) : 0;
  const dt = Number.isFinite(Number(s.dt_ms)) && Number(s.dt_ms) > 0 ? Number(s.dt_ms) : 1;
  return {
    name: str(s.name) || `series ${i + 1}`,
    unit: str(s.unit),
    t0,
    dt,
    values,
    end: t0 + dt * Math.max(0, values.length - 1),
  };
}

// Everything playback needs, worked out once per timeline. Events are sorted by
// time (stably), and per-machine / per-net / per-GPIO tracks are split out.
export function model(tl) {
  const src = Array.isArray(tl?.events) ? tl.events : [];
  let events = src.filter(validEvent);
  if (events.some((e, i) => i && e[0] < events[i - 1][0])) {
    events = events.map((e, i) => [e, i]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).map((x) => x[0]);
  }
  const series = (Array.isArray(tl?.series) ? tl.series : []).map(cleanSeries).filter(Boolean);

  const pins = new Map(); // gpio -> [{t, v}]
  const states = new Map(); // machine -> [{t, v, i}]
  const analog = new Map(); // net -> [{t, v, i}]
  const units = new Map(); // net -> {label, unit}
  const i2c = []; // [{t, ref}], only those that reached a known part
  const checks = []; // [{t, i, ok, name, detail, passed}], passed counts up to and including this one
  const kinds = new Map(); // kind -> count
  const push = (m, k, v) => (m.has(k) ? m.get(k).push(v) : m.set(k, [v]));
  let passed = 0;
  events.forEach((e, i) => {
    const [t, kind] = e;
    kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    switch (kind) {
      case 'pin': case 'in': push(pins, e[2], { t, v: e[3] }); break;
      case 'i2c': if (e[4]) i2c.push({ t, ref: e[4] }); break;
      case 'state': push(states, str(e[2]), { t, v: str(e[3]), i }); break;
      case 'analog': {
        const net = str(e[2]);
        push(analog, net, { t, v: Number(e[3]), i });
        if (!units.has(net)) units.set(net, analogUnit(net, e[4]));
        break;
      }
      case 'check': {
        const ok = isOk(e[3]);
        if (ok) passed++;
        checks.push({ t, i, ok, name: str(e[2]), detail: str(e[4]), passed });
        break;
      }
      default:
    }
  });

  const live = series.filter((s) => s.values.length);
  const start = Math.min(0, events.length ? events[0][0] : 0, ...live.map((s) => s.t0));
  const end = Math.max(start, events.length ? events.at(-1)[0] : start, ...live.map((s) => s.end));
  return { events, series, pins, states, analog, units, i2c, checks, kinds, start, end, truncated: !!tl?.truncated };
}

const asModel = (tl) => (tl?.kinds instanceof Map ? tl : model(tl));

export const duration = (tl) => asModel(tl).end;

// Index of the last item at or before t, -1 if none. Items are sorted by key.
export function lastAt(a, t, key = (x) => x.t) {
  let lo = 0;
  let hi = a.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (key(a[mid]) <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

const latest = (tracks, t) => {
  const out = new Map();
  for (const [k, a] of tracks) {
    const j = lastAt(a, t);
    out.set(k, j >= 0 ? a[j] : null);
  }
  return out;
};

export function checkSummary(tl) {
  const { checks } = asModel(tl);
  const passed = checks.at(-1)?.passed ?? 0;
  return { total: checks.length, passed, failed: checks.length - passed };
}

// The board at time t: nets driven high (outputs and inputs), parts that were
// spoken to on I2C within `window` ms before t, the value of each state machine
// and analog net (null before its first event), and the checks made by then.
export function stateAt(tl, t, gpio, window) {
  const m = asModel(tl);
  const index = lastAt(m.events, t, (e) => e[0]);
  const high = new Set();
  for (const [g, a] of m.pins) {
    const j = lastAt(a, t);
    if (j >= 0 && a[j].v && gpio?.[g]) high.add(gpio[g]);
  }
  const active = new Set();
  for (let j = lastAt(m.i2c, t); j >= 0 && t - m.i2c[j].t <= window; j--) active.add(m.i2c[j].ref);
  const c = lastAt(m.checks, t);
  const passed = c >= 0 ? m.checks[c].passed : 0;
  return {
    high,
    active,
    index,
    states: latest(m.states, t),
    analog: latest(m.analog, t),
    checks: { total: c + 1, passed, failed: c + 1 - passed },
  };
}

// The sample of a series nearest time t, or undefined outside it.
export function seriesAt(s, t) {
  if (!s.values.length) return undefined;
  const i = Math.round((t - s.t0) / s.dt);
  return i >= 0 && i < s.values.length ? s.values[i] : undefined;
}
