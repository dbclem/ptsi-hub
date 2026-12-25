import { hasResource, isPublishedChapter, type LoadedCatalog } from './loader';
import type {
  ChapterStatus,
  ChapterWithSubject,
  FilterableResourceType,
  Subject,
  TextResourceKey,
} from './schema';

export type SearchResultKind = 'subject' | 'theme' | 'chapter' | 'section';

export interface SearchCatalogOptions {
  /**
   * Inclut les chapitres au statut `'draft'` (réservé à l'espace `#/admin`).
   * Défaut : `false` (exclusion stricte des brouillons en consultation publique).
   */
  includeDrafts?: boolean;
}

export interface SubjectSearchResult {
  kind: 'subject';
  subjectSlug: string;
  subjectName: string;
  title: string;
  context: string;
}

export interface ThemeSearchResult {
  kind: 'theme';
  subjectSlug: string;
  subjectName: string;
  themeName: string;
  title: string;
  context: string;
}

export interface ChapterSearchResult {
  kind: 'chapter';
  subjectSlug: string;
  subjectName: string;
  themeName?: string;
  chapterSlug: string;
  title: string;
  context: string;
  status: ChapterStatus;
  matchedKeyword?: string;
}

export interface SectionSearchResult {
  kind: 'section';
  subjectSlug: string;
  subjectName: string;
  themeName?: string;
  chapterSlug: string;
  chapterTitle: string;
  resourceKey: TextResourceKey;
  resourceLabel: string;
  sectionId: string;
  title: string;
  context: string;
  status: ChapterStatus;
}

export type SearchResultItem =
  | SubjectSearchResult
  | ThemeSearchResult
  | ChapterSearchResult
  | SectionSearchResult;

export interface SearchResults {
  query: string;
  subjects: SubjectSearchResult[];
  themes: ThemeSearchResult[];
  chapters: ChapterSearchResult[];
  sections: SectionSearchResult[];
  totalCount: number;
}

export interface ResourceFilterOption {
  key: FilterableResourceType;
  label: string;
}

export const FILTERABLE_RESOURCE_OPTIONS: ReadonlyArray<ResourceFilterOption> = [
  { key: 'ankiUrl', label: 'Anki' },
  { key: 'pdfUrl', label: 'PDF' },
  { key: 'fiche', label: 'Fiche de révision' },
  { key: 'proofsOfMethod', label: 'Proofs of method' },
  { key: 'interactiveId', label: 'Espace 3D' },
];

export interface ResourceFilterCriteria {
  resourceType?: FilterableResourceType | 'all';
  subjectSlug?: string | 'all';
}

const TEXT_RESOURCE_SPECS: ReadonlyArray<{ key: TextResourceKey; label: string }> = [
  { key: 'cours', label: 'Cours' },
  { key: 'fiche', label: 'Fiche' },
  { key: 'proofsOfMethod', label: 'Proofs' },
];

export function normalizeSearchText(value: string): string {
  return value
    .replace(/[œŒ]/g, 'oe')
    .replace(/[æÆ]/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeQuery(query: string): string[] {
  const normalized = normalizeSearchText(query);
  if (!normalized) {
    return [];
  }
  return normalized.split(' ').filter(Boolean);
}

function matchesTokens(target: string, tokens: readonly string[]): boolean {
  if (tokens.length === 0) {
    return false;
  }
  const normalizedTarget = normalizeSearchText(target);
  return tokens.every((token) => normalizedTarget.includes(token));
}

function findMatchingKeyword(
  keywords: readonly string[] | undefined,
  tokens: readonly string[],
): string | undefined {
  if (!keywords || keywords.length === 0) {
    return undefined;
  }
  for (const keyword of keywords) {
    if (matchesTokens(keyword, tokens)) {
      return keyword;
    }
  }
  return undefined;
}

/**
 * Recherche globale stricte sur les titres (matières, thèmes, chapitres, sections)
 * et mots-clés (`keywords`).
 * Par défaut (`includeDrafts: false`), seuls les chapitres publiés sont inclus.
 * Avec `includeDrafts: true` (réservé à `#/admin`), les brouillons et publiés sont inclus.
 * Aucune recherche plein texte n'est effectuée sur le corps (`content`) des sections
 * ni sur les descriptions de matières.
 */
export function searchCatalog(
  catalog: Pick<LoadedCatalog, 'subjects'>,
  rawQuery: string,
  options: SearchCatalogOptions = {},
): SearchResults {
  const { includeDrafts = false } = options;
  const trimmedQuery = rawQuery.trim();
  const tokens = tokenizeQuery(trimmedQuery);

  if (tokens.length === 0) {
    return {
      query: '',
      subjects: [],
      themes: [],
      chapters: [],
      sections: [],
      totalCount: 0,
    };
  }

  const subjects: SubjectSearchResult[] = [];
  const themes: ThemeSearchResult[] = [];
  const chapters: ChapterSearchResult[] = [];
  const sections: SectionSearchResult[] = [];

  for (const subject of catalog.subjects) {
    if (matchesTokens(subject.name, tokens)) {
      subjects.push({
        kind: 'subject',
        subjectSlug: subject.slug,
        subjectName: subject.name,
        title: subject.name,
        context: subject.category,
      });
    }

    const seenThemes = new Set<string>();

    if (includeDrafts && subject.themeOrder) {
      for (const themeName of subject.themeOrder) {
        if (themeName && !seenThemes.has(themeName)) {
          seenThemes.add(themeName);
          if (matchesTokens(themeName, tokens)) {
            themes.push({
              kind: 'theme',
              subjectSlug: subject.slug,
              subjectName: subject.name,
              themeName,
              title: themeName,
              context: subject.name,
            });
          }
        }
      }
    }

    for (const chapter of subject.chapters) {
      const published = isPublishedChapter(chapter);
      if (!includeDrafts && !published) {
        continue;
      }

      const chapterStatus: ChapterStatus = published ? 'published' : 'draft';

      if (chapter.theme && !seenThemes.has(chapter.theme)) {
        seenThemes.add(chapter.theme);
        if (matchesTokens(chapter.theme, tokens)) {
          themes.push({
            kind: 'theme',
            subjectSlug: subject.slug,
            subjectName: subject.name,
            themeName: chapter.theme,
            title: chapter.theme,
            context: subject.name,
          });
        }
      }

      const chapterContext = chapter.theme
        ? `${subject.name} › ${chapter.theme}`
        : subject.name;

      const titleMatched = matchesTokens(chapter.title, tokens);
      let matchedKeyword = findMatchingKeyword(chapter.keywords, tokens);
      let chapterMatched = titleMatched || matchedKeyword !== undefined;

      if (!chapterMatched && tokens.length > 1 && chapter.keywords && chapter.keywords.length > 0) {
        const combined = [chapter.title, ...chapter.keywords].join(' ');
        if (matchesTokens(combined, tokens)) {
          chapterMatched = true;
          matchedKeyword = chapter.keywords.find((kw) => {
            const normKw = normalizeSearchText(kw);
            return tokens.some((token) => normKw.includes(token));
          });
        }
      }

      if (chapterMatched) {
        const chapterResult: ChapterSearchResult = {
          kind: 'chapter',
          subjectSlug: subject.slug,
          subjectName: subject.name,
          chapterSlug: chapter.slug,
          title: chapter.title,
          context: chapterContext,
          status: chapterStatus,
        };
        if (chapter.theme) {
          chapterResult.themeName = chapter.theme;
        }
        if (matchedKeyword && !titleMatched) {
          chapterResult.matchedKeyword = matchedKeyword;
        }
        chapters.push(chapterResult);
      }

      const sectionContext = chapter.theme
        ? `${subject.name} › ${chapter.theme} › ${chapter.title}`
        : `${subject.name} › ${chapter.title}`;

      for (const { key, label } of TEXT_RESOURCE_SPECS) {
        const resource = chapter.resources[key];
        if (!resource) {
          continue;
        }
        for (const section of resource.sections) {
          if (matchesTokens(section.title, tokens)) {
            const sectionResult: SectionSearchResult = {
              kind: 'section',
              subjectSlug: subject.slug,
              subjectName: subject.name,
              chapterSlug: chapter.slug,
              chapterTitle: chapter.title,
              resourceKey: key,
              resourceLabel: label,
              sectionId: section.id,
              title: section.title,
              context: sectionContext,
              status: chapterStatus,
            };
            if (chapter.theme) {
              sectionResult.themeName = chapter.theme;
            }
            sections.push(sectionResult);
          }
        }
      }
    }
  }

  return {
    query: trimmedQuery,
    subjects,
    themes,
    chapters,
    sections,
    totalCount: subjects.length + themes.length + chapters.length + sections.length,
  };
}

/**
 * Filtre transversal des chapitres publiés par type de ressource et/ou par matière.
 * Exclut strictement les chapitres au statut `'draft'`.
 */
export function filterCatalogResources(
  catalog: Pick<LoadedCatalog, 'subjects'>,
  criteria: ResourceFilterCriteria = {},
): ChapterWithSubject[] {
  const { resourceType, subjectSlug } = criteria;
  const activeSubject =
    subjectSlug && subjectSlug !== 'all' ? subjectSlug.trim() : undefined;
  const activeResource =
    resourceType && resourceType !== 'all' ? resourceType : undefined;

  const results: ChapterWithSubject[] = [];

  for (const subject of catalog.subjects as ReadonlyArray<Subject>) {
    if (activeSubject && subject.slug !== activeSubject) {
      continue;
    }

    for (const chapter of subject.chapters) {
      if (!isPublishedChapter(chapter)) {
        continue;
      }
      if (activeResource && !hasResource(chapter.resources, activeResource)) {
        continue;
      }
      results.push({
        subjectSlug: subject.slug,
        subjectName: subject.name,
        subjectCategory: subject.category,
        chapter,
      });
    }
  }

  results.sort((a, b) => {
    const byDate = b.chapter.updatedAt.localeCompare(a.chapter.updatedAt);
    if (byDate !== 0) {
      return byDate;
    }
    return a.chapter.title.localeCompare(b.chapter.title, 'fr');
  });

  return results;
}

/**
 * Filtre combiné pour la palette L2 : chapitres publiés filtrés par type de ressource
 * et/ou matière, et éventuellement affinés par une requête sur les seuls champs autorisés
 * (titres de matière/thème/chapitre/sections + mots-clés, zéro plein texte).
 */
export function filterAndSearchChapters(
  catalog: Pick<LoadedCatalog, 'subjects'>,
  criteria: ResourceFilterCriteria & { query?: string } = {},
): ChapterWithSubject[] {
  const filtered = filterCatalogResources(catalog, {
    resourceType: criteria.resourceType,
    subjectSlug: criteria.subjectSlug,
  });

  const tokens = criteria.query ? tokenizeQuery(criteria.query) : [];
  if (tokens.length === 0) {
    return filtered;
  }

  return filtered.filter((entry) => {
    const { subjectName, chapter } = entry;
    const sectionTitles: string[] = [];
    for (const { key } of TEXT_RESOURCE_SPECS) {
      const resource = chapter.resources[key];
      if (!resource) continue;
      for (const section of resource.sections) {
        sectionTitles.push(section.title);
      }
    }

    const haystack = [
      subjectName,
      chapter.theme ?? '',
      chapter.title,
      ...(chapter.keywords ?? []),
      ...sectionTitles,
    ].join(' ');

    return matchesTokens(haystack, tokens);
  });
}
