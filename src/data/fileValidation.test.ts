import { describe, expect, it } from 'vitest';
import {
  buildStorageObjectPath,
  formatFileSize,
  MAX_ANKI_BYTES,
  MAX_PDF_BYTES,
  validateUploadFile,
} from './fileValidation';

describe('fileValidation', () => {
  it('accepte des fichiers .pdf et .apkg valides dans les limites de taille', () => {
    expect(validateUploadFile({ name: 'cours-suites.pdf', size: 1024 * 500 }, 'pdf')).toEqual({
      ok: true,
      extension: '.pdf',
      maxBytes: MAX_PDF_BYTES,
    });
    expect(validateUploadFile({ name: 'DECK_SI.APKG', size: 2 * 1024 * 1024 }, 'anki')).toEqual({
      ok: true,
      extension: '.apkg',
      maxBytes: MAX_ANKI_BYTES,
    });
  });

  it('rejette les extensions invalides, doubles extensions piégées et fichiers vides', () => {
    const wrongExt = validateUploadFile({ name: 'cours.pdf', size: 1024 }, 'anki');
    expect(wrongExt.ok).toBe(false);

    const doubleExt = validateUploadFile({ name: 'cours.pdf.exe', size: 1024 }, 'pdf');
    expect(doubleExt.ok).toBe(false);

    const emptyFile = validateUploadFile({ name: 'vide.pdf', size: 0 }, 'pdf');
    expect(emptyFile.ok).toBe(false);

    const bareExt = validateUploadFile({ name: '.pdf', size: 100 }, 'pdf');
    expect(bareExt.ok).toBe(false);
  });

  it('rejette tout fichier dépassant les plafonds gratuits (15 Mo PDF / 25 Mo Anki)', () => {
    const bigPdf = validateUploadFile({ name: 'gros.pdf', size: MAX_PDF_BYTES + 1 }, 'pdf');
    expect(bigPdf.ok).toBe(false);

    const bigAnki = validateUploadFile({ name: 'gros.apkg', size: MAX_ANKI_BYTES + 1 }, 'anki');
    expect(bigAnki.ok).toBe(false);
  });

  it('formate les tailles et normalise le chemin de stockage', () => {
    expect(formatFileSize(512)).toBe('512 o');
    expect(formatFileSize(1536)).toBe('1,5 Ko');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2,0 Mo');
    expect(buildStorageObjectPath('Physique', 'Cinématique du point', 'anki')).toBe(
      'physique/cinematique-du-point/physique-cinematique-du-point.apkg',
    );
  });
});
