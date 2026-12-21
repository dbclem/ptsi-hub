import { getChapterResourceBadges, type Chapter, type LoadedCatalog, type Subject } from '../catalog';
import { chapterHref } from '../router';

interface SubjectPageProps {
  catalog: LoadedCatalog;
  subject: Subject;
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function formatChapterCount(count: number): string {
  return count <= 1 ? `${count} chapitre` : `${count} chapitres`;
}

function ChapterList({ subjectSlug, chapters }: { subjectSlug: string; chapters: Chapter[] }) {
  return (
    <div className="chapter-list" role="list">
      {chapters.map((chapter) => {
        const badges = getChapterResourceBadges(chapter);
        return (
          <a
            key={chapter.slug}
            role="listitem"
            className="chapter-row"
            href={chapterHref(subjectSlug, chapter.slug)}
          >
            <div className="chapter-row__main">
              <span className="chapter-row__title">{chapter.title}</span>
              {badges.length > 0 && (
                <div className="chapter-row__badges" aria-label="Ressources disponibles">
                  {badges.map((badge) => (
                    <span key={badge.key} className="badge">
                      {badge.label}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <time className="chapter-row__date mono" dateTime={chapter.updatedAt}>
              {formatDate(chapter.updatedAt)}
            </time>
          </a>
        );
      })}
    </div>
  );
}

export function SubjectPage({ catalog, subject }: SubjectPageProps) {
  const { ungrouped, themes } = catalog.groupChaptersByTheme(subject.slug);

  return (
    <div className="subject-page">
      <header className="subject-page__header">
        <div className="subject-page__title-row">
          <h1>{subject.name}</h1>
          <span className="subject-page__meta">
            {subject.category} · {formatChapterCount(subject.chapters.length)}
          </span>
        </div>
        {subject.description && <p className="subject-page__description">{subject.description}</p>}
      </header>

      {themes.map((theme) => (
        <section
          key={theme.name}
          className="theme-section"
          aria-labelledby={`theme-${theme.name}`}
        >
          <h2 id={`theme-${theme.name}`} className="theme-section__title">
            {theme.name}
          </h2>
          <ChapterList subjectSlug={subject.slug} chapters={theme.chapters} />
        </section>
      ))}

      {ungrouped.length > 0 && (
        <section className="theme-section" aria-label="Chapitres sans thème">
          <ChapterList subjectSlug={subject.slug} chapters={ungrouped} />
        </section>
      )}
    </div>
  );
}
