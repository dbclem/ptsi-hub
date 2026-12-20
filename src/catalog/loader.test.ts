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

  it('accepte un chapitre sans thème et ne contenant qu’une seule ressource', () => {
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
    expect(getChapterResourceBadges(entry!.chapter)).toEqual([{ key: 'pdfUrl', label: 'PDF' }]);

    const grouped = loaded.groupChaptersByTheme('maths');
    expect(grouped.ungrouped).toHaveLength(1);
    expect(grouped.themes).toHaveLength(0);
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

    expect(mathsGrouped.themes.map((t) => t.name)).toEqual(['Analyse', 'Algèbre']);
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
});
