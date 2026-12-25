import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import type { SearchResultItem } from '../../catalog';
import { MathInlineText } from '../../components/MathContent';
import type { AdminDataset } from '../../data/backend';
import {
  buildAdminSearchGroups,
  resolveAdminSearchTarget,
  searchAdminDataset,
  type AdminSearchTarget,
} from './adminSearchHelpers';

interface AdminSearchProps {
  dataset: AdminDataset;
  disabled?: boolean;
  onSelectTarget: (target: AdminSearchTarget) => void;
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

function getResultItemKey(item: SearchResultItem): string {
  switch (item.kind) {
    case 'subject':
      return `subject-${item.subjectSlug}`;
    case 'theme':
      return `theme-${item.subjectSlug}-${item.themeName}`;
    case 'chapter':
      return `chapter-${item.subjectSlug}-${item.chapterSlug}`;
    case 'section':
      return `section-${item.subjectSlug}-${item.chapterSlug}-${item.resourceKey}-${item.sectionId}`;
  }
}

export function AdminSearch({
  dataset,
  disabled = false,
  onSelectTarget,
}: AdminSearchProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const baseId = useId();
  const inputId = `${baseId}-input`;
  const panelId = `${baseId}-panel`;
  const optionIdPrefix = `${baseId}-opt`;

  const hasQuery = query.trim().length > 0;

  const results = useMemo(
    () => searchAdminDataset(dataset, query),
    [dataset, query],
  );

  const groups = useMemo(() => buildAdminSearchGroups(results), [results]);
  const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);

  const showPanel = isOpen && hasQuery;

  useEffect(() => {
    setActiveIndex(flatItems.length > 0 ? 0 : -1);
  }, [query, showPanel, flatItems.length]);

  useEffect(() => {
    if (!showPanel || activeIndex < 0) return;
    const activeEl = document.getElementById(`${optionIdPrefix}-${activeIndex}`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, showPanel, optionIdPrefix]);

  // Raccourci global `/` (hors champ éditable) et fermeture `Escape`
  useEffect(() => {
    const onGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        event.key === '/' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        if (disabled || isEditableElement(event.target)) {
          return;
        }
        event.preventDefault();
        inputRef.current?.focus();
        if (query.trim().length > 0) {
          setIsOpen(true);
        }
        return;
      }

      if (event.key === 'Escape' && showPanel) {
        event.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [disabled, query, showPanel]);

  // Fermeture au clic extérieur
  useEffect(() => {
    if (!showPanel) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target || containerRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [showPanel]);

  const handleSelectItem = (item: SearchResultItem) => {
    const target = resolveAdminSearchTarget(dataset, item);
    setIsOpen(false);
    if (target) {
      onSelectTarget(target);
    }
  };

  const handleClear = () => {
    setQuery('');
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
      return;
    }

    if (!showPanel || flatItems.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? flatItems.length - 1 : prev - 1));
    } else if (
      event.key === 'Enter' &&
      activeIndex >= 0 &&
      activeIndex < flatItems.length
    ) {
      event.preventDefault();
      handleSelectItem(flatItems[activeIndex]);
    }
  };

  const countLabel = `${results.totalCount} ${
    results.totalCount <= 1 ? 'résultat' : 'résultats'
  }`;

  let runningIndex = 0;

  return (
    <div ref={containerRef} className="admin-search">
      <div className="admin-search__field">
        <label htmlFor={inputId} className="sr-only">
          Rechercher dans l’administration (matières, thèmes, chapitres publiés et brouillons)
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="search"
          className="admin-search__input"
          placeholder="Rechercher matière, thème, chapitre (publiés et brouillons)…"
          value={query}
          disabled={disabled}
          aria-expanded={showPanel}
          aria-controls={panelId}
          onFocus={() => {
            if (hasQuery) {
              setIsOpen(true);
            }
          }}
          onChange={(event) => {
            const nextValue = event.target.value;
            setQuery(nextValue);
            setIsOpen(nextValue.trim().length > 0);
          }}
          onKeyDown={handleInputKeyDown}
        />

        {query.length === 0 ? (
          <kbd className="admin-search__shortcut" aria-hidden="true">
            /
          </kbd>
        ) : (
          <button
            type="button"
            className="admin-search__clear"
            aria-label="Effacer la recherche"
            onClick={handleClear}
          >
            ×
          </button>
        )}
      </div>

      <span className="sr-only" role="status" aria-live="polite">
        {showPanel ? countLabel : ''}
      </span>

      {showPanel && (
        <div
          id={panelId}
          className="admin-search__panel"
          role="region"
          aria-label="Résultats de recherche administration"
        >
          <div className="admin-search__panel-header">
            <span>Publiés et brouillons · Titres et mots-clés</span>
            <span className="admin-search__count mono">{countLabel}</span>
          </div>

          {results.totalCount === 0 ? (
            <div className="admin-search__empty">
              <p className="admin-search__empty-text">
                Aucun élément (publié ou brouillon) ne correspond à « {results.query} ».
              </p>
              <button
                type="button"
                className="btn btn--secondary admin-search__empty-btn"
                onClick={handleClear}
              >
                Effacer
              </button>
            </div>
          ) : (
            groups.map((group) => (
              <div
                key={group.id}
                className="admin-search__group"
                role="group"
                aria-label={group.label}
              >
                <p className="admin-search__group-title mono">{group.label}</p>
                <ul className="admin-search__list">
                  {group.items.map((item) => {
                    const itemIndex = runningIndex;
                    runningIndex += 1;
                    const isActive = itemIndex === activeIndex;
                    const optionId = `${optionIdPrefix}-${itemIndex}`;

                    return (
                      <li key={getResultItemKey(item)} role="presentation">
                        <button
                          id={optionId}
                          type="button"
                          className={`admin-search__item${
                            isActive ? ' admin-search__item--active' : ''
                          }`}
                          onMouseEnter={() => setActiveIndex(itemIndex)}
                          onClick={() => handleSelectItem(item)}
                        >
                          <span className="admin-search__item-main">
                            <span className="admin-search__item-title">
                              <MathInlineText text={item.title} />
                            </span>
                            <span className="admin-search__item-badges">
                              {item.kind === 'section' && (
                                <span className="badge">{item.resourceLabel}</span>
                              )}
                              {(item.kind === 'chapter' || item.kind === 'section') && (
                                <span
                                  className={`badge ${
                                    item.status === 'published'
                                      ? 'badge--ok'
                                      : 'badge--warn'
                                  }`}
                                >
                                  {item.status === 'published' ? 'Publié' : 'Brouillon'}
                                </span>
                              )}
                            </span>
                          </span>
                          <span className="admin-search__item-meta">
                            <span className="admin-search__item-context">
                              {item.context}
                            </span>
                            {item.kind === 'chapter' && item.matchedKeyword && (
                              <span className="admin-search__item-keyword mono">
                                {item.matchedKeyword}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
