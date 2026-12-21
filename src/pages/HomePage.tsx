import { getChapterResourceBadges, type LoadedCatalog } from '../catalog';
import { chapterHref, subjectHref } from '../router';

interface HomePageProps {
  catalog: LoadedCatalog;
}

const PREVIEW_CHAPTER_LIMIT = 4;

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
  const recentChapters = catalog.getRecentChapters();

  return (
    <div className="home-page">
      <section className="home-hero">
        <h1>Ressources PTSI</h1>
        <p className="home-hero__subtitle">
          Cours, fiches de révision, proofs of method, paquets Anki, PDF et espaces visuels interactifs.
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
            const hasMore = sortedChapters.length > PREVIEW_CHAPTER_LIMIT;

            return (
              <article key={subject.slug} className="subject-card">
                <a className="subject-card__header" href={subjectHref(subject.slug)}>
                  <div className="subject-card__title-row">
                    <h3 className="subject-card__title">{subject.name}</h3>
                    <span className="subject-card__meta">
                      {subject.category} · {formatChapterCount(subject.chapters.length)}
                    </span>
                  </div>
                </a>

                <ul className="subject-card__chapters">
                  {previewChapters.map((chapter) => {
                    const badges = getChapterResourceBadges(chapter);
                    return (
                      <li key={chapter.slug} className="subject-card__chapter-item">
                        <a
                          className="subject-card__chapter-link"
                          href={chapterHref(subject.slug, chapter.slug)}
                        >
                          <span className="subject-card__chapter-title">{chapter.title}</span>
                          {badges.length > 0 && (
                            <span className="badge-list" aria-label="Ressources disponibles">
                              {badges.map((badge) => (
                                <span key={badge.key} className="badge">
                                  {badge.label}
                                </span>
                              ))}
                            </span>
                          )}
                        </a>
                      </li>
                    );
                  })}
                </ul>

                {hasMore && (
                  <div className="subject-card__footer">
                    <a className="subject-card__more-link" href={subjectHref(subject.slug)}>
                      Voir toute la matière
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="home-section" aria-labelledby="home-recent-title">
        <h2 id="home-recent-title" className="home-section__title">
          Derniers chapitres mis à jour
        </h2>
        <div className="recent-list" role="list">
          {recentChapters.map(({ subjectSlug, subjectName, chapter }) => {
            const badges = getChapterResourceBadges(chapter);
            return (
              <a
                key={`${subjectSlug}/${chapter.slug}`}
                role="listitem"
                className="recent-row"
                href={chapterHref(subjectSlug, chapter.slug)}
              >
                <div className="recent-row__main">
                  <span className="recent-row__title">{chapter.title}</span>
                  <div className="recent-row__meta">
                    <span className="badge badge--subject">{subjectName}</span>
                    {badges.map((badge) => (
                      <span key={badge.key} className="badge">
                        {badge.label}
                      </span>
                    ))}
                  </div>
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
