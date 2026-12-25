import {
  searchCatalog,
  type SearchResultItem,
  type SearchResults,
  type TextResourceKey,
} from '../../catalog';
import {
  assembleCatalog,
  type AdminChapterRecord,
  type AdminDataset,
  type AdminSubjectRecord,
  type AdminThemeRecord,
} from '../../data/backend';

export interface AdminSearchGroup {
  id: string;
  label: string;
  items: SearchResultItem[];
}

export type AdminSearchTarget =
  | { kind: 'subject'; subject: AdminSubjectRecord }
  | { kind: 'theme'; subject: AdminSubjectRecord; theme?: AdminThemeRecord }
  | {
      kind: 'chapter';
      chapter: AdminChapterRecord;
      initialResource?: TextResourceKey;
    };

/**
 * Exécute la recherche dédiée `#/admin` sur l'ensemble du dataset (publiés + brouillons)
 * en réutilisant le moteur pur `searchCatalog(..., { includeDrafts: true })`.
 * Aucune recherche plein texte n'est effectuée sur le corps des paragraphes.
 */
export function searchAdminDataset(
  dataset: AdminDataset,
  rawQuery: string,
): SearchResults {
  const catalog = assembleCatalog(dataset);
  return searchCatalog(catalog, rawQuery, { includeDrafts: true });
}

export function buildAdminSearchGroups(results: SearchResults): AdminSearchGroup[] {
  const groups: AdminSearchGroup[] = [];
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

/**
 * Résout un résultat de recherche `#/admin` vers la cible d'édition correspondante
 * dans le dataset (matière, thème d'une matière, chapitre ou onglet de section).
 */
export function resolveAdminSearchTarget(
  dataset: AdminDataset,
  item: SearchResultItem,
): AdminSearchTarget | null {
  const subject = dataset.subjects.find((s) => s.slug === item.subjectSlug);
  if (!subject) {
    return null;
  }

  if (item.kind === 'subject') {
    return { kind: 'subject', subject };
  }

  if (item.kind === 'theme') {
    const theme = dataset.themes.find(
      (t) => t.subjectId === subject.id && t.name === item.themeName,
    );
    return theme
      ? { kind: 'theme', subject, theme }
      : { kind: 'theme', subject };
  }

  const chapter = dataset.chapters.find(
    (c) => c.subjectId === subject.id && c.slug === item.chapterSlug,
  );
  if (!chapter) {
    return null;
  }

  if (item.kind === 'section') {
    return {
      kind: 'chapter',
      chapter,
      initialResource: item.resourceKey,
    };
  }

  return { kind: 'chapter', chapter };
}
