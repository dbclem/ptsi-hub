import { useEffect, useRef, useState } from 'react';
import type { Chapter, ChapterWithSubject, ContentSection } from '../catalog';
import { InteractiveFallback, InteractivePanel } from '../components/InteractivePanel';
import { MathContent, MathInlineText } from '../components/MathContent';
import { getInteractiveModule } from '../components/interactiveRegistry';

export type ChapterTabKey = 'cours' | 'fiche' | 'proofsOfMethod' | 'interactiveId';

export interface ChapterTab {
  key: ChapterTabKey;
  label: string;
}

const TAB_DEFINITIONS: ReadonlyArray<ChapterTab> = [
  { key: 'cours', label: 'Cours' },
  { key: 'fiche', label: 'Fiche de révision' },
  { key: 'proofsOfMethod', label: 'Proofs of method' },
  { key: 'interactiveId', label: 'Espace 3D' },
];

export function getAvailableChapterTabs(chapter: Chapter): ChapterTab[] {
  return TAB_DEFINITIONS.filter(({ key }) => {
    if (key === 'interactiveId') {
      return Boolean(chapter.resources.interactiveId);
    }
    const resource = chapter.resources[key];
    return Boolean(resource && resource.sections.length > 0);
  });
}

export function getDefaultChapterTab(chapter: Chapter): ChapterTabKey | null {
  const tabs = getAvailableChapterTabs(chapter);
  if (tabs.length === 0) return null;
  const coursTab = tabs.find((t) => t.key === 'cours');
  return coursTab ? coursTab.key : tabs[0].key;
}

export function getCourseSections(chapter: Chapter): ContentSection[] {
  return chapter.resources.cours?.sections ?? [];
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

function fileNameFromUrl(url: string): string {
  const parts = url.split('/');
  return parts[parts.length - 1] || 'fichier';
}

function CourseSections({ sections }: { sections: ContentSection[] }) {
  return (
    <div className="chapter-sections">
      {sections.map((section) => (
        <section key={section.id} id={section.id} className="chapter-section">
          {section.level === 3 ? (
            <h3 className="chapter-section__heading chapter-section__heading--h3">
              <MathInlineText text={section.title} />
            </h3>
          ) : (
            <h2 className="chapter-section__heading chapter-section__heading--h2">
              <MathInlineText text={section.title} />
            </h2>
          )}
          <MathContent content={section.content} />
        </section>
      ))}
    </div>
  );
}

function CalloutSections({
  sections,
  variant = 'default',
}: {
  sections: ContentSection[];
  variant?: 'default' | 'method' | 'warning';
}) {
  const variantClass =
    variant === 'warning'
      ? ' callout--warning'
      : variant === 'method'
        ? ' callout--method'
        : '';

  return (
    <div className="chapter-callouts">
      {sections.map((section) => (
        <section key={section.id} id={section.id} className={`callout${variantClass}`}>
          <h2 className="callout__title">
            <MathInlineText text={section.title} />
          </h2>
          <MathContent content={section.content} />
        </section>
      ))}
    </div>
  );
}

interface ChapterPageProps {
  entry: ChapterWithSubject;
  initialTab?: ChapterTabKey;
  initialSectionId?: string;
}

export function ChapterPage({ entry, initialTab, initialSectionId }: ChapterPageProps) {
  const { subjectSlug, subjectName, chapter } = entry;
  const tabs = getAvailableChapterTabs(chapter);
  const defaultTab = getDefaultChapterTab(chapter);
  const resolvedInitialTab =
    initialTab && tabs.some((t) => t.key === initialTab) ? initialTab : defaultTab;
  const [activeTab, setActiveTab] = useState<ChapterTabKey | null>(resolvedInitialTab);
  const mobileTocRef = useRef<HTMLDetailsElement | null>(null);

  useEffect(() => {
    const nextTab =
      initialTab && tabs.some((t) => t.key === initialTab)
        ? initialTab
        : getDefaultChapterTab(chapter);
    setActiveTab(nextTab);
  }, [subjectSlug, chapter.slug, initialTab]);

  const currentTab: ChapterTabKey | null =
    activeTab && tabs.some((t) => t.key === activeTab) ? activeTab : defaultTab;

  const courseSections = getCourseSections(chapter);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(
    courseSections[0]?.id ?? null,
  );
  const pendingScrollIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!initialSectionId) return;
    const targetEl = document.getElementById(initialSectionId);
    if (targetEl) {
      if (currentTab === 'cours') {
        setActiveSectionId(initialSectionId);
      }
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [subjectSlug, chapter.slug, currentTab, initialSectionId]);

  useEffect(() => {
    setActiveSectionId(courseSections[0]?.id ?? null);
    if (
      currentTab !== 'cours' ||
      courseSections.length === 0 ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }

    if (pendingScrollIdRef.current) {
      const targetId = pendingScrollIdRef.current;
      pendingScrollIdRef.current = null;
      setActiveSectionId(targetId);
      const targetEl = document.getElementById(targetId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0 && visible[0].target.id) {
          setActiveSectionId(visible[0].target.id);
        }
      },
      { rootMargin: '-80px 0px -65% 0px', threshold: 0 },
    );

    for (const section of courseSections) {
      const el = document.getElementById(section.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [subjectSlug, chapter.slug, currentTab]);

  const scrollToCourseSection = (sectionId: string, closeMobileToc = false) => {
    if (closeMobileToc && mobileTocRef.current) {
      mobileTocRef.current.open = false;
    }
    if (currentTab !== 'cours') {
      pendingScrollIdRef.current = sectionId;
      setActiveTab('cours');
      return;
    }
    setActiveSectionId(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const { ankiUrl, pdfUrl } = chapter.resources;
  const hasDownloads = Boolean(ankiUrl || pdfUrl);
  const hasSidebar = courseSections.length > 0 || tabs.length > 0 || hasDownloads;

  const eyebrow = chapter.theme
    ? `${subjectName.toUpperCase()} • ${chapter.theme.toUpperCase()}`
    : subjectName.toUpperCase();

  return (
    <div
      className={`chapter-layout${hasSidebar ? '' : ' chapter-layout--single'}`}
      data-subject={subjectSlug}
    >
      <article className="chapter-reading-card">
        <header className="chapter-header">
          <span className="chapter-eyebrow mono">{eyebrow}</span>
          <h1>
            <MathInlineText text={chapter.title} />
          </h1>
          <p className="chapter-updated">
            Mis à jour le{' '}
            <time className="mono" dateTime={chapter.updatedAt}>
              {formatDate(chapter.updatedAt)}
            </time>
          </p>
        </header>

        {tabs.length > 0 && (
          <nav className="chapter-tabs" aria-label="Ressources du chapitre" role="tablist">
            {tabs.map((tab) => {
              const isSelected = currentTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`chapter-tab${isSelected ? ' chapter-tab--active' : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        )}

        {hasDownloads && (
          <div
            className="chapter-downloads chapter-downloads--mobile"
            aria-label="Téléchargements du chapitre"
          >
            {ankiUrl && (
              <a
                className="btn btn--primary"
                href={ankiUrl}
                download={fileNameFromUrl(ankiUrl)}
              >
                Anki (.apkg)
              </a>
            )}
            {pdfUrl && (
              <a
                className="btn btn--secondary"
                href={pdfUrl}
                download={fileNameFromUrl(pdfUrl)}
              >
                Télécharger PDF
              </a>
            )}
          </div>
        )}

        {courseSections.length > 0 && (
          <details ref={mobileTocRef} className="mobile-toc">
            <summary className="mobile-toc__summary">Sommaire du cours</summary>
            <ul className="toc-list">
              {courseSections.map((section) => {
                const isActive = currentTab === 'cours' && activeSectionId === section.id;
                return (
                  <li key={section.id} className="toc-list__item">
                    <button
                      type="button"
                      className={`toc-link${section.level === 3 ? ' toc-link--sub' : ''}${
                        isActive ? ' toc-link--active' : ''
                      }`}
                      onClick={() => scrollToCourseSection(section.id, true)}
                    >
                      <MathInlineText text={section.title} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        )}

        <div className="chapter-body">
          {currentTab === 'cours' && chapter.resources.cours && (
            <CourseSections sections={chapter.resources.cours.sections} />
          )}

          {currentTab === 'fiche' && chapter.resources.fiche && (
            <CalloutSections sections={chapter.resources.fiche.sections} />
          )}

          {currentTab === 'proofsOfMethod' && chapter.resources.proofsOfMethod && (
            <CalloutSections
              sections={chapter.resources.proofsOfMethod.sections}
              variant="warning"
            />
          )}

          {currentTab === 'interactiveId' && chapter.resources.interactiveId && (() => {
            const mod = getInteractiveModule(chapter.resources.interactiveId);
            if (!mod) {
              return <InteractiveFallback id={chapter.resources.interactiveId} inline={false} />;
            }
            const InteractiveComponent = mod.component;
            if (mod.selfFramed) {
              return <InteractiveComponent inline={false} />;
            }
            return (
              <InteractivePanel
                title={mod.label}
                theme={mod.theme}
                badge={mod.badge}
                inline={false}
              >
                <InteractiveComponent inline={false} />
              </InteractivePanel>
            );
          })()}
        </div>
      </article>

      {hasSidebar && (
        <aside className="chapter-sidebar" aria-label="Navigation du chapitre">
          <div className="chapter-sidebar__card">
            {courseSections.length > 0 && (
              <section className="sidebar-section" aria-labelledby="sidebar-toc-heading">
                <h2 id="sidebar-toc-heading" className="sidebar-section__title">
                  Sommaire du cours
                </h2>
                <ul className="toc-list">
                  {courseSections.map((section) => {
                    const isActive = currentTab === 'cours' && activeSectionId === section.id;
                    return (
                      <li key={section.id} className="toc-list__item">
                        <button
                          type="button"
                          className={`toc-link${section.level === 3 ? ' toc-link--sub' : ''}${
                            isActive ? ' toc-link--active' : ''
                          }`}
                          onClick={() => scrollToCourseSection(section.id)}
                        >
                          <MathInlineText text={section.title} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {tabs.length > 0 && (
              <section className="sidebar-section" aria-labelledby="sidebar-resources-heading">
                <h2 id="sidebar-resources-heading" className="sidebar-section__title">
                  Ressources du chapitre
                </h2>
                <ul className="toc-list">
                  {tabs.map((tab) => {
                    const isActive = currentTab === tab.key;
                    return (
                      <li key={tab.key} className="toc-list__item">
                        <button
                          type="button"
                          className={`toc-link${isActive ? ' toc-link--active' : ''}`}
                          onClick={() => setActiveTab(tab.key)}
                        >
                          {tab.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {hasDownloads && (
              <section className="sidebar-section" aria-labelledby="sidebar-downloads-heading">
                <h2 id="sidebar-downloads-heading" className="sidebar-section__title">
                  Téléchargements
                </h2>
                <div className="sidebar-downloads">
                  {ankiUrl && (
                    <a
                      className="btn btn--primary sidebar-downloads__btn"
                      href={ankiUrl}
                      download={fileNameFromUrl(ankiUrl)}
                    >
                      Anki (.apkg)
                    </a>
                  )}
                  {pdfUrl && (
                    <a
                      className="btn btn--secondary sidebar-downloads__btn"
                      href={pdfUrl}
                      download={fileNameFromUrl(pdfUrl)}
                    >
                      Télécharger PDF
                    </a>
                  )}
                </div>
              </section>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
