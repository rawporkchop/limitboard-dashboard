// Auth is pluggable. For now: a fine-grained GitHub token (Contents: read on
// the private repo) kept in this browser's localStorage. Replace getToken()
// with an OAuth / GitHub App flow later; nothing else needs to change.
const KEY = 'limitboard.token';

export function getToken() {
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}

export function setToken(t) {
  try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch {}
}
