import { describe, expect, it } from 'vitest';
import type { AdminDataset } from '../../data/backend';
import {
  buildAdminSearchGroups,
  resolveAdminSearchTarget,
  searchAdminDataset,
} from './adminSearchHelpers';

const sampleDataset: AdminDataset = {
  subjects: [
    {
      id: 'sub-maths',
      slug: 'maths',
      name: 'Mathématiques',
      category: 'Principale',
      description: 'DescriptionSecreteMatiere',
      sortOrder: 0,
    },
    {
      id: 'sub-phy',
      slug: 'physique',
      name: 'Physique',
      category: 'Principale',
      sortOrder: 1,
    },
  ],
  themes: [
    {
      id: 'thm-analyse',
      subjectId: 'sub-maths',
      name: 'Analyse',
      sortOrder: 0,
    },
    {
      id: 'thm-vide',
      subjectId: 'sub-phy',
      name: 'Optique ondulatoire',
      sortOrder: 1,
    },
  ],
  chapters: [
    {
      id: 'ch-pub',
      subjectId: 'sub-maths',
      themeId: 'thm-analyse',
      slug: 'suites-numeriques',
      title: 'Suites numériques',
      keywords: ['convergence', 'monotone'],
      status: 'published',
      updatedAt: '2026-10-14',
      sortOrder: 0,
      resources: {
        cours: {
          sections: [
            {
              id: 'sec-limites',
              title: 'Limites et théorèmes de comparaison',
              level: 2,
              content: 'TexteSecretParagraphePublie uniquement dans le corps.',
            },
          ],
        },
        fiche: {
          sections: [
            {
              id: 'sec-fiche-suites',
              title: 'Synthèse convergence',
              level: 2,
              content: 'TexteSecretFiche.',
            },
          ],
        },
      },
    },
    {
      id: 'ch-draft',
      subjectId: 'sub-maths',
      themeId: 'thm-analyse',
      slug: 'series-brouillon',
      title: 'Séries numériques',
      keywords: ['critere-riemann'],
      status: 'draft',
      updatedAt: '2026-10-20',
      sortOrder: 1,
      resources: {
        proofsOfMethod: {
          sections: [
            {
              id: 'sec-proof-series',
              title: 'Méthode de comparaison série-intégrale',
              level: 2,
              content: 'TexteSecretParagrapheBrouillon.',
            },
          ],
        },
      },
    },
  ],
};

describe('adminSearchHelpers', () => {
  it('recherche publiés et brouillons sur titres et mots-clés (y compris thèmes vides) sans plein texte', () => {
    const draftChapterRes = searchAdminDataset(sampleDataset, 'series numeriques');
    expect(draftChapterRes.chapters).toHaveLength(1);
    expect(draftChapterRes.chapters[0]).toMatchObject({
      chapterSlug: 'series-brouillon',
      status: 'draft',
    });

    const draftKeywordRes = searchAdminDataset(sampleDataset, 'riemann');
    expect(draftKeywordRes.chapters).toHaveLength(1);
    expect(draftKeywordRes.chapters[0]).toMatchObject({
      chapterSlug: 'series-brouillon',
      status: 'draft',
      matchedKeyword: 'critere-riemann',
    });

    const emptyThemeRes = searchAdminDataset(sampleDataset, 'optique ondulatoire');
    expect(emptyThemeRes.themes).toHaveLength(1);
    expect(emptyThemeRes.themes[0]).toMatchObject({
      subjectSlug: 'physique',
      themeName: 'Optique ondulatoire',
    });

    const draftSectionRes = searchAdminDataset(sampleDataset, 'serie-integrale');
    expect(draftSectionRes.sections).toHaveLength(1);
    expect(draftSectionRes.sections[0]).toMatchObject({
      chapterSlug: 'series-brouillon',
      resourceKey: 'proofsOfMethod',
      status: 'draft',
    });

    // Zéro plein texte
    expect(searchAdminDataset(sampleDataset, 'TexteSecretParagraphePublie').totalCount).toBe(0);
    expect(searchAdminDataset(sampleDataset, 'TexteSecretParagrapheBrouillon').totalCount).toBe(0);
    expect(searchAdminDataset(sampleDataset, 'DescriptionSecreteMatiere').totalCount).toBe(0);
  });

  it('regroupe les résultats dans l’ordre Matières, Thèmes, Chapitres, Sections', () => {
    const res = searchAdminDataset(sampleDataset, 'a');
    const groups = buildAdminSearchGroups(res);
    expect(groups.map((g) => g.label)).toEqual([
      'Matières',
      'Thèmes',
      'Chapitres',
      'Sections',
    ]);
  });

  it('résout chaque type de résultat vers la cible d’édition correspondante dans AdminDataset', () => {
    const subjectItem = searchAdminDataset(sampleDataset, 'physique').subjects[0];
    expect(resolveAdminSearchTarget(sampleDataset, subjectItem)).toEqual({
      kind: 'subject',
      subject: sampleDataset.subjects[1],
    });

    const themeItem = searchAdminDataset(sampleDataset, 'optique').themes[0];
    expect(resolveAdminSearchTarget(sampleDataset, themeItem)).toEqual({
      kind: 'theme',
      subject: sampleDataset.subjects[1],
      theme: sampleDataset.themes[1],
    });

    const chapterItem = searchAdminDataset(sampleDataset, 'series numeriques').chapters[0];
    expect(resolveAdminSearchTarget(sampleDataset, chapterItem)).toEqual({
      kind: 'chapter',
      chapter: sampleDataset.chapters[1],
    });

    const sectionItem = searchAdminDataset(sampleDataset, 'synthese convergence').sections[0];
    expect(resolveAdminSearchTarget(sampleDataset, sectionItem)).toEqual({
      kind: 'chapter',
      chapter: sampleDataset.chapters[0],
      initialResource: 'fiche',
    });
  });
});
