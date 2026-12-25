import { useEffect, useState } from 'react';
import type { TextResourceKey } from './catalog';

export type ChapterRouteTab = TextResourceKey | 'interactiveId';

const VALID_CHAPTER_TABS = new Set<string>([
  'cours',
  'fiche',
  'proofsOfMethod',
  'interactiveId',
]);

export type AppRoute =
  | { kind: 'home' }
  | { kind: 'subject'; subjectSlug: string; themeName?: string }
  | {
      kind: 'chapter';
      subjectSlug: string;
      chapterSlug: string;
      tab?: ChapterRouteTab;
      sectionId?: string;
    }
  | { kind: 'admin' }
  | { kind: 'not-found'; path: string };

export interface ChapterHrefOptions {
  tab?: ChapterRouteTab;
  sectionId?: string;
}

export function homeHref(): string {
  return '#/';
}

export function adminHref(): string {
  return '#/admin';
}

export function subjectHref(subjectSlug: string, themeName?: string): string {
  const base = `#/matiere/${encodeURIComponent(subjectSlug)}`;
  if (!themeName) {
    return base;
  }
  const params = new URLSearchParams();
  params.set('theme', themeName);
  return `${base}?${params.toString()}`;
}

export function chapterHref(
  subjectSlug: string,
  chapterSlug: string,
  options?: ChapterHrefOptions,
): string {
  const base = `#/matiere/${encodeURIComponent(subjectSlug)}/${encodeURIComponent(chapterSlug)}`;
  if (!options?.tab && !options?.sectionId) {
    return base;
  }
  const params = new URLSearchParams();
  if (options.tab) {
    params.set('tab', options.tab);
  }
  if (options.sectionId) {
    params.set('section', options.sectionId);
  }
  return `${base}?${params.toString()}`;
}

export function parseHash(hash: string): AppRoute {
  const withoutHash = hash.replace(/^#/, '');
  const queryIndex = withoutHash.indexOf('?');
  const rawPath = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const rawQuery = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : '';
  const cleaned = rawPath.replace(/\/+$/, '');

  if (cleaned === '' || cleaned === '/') {
    return { kind: 'home' };
  }

  const params = rawQuery ? new URLSearchParams(rawQuery) : null;
  const parts = cleaned.split('/').filter(Boolean);

  if (parts[0] === 'admin' && parts.length === 1) {
    return { kind: 'admin' };
  }

  if (parts[0] === 'matiere' && parts.length === 2) {
    const theme = params?.get('theme')?.trim();
    const route: AppRoute = {
      kind: 'subject',
      subjectSlug: decodeURIComponent(parts[1]),
    };
    if (theme) {
      route.themeName = theme;
    }
    return route;
  }

  if (parts[0] === 'matiere' && parts.length === 3) {
    const route: Extract<AppRoute, { kind: 'chapter' }> = {
      kind: 'chapter',
      subjectSlug: decodeURIComponent(parts[1]),
      chapterSlug: decodeURIComponent(parts[2]),
    };
    const rawTab = params?.get('tab')?.trim();
    if (rawTab && VALID_CHAPTER_TABS.has(rawTab)) {
      route.tab = rawTab as ChapterRouteTab;
    }
    const rawSection = params?.get('section')?.trim();
    if (rawSection) {
      route.sectionId = rawSection;
    }
    return route;
  }

  return { kind: 'not-found', path: cleaned };
}

export function useRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHash(window.location.hash);
      setRoute(next);
      const hasTargetAnchor =
        (next.kind === 'chapter' && Boolean(next.sectionId)) ||
        (next.kind === 'subject' && Boolean(next.themeName));
      if (!hasTargetAnchor) {
        window.scrollTo(0, 0);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}
