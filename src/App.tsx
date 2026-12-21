import { SiteHeader, type BreadcrumbItem } from './components/SiteHeader';
import { catalog } from './data/catalog';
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

export function App() {
  const route = useRoute();

  let breadcrumbs: BreadcrumbItem[] = [{ label: 'Accueil' }];
  let content = <HomePage catalog={catalog} />;

  if (route.kind === 'subject') {
    const subject = catalog.getSubject(route.subjectSlug);
    if (!subject) {
      breadcrumbs = [{ label: 'Accueil', href: homeHref() }, { label: 'Introuvable' }];
      content = <NotFoundPanel message="La matière demandée n’existe pas dans le catalogue." />;
    } else {
      breadcrumbs = [{ label: 'Accueil', href: homeHref() }, { label: subject.name }];
      content = <SubjectPage catalog={catalog} subject={subject} />;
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
      content = <ChapterPage entry={entry} />;
    }
  } else if (route.kind === 'not-found') {
    breadcrumbs = [{ label: 'Accueil', href: homeHref() }, { label: 'Introuvable' }];
    content = <NotFoundPanel message="La route demandée n’existe pas." />;
  }

  return (
    <div>
      <SiteHeader breadcrumbs={breadcrumbs} />
      <main className="container site-main">{content}</main>
    </div>
  );
}
