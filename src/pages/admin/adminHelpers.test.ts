import { describe, expect, it } from 'vitest';
import { loadCatalog } from '../../catalog';
import { assembleCatalog, type AdminChapterRecord } from '../../data/backend';
import {
  computeReorderUpdates,
  filterAdminChapters,
  formatKeywordsInput,
  parseKeywordsInput,
  slugify,
  sortAdminChapters,
  sortAdminSubjects,
  sortAdminThemes,
  validateChapterMetadataForm,
  validateSubjectForm,
  validateThemeForm,
} from './adminHelpers';

describe('adminHelpers', () => {
  it('génère des slugs propres sans accents ni caractères spéciaux', () => {
    expect(slugify('Cinématique du point matériel')).toBe('cinematique-du-point-materiel');
    expect(slugify('Électrocinétique & Cœur')).toBe('electrocinetique-coeur');
    expect(slugify('  SLCI / Laplace  ')).toBe('slci-laplace');
  });

  it('normalise et déduplique les mots-clés saisis', () => {
    expect(parseKeywordsInput('  Convergence , récurrence, convergence ,  ')).toEqual([
      'Convergence',
      'récurrence',
    ]);
    expect(formatKeywordsInput(['a', 'b'])).toBe('a, b');
  });

  it('filtre les chapitres admin par matière et statut Brouillon / Publié en respectant sortOrder', () => {
    const chapters: AdminChapterRecord[] = [
      {
        id: '1',
        subjectId: 's1',
        themeId: null,
        slug: 'c1',
        title: 'Publié Maths',
        keywords: [],
        status: 'published',
        updatedAt: '2026-10-10',
        sortOrder: 0,
        resources: {},
      },
      {
        id: '2',
        subjectId: 's1',
        themeId: null,
        slug: 'c2',
        title: 'Brouillon Maths',
        keywords: [],
        status: 'draft',
        updatedAt: '2026-10-15',
        sortOrder: 1,
        resources: {},
      },
      {
        id: '3',
        subjectId: 's2',
        themeId: null,
        slug: 'c3',
        title: 'Publié Physique',
        keywords: [],
        status: 'published',
        updatedAt: '2026-10-12',
        sortOrder: 0,
        resources: {},
      },
    ];

    expect(
      filterAdminChapters(chapters, { subjectId: 'all', status: 'draft' }).map((c) => c.id),
    ).toEqual(['2']);
    expect(
      filterAdminChapters(chapters, { subjectId: 's1', status: 'all' }).map((c) => c.id),
    ).toEqual(['1', '2']);
    expect(
      filterAdminChapters(chapters, { subjectId: 's2', status: 'published' }).map((c) => c.id),
    ).toEqual(['3']);
    expect(
      filterAdminChapters(
        chapters,
        { subjectId: 'all', status: 'all' },
        new Map([
          ['s2', 0],
          ['s1', 1],
        ]),
      ).map((c) => c.id),
    ).toEqual(['3', '1', '2']);
  });

  it('trie matières, thèmes, chapitres par sortOrder et calcule les mises à jour de réordonnancement', () => {
    const subjects = sortAdminSubjects([
      { id: 's2', slug: 'physique', name: 'Physique', category: 'Principale', sortOrder: 1 },
      { id: 's1', slug: 'maths', name: 'Maths', category: 'Principale', sortOrder: 0 },
    ]);
    expect(subjects.map((s) => s.id)).toEqual(['s1', 's2']);

    const themes = sortAdminThemes([
      { id: 't2', subjectId: 's1', name: 'Analyse', sortOrder: 2 },
      { id: 't1', subjectId: 's1', name: 'Algèbre', sortOrder: 0 },
    ]);
    expect(themes.map((t) => t.id)).toEqual(['t1', 't2']);

    const chapters = sortAdminChapters([
      {
        id: 'c2',
        subjectId: 's1',
        themeId: null,
        slug: 'b',
        title: 'B',
        keywords: [],
        status: 'published',
        updatedAt: '2026-10-10',
        sortOrder: 1,
        resources: {},
      },
      {
        id: 'c1',
        subjectId: 's1',
        themeId: null,
        slug: 'a',
        title: 'A',
        keywords: [],
        status: 'published',
        updatedAt: '2026-10-12',
        sortOrder: 0,
        resources: {},
      },
    ]);
    expect(chapters.map((c) => c.id)).toEqual(['c1', 'c2']);

    // Déplacement standard
    expect(computeReorderUpdates(subjects, 1, 'up')).toEqual([
      { id: 's2', sortOrder: 0 },
      { id: 's1', sortOrder: 1 },
    ]);
    expect(computeReorderUpdates(subjects, 0, 'down')).toEqual([
      { id: 's2', sortOrder: 0 },
      { id: 's1', sortOrder: 1 },
    ]);

    // Bornes (aucune mise à jour)
    expect(computeReorderUpdates(subjects, 0, 'up')).toEqual([]);
    expect(computeReorderUpdates(subjects, 1, 'down')).toEqual([]);

    // Réindexation propre quand plusieurs éléments partagent sortOrder = 0
    const tied = [
      { id: 'a', sortOrder: 0 },
      { id: 'b', sortOrder: 0 },
      { id: 'c', sortOrder: 0 },
    ];
    expect(computeReorderUpdates(tied, 0, 'down')).toEqual([
      { id: 'a', sortOrder: 1 },
      { id: 'c', sortOrder: 2 },
    ]);
  });

  it('valide les formulaires matières, thèmes et chapitres', () => {
    expect(
      validateSubjectForm({ name: 'Maths', slug: 'maths', category: 'Principale' }),
    ).toBeNull();
    expect(
      validateSubjectForm({ name: 'Maths', slug: 'Mauvais Slug!', category: 'Principale' }),
    ).not.toBeNull();

    expect(validateThemeForm({ subjectId: 's1', name: 'Analyse' })).toBeNull();
    expect(validateThemeForm({ subjectId: 's1', name: '  ' })).not.toBeNull();

    expect(
      validateChapterMetadataForm({
        subjectId: 's1',
        title: 'Suites',
        slug: 'suites',
        updatedAt: '2026-10-18',
        status: 'draft',
      }),
    ).toBeNull();
    expect(
      validateChapterMetadataForm({
        subjectId: 's1',
        title: 'Suites',
        slug: 'suites',
        updatedAt: '18/10/2026',
        status: 'published',
      }),
    ).not.toBeNull();
  });

  it('reflète immédiatement la bascule Brouillon/Publié et la suppression de thème sans perte de chapitres', () => {
    const baseSubjects = [
      { id: 's1', slug: 'maths', name: 'Maths', category: 'Principale' as const, sortOrder: 0 },
    ];
    const chapterDraft: AdminChapterRecord = {
      id: 'c1',
      subjectId: 's1',
      themeId: null,
      slug: 'suites',
      title: 'Suites',
      keywords: ['convergence'],
      status: 'draft',
      updatedAt: '2026-10-18',
      sortOrder: 0,
      resources: {},
    };

    const publicWhenDraft = loadCatalog(
      assembleCatalog({ subjects: baseSubjects, themes: [], chapters: [chapterDraft] }),
      { includeDrafts: false },
    );
    expect(publicWhenDraft.getChapter('maths', 'suites')).toBeUndefined();

    const publicWhenPublished = loadCatalog(
      assembleCatalog({
        subjects: baseSubjects,
        themes: [],
        chapters: [{ ...chapterDraft, status: 'published' }],
      }),
      { includeDrafts: false },
    );
    const published = publicWhenPublished.getChapter('maths', 'suites');
    expect(published).toBeDefined();
    expect(published?.chapter.theme).toBeUndefined();
    expect(published?.chapter.keywords).toEqual(['convergence']);
  });
});
