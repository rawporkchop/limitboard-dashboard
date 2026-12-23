import { config, statusPath } from './config.js';
import { getToken } from './auth.js';

export class AuthError extends Error {}
export class MissingError extends Error {}

const params = () => new URLSearchParams(location.search);
export const isDemo = () => params().has('demo');
// Dev only: ?local=http://localhost:8000 reads a folder laid out like the
// dashboard-data branch, so real board data can be checked without committing it.
const localBase = () => (import.meta.env.DEV ? params().get('local') : null);

const cache = new Map();

// Any file on the dashboard-data branch (status/, board/, timelines/).
// as: 'json' | 'arraybuffer'
export function loadData(path, as = 'json') {
  const key = `${as}:${path}`;
  if (!cache.has(key)) {
    const p = fetchData(path, as);
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
}

async function fetchData(path, as) {
  const read = (res) => (as === 'arraybuffer' ? res.arrayBuffer() : res.json());
  const plain = localBase() ?? (isDemo() ? `${import.meta.env.BASE_URL}sample` : null);
  if (plain) {
    const res = await fetch(`${plain.replace(/\/$/, '')}/${path}`, { cache: 'no-store' });
    if (!res.ok) throw new MissingError(path);
    return read(res);
  }
  const token = getToken();
  if (!token) throw new AuthError('no token');
  const { owner, repo, branch } = config;
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`,
    { headers: { Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${token}` }, cache: 'no-store' },
  );
  if (res.status === 401 || res.status === 403) throw new AuthError(String(res.status));
  // 404 means either no access or no such file. Check the repo itself to tell which.
  if (res.status === 404) {
    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    throw repoRes.ok ? new MissingError(path) : new AuthError('404');
  }
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return read(res);
}

export const loadStatus = (team) => loadData(statusPath(team));

// The 3D board and its part data. A missing GLB (the demo) falls back to boxes.
export async function loadBoard() {
  const [footprints, traces, gpio, meta, glb] = await Promise.all([
    loadData('board/footprints.json'),
    loadData('board/traces.json'),
    loadData('board/gpio.json'),
    loadData('board/meta.json'),
    loadData('board/board.glb', 'arraybuffer').catch((e) => {
      if (e instanceof MissingError) return null;
      throw e;
    }),
  ]);
  // Only a real binary glTF counts: a dev server answers missing files with index.html.
  const isGlb = glb && glb.byteLength > 12 && new DataView(glb).getUint32(0, true) === 0x46546c67;
  return { footprints, traces, gpio, meta, glb: isGlb ? glb : null };
}

export const loadTimeline = (team, path) => loadData(`timelines/${team}/${path}`);
