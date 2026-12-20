import type {
  Catalog,
  Chapter,
  ChapterResourceKey,
  ChapterResources,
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

export interface LoadedCatalog {
  subjects: ReadonlyArray<Subject>;
  getSubject(subjectSlug: string): Subject | undefined;
  getChapter(subjectSlug: string, chapterSlug: string): ChapterWithSubject | undefined;
  getRecentChapters(limit?: number): ChapterWithSubject[];
  groupChaptersByTheme(subjectSlug: string): GroupedSubjectChapters;
}

export function loadCatalog(raw: Catalog): LoadedCatalog {
  if (!raw || !Array.isArray(raw.subjects)) {
    throw new CatalogValidationError('Le catalogue doit contenir un tableau "subjects".');
  }

  const seenSubjects = new Set<string>();
  const subjects: Subject[] = raw.subjects.map((subject, subjectIndex) => {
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

    const seenChapters = new Set<string>();
    const chapters: Chapter[] = subject.chapters.map((chapter, chapterIndex) => {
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
      const resources = normalizeResources(chapter.resources, ctx);

      const normalizedChapter: Chapter = {
        slug: chSlug,
        title: chTitle,
        updatedAt: chUpdatedAt,
        resources,
      };
      if (theme !== undefined) {
        normalizedChapter.theme = theme;
      }
      return normalizedChapter;
    });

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
    return normalizedSubject;
  });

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

      const themes: ThemeGroup[] = Array.from(themeMap.entries()).map(([name, chapters]) => ({
        name,
        chapters,
      }));

      return { ungrouped, themes };
    },
  };
}
