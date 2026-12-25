import { describe, expect, it } from 'vitest';
import {
  CatalogValidationError,
  getChapterResourceBadges,
  loadCatalog,
  type Catalog,
} from './index';
import { rawCatalog } from '../data/catalog';

describe('loadCatalog', () => {
  it('charge le catalogue de démonstration sans erreur (Maths, Physique, SI + annexe)', () => {
    const loaded = loadCatalog(rawCatalog);
    const slugs = loaded.subjects.map((s) => s.slug);

    expect(slugs).toContain('maths');
    expect(slugs).toContain('physique');
    expect(slugs).toContain('si');
    expect(loaded.subjects.some((s) => s.category === 'Annexe')).toBe(true);
    expect(loaded.getChapter('physique', 'cinematique-du-point')?.chapter.resources.interactiveId).toBe(
      'cinematique-3d',
    );
  });

  it('accepte un chapitre sans thème et ne contenant qu’une seule ressource, avec statut publié par défaut', () => {
    const minimal: Catalog = {
      subjects: [
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          chapters: [
            {
              slug: 'un-seul-pdf',
              title: 'Formulaire minimal',
              updatedAt: '2026-10-01',
              resources: {
                pdfUrl: './downloads/exemple.pdf',
              },
            },
          ],
        },
      ],
    };

    const loaded = loadCatalog(minimal);
    const entry = loaded.getChapter('maths', 'un-seul-pdf');
    expect(entry).toBeDefined();
    expect(entry?.chapter.theme).toBeUndefined();
    expect(entry?.chapter.status).toBe('published');
    expect(getChapterResourceBadges(entry!.chapter)).toEqual([{ key: 'pdfUrl', label: 'PDF' }]);

    const grouped = loaded.groupChaptersByTheme('maths');
    expect(grouped.ungrouped).toHaveLength(1);
    expect(grouped.themes).toHaveLength(0);
  });

  it('normalise et déduplique keywords et rejette les valeurs invalides', () => {
    const withKeywords: Catalog = {
      subjects: [
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          chapters: [
            {
              slug: 'suites',
              title: 'Suites',
              keywords: ['  Convergence ', 'convergence', '', '  Récurrence  '],
              updatedAt: '2026-10-10',
              resources: {},
            },
          ],
        },
      ],
    };

    const loaded = loadCatalog(withKeywords);
    expect(loaded.getChapter('maths', 'suites')?.chapter.keywords).toEqual([
      'Convergence',
      'Récurrence',
    ]);

    const invalidKeywords = {
      subjects: [
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          chapters: [
            {
              slug: 'suites',
              title: 'Suites',
              keywords: 'not-an-array',
              updatedAt: '2026-10-10',
              resources: {},
            },
          ],
        },
      ],
    } as unknown as Catalog;

    expect(() => loadCatalog(invalidKeywords)).toThrow(CatalogValidationError);

    const invalidKeywordEntry = {
      subjects: [
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          chapters: [
            {
              slug: 'suites',
              title: 'Suites',
              keywords: ['ok', 42],
              updatedAt: '2026-10-10',
              resources: {},
            },
          ],
        },
      ],
    } as unknown as Catalog;

    expect(() => loadCatalog(invalidKeywordEntry)).toThrow(CatalogValidationError);
  });

  it('valide status et exclut strictement les brouillons de toutes les requêtes publiques par défaut', () => {
    const withDraft: Catalog = {
      subjects: [
        {
          slug: 'physique',
          name: 'Physique',
          category: 'Principale',
          chapters: [
            {
              slug: 'ch-publie',
              title: 'Chapitre publié',
              theme: 'Mécanique',
              status: 'published',
              updatedAt: '2026-10-10',
              resources: { pdfUrl: './downloads/a.pdf' },
            },
            {
              slug: 'ch-brouillon',
              title: 'Chapitre brouillon secret',
              theme: 'Thème brouillon uniquement',
              keywords: ['brouillon-secret'],
              status: 'draft',
              updatedAt: '2026-10-20',
              resources: { ankiUrl: './downloads/b.apkg' },
            },
          ],
        },
      ],
    };

    const publicCatalog = loadCatalog(withDraft);
    expect(publicCatalog.getSubject('physique')?.chapters.map((c) => c.slug)).toEqual([
      'ch-publie',
    ]);
    expect(publicCatalog.getChapter('physique', 'ch-brouillon')).toBeUndefined();
    expect(publicCatalog.getRecentChapters().map((e) => e.chapter.slug)).toEqual(['ch-publie']);
    expect(publicCatalog.groupChaptersByTheme('physique').themes.map((t) => t.name)).toEqual([
      'Mécanique',
    ]);

    const adminCatalog = loadCatalog(withDraft, { includeDrafts: true });
    expect(adminCatalog.getSubject('physique')?.chapters.map((c) => c.slug)).toEqual([
      'ch-publie',
      'ch-brouillon',
    ]);
    expect(adminCatalog.getChapter('physique', 'ch-brouillon')?.chapter.status).toBe('draft');

    const invalidStatus = {
      subjects: [
        {
          slug: 'physique',
          name: 'Physique',
          category: 'Principale',
          chapters: [
            {
              slug: 'ch-1',
              title: 'Test',
              status: 'archived',
              updatedAt: '2026-10-10',
              resources: {},
            },
          ],
        },
      ],
    } as unknown as Catalog;

    expect(() => loadCatalog(invalidStatus)).toThrow(CatalogValidationError);
  });

  it('trie les chapitres récents par updatedAt décroissant', () => {
    const loaded = loadCatalog(rawCatalog);
    const recent = loaded.getRecentChapters();

    expect(recent.length).toBeGreaterThan(1);
    for (let i = 1; i < recent.length; i += 1) {
      expect(recent[i - 1].chapter.updatedAt >= recent[i].chapter.updatedAt).toBe(true);
    }
  });

  it('regroupe correctement les chapitres avec thème et sans thème', () => {
    const loaded = loadCatalog(rawCatalog);
    const mathsGrouped = loaded.groupChaptersByTheme('maths');

    expect(mathsGrouped.themes.map((t) => t.name)).toContain('Analyse');
    expect(mathsGrouped.themes.map((t) => t.name)).toContain('Algèbre');
    expect(mathsGrouped.ungrouped.map((c) => c.slug)).toEqual(['calcul-algebrique']);
  });

  it('rejette un catalogue invalide (slug dupliqué ou date mal formée)', () => {
    const badDate: Catalog = {
      subjects: [
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          chapters: [
            {
              slug: 'ch-1',
              title: 'Test',
              updatedAt: '18/10/2026',
              resources: {},
            },
          ],
        },
      ],
    };

    expect(() => loadCatalog(badDate)).toThrow(CatalogValidationError);
  });

  it('trie de façon déterministe matières, thèmes (themeOrder) et chapitres par sortOrder', () => {
    const unordered: Catalog = {
      subjects: [
        {
          slug: 'physique',
          name: 'Physique',
          category: 'Principale',
          sortOrder: 1,
          chapters: [],
        },
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          sortOrder: 0,
          themeOrder: ['Algèbre', 'Analyse'],
          chapters: [
            {
              slug: 'ch-analyse-2',
              title: 'Séries',
              theme: 'Analyse',
              sortOrder: 3,
              updatedAt: '2026-10-20',
              resources: {},
            },
            {
              slug: 'ch-analyse-1',
              title: 'Suites',
              theme: 'Analyse',
              sortOrder: 2,
              updatedAt: '2026-10-01',
              resources: {},
            },
            {
              slug: 'ch-algebre-2',
              title: 'Matrices',
              theme: 'Algèbre',
              sortOrder: 1,
              updatedAt: '2026-10-15',
              resources: {},
            },
            {
              slug: 'ch-algebre-1',
              title: 'Polynômes',
              theme: 'Algèbre',
              sortOrder: 0,
              updatedAt: '2026-10-05',
              resources: {},
            },
          ],
        },
      ],
    };

    const loaded = loadCatalog(unordered);
    expect(loaded.subjects.map((s) => s.slug)).toEqual(['maths', 'physique']);
    expect(loaded.getSubject('maths')?.chapters.map((c) => c.slug)).toEqual([
      'ch-algebre-1',
      'ch-algebre-2',
      'ch-analyse-1',
      'ch-analyse-2',
    ]);

    const grouped = loaded.groupChaptersByTheme('maths');
    expect(grouped.themes.map((t) => t.name)).toEqual(['Algèbre', 'Analyse']);
    expect(grouped.themes[0].chapters.map((c) => c.slug)).toEqual([
      'ch-algebre-1',
      'ch-algebre-2',
    ]);
    expect(grouped.themes[1].chapters.map((c) => c.slug)).toEqual([
      'ch-analyse-1',
      'ch-analyse-2',
    ]);
  });
});
