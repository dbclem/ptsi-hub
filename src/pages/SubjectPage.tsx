import { useEffect } from 'react';
import { getChapterResourceBadges, type Chapter, type LoadedCatalog, type Subject } from '../catalog';
import { MathInlineText } from '../components/MathContent';
import { chapterHref } from '../router';

interface SubjectPageProps {
  catalog: LoadedCatalog;
  subject: Subject;
  initialTheme?: string;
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
              <span className="chapter-row__title">
                <MathInlineText text={chapter.title} />
              </span>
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

export function SubjectPage({ catalog, subject, initialTheme }: SubjectPageProps) {
  const { ungrouped, themes } = catalog.groupChaptersByTheme(subject.slug);

  useEffect(() => {
    if (!initialTheme) return;
    const el = document.getElementById(`theme-${initialTheme}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [subject.slug, initialTheme]);

  return (
    <div className="subject-page" data-subject={subject.slug}>
      <header className="subject-page__header">
        <div className="subject-page__title-row">
          <h1>{subject.name}</h1>
          <div className="subject-page__meta">
            <span className="badge badge--subject">{subject.category}</span>
            <span className="mono">{formatChapterCount(subject.chapters.length)}</span>
          </div>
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
