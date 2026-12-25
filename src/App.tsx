import { SiteFooter } from './components/SiteFooter';
import { SiteHeader, type BreadcrumbItem } from './components/SiteHeader';
import { usePublicCatalog } from './data/usePublicCatalog';
import { AdminPage } from './pages/AdminPage';
import { ChapterPage } from './pages/ChapterPage';
import { HomePage } from './pages/HomePage';
import { SubjectPage } from './pages/SubjectPage';
import { homeHref, subjectHref, useRoute } from './router';

function NotFoundPanel({ message }: { message: string }) {
  return (
    <section className="not-found-panel" aria-labelledby="not-found-title">
      <h1 id="not-found-title">Page introuvable</h1>
      <p className="not-found-panel__message">{message}</p>
      <a className="btn btn--secondary" href={homeHref()}>
        Retour à l’accueil
      </a>
    </section>
  );
}

function CatalogLoadingPanel() {
  return (
    <section className="catalog-loading-panel" role="status" aria-live="polite">
      <p className="catalog-loading-panel__text">Chargement du catalogue…</p>
      <div className="catalog-skeleton-bar catalog-skeleton-bar--wide" aria-hidden="true" />
      <div className="catalog-skeleton-bar catalog-skeleton-bar--medium" aria-hidden="true" />
      <div className="catalog-skeleton-bar catalog-skeleton-bar--short" aria-hidden="true" />
    </section>
  );
}

function CatalogErrorPanel({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <section className="catalog-error-panel" role="alert">
      <h1 className="catalog-error-panel__title">Impossible de charger le catalogue</h1>
      <p className="catalog-error-panel__message">{message}</p>
      <button type="button" className="btn btn--secondary" onClick={onRetry}>
        Réessayer
      </button>
    </section>
  );
}

export function App() {
  const route = useRoute();
  const { status, catalog, errorMessage, reload } = usePublicCatalog();

  if (route.kind === 'admin') {
    return <AdminPage onCatalogMutated={reload} />;
  }

  let breadcrumbs: BreadcrumbItem[] = [{ label: 'Accueil' }];
  let content = <HomePage catalog={catalog} />;

  if (status === 'loading') {
    content = <CatalogLoadingPanel />;
  } else if (status === 'error') {
    content = (
      <CatalogErrorPanel
        message={errorMessage ?? 'Erreur de chargement du catalogue.'}
        onRetry={reload}
      />
    );
  } else if (route.kind === 'subject') {
    const subject = catalog.getSubject(route.subjectSlug);
    if (!subject) {
      breadcrumbs = [{ label: 'Accueil', href: homeHref() }, { label: 'Introuvable' }];
      content = <NotFoundPanel message="La matière demandée n’existe pas dans le catalogue." />;
    } else {
      breadcrumbs = [{ label: 'Accueil', href: homeHref() }, { label: subject.name }];
      content = <SubjectPage catalog={catalog} subject={subject} initialTheme={route.themeName} />;
    }
  } else if (route.kind === 'chapter') {
    const entry = catalog.getChapter(route.subjectSlug, route.chapterSlug);
    if (!entry) {
      breadcrumbs = [{ label: 'Accueil', href: homeHref() }, { label: 'Introuvable' }];
      content = <NotFoundPanel message="Le chapitre demandé n’existe pas dans le catalogue." />;
    } else {
      breadcrumbs = [
        { label: 'Accueil', href: homeHref() },
        { label: entry.subjectName, href: subjectHref(entry.subjectSlug) },
        { label: entry.chapter.title },
      ];
      content = (
        <ChapterPage
          entry={entry}
          initialTab={route.tab}
          initialSectionId={route.sectionId}
        />
      );
    }
  } else if (route.kind === 'not-found') {
    breadcrumbs = [{ label: 'Accueil', href: homeHref() }, { label: 'Introuvable' }];
    content = <NotFoundPanel message="La route demandée n’existe pas." />;
  }

  return (
    <div className="app-shell">
      <SiteHeader breadcrumbs={breadcrumbs} catalog={catalog} />
      <main className="container site-main">{content}</main>
      <SiteFooter />
    </div>
  );
}
