import { describe, expect, it } from 'vitest';
import { createFallbackBackend, createSupabaseBackend } from './backend';
import { loadPublicCatalogSnapshot } from './usePublicCatalog';

describe('loadPublicCatalogSnapshot', () => {
  it('charge le catalogue public dynamique et exclut les brouillons', async () => {
    const backend = createFallbackBackend({
      subjects: [
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          chapters: [
            {
              slug: 'publie',
              title: 'Chapitre publié',
              status: 'published',
              updatedAt: '2026-10-10',
              resources: {},
            },
            {
              slug: 'brouillon-cache',
              title: 'Brouillon caché',
              status: 'draft',
              updatedAt: '2026-10-12',
              resources: {},
            },
          ],
        },
      ],
    });

    const snapshot = await loadPublicCatalogSnapshot(backend);
    expect(snapshot.status).toBe('ready');
    expect(snapshot.errorMessage).toBeNull();
    expect(snapshot.catalog.getChapter('maths', 'publie')).toBeDefined();
    expect(snapshot.catalog.getChapter('maths', 'brouillon-cache')).toBeUndefined();
  });

  it('retourne un état error explicite en cas d’échec du fournisseur distant', async () => {
    const failingBackend = createSupabaseBackend(
      {
        url: 'https://example.supabase.co',
        anonKey: 'anon-key',
        storageBucket: 'ptsi-files',
      },
      async () => {
        throw new TypeError('Network down');
      },
    );

    const snapshot = await loadPublicCatalogSnapshot(failingBackend);
    expect(snapshot.status).toBe('error');
    expect(snapshot.errorMessage).toContain('Impossible de joindre le serveur');
    expect(snapshot.catalog.subjects).toEqual([]);
  });
});
