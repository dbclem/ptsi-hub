import { describe, expect, it } from 'vitest';
import { filterCatalogResources, searchCatalog } from '../catalog';
import { catalog } from '../data/catalog';
import { parseHash } from '../router';
import {
  buildSearchGroups,
  getResourceRowActions,
  searchResultHref,
} from './GlobalSearch';

describe('GlobalSearch helpers & palette combinée L2', () => {
  it('enrichit chaque chapitre du catalogue de démonstration avec des mots-clés pertinents', () => {
    for (const subject of catalog.subjects) {
      for (const chapter of subject.chapters) {
        expect(chapter.keywords && chapter.keywords.length > 0).toBe(true);
      }
    }
  });

  it('regroupe les résultats dans l’ordre Matières, Thèmes, Chapitres, Sections et ignore les groupes vides', () => {
    const results = searchCatalog(catalog, 'laplace');
    const groups = buildSearchGroups(results);

    expect(groups.map((g) => g.label)).toEqual(['Chapitres', 'Sections']);
    expect(results.chapters[0].chapterSlug).toBe('slci-laplace');
    expect(results.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          chapterSlug: 'slci-laplace',
          resourceKey: 'fiche',
          sectionId: 'fiche-transformees',
        }),
      ]),
    );
  });

  it('génère des liens directs valides pour chaque type de résultat (matière, thème, chapitre, section)', () => {
    const subjectResults = searchCatalog(catalog, 'physique');
    expect(parseHash(searchResultHref(subjectResults.subjects[0]))).toEqual({
      kind: 'subject',
      subjectSlug: 'physique',
    });

    const themeResults = searchCatalog(catalog, 'mecanique');
    expect(parseHash(searchResultHref(themeResults.themes[0]))).toEqual({
      kind: 'subject',
      subjectSlug: 'physique',
      themeName: 'Mécanique',
    });

    const keywordResults = searchCatalog(catalog, 'formule de black');
    expect(keywordResults.chapters[0].matchedKeyword).toBe('formule de Black');
    expect(parseHash(searchResultHref(keywordResults.chapters[0]))).toEqual({
      kind: 'chapter',
      subjectSlug: 'si',
      chapterSlug: 'slci-laplace',
    });

    const sectionResults = searchCatalog(catalog, 'formules d’euler');
    expect(parseHash(searchResultHref(sectionResults.sections[0]))).toEqual({
      kind: 'chapter',
      subjectSlug: 'maths',
      chapterSlug: 'nombres-complexes',
      tab: 'fiche',
      sectionId: 'fiche-formules-euler',
    });
  });

  it('fournit un téléchargement direct Anki ou PDF lorsque filtré sur ces types', () => {
    const ankiEntries = filterCatalogResources(catalog, {
      resourceType: 'ankiUrl',
      subjectSlug: 'physique',
    });
    expect(ankiEntries).toHaveLength(1);
    const ankiActions = getResourceRowActions(ankiEntries[0], 'ankiUrl');
    expect(ankiActions[0]).toMatchObject({
      label: 'Télécharger .apkg',
      variant: 'primary',
      downloadFileName: 'physique-cinematique-du-point.apkg',
    });

    const pdfEntries = filterCatalogResources(catalog, {
      resourceType: 'pdfUrl',
      subjectSlug: 'informatique',
    });
    expect(pdfEntries).toHaveLength(1);
    const pdfActions = getResourceRowActions(pdfEntries[0], 'pdfUrl');
    expect(pdfActions[0]).toMatchObject({
      label: 'Télécharger PDF',
      variant: 'secondary',
      downloadFileName: 'info-complexite-algorithmique.pdf',
    });
  });

  it('dirige vers l’onglet exact pour Fiche de révision, Proofs of method et Espace 3D', () => {
    const ficheEntry = filterCatalogResources(catalog, {
      resourceType: 'fiche',
      subjectSlug: 'maths',
    })[0];
    expect(parseHash(getResourceRowActions(ficheEntry, 'fiche')[0].href)).toEqual({
      kind: 'chapter',
      subjectSlug: 'maths',
      chapterSlug: ficheEntry.chapter.slug,
      tab: 'fiche',
    });

    const proofsEntry = filterCatalogResources(catalog, {
      resourceType: 'proofsOfMethod',
      subjectSlug: 'si',
    })[0];
    expect(parseHash(getResourceRowActions(proofsEntry, 'proofsOfMethod')[0].href)).toEqual({
      kind: 'chapter',
      subjectSlug: 'si',
      chapterSlug: 'slci-laplace',
      tab: 'proofsOfMethod',
    });

    const interactiveEntry = filterCatalogResources(catalog, {
      resourceType: 'interactiveId',
    })[0];
    expect(parseHash(getResourceRowActions(interactiveEntry, 'interactiveId')[0].href)).toEqual({
      kind: 'chapter',
      subjectSlug: 'physique',
      chapterSlug: 'cinematique-du-point',
      tab: 'interactiveId',
    });
  });

  it('renvoie un tableau vide pour une combinaison sans ressource disponible', () => {
    expect(
      filterCatalogResources(catalog, {
        resourceType: 'interactiveId',
        subjectSlug: 'informatique',
      }),
    ).toEqual([]);
  });
});
