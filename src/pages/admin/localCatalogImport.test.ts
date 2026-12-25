import { describe, expect, it, vi } from 'vitest';
import type { Catalog } from '../../catalog';
import type {
  AdminChapterRecord,
  AdminDataset,
  AdminSubjectRecord,
  AdminThemeRecord,
  CatalogBackend,
  ChapterInput,
  SubjectInput,
  ThemeInput,
} from '../../data/backend';
import {
  countMissingLocalChapters,
  importLocalCatalogToBackend,
} from './localCatalogImport';

function createInMemoryBackend(initial: AdminDataset) {
  const dataset: AdminDataset = {
    subjects: [...initial.subjects],
    themes: [...initial.themes],
    chapters: [...initial.chapters],
  };
  let seq = 1;

  const backend = {
    mode: 'supabase' as const,
    isConfigured: true,
    createSubject: vi.fn(async (input: SubjectInput): Promise<AdminSubjectRecord> => {
      const record: AdminSubjectRecord = {
        id: `sub-${seq++}`,
        slug: input.slug,
        name: input.name,
        category: input.category,
        description: input.description,
        sortOrder: input.sortOrder ?? 0,
      };
      dataset.subjects.push(record);
      return record;
    }),
    createTheme: vi.fn(async (input: ThemeInput): Promise<AdminThemeRecord> => {
      const record: AdminThemeRecord = {
        id: `th-${seq++}`,
        subjectId: input.subjectId,
        name: input.name,
        sortOrder: input.sortOrder ?? 0,
      };
      dataset.themes.push(record);
      return record;
    }),
    createChapter: vi.fn(async (input: ChapterInput): Promise<AdminChapterRecord> => {
      const record: AdminChapterRecord = {
        id: `ch-${seq++}`,
        subjectId: input.subjectId,
        themeId: input.themeId ?? null,
        slug: input.slug,
        title: input.title,
        keywords: input.keywords ?? [],
        status: input.status,
        updatedAt: input.updatedAt,
        sortOrder: input.sortOrder ?? 0,
        resources: input.resources,
      };
      dataset.chapters.push(record);
      return record;
    }),
  } as unknown as CatalogBackend;

  return { backend, dataset };
}

const sampleCatalog: Catalog = {
  subjects: [
    {
      slug: 'maths',
      name: 'Maths',
      category: 'Principale',
      description: 'Cours de maths',
      chapters: [
        {
          slug: 'suites',
          title: 'Suites numériques',
          theme: 'Analyse',
          keywords: ['convergence', 'monotone'],
          status: 'published',
          updatedAt: '2026-04-01',
          resources: {
            cours: {
              sections: [{ id: 'intro', title: 'Introduction', level: 2, content: 'Contenu' }],
            },
          },
        },
        {
          slug: 'matrices',
          title: 'Calcul matriciel',
          theme: 'Algèbre',
          status: 'draft',
          updatedAt: '2026-04-02',
          resources: {
            pdfUrl: './downloads/matrices.pdf',
          },
        },
      ],
    },
    {
      slug: 'physique',
      name: 'Physique',
      category: 'Principale',
      chapters: [
        {
          slug: 'cinematique',
          title: 'Cinématique du point',
          updatedAt: '2026-04-03',
          resources: {
            interactiveId: 'cinematique-3d',
          },
        },
      ],
    },
  ],
};

describe('localCatalogImport', () => {
  it('compte les chapitres locaux absents de Supabase', () => {
    const emptyDataset: AdminDataset = { subjects: [], themes: [], chapters: [] };
    expect(countMissingLocalChapters(sampleCatalog, emptyDataset)).toBe(3);

    const partialDataset: AdminDataset = {
      subjects: [
        {
          id: 's1',
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          sortOrder: 0,
        },
      ],
      themes: [],
      chapters: [
        {
          id: 'c1',
          subjectId: 's1',
          themeId: null,
          slug: 'suites',
          title: 'Suites modifiées en base',
          keywords: [],
          status: 'published',
          updatedAt: '2026-04-10',
          sortOrder: 0,
          resources: {},
        },
      ],
    };
    expect(countMissingLocalChapters(sampleCatalog, partialDataset)).toBe(2);
  });

  it('transfère matières, thèmes et chapitres puis reste idempotent au second appel', async () => {
    const { backend, dataset } = createInMemoryBackend({
      subjects: [],
      themes: [],
      chapters: [],
    });

    const first = await importLocalCatalogToBackend(sampleCatalog, dataset, backend);
    expect(first).toEqual({
      subjectsCreated: 2,
      subjectsSkipped: 0,
      themesCreated: 2,
      chaptersCreated: 3,
      chaptersSkipped: 0,
    });
    expect(dataset.chapters).toHaveLength(3);
    expect(dataset.chapters.find((c) => c.slug === 'suites')?.keywords).toEqual([
      'convergence',
      'monotone',
    ]);
    expect(dataset.chapters.find((c) => c.slug === 'matrices')?.status).toBe('draft');
    expect(dataset.chapters.find((c) => c.slug === 'cinematique')?.resources).toEqual({
      interactiveId: 'cinematique-3d',
    });
    expect(dataset.subjects.map((s) => ({ slug: s.slug, sortOrder: s.sortOrder }))).toEqual([
      { slug: 'maths', sortOrder: 0 },
      { slug: 'physique', sortOrder: 1 },
    ]);
    expect(dataset.themes.map((t) => ({ name: t.name, sortOrder: t.sortOrder }))).toEqual([
      { name: 'Analyse', sortOrder: 0 },
      { name: 'Algèbre', sortOrder: 1 },
    ]);
    expect(
      dataset.chapters.map((c) => ({ slug: c.slug, sortOrder: c.sortOrder })),
    ).toEqual([
      { slug: 'suites', sortOrder: 0 },
      { slug: 'matrices', sortOrder: 1 },
      { slug: 'cinematique', sortOrder: 0 },
    ]);

    const second = await importLocalCatalogToBackend(sampleCatalog, dataset, backend);
    expect(second).toEqual({
      subjectsCreated: 0,
      subjectsSkipped: 2,
      themesCreated: 0,
      chaptersCreated: 0,
      chaptersSkipped: 3,
    });
    expect(dataset.subjects).toHaveLength(2);
    expect(dataset.themes).toHaveLength(2);
    expect(dataset.chapters).toHaveLength(3);
  });
});
