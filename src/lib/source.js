import { config } from './config.js';
import { getToken } from './auth.js';

export class AuthError extends Error {}

export const isDemo = () => new URLSearchParams(location.search).has('demo');

export async function loadStatus() {
  if (isDemo()) return (await fetch(`${import.meta.env.BASE_URL}sample/status.json`)).json();
  const token = getToken();
  if (!token) throw new AuthError('no token');
  const { owner, repo, branch, path } = config;
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`,
    { headers: { Accept: 'application/vnd.github.raw+json', Authorization: `Bearer ${token}` }, cache: 'no-store' },
  );
  // A private repo answers 404 rather than 403 to a token that can't see it.
  if (res.status === 401 || res.status === 403 || res.status === 404) throw new AuthError(String(res.status));
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return res.json();
}
