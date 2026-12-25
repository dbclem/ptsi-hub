export type UploadFileKind = 'anki' | 'pdf';

export const MAX_PDF_BYTES = 15 * 1024 * 1024; // 15 Mio (sous le plafond gratuit Supabase 50 Mo)
export const MAX_ANKI_BYTES = 25 * 1024 * 1024; // 25 Mio (sous le plafond gratuit Supabase 50 Mo)
export const FREE_TIER_STORAGE_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 Gio

export interface UploadConstraint {
  kind: UploadFileKind;
  extension: '.apkg' | '.pdf';
  maxBytes: number;
  label: string;
}

export const UPLOAD_CONSTRAINTS: Readonly<Record<UploadFileKind, UploadConstraint>> = {
  anki: {
    kind: 'anki',
    extension: '.apkg',
    maxBytes: MAX_ANKI_BYTES,
    label: 'Paquet Anki (.apkg)',
  },
  pdf: {
    kind: 'pdf',
    extension: '.pdf',
    maxBytes: MAX_PDF_BYTES,
    label: 'Document PDF (.pdf)',
  },
};

export interface FileLike {
  name: string;
  size: number;
}

export type FileValidationResult =
  | {
      ok: true;
      extension: '.apkg' | '.pdf';
      maxBytes: number;
    }
  | {
      ok: false;
      error: string;
    };

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 o';
  }
  if (bytes < 1024) {
    return `${Math.round(bytes)} o`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1).replace('.', ',')} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export function validateUploadFile(file: FileLike, kind: UploadFileKind): FileValidationResult {
  const constraint = UPLOAD_CONSTRAINTS[kind];
  const trimmedName = file.name?.trim() ?? '';

  if (!trimmedName) {
    return {
      ok: false,
      error: 'Nom de fichier manquant.',
    };
  }

  const lowerName = trimmedName.toLowerCase();
  if (!lowerName.endsWith(constraint.extension) || lowerName.length <= constraint.extension.length) {
    return {
      ok: false,
      error: `Extension invalide : seul le format ${constraint.extension} est autorisé pour ${constraint.label}.`,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      ok: false,
      error: 'Le fichier sélectionné est vide.',
    };
  }

  if (file.size > constraint.maxBytes) {
    return {
      ok: false,
      error: `Fichier trop volumineux (${formatFileSize(file.size)}) : la limite autorisée est de ${formatFileSize(constraint.maxBytes)} (quotas gratuits).`,
    };
  }

  return {
    ok: true,
    extension: constraint.extension,
    maxBytes: constraint.maxBytes,
  };
}

function sanitizeSegment(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

export function buildStorageObjectPath(
  subjectSlug: string,
  chapterSlug: string,
  kind: UploadFileKind,
): string {
  const safeSubject = sanitizeSegment(subjectSlug);
  const safeChapter = sanitizeSegment(chapterSlug);
  const ext = UPLOAD_CONSTRAINTS[kind].extension;
  return `${safeSubject}/${safeChapter}/${safeSubject}-${safeChapter}${ext}`;
}
