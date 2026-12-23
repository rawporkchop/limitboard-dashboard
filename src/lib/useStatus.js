import { useCallback, useEffect, useState } from 'react';
import { setToken } from './auth.js';
import { AuthError, MissingError, loadStatus } from './source.js';

// A team's status file plus the auth state around it.
export function useStatus(team) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null); // { auth: bool, message }

  const load = useCallback(async () => {
    setError(null);
    setStatus(null);
    try {
      setStatus(await loadStatus(team));
    } catch (e) {
      if (e instanceof AuthError) setError({ auth: true, message: e.message === 'no token' ? '' : 'Not authorized.' });
      else if (e instanceof MissingError) setError({ auth: false, message: 'No results yet.' });
      else setError({ auth: false, message: e.message });
    }
  }, [team]);

  useEffect(() => { load(); }, [load]);

  const signIn = (t) => { setToken(t); load(); };
  const signOut = () => { setToken(''); setStatus(null); setError({ auth: true, message: '' }); };
  return { status, error, signIn, signOut };
}
