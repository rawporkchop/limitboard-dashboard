import { useCallback, useEffect, useState } from 'react';
import { setToken } from './lib/auth.js';
import { AuthError, isDemo, loadStatus } from './lib/source.js';
import Header from './components/Header.jsx';
import Stages from './components/Stages.jsx';
import History from './components/History.jsx';
import TokenForm from './components/TokenForm.jsx';

export default function App() {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null); // { auth: bool, message }

  const load = useCallback(async () => {
    setError(null);
    try {
      setStatus(await loadStatus());
    } catch (e) {
      const auth = e instanceof AuthError;
      setError({ auth, message: auth ? (e.message === 'no token' ? '' : 'Not authorized.') : e.message });
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const signIn = (t) => { setToken(t); load(); };
  const signOut = () => { setToken(''); setStatus(null); setError({ auth: true, message: '' }); };

  return (
    <>
      <main>
        <Header status={status} />
        {status && <Stages stages={status.stages} teams={status.teams} />}
        {status && <History runs={status.history} />}
        {error?.auth && <TokenForm onSubmit={signIn} />}
        {error?.message && <p className="message">{error.message}</p>}
      </main>
      {status && !isDemo() && (
        <footer><button type="button" onClick={signOut}>Sign out</button></footer>
      )}
    </>
  );
}
