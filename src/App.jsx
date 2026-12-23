import { config } from './lib/config.js';
import { useHashRoute } from './lib/route.js';
import { isDemo } from './lib/source.js';
import { useStatus } from './lib/useStatus.js';
import Header from './components/Header.jsx';
import Stages from './components/Stages.jsx';
import History from './components/History.jsx';
import TokenForm from './components/TokenForm.jsx';
import TeamIndex from './components/TeamIndex.jsx';
import CasePage from './components/CasePage.jsx';

function TeamPage({ team }) {
  const { status, error, signIn, signOut } = useStatus(team.id);
  return (
    <>
      <main>
        <Header team={team} status={status} />
        {status && <Stages team={team.id} stages={status.stages} owners={status.owners} />}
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
  const [teamId, owner, stage, group, name] = useHashRoute();
  const team = config.teams.find((t) => t.id === teamId);
  if (!team) return <TeamIndex teams={config.teams} />;
  if (owner && stage && name !== undefined) {
    return <CasePage key={location.hash} team={team} owner={owner} stageId={stage} group={group} name={name} />;
  }
  return <TeamPage key={team.id} team={team} />;
}
