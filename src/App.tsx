import { catalog } from './data/catalog';

export function App() {
  const totalChapters = catalog.subjects.reduce((acc, s) => acc + s.chapters.length, 0);

  return (
    <div>
      <header className="site-header">
        <div className="container site-header__inner">
          <span className="site-brand">PTSI-Hub</span>
          <span className="site-header__divider" aria-hidden="true" />
          <nav className="site-breadcrumb" aria-label="Fil d'Ariane">
            <span>Accueil</span>
          </nav>
        </div>
      </header>

      <main className="container site-main">
        <h1>PTSI-Hub</h1>
        <p style={{ color: 'var(--text-muted)', marginTop: 'var(--space-2)' }}>
          Socle catalogue chargé : {catalog.subjects.length} matières, {totalChapters} chapitres.
        </p>
      </main>
    </div>
  );
}
