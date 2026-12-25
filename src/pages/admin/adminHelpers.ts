import type { ChapterStatus, SubjectCategory } from '../../catalog';
import type {
  AdminChapterRecord,
  AdminSubjectRecord,
  AdminThemeRecord,
} from '../../data/backend';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(input: string): string {
  return input
    .replace(/[œŒ]/g, 'oe')
    .replace(/[æÆ]/g, 'ae')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function parseKeywordsInput(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLocaleLowerCase('fr');
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

export function formatKeywordsInput(keywords: readonly string[]): string {
  return keywords.join(', ');
}

export function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export type AdminChapterStatusFilter = 'all' | ChapterStatus;

export type ReorderDirection = 'up' | 'down';

export interface SortOrderUpdate {
  id: string;
  sortOrder: number;
}

export function sortAdminSubjects(
  subjects: readonly AdminSubjectRecord[],
): AdminSubjectRecord[] {
  return [...subjects].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, 'fr');
  });
}

export function sortAdminThemes(
  themes: readonly AdminThemeRecord[],
): AdminThemeRecord[] {
  return [...themes].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, 'fr');
  });
}

export function sortAdminChapters(
  chapters: readonly AdminChapterRecord[],
): AdminChapterRecord[] {
  return [...chapters].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.title.localeCompare(b.title, 'fr');
  });
}

/**
 * Calcule les mises à jour de `sortOrder` nécessaires pour déplacer un élément
 * d'un cran vers le haut ou le bas dans une liste déjà triée.
 * Réindexe séquentiellement (0, 1, 2, ...) afin de fonctionner même si plusieurs
 * éléments partageaient initialement le même `sortOrder` (ex. 0).
 */
export function computeReorderUpdates<T extends { id: string; sortOrder: number }>(
  orderedItems: readonly T[],
  index: number,
  direction: ReorderDirection,
): SortOrderUpdate[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (
    index < 0 ||
    index >= orderedItems.length ||
    targetIndex < 0 ||
    targetIndex >= orderedItems.length
  ) {
    return [];
  }

  const next = [...orderedItems];
  const [moved] = next.splice(index, 1);
  next.splice(targetIndex, 0, moved);

  const updates: SortOrderUpdate[] = [];
  for (let i = 0; i < next.length; i += 1) {
    if (next[i].sortOrder !== i) {
      updates.push({ id: next[i].id, sortOrder: i });
    }
  }
  return updates;
}

export function filterAdminChapters(
  chapters: readonly AdminChapterRecord[],
  filters: {
    subjectId: string;
    status: AdminChapterStatusFilter;
  },
  subjectOrderMap?: ReadonlyMap<string, number>,
): AdminChapterRecord[] {
  return chapters
    .filter((ch) => {
      if (filters.subjectId !== 'all' && ch.subjectId !== filters.subjectId) {
        return false;
      }
      if (filters.status !== 'all' && ch.status !== filters.status) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (filters.subjectId === 'all' && subjectOrderMap) {
        const subA = subjectOrderMap.get(a.subjectId) ?? Number.MAX_SAFE_INTEGER;
        const subB = subjectOrderMap.get(b.subjectId) ?? Number.MAX_SAFE_INTEGER;
        if (subA !== subB) return subA - subB;
      }
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.title.localeCompare(b.title, 'fr');
    });
}

export function validateSubjectForm(input: {
  name: string;
  slug: string;
  category: SubjectCategory;
}): string | null {
  if (!input.name.trim()) {
    return 'Le nom de la matière est requis.';
  }
  const slug = input.slug.trim();
  if (!slug || !SLUG_RE.test(slug)) {
    return 'Le slug doit contenir uniquement des lettres minuscules, chiffres et tirets (ex. maths, si-mecanique).';
  }
  if (input.category !== 'Principale' && input.category !== 'Annexe') {
    return 'La catégorie doit être « Principale » ou « Annexe ».';
  }
  return null;
}

export function validateThemeForm(input: {
  subjectId: string;
  name: string;
}): string | null {
  if (!input.subjectId) {
    return 'Veuillez sélectionner une matière parente.';
  }
  if (!input.name.trim()) {
    return 'Le nom du thème est requis.';
  }
  return null;
}

export function validateChapterMetadataForm(input: {
  subjectId: string;
  title: string;
  slug: string;
  updatedAt: string;
  status: ChapterStatus;
}): string | null {
  if (!input.subjectId) {
    return 'Veuillez sélectionner une matière.';
  }
  if (!input.title.trim()) {
    return 'Le titre du chapitre est requis.';
  }
  const slug = input.slug.trim();
  if (!slug || !SLUG_RE.test(slug)) {
    return 'Le slug du chapitre doit contenir uniquement des lettres minuscules, chiffres et tirets.';
  }
  if (!ISO_DATE_RE.test(input.updatedAt.trim())) {
    return 'La date de mise à jour doit respecter le format AAAA-MM-JJ.';
  }
  if (input.status !== 'draft' && input.status !== 'published') {
    return 'Le statut doit être « Brouillon » ou « Publié ».';
  }
  return null;
}
