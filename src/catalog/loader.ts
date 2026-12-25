import type {
  Catalog,
  Chapter,
  ChapterResourceKey,
  ChapterResources,
  ChapterStatus,
  ChapterWithSubject,
  ContentSection,
  GroupedSubjectChapters,
  ResourceBadge,
  Subject,
  TextResource,
  ThemeGroup,
} from './schema';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const RESOURCE_BADGE_LABELS: ReadonlyArray<ResourceBadge> = [
  { key: 'cours', label: 'Cours' },
  { key: 'fiche', label: 'Fiche' },
  { key: 'proofsOfMethod', label: 'Proofs' },
  { key: 'interactiveId', label: '3D' },
  { key: 'ankiUrl', label: 'Anki' },
  { key: 'pdfUrl', label: 'PDF' },
];

export class CatalogValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogValidationError';
  }
}

export interface LoadCatalogOptions {
  /** Par défaut `false` : exclut strictement tout chapitre au statut `'draft'` des vues publiques. */
  includeDrafts?: boolean;
}

function normalizeTextResource(
  resource: TextResource | undefined,
  context: string,
): TextResource | undefined {
  if (resource === undefined) {
    return undefined;
  }
  if (!Array.isArray(resource.sections) || resource.sections.length === 0) {
    throw new CatalogValidationError(`${context}: sections doit être un tableau non vide.`);
  }
  const seenIds = new Set<string>();
  const sections: ContentSection[] = resource.sections.map((section, index) => {
    const id = section.id?.trim();
    const title = section.title?.trim();
    const content = section.content?.trim();
    if (!id) {
      throw new CatalogValidationError(`${context}.sections[${index}]: id requis.`);
    }
    if (seenIds.has(id)) {
      throw new CatalogValidationError(`${context}: identifiant de section dupliqué "${id}".`);
    }
    seenIds.add(id);
    if (!title) {
      throw new CatalogValidationError(`${context}.sections[${index}]: title requis.`);
    }
    if (!content) {
      throw new CatalogValidationError(`${context}.sections[${index}]: content requis.`);
    }
    const level: 2 | 3 = section.level === 3 ? 3 : 2;
    return { id, title, level, content };
  });
  return { sections };
}

function normalizeOptionalString(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeKeywords(
  keywords: string[] | undefined,
  context: string,
): string[] | undefined {
  if (keywords === undefined) {
    return undefined;
  }
  if (!Array.isArray(keywords)) {
    throw new CatalogValidationError(`${context}: keywords doit être un tableau de chaînes.`);
  }
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (let index = 0; index < keywords.length; index += 1) {
    const entry = keywords[index];
    if (typeof entry !== 'string') {
      throw new CatalogValidationError(`${context}.keywords[${index}]: doit être une chaîne.`);
    }
    const trimmed = entry.trim();
    if (trimmed.length === 0) {
      continue;
    }
    const dedupeKey = trimmed.toLocaleLowerCase('fr');
    if (!seen.has(dedupeKey)) {
      seen.add(dedupeKey);
      normalized.push(trimmed);
    }
  }
  return normalized.length > 0 ? normalized : undefined;
}

function normalizeStatus(status: ChapterStatus | undefined, context: string): ChapterStatus {
  if (status === undefined) {
    return 'published';
  }
  if (status !== 'draft' && status !== 'published') {
    throw new CatalogValidationError(`${context}: status doit être "draft" ou "published".`);
  }
  return status;
}

function normalizeSortOrder(sortOrder: number | undefined, context: string): number | undefined {
  if (sortOrder === undefined) {
    return undefined;
  }
  if (typeof sortOrder !== 'number' || !Number.isFinite(sortOrder)) {
    throw new CatalogValidationError(`${context}: sortOrder doit être un nombre fini.`);
  }
  return sortOrder;
}

function normalizeThemeOrder(
  themeOrder: string[] | undefined,
  context: string,
): string[] | undefined {
  if (themeOrder === undefined) {
    return undefined;
  }
  if (!Array.isArray(themeOrder)) {
    throw new CatalogValidationError(`${context}: themeOrder doit être un tableau de chaînes.`);
  }
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (let index = 0; index < themeOrder.length; index += 1) {
    const entry = themeOrder[index];
    if (typeof entry !== 'string') {
      throw new CatalogValidationError(`${context}.themeOrder[${index}]: doit être une chaîne.`);
    }
    const trimmed = entry.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    normalized.push(trimmed);
  }
  return normalized.length > 0 ? normalized : undefined;
}

function normalizeResources(resources: ChapterResources, context: string): ChapterResources {
  if (!resources || typeof resources !== 'object') {
    throw new CatalogValidationError(`${context}: resources doit être un objet.`);
  }
  const normalized: ChapterResources = {};

  const cours = normalizeTextResource(resources.cours, `${context}.resources.cours`);
  if (cours) normalized.cours = cours;

  const fiche = normalizeTextResource(resources.fiche, `${context}.resources.fiche`);
  if (fiche) normalized.fiche = fiche;

  const proofs = normalizeTextResource(
    resources.proofsOfMethod,
    `${context}.resources.proofsOfMethod`,
  );
  if (proofs) normalized.proofsOfMethod = proofs;

  const interactiveId = normalizeOptionalString(resources.interactiveId);
  if (interactiveId) normalized.interactiveId = interactiveId;

  const ankiUrl = normalizeOptionalString(resources.ankiUrl);
  if (ankiUrl) normalized.ankiUrl = ankiUrl;

  const pdfUrl = normalizeOptionalString(resources.pdfUrl);
  if (pdfUrl) normalized.pdfUrl = pdfUrl;

  return normalized;
}

export function getChapterResourceBadges(chapter: Chapter): ResourceBadge[] {
  return RESOURCE_BADGE_LABELS.filter(({ key }) => hasResource(chapter.resources, key));
}

export function hasResource(resources: ChapterResources, key: ChapterResourceKey): boolean {
  const value = resources[key];
  if (value === undefined) {
    return false;
  }
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  return Array.isArray(value.sections) && value.sections.length > 0;
}

export function isPublishedChapter(chapter: Chapter): boolean {
  return (chapter.status ?? 'published') === 'published';
}

export interface LoadedCatalog {
  subjects: ReadonlyArray<Subject>;
  getSubject(subjectSlug: string): Subject | undefined;
  getChapter(subjectSlug: string, chapterSlug: string): ChapterWithSubject | undefined;
  getRecentChapters(limit?: number): ChapterWithSubject[];
  groupChaptersByTheme(subjectSlug: string): GroupedSubjectChapters;
}

export function loadCatalog(raw: Catalog, options: LoadCatalogOptions = {}): LoadedCatalog {
  if (!raw || !Array.isArray(raw.subjects)) {
    throw new CatalogValidationError('Le catalogue doit contenir un tableau "subjects".');
  }

  const includeDrafts = options.includeDrafts === true;
  const seenSubjects = new Set<string>();
  const indexedSubjects = raw.subjects.map((subject, subjectIndex) => {
    const slug = subject.slug?.trim();
    const name = subject.name?.trim();
    if (!slug) {
      throw new CatalogValidationError(`subjects[${subjectIndex}]: slug requis.`);
    }
    if (seenSubjects.has(slug)) {
      throw new CatalogValidationError(`Slug de matière dupliqué: "${slug}".`);
    }
    seenSubjects.add(slug);

    if (!name) {
      throw new CatalogValidationError(`subjects["${slug}"]: name requis.`);
    }
    if (subject.category !== 'Principale' && subject.category !== 'Annexe') {
      throw new CatalogValidationError(
        `subjects["${slug}"]: category doit être "Principale" ou "Annexe".`,
      );
    }
    if (!Array.isArray(subject.chapters)) {
      throw new CatalogValidationError(`subjects["${slug}"]: chapters doit être un tableau.`);
    }

    const subjectSortOrder = normalizeSortOrder(subject.sortOrder, `subjects["${slug}"]`);
    const themeOrder = normalizeThemeOrder(subject.themeOrder, `subjects["${slug}"]`);

    const seenChapters = new Set<string>();
    const indexedChapters = subject.chapters.map((chapter, chapterIndex) => {
      const chSlug = chapter.slug?.trim();
      const chTitle = chapter.title?.trim();
      const chUpdatedAt = chapter.updatedAt?.trim();
      const ctx = `subjects["${slug}"].chapters[${chapterIndex}]`;

      if (!chSlug) {
        throw new CatalogValidationError(`${ctx}: slug requis.`);
      }
      if (seenChapters.has(chSlug)) {
        throw new CatalogValidationError(
          `subjects["${slug}"]: slug de chapitre dupliqué "${chSlug}".`,
        );
      }
      seenChapters.add(chSlug);

      if (!chTitle) {
        throw new CatalogValidationError(`${ctx}: title requis.`);
      }
      if (!chUpdatedAt || !ISO_DATE_RE.test(chUpdatedAt)) {
        throw new CatalogValidationError(
          `${ctx}: updatedAt doit respecter le format YYYY-MM-DD.`,
        );
      }

      const theme = normalizeOptionalString(chapter.theme);
      const keywords = normalizeKeywords(chapter.keywords, ctx);
      const status = normalizeStatus(chapter.status, ctx);
      const chSortOrder = normalizeSortOrder(chapter.sortOrder, ctx);
      const resources = normalizeResources(chapter.resources, ctx);

      const normalizedChapter: Chapter = {
        slug: chSlug,
        title: chTitle,
        status,
        updatedAt: chUpdatedAt,
        resources,
      };
      if (theme !== undefined) {
        normalizedChapter.theme = theme;
      }
      if (keywords !== undefined) {
        normalizedChapter.keywords = keywords;
      }
      if (chSortOrder !== undefined) {
        normalizedChapter.sortOrder = chSortOrder;
      }
      return { chapter: normalizedChapter, index: chapterIndex };
    });

    const filteredChapters = includeDrafts
      ? indexedChapters
      : indexedChapters.filter(({ chapter }) => isPublishedChapter(chapter));

    filteredChapters.sort((a, b) => {
      const orderA = a.chapter.sortOrder ?? a.index;
      const orderB = b.chapter.sortOrder ?? b.index;
      if (orderA !== orderB) return orderA - orderB;
      return a.index - b.index;
    });

    const chapters: Chapter[] = filteredChapters.map(({ chapter }) => chapter);

    const normalizedSubject: Subject = {
      slug,
      name,
      category: subject.category,
      chapters,
    };
    const description = normalizeOptionalString(subject.description);
    if (description !== undefined) {
      normalizedSubject.description = description;
    }
    if (subjectSortOrder !== undefined) {
      normalizedSubject.sortOrder = subjectSortOrder;
    }
    if (themeOrder !== undefined) {
      normalizedSubject.themeOrder = themeOrder;
    }
    return { subject: normalizedSubject, index: subjectIndex };
  });

  indexedSubjects.sort((a, b) => {
    const orderA = a.subject.sortOrder ?? a.index;
    const orderB = b.subject.sortOrder ?? b.index;
    if (orderA !== orderB) return orderA - orderB;
    return a.index - b.index;
  });

  const subjects: Subject[] = indexedSubjects.map(({ subject }) => subject);

  const subjectBySlug = new Map<string, Subject>(subjects.map((s) => [s.slug, s]));

  return {
    subjects,

    getSubject(subjectSlug: string): Subject | undefined {
      return subjectBySlug.get(subjectSlug);
    },

    getChapter(subjectSlug: string, chapterSlug: string): ChapterWithSubject | undefined {
      const subject = subjectBySlug.get(subjectSlug);
      if (!subject) return undefined;
      const chapter = subject.chapters.find((c) => c.slug === chapterSlug);
      if (!chapter) return undefined;
      return {
        subjectSlug: subject.slug,
        subjectName: subject.name,
        subjectCategory: subject.category,
        chapter,
      };
    },

    getRecentChapters(limit?: number): ChapterWithSubject[] {
      const all: ChapterWithSubject[] = [];
      for (const subject of subjects) {
        for (const chapter of subject.chapters) {
          all.push({
            subjectSlug: subject.slug,
            subjectName: subject.name,
            subjectCategory: subject.category,
            chapter,
          });
        }
      }
      all.sort((a, b) => b.chapter.updatedAt.localeCompare(a.chapter.updatedAt));
      return limit !== undefined ? all.slice(0, limit) : all;
    },

    groupChaptersByTheme(subjectSlug: string): GroupedSubjectChapters {
      const subject = subjectBySlug.get(subjectSlug);
      if (!subject) {
        return { ungrouped: [], themes: [] };
      }
      const ungrouped: Chapter[] = [];
      const themeMap = new Map<string, Chapter[]>();

      for (const chapter of subject.chapters) {
        if (!chapter.theme) {
          ungrouped.push(chapter);
        } else {
          const existing = themeMap.get(chapter.theme);
          if (existing) {
            existing.push(chapter);
          } else {
            themeMap.set(chapter.theme, [chapter]);
          }
        }
      }

      const themes: ThemeGroup[] = [];
      const emitted = new Set<string>();

      if (subject.themeOrder && subject.themeOrder.length > 0) {
        for (const themeName of subject.themeOrder) {
          const chapters = themeMap.get(themeName);
          if (chapters && chapters.length > 0 && !emitted.has(themeName)) {
            themes.push({ name: themeName, chapters });
            emitted.add(themeName);
          }
        }
      }

      for (const [name, chapters] of themeMap.entries()) {
        if (!emitted.has(name)) {
          themes.push({ name, chapters });
        }
      }

      return { ungrouped, themes };
    },
  };
}
