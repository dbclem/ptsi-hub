import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  FILTERABLE_RESOURCE_OPTIONS,
  filterAndSearchChapters,
  getChapterResourceBadges,
  searchCatalog,
  type ChapterWithSubject,
  type FilterableResourceType,
  type LoadedCatalog,
  type SearchResultItem,
  type SearchResults,
} from '../catalog';
import { chapterHref, subjectHref } from '../router';
import { MathInlineText } from './MathContent';

export type ActiveResourceFilter = FilterableResourceType | 'all';

export interface ResourceActionDescriptor {
  label: string;
  href: string;
  variant: 'primary' | 'secondary';
  downloadFileName?: string;
}

function fileNameFromUrl(url: string): string {
  const parts = url.split('/');
  return parts[parts.length - 1] || 'fichier';
}

export function getResourceRowActions(
  entry: ChapterWithSubject,
  activeResource: ActiveResourceFilter,
): ResourceActionDescriptor[] {
  const { subjectSlug, chapter } = entry;
  const { ankiUrl, pdfUrl } = chapter.resources;
  const openChapter: ResourceActionDescriptor = {
    label: 'Ouvrir le chapitre',
    href: chapterHref(subjectSlug, chapter.slug),
    variant: 'secondary',
  };

  if (activeResource === 'ankiUrl' && ankiUrl) {
    return [
      {
        label: 'Télécharger .apkg',
        href: ankiUrl,
        variant: 'primary',
        downloadFileName: fileNameFromUrl(ankiUrl),
      },
      openChapter,
    ];
  }

  if (activeResource === 'pdfUrl' && pdfUrl) {
    return [
      {
        label: 'Télécharger PDF',
        href: pdfUrl,
        variant: 'secondary',
        downloadFileName: fileNameFromUrl(pdfUrl),
      },
      openChapter,
    ];
  }

  if (activeResource === 'fiche') {
    return [
      {
        label: 'Ouvrir la fiche',
        href: chapterHref(subjectSlug, chapter.slug, { tab: 'fiche' }),
        variant: 'secondary',
      },
    ];
  }

  if (activeResource === 'proofsOfMethod') {
    return [
      {
        label: 'Ouvrir Proofs',
        href: chapterHref(subjectSlug, chapter.slug, { tab: 'proofsOfMethod' }),
        variant: 'secondary',
      },
    ];
  }

  if (activeResource === 'interactiveId') {
    return [
      {
        label: 'Ouvrir l’espace 3D',
        href: chapterHref(subjectSlug, chapter.slug, { tab: 'interactiveId' }),
        variant: 'secondary',
      },
    ];
  }

  const actions: ResourceActionDescriptor[] = [];
  if (ankiUrl) {
    actions.push({
      label: 'Anki (.apkg)',
      href: ankiUrl,
      variant: 'primary',
      downloadFileName: fileNameFromUrl(ankiUrl),
    });
  }
  if (pdfUrl) {
    actions.push({
      label: 'PDF',
      href: pdfUrl,
      variant: 'secondary',
      downloadFileName: fileNameFromUrl(pdfUrl),
    });
  }
  actions.push(openChapter);
  return actions;
}

export function searchResultHref(item: SearchResultItem): string {
  switch (item.kind) {
    case 'subject':
      return subjectHref(item.subjectSlug);
    case 'theme':
      return subjectHref(item.subjectSlug, item.themeName);
    case 'chapter':
      return chapterHref(item.subjectSlug, item.chapterSlug);
    case 'section':
      return chapterHref(item.subjectSlug, item.chapterSlug, {
        tab: item.resourceKey,
        sectionId: item.sectionId,
      });
  }
}

export interface SearchGroupView {
  id: string;
  label: string;
  items: SearchResultItem[];
}

export function buildSearchGroups(results: SearchResults): SearchGroupView[] {
  const groups: SearchGroupView[] = [];
  if (results.subjects.length > 0) {
    groups.push({ id: 'subjects', label: 'Matières', items: results.subjects });
  }
  if (results.themes.length > 0) {
    groups.push({ id: 'themes', label: 'Thèmes', items: results.themes });
  }
  if (results.chapters.length > 0) {
    groups.push({ id: 'chapters', label: 'Chapitres', items: results.chapters });
  }
  if (results.sections.length > 0) {
    groups.push({ id: 'sections', label: 'Sections', items: results.sections });
  }
  return groups;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function navigateToHref(targetHref: string): void {
  if (window.location.hash === targetHref) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = targetHref;
  }
}

interface PaletteContentProps {
  baseId: string;
  catalog: LoadedCatalog;
  query: string;
  resourceType: ActiveResourceFilter;
  subjectSlug: string;
  hasQuery: boolean;
  hasActiveFilters: boolean;
  isGroupedSearchMode: boolean;
  searchResults: SearchResults;
  groups: SearchGroupView[];
  filteredChapters: ChapterWithSubject[];
  totalDisplayedCount: number;
  activeIndex: number;
  optionIdPrefix: string;
  countLabel: string;
  showCloseButton: boolean;
  onClose: () => void;
  onReset: () => void;
  onResourceTypeChange: (next: ActiveResourceFilter) => void;
  onSubjectSlugChange: (next: string) => void;
  onHoverIndex: (index: number) => void;
  onSelectSearchItem: (item: SearchResultItem) => void;
  onSelectChapter: (entry: ChapterWithSubject) => void;
}

function PaletteContent({
  baseId,
  catalog,
  resourceType,
  subjectSlug,
  hasQuery,
  hasActiveFilters,
  isGroupedSearchMode,
  searchResults,
  groups,
  filteredChapters,
  totalDisplayedCount,
  activeIndex,
  optionIdPrefix,
  countLabel,
  showCloseButton,
  onClose,
  onReset,
  onResourceTypeChange,
  onSubjectSlugChange,
  onHoverIndex,
  onSelectSearchItem,
  onSelectChapter,
}: PaletteContentProps) {
  let runningIndex = 0;

  return (
    <>
      <div className="search-panel__scope">
        <span>Titres et mots-clés · Filtres combinables</span>
        <div className="search-panel__scope-right">
          <span className="search-panel__count">{countLabel}</span>
          {showCloseButton && (
            <button
              type="button"
              className="search-panel__close-inline"
              onClick={onClose}
            >
              Fermer
            </button>
          )}
        </div>
      </div>

      <section className="search-palette__filters" aria-label="Filtres de ressources">
        <div className="search-palette__filter-group">
          <span className="search-palette__filter-label" id={`${baseId}-type-label`}>
            Type de ressource
          </span>
          <div
            className="resources-filter-chips"
            role="group"
            aria-labelledby={`${baseId}-type-label`}
          >
            <button
              type="button"
              className={`filter-chip filter-chip--compact${
                resourceType === 'all' ? ' filter-chip--active' : ''
              }`}
              aria-pressed={resourceType === 'all'}
              onClick={() => onResourceTypeChange('all')}
            >
              Tous
            </button>
            {FILTERABLE_RESOURCE_OPTIONS.map((option) => {
              const isActive = resourceType === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  className={`filter-chip filter-chip--compact${
                    isActive ? ' filter-chip--active' : ''
                  }`}
                  aria-pressed={isActive}
                  onClick={() => onResourceTypeChange(option.key)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="search-palette__filter-row">
          <div className="search-palette__filter-group search-palette__filter-group--subject">
            <label
              htmlFor={`${baseId}-subject-select`}
              className="search-palette__filter-label"
              id={`${baseId}-subject-label`}
            >
              Matière
            </label>

            <div
              className="resources-filter-chips search-palette__subject-chips"
              role="group"
              aria-labelledby={`${baseId}-subject-label`}
            >
              <button
                type="button"
                className={`filter-chip filter-chip--compact${
                  subjectSlug === 'all' ? ' filter-chip--active' : ''
                }`}
                aria-pressed={subjectSlug === 'all'}
                onClick={() => onSubjectSlugChange('all')}
              >
                Toutes
              </button>
              {catalog.subjects.map((subject) => {
                const isActive = subjectSlug === subject.slug;
                return (
                  <button
                    key={subject.slug}
                    type="button"
                    className={`filter-chip filter-chip--compact${
                      isActive ? ' filter-chip--active' : ''
                    }`}
                    aria-pressed={isActive}
                    onClick={() => onSubjectSlugChange(subject.slug)}
                  >
                    {subject.name}
                  </button>
                );
              })}
            </div>

            <select
              id={`${baseId}-subject-select`}
              className="search-palette__subject-select"
              value={subjectSlug}
              onChange={(event) => onSubjectSlugChange(event.target.value)}
            >
              <option value="all">Toutes les matières</option>
              {catalog.subjects.map((subject) => (
                <option key={subject.slug} value={subject.slug}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>

          {(hasQuery || hasActiveFilters) && (
            <button
              type="button"
              className="btn btn--secondary search-palette__reset"
              onClick={onReset}
            >
              Réinitialiser
            </button>
          )}
        </div>
      </section>

      <div className="search-palette__body">
        {totalDisplayedCount === 0 ? (
          <div className="search-empty">
            <p className="search-empty__title">
              {isGroupedSearchMode
                ? `Aucun titre ni mot-clé ne correspond à « ${searchResults.query} ».`
                : 'Aucun chapitre publié ne correspond à cette combinaison de filtres.'}
            </p>
            <p className="search-empty__hint">
              {isGroupedSearchMode
                ? 'Essayez un nom de matière, de thème, de chapitre ou un mot-clé.'
                : 'Modifiez la requête ou réinitialisez les filtres actifs.'}
            </p>
            {(hasQuery || hasActiveFilters) && (
              <button
                type="button"
                className="btn btn--secondary search-empty__reset"
                onClick={onReset}
              >
                Réinitialiser
              </button>
            )}
          </div>
        ) : isGroupedSearchMode ? (
          groups.map((group) => (
            <div key={group.id} className="search-group" role="group" aria-label={group.label}>
              <p className="search-group__title">{group.label}</p>
              <ul className="search-group__list">
                {group.items.map((item) => {
                  const itemIndex = runningIndex;
                  runningIndex += 1;
                  const isActive = itemIndex === activeIndex;
                  const optionId = `${optionIdPrefix}-${itemIndex}`;
                  const href = searchResultHref(item);
                  const key =
                    item.kind === 'section'
                      ? `${item.kind}-${item.subjectSlug}-${item.chapterSlug}-${item.resourceKey}-${item.sectionId}`
                      : item.kind === 'chapter'
                        ? `${item.kind}-${item.subjectSlug}-${item.chapterSlug}`
                        : item.kind === 'theme'
                          ? `${item.kind}-${item.subjectSlug}-${item.themeName}`
                          : `${item.kind}-${item.subjectSlug}`;

                  return (
                    <li key={key} role="presentation">
                      <a
                        id={optionId}
                        href={href}
                        className={`search-result${isActive ? ' search-result--active' : ''}`}
                        onMouseEnter={() => onHoverIndex(itemIndex)}
                        onClick={(event) => {
                          event.preventDefault();
                          onSelectSearchItem(item);
                        }}
                      >
                        <span className="search-result__main">
                          <span className="search-result__title">
                            <MathInlineText text={item.title} />
                          </span>
                          {item.kind === 'section' && (
                            <span className="badge">{item.resourceLabel}</span>
                          )}
                        </span>
                        <span className="search-result__meta">
                          <span className="search-result__context">{item.context}</span>
                          {item.kind === 'chapter' && item.matchedKeyword && (
                            <span className="search-result__keyword">
                              {item.matchedKeyword}
                            </span>
                          )}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        ) : (
          <div className="search-palette__list" role="list">
            {filteredChapters.map((entry, idx) => {
              const { subjectSlug: sSlug, subjectName, chapter } = entry;
              const badges = getChapterResourceBadges(chapter);
              const actions = getResourceRowActions(entry, resourceType);
              const eyebrow = chapter.theme
                ? `${subjectName.toUpperCase()} • ${chapter.theme.toUpperCase()}`
                : subjectName.toUpperCase();
              const isActive = idx === activeIndex;
              const optionId = `${optionIdPrefix}-${idx}`;

              return (
                <article
                  key={`${sSlug}-${chapter.slug}`}
                  id={optionId}
                  role="listitem"
                  className={`palette-row${isActive ? ' palette-row--active' : ''}`}
                  onMouseEnter={() => onHoverIndex(idx)}
                >
                  <div className="palette-row__info">
                    <span className="palette-row__context mono">{eyebrow}</span>
                    <a
                      className="palette-row__title"
                      href={chapterHref(sSlug, chapter.slug)}
                      onClick={(event) => {
                        event.preventDefault();
                        onSelectChapter(entry);
                      }}
                    >
                      <MathInlineText text={chapter.title} />
                    </a>
                    {badges.length > 0 && (
                      <div className="palette-row__badges" aria-label="Ressources disponibles">
                        {badges.map((badge) => {
                          const isHighlighted =
                            resourceType !== 'all' && badge.key === resourceType;
                          return (
                            <span
                              key={badge.key}
                              className={`badge${isHighlighted ? ' badge--accent' : ''}`}
                            >
                              {badge.label}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="palette-row__actions">
                    {actions.map((action) => (
                      <a
                        key={`${action.label}-${action.href}`}
                        className={`btn btn--${action.variant} palette-row__btn`}
                        href={action.href}
                        download={action.downloadFileName}
                        onClick={() => {
                          if (!action.downloadFileName) {
                            onClose();
                          }
                        }}
                      >
                        {action.label}
                      </a>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

export function useGlobalSearch(catalog: LoadedCatalog) {
  const [isOpen, setIsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [resourceType, setResourceType] = useState<ActiveResourceFilter>('all');
  const [subjectSlug, setSubjectSlug] = useState<string>('all');
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mobilePanelRef = useRef<HTMLDivElement | null>(null);
  const desktopInputRef = useRef<HTMLInputElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileTriggerRef = useRef<HTMLButtonElement | null>(null);

  const baseId = useId();
  const desktopInputId = `${baseId}-desktop-input`;
  const mobileInputId = `${baseId}-mobile-input`;
  const desktopPanelId = `${baseId}-desktop-panel`;
  const mobilePanelId = `${baseId}-mobile-panel`;
  const optionIdPrefix = `${baseId}-opt`;

  const hasActiveFilters = resourceType !== 'all' || subjectSlug !== 'all';
  const hasQuery = query.trim().length > 0;
  const isGroupedSearchMode = hasQuery && !hasActiveFilters;

  const searchResults = useMemo(
    () => searchCatalog(catalog, query),
    [catalog, query],
  );
  const groups = useMemo(
    () => buildSearchGroups(searchResults),
    [searchResults],
  );
  const flatSearchItems = useMemo(
    () => groups.flatMap((g) => g.items),
    [groups],
  );

  const filteredChapters = useMemo(
    () =>
      filterAndSearchChapters(catalog, {
        resourceType,
        subjectSlug,
        query,
      }),
    [catalog, resourceType, subjectSlug, query],
  );

  const totalDisplayedCount = isGroupedSearchMode
    ? searchResults.totalCount
    : filteredChapters.length;

  const navigableCount = isGroupedSearchMode
    ? flatSearchItems.length
    : filteredChapters.length;

  useEffect(() => {
    setActiveIndex(navigableCount > 0 ? 0 : -1);
  }, [query, resourceType, subjectSlug, isOpen, mobileOpen, navigableCount]);

  useEffect(() => {
    if (mobileOpen) {
      mobileInputRef.current?.focus();
    }
  }, [mobileOpen]);

  useEffect(() => {
    if (!(isOpen || mobileOpen) || activeIndex < 0) return;
    const activeEl = document.getElementById(`${optionIdPrefix}-${activeIndex}`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, isOpen, mobileOpen, optionIdPrefix]);

  useEffect(() => {
    const onGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      const isSlash =
        event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey;
      const isModK =
        (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k';

      if (isSlash || isModK) {
        if (isEditableElement(event.target)) {
          return;
        }
        event.preventDefault();
        if (window.innerWidth < 768) {
          setMobileOpen(true);
        } else {
          setIsOpen(true);
          desktopInputRef.current?.focus();
        }
        return;
      }

      if (event.key === 'Escape' && (isOpen || mobileOpen)) {
        event.preventDefault();
        const wasMobile = mobileOpen;
        setIsOpen(false);
        setMobileOpen(false);
        if (wasMobile) {
          mobileTriggerRef.current?.focus();
        } else {
          desktopInputRef.current?.blur();
        }
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [isOpen, mobileOpen]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        containerRef.current?.contains(target) ||
        mobilePanelRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Verrouille le scroll arrière-plan uniquement sur le tiroir Mobile
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const closeDesktop = () => {
    setIsOpen(false);
    desktopInputRef.current?.blur();
  };

  const closeMobile = () => {
    setMobileOpen(false);
    mobileTriggerRef.current?.focus();
  };

  const resetAll = () => {
    setQuery('');
    setResourceType('all');
    setSubjectSlug('all');
    if (mobileOpen) {
      mobileInputRef.current?.focus();
    } else {
      desktopInputRef.current?.focus();
    }
  };

  const handleSelectSearchItem = (item: SearchResultItem) => {
    const targetHref = searchResultHref(item);
    setIsOpen(false);
    setMobileOpen(false);
    navigateToHref(targetHref);
  };

  const handleSelectChapter = (entry: ChapterWithSubject) => {
    const targetHref = chapterHref(entry.subjectSlug, entry.chapter.slug);
    setIsOpen(false);
    setMobileOpen(false);
    navigateToHref(targetHref);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (mobileOpen) {
        closeMobile();
      } else {
        closeDesktop();
      }
      return;
    }

    if (navigableCount === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!mobileOpen) setIsOpen(true);
      setActiveIndex((prev) => (prev + 1) % navigableCount);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!mobileOpen) setIsOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? navigableCount - 1 : prev - 1));
    } else if (event.key === 'Enter' && activeIndex >= 0 && activeIndex < navigableCount) {
      event.preventDefault();
      if (isGroupedSearchMode) {
        handleSelectSearchItem(flatSearchItems[activeIndex]);
      } else {
        handleSelectChapter(filteredChapters[activeIndex]);
      }
    }
  };

  const liveStatus =
    isOpen || mobileOpen
      ? isGroupedSearchMode
        ? `${searchResults.totalCount} ${searchResults.totalCount <= 1 ? 'résultat' : 'résultats'}`
        : `${filteredChapters.length} ${filteredChapters.length <= 1 ? 'chapitre publié' : 'chapitres publiés'}`
      : '';

  const countLabel = isGroupedSearchMode
    ? `${searchResults.totalCount} ${searchResults.totalCount <= 1 ? 'résultat' : 'résultats'}`
    : `${filteredChapters.length} ${filteredChapters.length <= 1 ? 'chapitre publié' : 'chapitres publiés'}`;

  return {
    liveStatus,
    headerControl: (
      <div
        ref={containerRef}
        className={`global-search${isOpen ? ' global-search--open' : ''}`}
      >
        <div className="global-search__desktop">
          <label htmlFor={desktopInputId} className="sr-only">
            Rechercher un titre ou mot-clé
          </label>
          <input
            ref={desktopInputRef}
            id={desktopInputId}
            type="search"
            aria-expanded={isOpen}
            aria-controls={desktopPanelId}
            className="global-search__input"
            placeholder="Rechercher ou filtrer…"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleInputKeyDown}
          />
          {query.length === 0 ? (
            <kbd className="global-search__shortcut" aria-hidden="true">
              /
            </kbd>
          ) : (
            <button
              type="button"
              className="global-search__clear"
              aria-label="Effacer la recherche"
              onClick={() => {
                setQuery('');
                desktopInputRef.current?.focus();
              }}
            >
              ×
            </button>
          )}
        </div>

        {isOpen && (
          <div
            id={desktopPanelId}
            className="search-palette search-palette--desktop"
            role="region"
            aria-label="Recherche et filtres de ressources"
          >
            <PaletteContent
              baseId={`${baseId}-desk`}
              catalog={catalog}
              query={query}
              resourceType={resourceType}
              subjectSlug={subjectSlug}
              hasQuery={hasQuery}
              hasActiveFilters={hasActiveFilters}
              isGroupedSearchMode={isGroupedSearchMode}
              searchResults={searchResults}
              groups={groups}
              filteredChapters={filteredChapters}
              totalDisplayedCount={totalDisplayedCount}
              activeIndex={activeIndex}
              optionIdPrefix={optionIdPrefix}
              countLabel={countLabel}
              showCloseButton
              onClose={closeDesktop}
              onReset={resetAll}
              onResourceTypeChange={setResourceType}
              onSubjectSlugChange={setSubjectSlug}
              onHoverIndex={setActiveIndex}
              onSelectSearchItem={handleSelectSearchItem}
              onSelectChapter={handleSelectChapter}
            />
          </div>
        )}

        <button
          ref={mobileTriggerRef}
          type="button"
          className="search-trigger--mobile"
          aria-expanded={mobileOpen}
          aria-controls={mobilePanelId}
          aria-label={mobileOpen ? 'Fermer la recherche' : 'Ouvrir la recherche'}
          onClick={() => setMobileOpen((prev) => !prev)}
        >
          {mobileOpen ? 'Fermer' : 'Rechercher'}
        </button>
      </div>
    ),
    paletteModal: mobileOpen ? (
      <div
        id={mobilePanelId}
        ref={mobilePanelRef}
        className="search-palette search-palette--mobile"
        role="dialog"
        aria-modal="true"
        aria-label="Recherche et filtres de ressources"
      >
        <div className="search-palette__header">
          <div className="search-palette__input-wrap">
            <label htmlFor={mobileInputId} className="sr-only">
              Rechercher un titre ou mot-clé
            </label>
            <input
              ref={mobileInputRef}
              id={mobileInputId}
              type="search"
              className="search-palette__input"
              placeholder="Rechercher un titre ou mot-clé…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleInputKeyDown}
            />
            {query.length > 0 && (
              <button
                type="button"
                className="global-search__clear"
                aria-label="Effacer la recherche"
                onClick={() => {
                  setQuery('');
                  mobileInputRef.current?.focus();
                }}
              >
                ×
              </button>
            )}
          </div>
          <button
            type="button"
            className="btn btn--secondary search-palette__close"
            onClick={closeMobile}
          >
            Fermer
          </button>
        </div>

        <PaletteContent
          baseId={`${baseId}-mob`}
          catalog={catalog}
          query={query}
          resourceType={resourceType}
          subjectSlug={subjectSlug}
          hasQuery={hasQuery}
          hasActiveFilters={hasActiveFilters}
          isGroupedSearchMode={isGroupedSearchMode}
          searchResults={searchResults}
          groups={groups}
          filteredChapters={filteredChapters}
          totalDisplayedCount={totalDisplayedCount}
          activeIndex={activeIndex}
          optionIdPrefix={optionIdPrefix}
          countLabel={countLabel}
          showCloseButton={false}
          onClose={closeMobile}
          onReset={resetAll}
          onResourceTypeChange={setResourceType}
          onSubjectSlugChange={setSubjectSlug}
          onHoverIndex={setActiveIndex}
          onSelectSearchItem={handleSelectSearchItem}
          onSelectChapter={handleSelectChapter}
        />
      </div>
    ) : null,
  };
}
