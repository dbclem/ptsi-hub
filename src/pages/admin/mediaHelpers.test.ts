import { describe, expect, it } from 'vitest';
import type { ChapterResources } from '../../catalog';
import {
  listInteractiveIds,
  listInteractiveOptions,
} from '../../components/interactiveRegistry';
import type { AdminChapterRecord } from '../../data/backend';
import {
  MAX_ANKI_BYTES,
  MAX_PDF_BYTES,
  validateUploadFile,
} from '../../data/fileValidation';
import {
  applyFileResourceUpdate,
  applyInteractiveIdUpdate,
  countStoredRemoteFiles,
  extractStoragePathFromUrl,
  fileNameFromResourceUrl,
  FREE_TIER_FILE_COUNT_WARN_THRESHOLD,
  getFreeTierStorageWarning,
} from './mediaHelpers';

function makeChapter(id: string, resources: ChapterResources): AdminChapterRecord {
  return {
    id,
    subjectId: 'sub-1',
    themeId: null,
    slug: `chapitre-${id}`,
    title: `Chapitre ${id}`,
    keywords: [],
    status: 'published',
    updatedAt: '2026-04-01',
    sortOrder: 0,
    resources,
  };
}

describe('extractStoragePathFromUrl', () => {
  it('extrait le chemin objet depuis une URL publique Supabase', () => {
    const url =
      'https://demo.supabase.co/storage/v1/object/public/ptsi-files/maths/suites/maths-suites.pdf';
    expect(extractStoragePathFromUrl(url)).toBe('maths/suites/maths-suites.pdf');
  });

  it('ignore la query string et décode les segments encodés', () => {
    const url =
      'https://demo.supabase.co/storage/v1/object/public/ptsi-files/physique/optique%201/fiche.apkg?v=1#top';
    expect(extractStoragePathFromUrl(url)).toBe('physique/optique 1/fiche.apkg');
  });

  it('retourne null pour les URLs statiques locales ou vides', () => {
    expect(extractStoragePathFromUrl('./downloads/maths-suites.pdf')).toBeNull();
    expect(extractStoragePathFromUrl(undefined)).toBeNull();
    expect(extractStoragePathFromUrl('')).toBeNull();
  });
});

describe('fileNameFromResourceUrl', () => {
  it('extrait le nom de fichier décodé sans query string', () => {
    expect(
      fileNameFromResourceUrl(
        'https://demo.supabase.co/storage/v1/object/public/ptsi-files/maths/suites/maths-suites.apkg?t=123',
      ),
    ).toBe('maths-suites.apkg');
    expect(fileNameFromResourceUrl('./downloads/cours%201.pdf')).toBe('cours 1.pdf');
    expect(fileNameFromResourceUrl(undefined)).toBeNull();
  });
});

describe('applyFileResourceUpdate', () => {
  const baseResources: ChapterResources = {
    cours: {
      sections: [{ id: 'intro', title: 'Introduction', level: 2, content: 'Texte' }],
    },
    fiche: {
      sections: [{ id: 'resume', title: 'Résumé', level: 2, content: 'Formule' }],
    },
    proofsOfMethod: {
      sections: [{ id: 'methode', title: 'Méthode', level: 2, content: 'Preuve' }],
    },
    ankiUrl: './downloads/old.apkg',
    pdfUrl: './downloads/old.pdf',
    interactiveId: 'cinematique-3d',
  };

  it('remplace et supprime le fichier Anki sans altérer les autres ressources', () => {
    const replaced = applyFileResourceUpdate(
      baseResources,
      'anki',
      'https://demo.supabase.co/storage/v1/object/public/ptsi-files/maths/suites/new.apkg',
    );
    expect(replaced.ankiUrl).toContain('new.apkg');
    expect(replaced.pdfUrl).toBe('./downloads/old.pdf');
    expect(replaced.interactiveId).toBe('cinematique-3d');
    expect(replaced.cours).toEqual(baseResources.cours);
    expect(replaced.fiche).toEqual(baseResources.fiche);
    expect(replaced.proofsOfMethod).toEqual(baseResources.proofsOfMethod);

    const removed = applyFileResourceUpdate(replaced, 'anki', null);
    expect('ankiUrl' in removed).toBe(false);
    expect(removed.pdfUrl).toBe('./downloads/old.pdf');
    expect(removed.interactiveId).toBe('cinematique-3d');
  });

  it('ajoute et supprime le fichier PDF sans altérer le paquet Anki', () => {
    const added = applyFileResourceUpdate(
      { ankiUrl: './downloads/deck.apkg' },
      'pdf',
      'https://demo.supabase.co/storage/v1/object/public/ptsi-files/si/slci/cours.pdf',
    );
    expect(added.pdfUrl).toContain('cours.pdf');
    expect(added.ankiUrl).toBe('./downloads/deck.apkg');

    const removed = applyFileResourceUpdate(added, 'pdf', null);
    expect('pdfUrl' in removed).toBe(false);
    expect(removed.ankiUrl).toBe('./downloads/deck.apkg');
  });
});

describe('applyInteractiveIdUpdate & interactiveRegistry', () => {
  it('expose des libellés lisibles pour chaque identifiant du registre', () => {
    const ids = listInteractiveIds();
    const options = listInteractiveOptions();
    expect(options.map((o) => o.id)).toEqual(ids);
    expect(options.length).toBeGreaterThan(0);
    expect(options[0]?.label.length).toBeGreaterThan(0);
  });

  it('rattache un identifiant existant et permet le détachement', () => {
    const base: ChapterResources = { pdfUrl: './downloads/cours.pdf' };
    const attached = applyInteractiveIdUpdate(base, 'cinematique-3d', listInteractiveIds());
    expect(attached.ok).toBe(true);
    if (attached.ok) {
      expect(attached.resources.interactiveId).toBe('cinematique-3d');
      expect(attached.resources.pdfUrl).toBe('./downloads/cours.pdf');

      const detached = applyInteractiveIdUpdate(attached.resources, null, listInteractiveIds());
      expect(detached.ok).toBe(true);
      if (detached.ok) {
        expect('interactiveId' in detached.resources).toBe(false);
        expect(detached.resources.pdfUrl).toBe('./downloads/cours.pdf');
      }
    }
  });

  it('rejette un identifiant absent du registre', () => {
    const res = applyInteractiveIdUpdate({}, 'inconnu-3d', listInteractiveIds());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('inconnu-3d');
    }
  });
});

describe('validation stricte des fichiers (.apkg / .pdf)', () => {
  it('accepte des fichiers valides sous les plafonds gratuits', () => {
    expect(validateUploadFile({ name: 'chapitre.apkg', size: 1024 }, 'anki').ok).toBe(true);
    expect(validateUploadFile({ name: 'cours.pdf', size: 2048 }, 'pdf').ok).toBe(true);
  });

  it('rejette les extensions invalides, fichiers vides et fichiers hors quota', () => {
    expect(validateUploadFile({ name: 'cours.pdf', size: 1024 }, 'anki').ok).toBe(false);
    expect(validateUploadFile({ name: 'archive.zip', size: 1024 }, 'pdf').ok).toBe(false);
    expect(validateUploadFile({ name: 'vide.pdf', size: 0 }, 'pdf').ok).toBe(false);
    expect(
      validateUploadFile({ name: 'trop-lourd.apkg', size: MAX_ANKI_BYTES + 1 }, 'anki').ok,
    ).toBe(false);
    expect(
      validateUploadFile({ name: 'trop-lourd.pdf', size: MAX_PDF_BYTES + 1 }, 'pdf').ok,
    ).toBe(false);
  });
});

describe('getFreeTierStorageWarning', () => {
  it('compte uniquement les fichiers hébergés sur Supabase et alerte à partir du seuil', () => {
    const remoteUrl = (idx: number) =>
      `https://demo.supabase.co/storage/v1/object/public/ptsi-files/maths/ch-${idx}/ch.pdf`;

    const fewChapters = [
      makeChapter('1', { pdfUrl: remoteUrl(1), ankiUrl: './downloads/local.apkg' }),
    ];
    expect(countStoredRemoteFiles(fewChapters)).toBe(1);
    expect(getFreeTierStorageWarning(fewChapters)).toBeNull();

    const manyChapters = Array.from({ length: FREE_TIER_FILE_COUNT_WARN_THRESHOLD }, (_, idx) =>
      makeChapter(String(idx), { pdfUrl: remoteUrl(idx) }),
    );
    expect(countStoredRemoteFiles(manyChapters)).toBe(FREE_TIER_FILE_COUNT_WARN_THRESHOLD);
    const warning = getFreeTierStorageWarning(manyChapters);
    expect(warning).not.toBeNull();
    expect(warning).toContain(String(FREE_TIER_FILE_COUNT_WARN_THRESHOLD));
  });
});
