import type { Catalog } from '../../catalog';
import type {
  AdminDataset,
  AdminSubjectRecord,
  AdminThemeRecord,
  CatalogBackend,
} from '../../data/backend';

export interface LocalCatalogImportSummary {
  subjectsCreated: number;
  subjectsSkipped: number;
  themesCreated: number;
  chaptersCreated: number;
  chaptersSkipped: number;
}

function buildExistingChapterKeys(dataset: AdminDataset): Set<string> {
  const subjectSlugById = new Map<string, string>(
    dataset.subjects.map((subject) => [subject.id, subject.slug]),
  );
  const keys = new Set<string>();
  for (const chapter of dataset.chapters) {
    const subjectSlug = subjectSlugById.get(chapter.subjectId);
    if (subjectSlug) {
      keys.add(`${subjectSlug}::${chapter.slug}`);
    }
  }
  return keys;
}

export function countMissingLocalChapters(
  localCatalog: Catalog,
  currentDataset: AdminDataset,
): number {
  const existingKeys = buildExistingChapterKeys(currentDataset);
  let missing = 0;

  for (const subject of localCatalog.subjects) {
    for (const chapter of subject.chapters) {
      if (!existingKeys.has(`${subject.slug}::${chapter.slug}`)) {
        missing += 1;
      }
    }
  }

  return missing;
}

export async function importLocalCatalogToBackend(
  localCatalog: Catalog,
  currentDataset: AdminDataset,
  backend: CatalogBackend,
): Promise<LocalCatalogImportSummary> {
  const summary: LocalCatalogImportSummary = {
    subjectsCreated: 0,
    subjectsSkipped: 0,
    themesCreated: 0,
    chaptersCreated: 0,
    chaptersSkipped: 0,
  };

  const subjectBySlug = new Map<string, AdminSubjectRecord>(
    currentDataset.subjects.map((subject) => [subject.slug, subject]),
  );
  const themesBySubjectId = new Map<string, Map<string, AdminThemeRecord>>();
  for (const theme of currentDataset.themes) {
    const map = themesBySubjectId.get(theme.subjectId) ?? new Map<string, AdminThemeRecord>();
    map.set(theme.name, theme);
    themesBySubjectId.set(theme.subjectId, map);
  }
  const existingChapterKeys = buildExistingChapterKeys(currentDataset);

  for (let sIdx = 0; sIdx < localCatalog.subjects.length; sIdx += 1) {
    const localSubject = localCatalog.subjects[sIdx];
    let remoteSubject = subjectBySlug.get(localSubject.slug);

    if (!remoteSubject) {
      remoteSubject = await backend.createSubject({
        slug: localSubject.slug,
        name: localSubject.name,
        category: localSubject.category,
        description: localSubject.description,
        sortOrder: localSubject.sortOrder ?? sIdx,
      });
      subjectBySlug.set(remoteSubject.slug, remoteSubject);
      summary.subjectsCreated += 1;
    } else {
      summary.subjectsSkipped += 1;
    }

    const themeMap =
      themesBySubjectId.get(remoteSubject.id) ?? new Map<string, AdminThemeRecord>();
    themesBySubjectId.set(remoteSubject.id, themeMap);

    const localThemeOrder = localSubject.themeOrder ?? [];

    for (let chIdx = 0; chIdx < localSubject.chapters.length; chIdx += 1) {
      const chapter = localSubject.chapters[chIdx];
      const themeName = chapter.theme?.trim();
      let themeId: string | null = null;

      if (themeName) {
        let remoteTheme = themeMap.get(themeName);
        if (!remoteTheme) {
          const explicitThemeIndex = localThemeOrder.indexOf(themeName);
          remoteTheme = await backend.createTheme({
            subjectId: remoteSubject.id,
            name: themeName,
            sortOrder: explicitThemeIndex >= 0 ? explicitThemeIndex : themeMap.size,
          });
          themeMap.set(themeName, remoteTheme);
          summary.themesCreated += 1;
        }
        themeId = remoteTheme.id;
      }

      const chapterKey = `${localSubject.slug}::${chapter.slug}`;
      if (existingChapterKeys.has(chapterKey)) {
        summary.chaptersSkipped += 1;
        continue;
      }

      await backend.createChapter({
        subjectId: remoteSubject.id,
        themeId,
        slug: chapter.slug,
        title: chapter.title,
        keywords: chapter.keywords ?? [],
        status: chapter.status ?? 'published',
        updatedAt: chapter.updatedAt,
        sortOrder: chapter.sortOrder ?? chIdx,
        resources: chapter.resources,
      });
      existingChapterKeys.add(chapterKey);
      summary.chaptersCreated += 1;
    }
  }

  return summary;
}
