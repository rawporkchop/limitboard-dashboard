import { useCallback, useEffect, useState } from 'react';
import { config } from './lib/config.js';
import { setToken } from './lib/auth.js';
import { useHashRoute } from './lib/route.js';
import { AuthError, MissingError, isDemo, loadStatus } from './lib/source.js';
import Header from './components/Header.jsx';
import Stages from './components/Stages.jsx';
import History from './components/History.jsx';
import TokenForm from './components/TokenForm.jsx';
import TeamIndex from './components/TeamIndex.jsx';

function TeamPage({ team }) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState(null); // { auth: bool, message }

  const load = useCallback(async () => {
    setError(null);
    setStatus(null);
    try {
      setStatus(await loadStatus(team.id));
    } catch (e) {
      if (e instanceof AuthError) setError({ auth: true, message: e.message === 'no token' ? '' : 'Not authorized.' });
      else if (e instanceof MissingError) setError({ auth: false, message: 'No results yet.' });
      else setError({ auth: false, message: e.message });
    }
  }, [team.id]);

  useEffect(() => { load(); }, [load]);

  const signIn = (t) => { setToken(t); load(); };
  const signOut = () => { setToken(''); setStatus(null); setError({ auth: true, message: '' }); };

  return (
    <>
      <main>
        <Header team={team} status={status} />
        {status && <Stages stages={status.stages} owners={status.owners} />}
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

export default function App() {
  const route = useHashRoute();
  const team = config.teams.find((t) => t.id === route);
  return team ? <TeamPage key={team.id} team={team} /> : <TeamIndex teams={config.teams} />;
}
