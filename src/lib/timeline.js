// Timeline playback helpers. Format: shared/tools/TIMELINE.md in the private repo.
//   [t_ms, 'pin', gpio, level] | [t_ms, 'in', gpio, level] | [t_ms, 'adc', ch, raw]
//   [t_ms, 'i2c', bus, addr, ref, write_hex, read_hex, ack] | [t_ms, 'log', text]

export const duration = (tl) => (tl.events.length ? tl.events.at(-1)[0] : 0);

const hex = (n) => `0x${n.toString(16).padStart(2, '0')}`;

export function describe(e, gpio) {
  const [, kind] = e;
  const net = (n) => gpio?.[n] ?? `GP${n}`;
  switch (kind) {
    case 'pin': return `${net(e[2])} ${e[3] ? 'high' : 'low'}`;
    case 'in': return `${net(e[2])} ${e[3] ? 'high' : 'low'} (input)`;
    case 'adc': return `ADC${e[2]} ${e[3]}`;
    case 'i2c': {
      const [, , bus, addr, ref, w, r, ack] = e;
      const dev = ref || `I2C${bus} ${hex(addr)}`;
      return `${dev} ${w ? `write ${w}` : ''}${r ? ` read ${r}` : ''}${ack ? '' : ' no ack'}`.trim();
    }
    case 'log': return e[2];
    default: return kind;
  }
}

// The board at time t: nets driven high (outputs and inputs), and parts that
// were spoken to on I2C within `window` ms before t.
export function stateAt(tl, t, gpio, window) {
  const level = new Map();
  const active = new Set();
  let index = -1;
  for (let i = 0; i < tl.events.length; i++) {
    const e = tl.events[i];
    if (e[0] > t) break;
    index = i;
    if (e[1] === 'pin' || e[1] === 'in') level.set(e[2], e[3]);
    if (e[1] === 'i2c' && e[4] && t - e[0] <= window) active.add(e[4]);
  }
  const high = new Set();
  for (const [g, l] of level) if (l && gpio?.[g]) high.add(gpio[g]);
  return { high, active, index };
}
