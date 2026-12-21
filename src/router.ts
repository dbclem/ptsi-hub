import { useEffect, useState } from 'react';

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'subject'; subjectSlug: string }
  | { kind: 'chapter'; subjectSlug: string; chapterSlug: string }
  | { kind: 'not-found'; path: string };

export function homeHref(): string {
  return '#/';
}

export function subjectHref(subjectSlug: string): string {
  return `#/matiere/${encodeURIComponent(subjectSlug)}`;
}

export function chapterHref(subjectSlug: string, chapterSlug: string): string {
  return `#/matiere/${encodeURIComponent(subjectSlug)}/${encodeURIComponent(chapterSlug)}`;
}

export function parseHash(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '').replace(/\/+$/, '');
  if (cleaned === '' || cleaned === '/') {
    return { kind: 'home' };
  }

  const parts = cleaned.split('/').filter(Boolean);
  if (parts[0] === 'matiere' && parts.length === 2) {
    return {
      kind: 'subject',
      subjectSlug: decodeURIComponent(parts[1]),
    };
  }
  if (parts[0] === 'matiere' && parts.length === 3) {
    return {
      kind: 'chapter',
      subjectSlug: decodeURIComponent(parts[1]),
      chapterSlug: decodeURIComponent(parts[2]),
    };
  }

  return { kind: 'not-found', path: cleaned };
}

export function useRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
