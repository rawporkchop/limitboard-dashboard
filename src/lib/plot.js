// Pure helpers for the small SVG plots on a result page.

// Lowest and highest finite value, padded apart if they are equal. [0, 1] if none.
export function extent(values) {
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of values) {
    if (Number.isFinite(v)) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
  }
  if (lo === Infinity) return [0, 1];
  if (hi === lo) {
    const pad = Math.abs(lo) * 0.1 || 0.5;
    return [lo - pad, hi + pad];
  }
  return [lo, hi];
}

// About `count` round tick values between lo and hi.
export function ticks(lo, hi, count = 5) {
  if (!(hi > lo) || !Number.isFinite(lo) || !Number.isFinite(hi)) return [];
  const raw = (hi - lo) / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

// Points [index, value] to draw values[i0..i1] across `width` pixels. Past two
// points a pixel it keeps the lowest and highest of each pixel column, in order,
// so spikes survive. Non-finite values are kept as gaps.
export function decimate(values, width, i0 = 0, i1 = values.length - 1) {
  const n = i1 - i0 + 1;
  if (n <= 0) return [];
  const cols = Math.max(1, Math.floor(width));
  if (n <= cols * 2) {
    const out = [];
    for (let i = i0; i <= i1; i++) out.push([i, values[i]]);
    return out;
  }
  const out = [];
  const per = n / cols;
  for (let c = 0; c < cols; c++) {
    const a = i0 + Math.floor(c * per);
    const b = Math.min(i1, i0 + Math.floor((c + 1) * per) - 1);
    let lo = -1;
    let hi = -1;
    let gap = false;
    for (let i = a; i <= b; i++) {
      const v = values[i];
      if (!Number.isFinite(v)) { gap = true; continue; }
      if (lo < 0 || v < values[lo]) lo = i;
      if (hi < 0 || v > values[hi]) hi = i;
    }
    if (lo < 0) { out.push([a, NaN]); continue; }
    if (gap) out.push([a, NaN]);
    if (lo === hi) out.push([lo, values[lo]]);
    else if (lo < hi) out.push([lo, values[lo]], [hi, values[hi]]);
    else out.push([hi, values[hi]], [lo, values[lo]]);
  }
  return out;
}

// An SVG path through points [a, v]; a non-finite v breaks the line.
export function linePath(points, x, y) {
  let d = '';
  let pen = false;
  for (const [a, v] of points) {
    if (!Number.isFinite(v)) { pen = false; continue; }
    d += `${pen ? 'L' : 'M'}${x(a).toFixed(1)} ${y(v).toFixed(1)}`;
    pen = true;
  }
  return d;
}

// Finite points with no finite neighbour: linePath draws nothing for them (a bare
// moveto), so they are drawn as dots instead.
export function lonePoints(points) {
  const ok = (k) => k >= 0 && k < points.length && Number.isFinite(points[k][1]);
  return points.filter((_, k) => ok(k) && !ok(k - 1) && !ok(k + 1));
}

// An SVG step path through track [{t, v}], held to time `end`.
export function stepPath(track, end, x, y) {
  let d = '';
  let pen = false;
  track.forEach((p, k) => {
    if (!Number.isFinite(p.v)) {
      if (pen) d += `H${x(p.t).toFixed(1)}`;
      pen = false;
      return;
    }
    const px = x(p.t).toFixed(1);
    const py = y(p.v).toFixed(1);
    d += pen ? `H${px}V${py}` : `M${px} ${py}`;
    pen = true;
    const next = track[k + 1];
    if (!next) d += `H${x(end).toFixed(1)}`;
  });
  return d;
}

// Time in ms, with as many decimals as the step between ticks needs.
export function fmtMs(t, step = 1) {
  const places = Math.min(4, Math.max(0, -Math.floor(Math.log10(step || 1))));
  return `${t.toFixed(places)}`;
}
