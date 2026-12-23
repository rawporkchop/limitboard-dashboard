import { config, statusPath } from './config.js';
import { getToken } from './auth.js';

export class AuthError extends Error {}
export class MissingError extends Error {}

export const isDemo = () => new URLSearchParams(location.search).has('demo');

export async function loadStatus(team) {
  if (isDemo()) {
    const res = await fetch(`${import.meta.env.BASE_URL}sample/${team}.json`);
    if (!res.ok) throw new MissingError(team);
    return res.json();
  }
  const token = getToken();
  if (!token) throw new AuthError('no token');
  const { owner, repo, branch } = config;
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${statusPath(team)}?ref=${encodeURIComponent(branch)}`,
    { headers: { Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${token}` }, cache: 'no-store' },
  );
  if (res.status === 401 || res.status === 403) throw new AuthError(String(res.status));
  // 404 means either no access or no status yet. Check the repo itself to tell which.
  if (res.status === 404) {
    const repoRes = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    throw repoRes.ok ? new MissingError(team) : new AuthError('404');
  }
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}
