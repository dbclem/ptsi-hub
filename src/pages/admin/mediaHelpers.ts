import type { ChapterResources } from '../../catalog';
import type { AdminChapterRecord } from '../../data/backend';
import {
  formatFileSize,
  FREE_TIER_STORAGE_QUOTA_BYTES,
  MAX_ANKI_BYTES,
  MAX_PDF_BYTES,
  type UploadFileKind,
} from '../../data/fileValidation';

const SUPABASE_PUBLIC_STORAGE_MARKER = '/storage/v1/object/public/';
export const FREE_TIER_FILE_COUNT_WARN_THRESHOLD = 30;

export function extractStoragePathFromUrl(url: string | undefined): string | null {
  if (!url) {
    return null;
  }
  const cleanUrl = url.split('?')[0]?.split('#')[0] ?? '';
  const markerIndex = cleanUrl.indexOf(SUPABASE_PUBLIC_STORAGE_MARKER);
  if (markerIndex === -1) {
    return null;
  }

  const afterMarker = cleanUrl.slice(markerIndex + SUPABASE_PUBLIC_STORAGE_MARKER.length);
  const slashIndex = afterMarker.indexOf('/');
  if (slashIndex === -1) {
    return null;
  }

  const rawPath = afterMarker.slice(slashIndex + 1).trim();
  if (!rawPath) {
    return null;
  }

  try {
    return decodeURIComponent(rawPath);
  } catch {
    return rawPath;
  }
}

export function fileNameFromResourceUrl(url: string | undefined): string | null {
  if (!url) {
    return null;
  }
  const cleanUrl = url.split('?')[0]?.split('#')[0] ?? '';
  const segments = cleanUrl.split('/').filter(Boolean);
  const last = segments[segments.length - 1];
  if (!last) {
    return null;
  }

  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

export function applyFileResourceUpdate(
  resources: ChapterResources,
  kind: UploadFileKind,
  nextUrl: string | null,
): ChapterResources {
  const next: ChapterResources = { ...resources };
  const key = kind === 'anki' ? 'ankiUrl' : 'pdfUrl';

  if (nextUrl && nextUrl.trim().length > 0) {
    next[key] = nextUrl.trim();
  } else {
    delete next[key];
  }

  return next;
}

export type InteractiveIdUpdateResult =
  | {
      ok: true;
      resources: ChapterResources;
    }
  | {
      ok: false;
      error: string;
    };

export function applyInteractiveIdUpdate(
  resources: ChapterResources,
  nextInteractiveId: string | null,
  allowedIds: readonly string[],
): InteractiveIdUpdateResult {
  const normalized = nextInteractiveId?.trim() ?? '';
  const next: ChapterResources = { ...resources };

  if (!normalized) {
    delete next.interactiveId;
    return { ok: true, resources: next };
  }

  if (!allowedIds.includes(normalized)) {
    return {
      ok: false,
      error: `Identifiant d’espace 3D inconnu (« ${normalized} »). Sélectionnez un module déclaré dans interactiveRegistry.`,
    };
  }

  next.interactiveId = normalized;
  return { ok: true, resources: next };
}

export function countStoredRemoteFiles(chapters: readonly AdminChapterRecord[]): number {
  let count = 0;
  for (const chapter of chapters) {
    if (extractStoragePathFromUrl(chapter.resources.ankiUrl)) {
      count += 1;
    }
    if (extractStoragePathFromUrl(chapter.resources.pdfUrl)) {
      count += 1;
    }
  }
  return count;
}

export function getFreeTierStorageWarning(
  chapters: readonly AdminChapterRecord[],
): string | null {
  const count = countStoredRemoteFiles(chapters);
  if (count < FREE_TIER_FILE_COUNT_WARN_THRESHOLD) {
    return null;
  }

  return `${count} fichiers hébergés sur le stockage gratuit Supabase (quota global : ${formatFileSize(
    FREE_TIER_STORAGE_QUOTA_BYTES,
  )}, limites unitaires : ${formatFileSize(MAX_ANKI_BYTES)} max. en .apkg et ${formatFileSize(
    MAX_PDF_BYTES,
  )} max. en .pdf).`;
}
