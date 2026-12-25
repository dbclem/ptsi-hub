import { describe, expect, it } from 'vitest';
import {
  FILTERABLE_RESOURCE_OPTIONS,
  filterAndSearchChapters,
  filterCatalogResources,
  loadCatalog,
  normalizeSearchText,
  searchCatalog,
  type Catalog,
} from './index';

const sampleCatalog: Catalog = {
  subjects: [
    {
      slug: 'maths',
      name: 'Maths',
      category: 'Principale',
      description: 'MotUniqueDescriptionMatiere qui ne doit pas matcher',
      chapters: [
        {
          slug: 'suites-numeriques',
          title: 'Suites numériques',
          theme: 'Analyse',
          keywords: ['convergence', 'récurrence linéaire', 'adjacentes'],
          status: 'published',
          updatedAt: '2026-10-14',
          resources: {
            cours: {
              sections: [
                {
                  id: 'theoreme-monotone',
                  title: 'Théorème de la limite monotone',
                  level: 2,
                  content:
                    'ParagrapheContenantMotSecretCours uniquement dans le corps du cours.',
                },
              ],
            },
            fiche: {
              sections: [
                {
                  id: 'fiche-criteres',
                  title: 'Critères essentiels de convergence',
                  level: 2,
                  content: 'MotSecretFiche uniquement dans le corps de la fiche.',
                },
              ],
            },
            proofsOfMethod: {
              sections: [
                {
                  id: 'methode-suite',
                  title: 'Étudier une suite récurrente',
                  level: 2,
                  content: 'MotSecretProof uniquement dans le corps des proofs.',
                },
              ],
            },
            ankiUrl: './downloads/maths-suites.apkg',
            pdfUrl: './downloads/maths-suites.pdf',
          },
        },
        {
          slug: 'brouillon-maths',
          title: 'Topologie secrète en brouillon',
          theme: 'Thème Brouillon Exclusif',
          keywords: ['topologie-draft'],
          status: 'draft',
          updatedAt: '2026-10-25',
          resources: {
            cours: {
              sections: [
                {
                  id: 'sec-draft',
                  title: 'Section Brouillon Secrète',
                  level: 2,
                  content: 'Contenu brouillon.',
                },
              ],
            },
            ankiUrl: './downloads/draft.apkg',
            pdfUrl: './downloads/draft.pdf',
            interactiveId: 'cinematique-3d',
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
          slug: 'cinematique-du-point',
          title: 'Cinématique du point matériel',
          theme: 'Mécanique',
          keywords: ['trajectoire hélicoïdale', 'vitesse', 'accélération'],
          updatedAt: '2026-10-18',
          resources: {
            cours: {
              sections: [
                {
                  id: 'referentiel',
                  title: 'Référentiel et vecteur position',
                  level: 2,
                  content: 'Position en coordonnées cartésiennes.',
                },
              ],
            },
            interactiveId: 'cinematique-3d',
            ankiUrl: './downloads/physique-cinematique.apkg',
          },
        },
        {
          slug: 'electro-rc',
          title: 'Circuits du premier ordre',
          theme: 'Électrocinétique',
          keywords: ['condensateur', 'constante de temps'],
          updatedAt: '2026-10-05',
          resources: {
            pdfUrl: './downloads/physique-rc.pdf',
          },
        },
      ],
    },
  ],
};

describe('normalizeSearchText', () => {
  it('normalise casse, accents, ligatures et espaces', () => {
    expect(normalizeSearchText('  Électrocinétique  ')).toBe('electrocinetique');
    expect(normalizeSearchText('Trajectoire HÉLICOÏDALE')).toBe('trajectoire helicoidale');
    expect(normalizeSearchText('Cœur & Œil')).toBe('coeur & oeil');
  });
});

describe('searchCatalog', () => {
  const loadedPublic = loadCatalog(sampleCatalog);
  const loadedWithDrafts = loadCatalog(sampleCatalog, { includeDrafts: true });

  it('retourne un résultat vide pour une requête vide ou composée d’espaces', () => {
    expect(searchCatalog(loadedPublic, '').totalCount).toBe(0);
    expect(searchCatalog(loadedPublic, '   ').totalCount).toBe(0);
  });

  it('trouve les matières, thèmes, chapitres, sections et mots-clés sans sensibilité à la casse ni aux accents', () => {
    expect(searchCatalog(loadedPublic, 'PHYSIQUE').subjects.map((s) => s.subjectSlug)).toEqual([
      'physique',
    ]);

    expect(searchCatalog(loadedPublic, 'electrocinetique').themes.map((t) => t.themeName)).toEqual([
      'Électrocinétique',
    ]);

    const byTitle = searchCatalog(loadedPublic, 'suites numeriques');
    expect(byTitle.chapters.map((c) => c.chapterSlug)).toEqual(['suites-numeriques']);
    expect(byTitle.chapters[0].context).toBe('Maths › Analyse');
    expect(byTitle.chapters[0].matchedKeyword).toBeUndefined();

    const byKeyword = searchCatalog(loadedPublic, 'helicoidale');
    expect(byKeyword.chapters.map((c) => c.chapterSlug)).toEqual(['cinematique-du-point']);
    expect(byKeyword.chapters[0].matchedKeyword).toBe('trajectoire hélicoïdale');

    const bySectionCours = searchCatalog(loadedPublic, 'theoreme limite');
    expect(bySectionCours.sections).toHaveLength(1);
    expect(bySectionCours.sections[0]).toMatchObject({
      chapterSlug: 'suites-numeriques',
      resourceKey: 'cours',
      sectionId: 'theoreme-monotone',
    });

    const bySectionFiche = searchCatalog(loadedPublic, 'criteres essentiels');
    expect(bySectionFiche.sections[0]).toMatchObject({
      chapterSlug: 'suites-numeriques',
      resourceKey: 'fiche',
      sectionId: 'fiche-criteres',
    });

    const bySectionProof = searchCatalog(loadedPublic, 'etudier une suite recurrente');
    expect(bySectionProof.sections[0]).toMatchObject({
      chapterSlug: 'suites-numeriques',
      resourceKey: 'proofsOfMethod',
      sectionId: 'methode-suite',
    });
  });

  it('ne fait jamais de recherche plein texte dans le corps des cours, fiches, proofs ni descriptions', () => {
    expect(searchCatalog(loadedPublic, 'ParagrapheContenantMotSecretCours').totalCount).toBe(0);
    expect(searchCatalog(loadedPublic, 'MotSecretFiche').totalCount).toBe(0);
    expect(searchCatalog(loadedPublic, 'MotSecretProof').totalCount).toBe(0);
    expect(searchCatalog(loadedPublic, 'MotUniqueDescriptionMatiere').totalCount).toBe(0);
  });

  it('exclut strictement les chapitres brouillons par défaut même si le catalogue source les contient', () => {
    expect(searchCatalog(loadedPublic, 'topologie').totalCount).toBe(0);
    expect(searchCatalog(loadedWithDrafts, 'topologie').totalCount).toBe(0);
    expect(searchCatalog(loadedWithDrafts, 'topologie', { includeDrafts: false }).totalCount).toBe(
      0,
    );
    expect(searchCatalog(loadedWithDrafts, 'topologie-draft').totalCount).toBe(0);
    expect(searchCatalog(loadedWithDrafts, 'Section Brouillon').totalCount).toBe(0);
    expect(searchCatalog(loadedWithDrafts, 'Theme Brouillon Exclusif').totalCount).toBe(0);
  });

  it('inclut brouillons et publiés avec le champ status lorsque includeDrafts: true est passé (sans plein texte)', () => {
    const byDraftTitle = searchCatalog(loadedWithDrafts, 'topologie', {
      includeDrafts: true,
    });
    expect(byDraftTitle.chapters).toHaveLength(1);
    expect(byDraftTitle.chapters[0]).toMatchObject({
      kind: 'chapter',
      subjectSlug: 'maths',
      chapterSlug: 'brouillon-maths',
      status: 'draft',
    });

    const byDraftKeyword = searchCatalog(loadedWithDrafts, 'topologie-draft', {
      includeDrafts: true,
    });
    expect(byDraftKeyword.chapters).toHaveLength(1);
    expect(byDraftKeyword.chapters[0]).toMatchObject({
      chapterSlug: 'brouillon-maths',
      status: 'draft',
      matchedKeyword: 'topologie-draft',
    });

    const byDraftTheme = searchCatalog(loadedWithDrafts, 'Theme Brouillon Exclusif', {
      includeDrafts: true,
    });
    expect(byDraftTheme.themes.map((t) => t.themeName)).toEqual(['Thème Brouillon Exclusif']);

    const byDraftSection = searchCatalog(loadedWithDrafts, 'Section Brouillon', {
      includeDrafts: true,
    });
    expect(byDraftSection.sections).toHaveLength(1);
    expect(byDraftSection.sections[0]).toMatchObject({
      chapterSlug: 'brouillon-maths',
      sectionId: 'sec-draft',
      status: 'draft',
    });

    const byPublished = searchCatalog(loadedWithDrafts, 'suites numeriques', {
      includeDrafts: true,
    });
    expect(byPublished.chapters[0].status).toBe('published');

    const byPublishedSection = searchCatalog(loadedWithDrafts, 'theoreme limite', {
      includeDrafts: true,
    });
    expect(byPublishedSection.sections[0].status).toBe('published');

    // Zéro recherche plein texte même avec includeDrafts: true
    expect(
      searchCatalog(loadedWithDrafts, 'Contenu brouillon', { includeDrafts: true }).totalCount,
    ).toBe(0);
    expect(
      searchCatalog(loadedWithDrafts, 'ParagrapheContenantMotSecretCours', {
        includeDrafts: true,
      }).totalCount,
    ).toBe(0);
    expect(
      searchCatalog(loadedWithDrafts, 'MotUniqueDescriptionMatiere', {
        includeDrafts: true,
      }).totalCount,
    ).toBe(0);
  });
});

describe('filterCatalogResources', () => {
  const loadedPublic = loadCatalog(sampleCatalog);
  const loadedWithDrafts = loadCatalog(sampleCatalog, { includeDrafts: true });

  it('expose les 5 types de ressources filtrables spécifiés', () => {
    expect(FILTERABLE_RESOURCE_OPTIONS.map((o) => o.key)).toEqual([
      'ankiUrl',
      'pdfUrl',
      'fiche',
      'proofsOfMethod',
      'interactiveId',
    ]);
  });

  it('filtre par type de ressource uniquement sur les chapitres publiés', () => {
    expect(
      filterCatalogResources(loadedPublic, { resourceType: 'ankiUrl' }).map((e) => e.chapter.slug),
    ).toEqual(['cinematique-du-point', 'suites-numeriques']);

    expect(
      filterCatalogResources(loadedPublic, { resourceType: 'pdfUrl' }).map((e) => e.chapter.slug),
    ).toEqual(['suites-numeriques', 'electro-rc']);

    expect(
      filterCatalogResources(loadedPublic, { resourceType: 'fiche' }).map((e) => e.chapter.slug),
    ).toEqual(['suites-numeriques']);

    expect(
      filterCatalogResources(loadedPublic, { resourceType: 'proofsOfMethod' }).map(
        (e) => e.chapter.slug,
      ),
    ).toEqual(['suites-numeriques']);

    expect(
      filterCatalogResources(loadedPublic, { resourceType: 'interactiveId' }).map(
        (e) => e.chapter.slug,
      ),
    ).toEqual(['cinematique-du-point']);
  });

  it('combine le filtre type de ressource avec le filtre matière et exclut les brouillons', () => {
    expect(
      filterCatalogResources(loadedPublic, {
        resourceType: 'ankiUrl',
        subjectSlug: 'physique',
      }).map((e) => e.chapter.slug),
    ).toEqual(['cinematique-du-point']);

    expect(
      filterCatalogResources(loadedPublic, {
        resourceType: 'interactiveId',
        subjectSlug: 'maths',
      }),
    ).toEqual([]);

    expect(
      filterCatalogResources(loadedWithDrafts, {
        resourceType: 'interactiveId',
        subjectSlug: 'maths',
      }),
    ).toEqual([]);

    expect(
      filterCatalogResources(loadedWithDrafts, {
        resourceType: 'all',
        subjectSlug: 'all',
      }).map((e) => e.chapter.slug),
    ).toEqual(['cinematique-du-point', 'suites-numeriques', 'electro-rc']);
  });
});

describe('filterAndSearchChapters', () => {
  const loadedWithDrafts = loadCatalog(sampleCatalog, { includeDrafts: true });

  it('combine requête titres/mots-clés, type de ressource et matière en excluant les brouillons et le plein texte', () => {
    expect(
      filterAndSearchChapters(loadedWithDrafts, {
        query: 'helicoidale',
        resourceType: 'ankiUrl',
        subjectSlug: 'physique',
      }).map((e) => e.chapter.slug),
    ).toEqual(['cinematique-du-point']);

    expect(
      filterAndSearchChapters(loadedWithDrafts, {
        query: 'criteres essentiels',
        resourceType: 'fiche',
        subjectSlug: 'maths',
      }).map((e) => e.chapter.slug),
    ).toEqual(['suites-numeriques']);

    expect(
      filterAndSearchChapters(loadedWithDrafts, {
        query: 'topologie',
        resourceType: 'all',
        subjectSlug: 'all',
      }),
    ).toEqual([]);

    expect(
      filterAndSearchChapters(loadedWithDrafts, {
        query: 'ParagrapheContenantMotSecretCours',
        resourceType: 'all',
        subjectSlug: 'all',
      }),
    ).toEqual([]);

    expect(
      filterAndSearchChapters(loadedWithDrafts, {
        query: 'MotUniqueDescriptionMatiere',
        resourceType: 'all',
        subjectSlug: 'all',
      }),
    ).toEqual([]);
  });
});
