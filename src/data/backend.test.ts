import { describe, expect, it, vi } from 'vitest';
import { loadCatalog } from '../catalog';
import {
  assembleCatalog,
  BackendError,
  createCatalogBackend,
  createFallbackBackend,
  createSupabaseBackend,
  readBackendConfig,
  type FetchLike,
} from './backend';
import { MAX_PDF_BYTES } from './fileValidation';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('readBackendConfig & mode fallback', () => {
  it('retourne null si les variables Supabase sont absentes et bascule en mode fallback', async () => {
    expect(readBackendConfig({})).toBeNull();
    expect(readBackendConfig({ VITE_SUPABASE_URL: 'https://demo.supabase.co' })).toBeNull();

    const backend = createCatalogBackend({});
    expect(backend.mode).toBe('fallback');
    expect(backend.isConfigured).toBe(false);

    const catalog = await backend.fetchPublicCatalog();
    expect(catalog.subjects.length).toBeGreaterThan(0);
    expect(catalog.getChapter('physique', 'cinematique-du-point')).toBeDefined();

    await expect(backend.signIn('auteur@example.com', 'secret')).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
    });
    await expect(backend.fetchAdminData()).rejects.toMatchObject({
      code: 'NOT_CONFIGURED',
    });
  });

  it('filtre les brouillons même dans un catalogue de démonstration fallback', async () => {
    const fallback = createFallbackBackend({
      subjects: [
        {
          slug: 'maths',
          name: 'Maths',
          category: 'Principale',
          chapters: [
            {
              slug: 'pub',
              title: 'Publié',
              status: 'published',
              updatedAt: '2026-10-10',
              resources: {},
            },
            {
              slug: 'brouillon',
              title: 'Brouillon',
              status: 'draft',
              updatedAt: '2026-10-11',
              resources: {},
            },
          ],
        },
      ],
    });

    const catalog = await fallback.fetchPublicCatalog();
    expect(catalog.getChapter('maths', 'pub')).toBeDefined();
    expect(catalog.getChapter('maths', 'brouillon')).toBeUndefined();
  });
});

describe('createSupabaseBackend', () => {
  const config = {
    url: 'https://example.supabase.co',
    anonKey: 'public-anon-key',
    storageBucket: 'ptsi-files',
  };

  it('charge le catalogue public, filtre status=eq.published et exclut tout brouillon résiduel', async () => {
    const mockFetch = vi.fn<FetchLike>(async (input) => {
      const url = String(input);
      if (url.includes('/rest/v1/subjects')) {
        return jsonResponse([
          {
            id: 's1',
            slug: 'maths',
            name: 'Maths',
            category: 'Principale',
            description: 'Desc',
            sort_order: 1,
          },
        ]);
      }
      if (url.includes('/rest/v1/themes')) {
        return jsonResponse([
          { id: 't1', subject_id: 's1', name: 'Analyse', sort_order: 1 },
        ]);
      }
      if (url.includes('/rest/v1/chapters')) {
        expect(url).toContain('status=eq.published');
        expect(url).toContain('sort_order');
        expect(url).toContain('order=sort_order.asc,title.asc');
        return jsonResponse([
          {
            id: 'c1',
            subject_id: 's1',
            theme_id: 't1',
            slug: 'suites',
            title: 'Suites numériques',
            keywords: ['convergence'],
            status: 'published',
            updated_at: '2026-10-14',
            sort_order: 0,
            resources: { pdfUrl: 'https://example.supabase.co/storage/suites.pdf' },
          },
          {
            id: 'c2',
            subject_id: 's1',
            theme_id: 't1',
            slug: 'draft-leak',
            title: 'Brouillon ne devant jamais apparaître',
            keywords: ['secret'],
            status: 'draft',
            updated_at: '2026-10-20',
            sort_order: 1,
            resources: {},
          },
        ]);
      }
      return jsonResponse([], 404);
    });

    const backend = createSupabaseBackend(config, mockFetch);
    const catalog = await backend.fetchPublicCatalog();

    expect(catalog.getChapter('maths', 'suites')?.chapter.theme).toBe('Analyse');
    expect(catalog.getChapter('maths', 'suites')?.chapter.keywords).toEqual(['convergence']);
    expect(catalog.getChapter('maths', 'draft-leak')).toBeUndefined();
  });

  it('bloque toute lecture/écriture admin sans authentification auteur et gère la connexion/déconnexion', async () => {
    const mockFetch = vi.fn<FetchLike>(async (input, init) => {
      const url = String(input);
      if (url.includes('/auth/v1/token?grant_type=password')) {
        const body = JSON.parse(String(init?.body)) as { email: string; password: string };
        if (body.password !== 'bon-mot-de-passe') {
          return jsonResponse({ error_description: 'Invalid login credentials' }, 400);
        }
        return jsonResponse({
          access_token: 'jwt-auteur',
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id: 'author-1', email: body.email },
        });
      }
      if (url.includes('/rest/v1/subjects') && init?.method === 'POST') {
        const headers = init.headers as Record<string, string>;
        expect(headers.Authorization).toBe('Bearer jwt-auteur');
        return jsonResponse(
          [
            {
              id: 's2',
              slug: 'chimie',
              name: 'Chimie',
              category: 'Annexe',
              description: null,
              sort_order: 2,
            },
          ],
          201,
        );
      }
      if (url.includes('/auth/v1/logout')) {
        return new Response(null, { status: 204 });
      }
      return jsonResponse([], 200);
    });

    const backend = createSupabaseBackend(config, mockFetch);

    await expect(backend.fetchAdminData()).rejects.toMatchObject({ code: 'UNAUTHORIZED' });
    await expect(
      backend.createSubject({ slug: 'chimie', name: 'Chimie', category: 'Annexe' }),
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED' });

    await expect(backend.signIn('auteur@example.com', 'mauvais')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });

    const session = await backend.signIn('auteur@example.com', 'bon-mot-de-passe');
    expect(session.user.email).toBe('auteur@example.com');
    expect(backend.getSession()?.accessToken).toBe('jwt-auteur');

    const created = await backend.createSubject({
      slug: 'chimie',
      name: 'Chimie',
      category: 'Annexe',
    });
    expect(created.slug).toBe('chimie');

    await backend.signOut();
    expect(backend.getSession()).toBeNull();
  });

  it('valide les fichiers avant tout appel réseau et téléverse les fichiers valides', async () => {
    const mockFetch = vi.fn<FetchLike>(async (input) => {
      const url = String(input);
      if (url.includes('/auth/v1/token')) {
        return jsonResponse({
          access_token: 'jwt-auteur',
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id: 'author-1', email: 'auteur@example.com' },
        });
      }
      if (url.includes('/storage/v1/object/ptsi-files/')) {
        return jsonResponse({ Key: 'ptsi-files/maths/suites/maths-suites.pdf' }, 200);
      }
      return jsonResponse({ message: 'Server error' }, 500);
    });

    const backend = createSupabaseBackend(config, mockFetch);
    await backend.signIn('auteur@example.com', 'mdp');
    mockFetch.mockClear();

    const invalidExtFile = new File(['abc'], 'virus.exe', { type: 'application/octet-stream' });
    await expect(
      backend.uploadChapterFile('maths', 'suites', 'pdf', invalidExtFile),
    ).rejects.toBeInstanceOf(BackendError);
    expect(mockFetch).not.toHaveBeenCalled();

    const oversizedPdf = new File([new Uint8Array(10)], 'trop-gros.pdf', {
      type: 'application/pdf',
    });
    Object.defineProperty(oversizedPdf, 'size', { value: MAX_PDF_BYTES + 10 });
    await expect(
      backend.uploadChapterFile('maths', 'suites', 'pdf', oversizedPdf),
    ).rejects.toMatchObject({ code: 'VALIDATION' });
    expect(mockFetch).not.toHaveBeenCalled();

    const validPdf = new File(['%PDF-1.4'], 'suites.pdf', { type: 'application/pdf' });
    const uploaded = await backend.uploadChapterFile('maths', 'suites', 'pdf', validPdf);
    expect(uploaded.storagePath).toBe('maths/suites/maths-suites.pdf');
    expect(uploaded.publicUrl).toBe(
      'https://example.supabase.co/storage/v1/object/public/ptsi-files/maths/suites/maths-suites.pdf',
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('remonte une erreur NETWORK explicite en cas de panne réseau', async () => {
    const failingFetch = vi.fn<FetchLike>(async () => {
      throw new TypeError('Failed to fetch');
    });

    const backend = createSupabaseBackend(config, failingFetch);
    await expect(backend.fetchPublicCatalog()).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('assemble et trie de façon déterministe Matières → Thèmes → Chapitres via sort_order', () => {
    const assembled = assembleCatalog({
      subjects: [
        { id: 's2', slug: 'physique', name: 'Physique', category: 'Principale', sortOrder: 1 },
        { id: 's1', slug: 'maths', name: 'Maths', category: 'Principale', sortOrder: 0 },
      ],
      themes: [
        { id: 't2', subjectId: 's1', name: 'Analyse', sortOrder: 1 },
        { id: 't1', subjectId: 's1', name: 'Algèbre', sortOrder: 0 },
      ],
      chapters: [
        {
          id: 'c3',
          subjectId: 's1',
          themeId: 't2',
          slug: 'series',
          title: 'Séries',
          keywords: [],
          status: 'published',
          updatedAt: '2026-10-20',
          sortOrder: 2,
          resources: {},
        },
        {
          id: 'c1',
          subjectId: 's1',
          themeId: 't1',
          slug: 'polynomes',
          title: 'Polynômes',
          keywords: [],
          status: 'published',
          updatedAt: '2026-10-01',
          sortOrder: 0,
          resources: {},
        },
        {
          id: 'c2',
          subjectId: 's1',
          themeId: 't1',
          slug: 'matrices',
          title: 'Matrices',
          keywords: [],
          status: 'published',
          updatedAt: '2026-10-15',
          sortOrder: 1,
          resources: {},
        },
      ],
    });

    const loaded = loadCatalog(assembled);
    expect(loaded.subjects.map((s) => s.slug)).toEqual(['maths', 'physique']);
    expect(loaded.getSubject('maths')?.chapters.map((c) => c.slug)).toEqual([
      'polynomes',
      'matrices',
      'series',
    ]);
    const grouped = loaded.groupChaptersByTheme('maths');
    expect(grouped.themes.map((t) => t.name)).toEqual(['Algèbre', 'Analyse']);
    expect(grouped.themes[0].chapters.map((c) => c.slug)).toEqual(['polynomes', 'matrices']);
    expect(grouped.themes[1].chapters.map((c) => c.slug)).toEqual(['series']);
  });

  it('persiste sort_order sur updateSubject, updateTheme et updateChapter', async () => {
    const patches: Array<{ url: string; body: Record<string, unknown> }> = [];
    const mockFetch = vi.fn<FetchLike>(async (input, init) => {
      const url = String(input);
      if (url.includes('/auth/v1/token')) {
        return jsonResponse({
          access_token: 'jwt-auteur',
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id: 'author-1', email: 'auteur@example.com' },
        });
      }
      if (init?.method === 'PATCH') {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        patches.push({ url, body });
        if (url.includes('/rest/v1/subjects')) {
          return jsonResponse([
            {
              id: 's1',
              slug: 'maths',
              name: 'Maths',
              category: 'Principale',
              description: null,
              sort_order: body.sort_order,
            },
          ]);
        }
        if (url.includes('/rest/v1/themes')) {
          return jsonResponse([
            { id: 't1', subject_id: 's1', name: 'Analyse', sort_order: body.sort_order },
          ]);
        }
        if (url.includes('/rest/v1/chapters')) {
          return jsonResponse([
            {
              id: 'c1',
              subject_id: 's1',
              theme_id: 't1',
              slug: 'suites',
              title: 'Suites',
              keywords: [],
              status: 'published',
              updated_at: '2026-10-14',
              sort_order: body.sort_order,
              resources: {},
            },
          ]);
        }
      }
      return jsonResponse([], 200);
    });

    const backend = createSupabaseBackend(config, mockFetch);
    await backend.signIn('auteur@example.com', 'mdp');

    const s = await backend.updateSubject('s1', { sortOrder: 2 });
    const t = await backend.updateTheme('t1', { sortOrder: 3 });
    const c = await backend.updateChapter('c1', { sortOrder: 4 });

    expect(s.sortOrder).toBe(2);
    expect(t.sortOrder).toBe(3);
    expect(c.sortOrder).toBe(4);
    expect(patches.map((p) => p.body.sort_order)).toEqual([2, 3, 4]);
  });
});
