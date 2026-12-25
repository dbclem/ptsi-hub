import { describe, expect, it } from 'vitest';
import {
  adminHref,
  chapterHref,
  homeHref,
  parseHash,
  subjectHref,
} from './router';

describe('router', () => {
  it('résout la route accueil', () => {
    expect(parseHash('')).toEqual({ kind: 'home' });
    expect(parseHash('#/')).toEqual({ kind: 'home' });
    expect(parseHash(homeHref())).toEqual({ kind: 'home' });
  });

  it('résout la route admin dédiée', () => {
    expect(adminHref()).toBe('#/admin');
    expect(parseHash('#/admin')).toEqual({ kind: 'admin' });
    expect(parseHash('#/admin/')).toEqual({ kind: 'admin' });
  });

  it('résout la route supprimée #/ressources en not-found (bascule L2)', () => {
    expect(parseHash('#/ressources')).toEqual({
      kind: 'not-found',
      path: '/ressources',
    });
  });

  it('résout la route matière avec ou sans thème cible', () => {
    expect(parseHash(subjectHref('maths'))).toEqual({
      kind: 'subject',
      subjectSlug: 'maths',
    });
    expect(parseHash(subjectHref('physique', 'Mécanique'))).toEqual({
      kind: 'subject',
      subjectSlug: 'physique',
      themeName: 'Mécanique',
    });
  });

  it('résout directement la route chapitre avec ou sans onglet/section cible', () => {
    expect(parseHash(chapterHref('physique', 'cinematique-du-point'))).toEqual({
      kind: 'chapter',
      subjectSlug: 'physique',
      chapterSlug: 'cinematique-du-point',
    });
    expect(
      parseHash(
        chapterHref('maths', 'suites-numeriques', {
          tab: 'fiche',
          sectionId: 'fiche-criteres',
        }),
      ),
    ).toEqual({
      kind: 'chapter',
      subjectSlug: 'maths',
      chapterSlug: 'suites-numeriques',
      tab: 'fiche',
      sectionId: 'fiche-criteres',
    });
  });

  it('retourne not-found sur une route inconnue', () => {
    expect(parseHash('#/inconnue/route')).toEqual({
      kind: 'not-found',
      path: '/inconnue/route',
    });
  });
});
