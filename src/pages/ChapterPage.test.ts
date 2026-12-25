import { describe, expect, it } from 'vitest';
import { catalog } from '../data/catalog';
import {
  getAvailableChapterTabs,
  getCourseSections,
  getDefaultChapterTab,
} from './ChapterPage';
import type { Chapter } from '../catalog';

describe('ChapterPage helpers', () => {
  it('sélectionne Cours par défaut lorsqu’il est présent', () => {
    const entry = catalog.getChapter('maths', 'suites-numeriques')!;
    expect(getDefaultChapterTab(entry.chapter)).toBe('cours');
    expect(getAvailableChapterTabs(entry.chapter).map((t) => t.key)).toEqual([
      'cours',
      'fiche',
      'proofsOfMethod',
    ]);
  });

  it('bascule sur la première ressource disponible lorsque Cours est absent', () => {
    const entry = catalog.getChapter('maths', 'calcul-algebrique')!;
    expect(getDefaultChapterTab(entry.chapter)).toBe('fiche');
    expect(getAvailableChapterTabs(entry.chapter).map((t) => t.key)).toEqual(['fiche']);
  });

  it('masque les onglets absents et gère un chapitre avec téléchargement seul', () => {
    const pdfOnly: Chapter = {
      slug: 'pdf-seul',
      title: 'Formulaire PDF',
      updatedAt: '2026-10-01',
      resources: {
        pdfUrl: './downloads/exemple.pdf',
      },
    };
    expect(getAvailableChapterTabs(pdfOnly)).toEqual([]);
    expect(getDefaultChapterTab(pdfOnly)).toBeNull();
  });

  it('retourne toujours les sections du Cours pour un sommaire stable', () => {
    const entry = catalog.getChapter('physique', 'cinematique-du-point')!;
    const sectionIds = getCourseSections(entry.chapter).map((s) => s.id);
    expect(sectionIds.length).toBeGreaterThanOrEqual(4);
    expect(new Set(sectionIds).size).toBe(sectionIds.length);
    const ficheOnly = catalog.getChapter('maths', 'calcul-algebrique')!;
    expect(getCourseSections(ficheOnly.chapter)).toEqual([]);
  });
});
