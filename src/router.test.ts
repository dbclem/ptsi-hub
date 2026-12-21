import { describe, expect, it } from 'vitest';
import { chapterHref, homeHref, parseHash, subjectHref } from './router';

describe('router', () => {
  it('résout la route accueil', () => {
    expect(parseHash('')).toEqual({ kind: 'home' });
    expect(parseHash('#/')).toEqual({ kind: 'home' });
    expect(parseHash(homeHref())).toEqual({ kind: 'home' });
  });

  it('résout la route matière', () => {
    expect(parseHash(subjectHref('maths'))).toEqual({
      kind: 'subject',
      subjectSlug: 'maths',
    });
  });

  it('résout directement la route chapitre', () => {
    expect(parseHash(chapterHref('physique', 'cinematique-du-point'))).toEqual({
      kind: 'chapter',
      subjectSlug: 'physique',
      chapterSlug: 'cinematique-du-point',
    });
  });

  it('retourne not-found sur une route inconnue', () => {
    expect(parseHash('#/inconnue/route')).toEqual({
      kind: 'not-found',
      path: '/inconnue/route',
    });
  });
});
