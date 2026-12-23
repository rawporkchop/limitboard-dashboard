export default function TeamIndex({ teams }) {
  return (
    <main>
      <header><h1>LIMIT-1</h1></header>
      <nav className="stages" aria-label="Teams">
        {teams.map((t) => (
          <a key={t.id} className="stage row team-link" href={`${location.search}#${t.id}`}>
            <span className="name">{t.name}</span>
          </a>
        ))}
      </nav>
    </main>
  );
}
