import type {
  ChapterResources,
  ContentSection,
  TextResourceKey,
} from '../../catalog';
import { slugify } from './adminHelpers';

export interface EditableSection extends ContentSection {
  level: 2 | 3;
  autoId?: boolean;
}

export type EditableTextResources = Record<TextResourceKey, EditableSection[]>;

export const TEXT_RESOURCE_TABS: ReadonlyArray<{
  key: TextResourceKey;
  label: string;
}> = [
  { key: 'cours', label: 'Cours' },
  { key: 'fiche', label: 'Fiche de révision' },
  { key: 'proofsOfMethod', label: 'Proofs of method' },
];

export function extractEditableTextResources(
  resources: ChapterResources,
): EditableTextResources {
  const toEditable = (sections: ContentSection[] | undefined): EditableSection[] =>
    (sections ?? []).map((sec) => ({
      id: sec.id,
      title: sec.title,
      level: sec.level === 3 ? 3 : 2,
      content: sec.content,
      autoId: false,
    }));

  return {
    cours: toEditable(resources.cours?.sections),
    fiche: toEditable(resources.fiche?.sections),
    proofsOfMethod: toEditable(resources.proofsOfMethod?.sections),
  };
}

export function generateUniqueSectionId(
  baseTitle: string,
  existingIds: ReadonlySet<string>,
): string {
  const base = slugify(baseTitle) || 'section';
  if (!existingIds.has(base)) {
    return base;
  }
  let counter = 2;
  while (existingIds.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function createEmptySection(existing: readonly EditableSection[]): EditableSection {
  const existingIds = new Set(existing.map((s) => s.id));
  const id = generateUniqueSectionId(`section-${existing.length + 1}`, existingIds);
  return {
    id,
    title: '',
    level: 2,
    content: '',
    autoId: true,
  };
}

export function moveSection(
  sections: readonly EditableSection[],
  index: number,
  direction: -1 | 1,
): EditableSection[] {
  const target = index + direction;
  if (index < 0 || index >= sections.length || target < 0 || target >= sections.length) {
    return [...sections];
  }
  const next = [...sections];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

export function removeSection(
  sections: readonly EditableSection[],
  index: number,
): EditableSection[] {
  if (index < 0 || index >= sections.length) {
    return [...sections];
  }
  return sections.filter((_, i) => i !== index);
}

export function updateSection(
  sections: readonly EditableSection[],
  index: number,
  patch: Partial<EditableSection>,
): EditableSection[] {
  return sections.map((section, i) => {
    if (i !== index) {
      return section;
    }
    const next: EditableSection = { ...section, ...patch };
    if (patch.title !== undefined && section.autoId && patch.id === undefined) {
      const otherIds = new Set(sections.filter((_, idx) => idx !== index).map((s) => s.id));
      next.id = generateUniqueSectionId(patch.title || `section-${index + 1}`, otherIds);
    }
    if (patch.id !== undefined) {
      next.autoId = false;
    }
    return next;
  });
}

export function buildMergedChapterResources(
  baseResources: ChapterResources,
  editable: EditableTextResources,
): { ok: true; resources: ChapterResources } | { ok: false; error: string } {
  const nextResources: ChapterResources = {};

  if (baseResources.interactiveId) nextResources.interactiveId = baseResources.interactiveId;
  if (baseResources.ankiUrl) nextResources.ankiUrl = baseResources.ankiUrl;
  if (baseResources.pdfUrl) nextResources.pdfUrl = baseResources.pdfUrl;

  for (const { key, label } of TEXT_RESOURCE_TABS) {
    const rawSections = editable[key];
    if (rawSections.length === 0) {
      continue;
    }

    const seenIds = new Set<string>();
    const normalized: ContentSection[] = [];

    for (let i = 0; i < rawSections.length; i += 1) {
      const sec = rawSections[i];
      const title = sec.title.trim();
      const content = sec.content.trim();
      const id = sec.id.trim() || generateUniqueSectionId(title || `section-${i + 1}`, seenIds);

      if (!title) {
        return {
          ok: false,
          error: `${label} — Section ${i + 1} : le titre est requis.`,
        };
      }
      if (!content) {
        return {
          ok: false,
          error: `${label} — Section « ${title} » : le contenu est requis.`,
        };
      }
      if (seenIds.has(id)) {
        return {
          ok: false,
          error: `${label} — Identifiant d’ancre dupliqué « ${id} ».`,
        };
      }
      seenIds.add(id);
      normalized.push({
        id,
        title,
        level: sec.level === 3 ? 3 : 2,
        content,
      });
    }

    nextResources[key] = { sections: normalized };
  }

  return { ok: true, resources: nextResources };
}
