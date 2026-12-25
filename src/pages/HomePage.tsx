import { getChapterResourceBadges, type LoadedCatalog } from '../catalog';
import { MathInlineText } from '../components/MathContent';
import { chapterHref, subjectHref } from '../router';

interface HomePageProps {
  catalog: LoadedCatalog;
}

const PREVIEW_CHAPTER_LIMIT = 3;
const RECENT_CHAPTER_LIMIT = 6;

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

export function HomePage({ catalog }: HomePageProps) {
  const recentChapters = catalog.getRecentChapters(RECENT_CHAPTER_LIMIT);

  return (
    <div className="home-page">
      <section className="home-hero">
        <h1>Ressources PTSI</h1>
        <p className="home-hero__subtitle">
          Cours, fiches de révision, proofs of method, Anki, PDF et espaces interactifs.
        </p>
      </section>

      <section className="home-section" aria-labelledby="home-subjects-title">
        <h2 id="home-subjects-title" className="home-section__title">
          Matières
        </h2>
        <div className="subjects-grid">
          {catalog.subjects.map((subject) => {
            const sortedChapters = [...subject.chapters].sort((a, b) =>
              b.updatedAt.localeCompare(a.updatedAt),
            );
            const previewChapters = sortedChapters.slice(0, PREVIEW_CHAPTER_LIMIT);

            return (
              <article
                key={subject.slug}
                className="subject-card"
                data-subject={subject.slug}
              >
                <div className="subject-card__header">
                  <a
                    className="subject-card__title-link"
                    href={subjectHref(subject.slug)}
                  >
                    <h3 className="subject-card__title">{subject.name}</h3>
                  </a>
                  <span className="subject-card__count mono">
                    {formatChapterCount(subject.chapters.length)}
                  </span>
                </div>

                {previewChapters.length > 0 && (
                  <ul className="subject-card__chapters">
                    {previewChapters.map((chapter) => (
                      <li key={chapter.slug} className="subject-card__chapter-item">
                        <a
                          className="subject-card__chapter-link"
                          href={chapterHref(subject.slug, chapter.slug)}
                        >
                          <span className="subject-card__chapter-title">
                            <MathInlineText text={chapter.title} />
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="subject-card__footer">
                  <a className="subject-card__more-link" href={subjectHref(subject.slug)}>
                    Tout voir →
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="home-section" aria-labelledby="home-recent-title">
        <h2 id="home-recent-title" className="home-section__title">
          Dernières mises à jour
        </h2>
        <div className="recent-list" role="list">
          {recentChapters.map(({ subjectSlug, subjectName, chapter }) => {
            const badges = getChapterResourceBadges(chapter);
            return (
              <a
                key={`${subjectSlug}/${chapter.slug}`}
                role="listitem"
                className="recent-row"
                data-subject={subjectSlug}
                href={chapterHref(subjectSlug, chapter.slug)}
              >
                <div className="recent-row__main">
                  <div className="recent-row__heading">
                    <span className="badge badge--subject">{subjectName}</span>
                    <span className="recent-row__title">
                      <MathInlineText text={chapter.title} />
                    </span>
                  </div>
                  {badges.length > 0 && (
                    <div className="recent-row__meta" aria-label="Ressources disponibles">
                      {badges.map((badge) => (
                        <span key={badge.key} className="badge">
                          {badge.label}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <time className="recent-row__date mono" dateTime={chapter.updatedAt}>
                  {formatDate(chapter.updatedAt)}
                </time>
              </a>
            );
          })}
        </div>
      </section>
    </div>
  );
}
