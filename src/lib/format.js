export function when(iso) {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export const label = (s) => s.replace(/^test_/, '').replaceAll('_', ' ');
