import {
  loadCatalog,
  type Catalog,
  type Chapter,
  type ChapterResources,
  type ChapterStatus,
  type LoadedCatalog,
  type Subject,
  type SubjectCategory,
} from '../catalog';
import { rawCatalog } from './catalog';
import {
  buildStorageObjectPath,
  validateUploadFile,
  type UploadFileKind,
} from './fileValidation';

export type BackendErrorCode =
  | 'NOT_CONFIGURED'
  | 'UNAUTHORIZED'
  | 'VALIDATION'
  | 'NETWORK'
  | 'SERVER';

export class BackendError extends Error {
  readonly code: BackendErrorCode;
  readonly status?: number;

  constructor(message: string, code: BackendErrorCode, status?: number) {
    super(message);
    this.name = 'BackendError';
    this.code = code;
    this.status = status;
  }
}

export interface BackendConfig {
  url: string;
  anonKey: string;
  storageBucket: string;
}

export interface AuthSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  user: {
    id: string;
    email: string;
  };
}

export interface AdminSubjectRecord {
  id: string;
  slug: string;
  name: string;
  category: SubjectCategory;
  description?: string;
  sortOrder: number;
}

export interface AdminThemeRecord {
  id: string;
  subjectId: string;
  name: string;
  sortOrder: number;
}

export interface AdminChapterRecord {
  id: string;
  subjectId: string;
  themeId: string | null;
  slug: string;
  title: string;
  keywords: string[];
  status: ChapterStatus;
  updatedAt: string;
  sortOrder: number;
  resources: ChapterResources;
}

export interface AdminDataset {
  subjects: AdminSubjectRecord[];
  themes: AdminThemeRecord[];
  chapters: AdminChapterRecord[];
}

export interface SubjectInput {
  slug: string;
  name: string;
  category: SubjectCategory;
  description?: string;
  sortOrder?: number;
}

export interface ThemeInput {
  subjectId: string;
  name: string;
  sortOrder?: number;
}

export interface ChapterInput {
  subjectId: string;
  themeId?: string | null;
  slug: string;
  title: string;
  keywords?: string[];
  status: ChapterStatus;
  updatedAt: string;
  sortOrder?: number;
  resources: ChapterResources;
}

export interface UploadedFileResult {
  publicUrl: string;
  storagePath: string;
  fileName: string;
  size: number;
}

export interface CatalogBackend {
  readonly mode: 'supabase' | 'fallback';
  readonly isConfigured: boolean;
  fetchPublicCatalog(): Promise<LoadedCatalog>;
  getSession(): AuthSession | null;
  signIn(email: string, password: string): Promise<AuthSession>;
  signOut(): Promise<void>;
  fetchAdminData(): Promise<AdminDataset>;
  createSubject(input: SubjectInput): Promise<AdminSubjectRecord>;
  updateSubject(id: string, input: Partial<SubjectInput>): Promise<AdminSubjectRecord>;
  deleteSubject(id: string): Promise<void>;
  createTheme(input: ThemeInput): Promise<AdminThemeRecord>;
  updateTheme(
    id: string,
    input: Partial<Pick<ThemeInput, 'name' | 'sortOrder'>>,
  ): Promise<AdminThemeRecord>;
  renameTheme(id: string, name: string): Promise<AdminThemeRecord>;
  deleteTheme(id: string): Promise<void>;
  createChapter(input: ChapterInput): Promise<AdminChapterRecord>;
  updateChapter(id: string, input: Partial<ChapterInput>): Promise<AdminChapterRecord>;
  setChapterStatus(id: string, status: ChapterStatus): Promise<AdminChapterRecord>;
  deleteChapter(id: string): Promise<void>;
  uploadChapterFile(
    subjectSlug: string,
    chapterSlug: string,
    kind: UploadFileKind,
    file: File,
  ): Promise<UploadedFileResult>;
  deleteStorageFile(storagePath: string): Promise<void>;
}

interface RawSubjectRow {
  id: string;
  slug: string;
  name: string;
  category: SubjectCategory;
  description: string | null;
  sort_order: number;
}

interface RawThemeRow {
  id: string;
  subject_id: string;
  name: string;
  sort_order: number;
}

interface RawChapterRow {
  id: string;
  subject_id: string;
  theme_id: string | null;
  slug: string;
  title: string;
  keywords: string[] | null;
  status: ChapterStatus;
  updated_at: string;
  sort_order?: number | null;
  resources: ChapterResources | null;
}

const SESSION_STORAGE_KEY = 'ptsi_hub_author_session_v2';
const DEFAULT_STORAGE_BUCKET = 'ptsi-files';

export function readBackendConfig(
  env: Record<string, string | undefined> = import.meta.env as Record<string, string | undefined>,
): BackendConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';
  const storageBucket = env.VITE_SUPABASE_STORAGE_BUCKET?.trim() || DEFAULT_STORAGE_BUCKET;

  if (!url || !anonKey) {
    return null;
  }

  return {
    url,
    anonKey,
    storageBucket,
  };
}

function mapSubjectRow(row: RawSubjectRow): AdminSubjectRecord {
  const record: AdminSubjectRecord = {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    sortOrder: row.sort_order ?? 0,
  };
  if (row.description) {
    record.description = row.description;
  }
  return record;
}

function mapThemeRow(row: RawThemeRow): AdminThemeRecord {
  return {
    id: row.id,
    subjectId: row.subject_id,
    name: row.name,
    sortOrder: row.sort_order ?? 0,
  };
}

function mapChapterRow(row: RawChapterRow): AdminChapterRecord {
  return {
    id: row.id,
    subjectId: row.subject_id,
    themeId: row.theme_id ?? null,
    slug: row.slug,
    title: row.title,
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    status: row.status === 'draft' ? 'draft' : 'published',
    updatedAt: row.updated_at,
    sortOrder: row.sort_order ?? 0,
    resources: row.resources ?? {},
  };
}

export function assembleCatalog(dataset: AdminDataset): Catalog {
  const themeById = new Map<string, AdminThemeRecord>(
    dataset.themes.map((theme) => [theme.id, theme]),
  );

  const sortedSubjects = [...dataset.subjects].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.name.localeCompare(b.name, 'fr');
  });

  const subjects: Subject[] = sortedSubjects.map((subject) => {
    const sortedThemes = dataset.themes
      .filter((theme) => theme.subjectId === subject.id)
      .sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.name.localeCompare(b.name, 'fr');
      });

    const sortedChapters = dataset.chapters
      .filter((ch) => ch.subjectId === subject.id)
      .sort((a, b) => {
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.title.localeCompare(b.title, 'fr');
      });

    const subjectChapters: Chapter[] = sortedChapters.map((ch) => {
      const themeName = ch.themeId ? themeById.get(ch.themeId)?.name : undefined;
      const chapter: Chapter = {
        slug: ch.slug,
        title: ch.title,
        status: ch.status,
        updatedAt: ch.updatedAt,
        sortOrder: ch.sortOrder,
        resources: ch.resources,
      };
      if (themeName) {
        chapter.theme = themeName;
      }
      if (ch.keywords.length > 0) {
        chapter.keywords = ch.keywords;
      }
      return chapter;
    });

    const assembled: Subject = {
      slug: subject.slug,
      name: subject.name,
      category: subject.category,
      sortOrder: subject.sortOrder,
      chapters: subjectChapters,
    };
    if (subject.description) {
      assembled.description = subject.description;
    }
    if (sortedThemes.length > 0) {
      assembled.themeOrder = sortedThemes.map((t) => t.name);
    }
    return assembled;
  });

  return { subjects };
}

function readStoredSession(): AuthSession | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return null;
    }
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.accessToken || !parsed?.user?.id) {
      return null;
    }
    if (parsed.expiresAt && Date.now() >= parsed.expiresAt * 1000) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSession(session: AuthSession | null): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return;
    }
    if (!session) {
      window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function createFallbackBackend(demoCatalog: Catalog = rawCatalog): CatalogBackend {
  const notConfiguredError = () =>
    new BackendError(
      'Le backend dynamique Supabase n’est pas configuré dans cet environnement (mode hors-ligne actif).',
      'NOT_CONFIGURED',
    );

  return {
    mode: 'fallback',
    isConfigured: false,

    async fetchPublicCatalog(): Promise<LoadedCatalog> {
      return loadCatalog(demoCatalog, { includeDrafts: false });
    },

    getSession(): AuthSession | null {
      return null;
    },

    async signIn(): Promise<AuthSession> {
      throw notConfiguredError();
    },

    async signOut(): Promise<void> {
      // No-op en mode fallback
    },

    async fetchAdminData(): Promise<AdminDataset> {
      throw notConfiguredError();
    },

    async createSubject(): Promise<AdminSubjectRecord> {
      throw notConfiguredError();
    },

    async updateSubject(): Promise<AdminSubjectRecord> {
      throw notConfiguredError();
    },

    async deleteSubject(): Promise<void> {
      throw notConfiguredError();
    },

    async createTheme(): Promise<AdminThemeRecord> {
      throw notConfiguredError();
    },

    async updateTheme(): Promise<AdminThemeRecord> {
      throw notConfiguredError();
    },

    async renameTheme(): Promise<AdminThemeRecord> {
      throw notConfiguredError();
    },

    async deleteTheme(): Promise<void> {
      throw notConfiguredError();
    },

    async createChapter(): Promise<AdminChapterRecord> {
      throw notConfiguredError();
    },

    async updateChapter(): Promise<AdminChapterRecord> {
      throw notConfiguredError();
    },

    async setChapterStatus(): Promise<AdminChapterRecord> {
      throw notConfiguredError();
    },

    async deleteChapter(): Promise<void> {
      throw notConfiguredError();
    },

    async uploadChapterFile(
      _subjectSlug: string,
      _chapterSlug: string,
      kind: UploadFileKind,
      file: File,
    ): Promise<UploadedFileResult> {
      const check = validateUploadFile(file, kind);
      if (!check.ok) {
        throw new BackendError(check.error, 'VALIDATION');
      }
      throw notConfiguredError();
    },

    async deleteStorageFile(): Promise<void> {
      throw notConfiguredError();
    },
  };
}

export type FetchLike = typeof fetch;

export function createSupabaseBackend(
  config: BackendConfig,
  fetchFn: FetchLike = fetch,
): CatalogBackend {
  let memorySession: AuthSession | null = readStoredSession();

  const setSession = (next: AuthSession | null) => {
    memorySession = next;
    writeStoredSession(next);
  };

  const getValidSession = (): AuthSession | null => {
    if (!memorySession) {
      return null;
    }
    if (memorySession.expiresAt && Date.now() >= memorySession.expiresAt * 1000) {
      setSession(null);
      return null;
    }
    return memorySession;
  };

  const requireSession = (): AuthSession => {
    const session = getValidSession();
    if (!session) {
      throw new BackendError(
        'Authentification auteur requise pour effectuer cette action.',
        'UNAUTHORIZED',
        401,
      );
    }
    return session;
  };

  const parseErrorMessage = async (response: Response, fallback: string): Promise<string> => {
    try {
      const body = (await response.json()) as {
        message?: string;
        error_description?: string;
        msg?: string;
        hint?: string;
      };
      return body.error_description || body.message || body.msg || fallback;
    } catch {
      return fallback;
    }
  };

  const restRequest = async <T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
      body?: unknown;
      authRequired?: boolean;
      preferRepresentation?: boolean;
    } = {},
  ): Promise<T> => {
    const {
      method = 'GET',
      body,
      authRequired = false,
      preferRepresentation = false,
    } = options;

    const session = authRequired ? requireSession() : null;
    const headers: Record<string, string> = {
      apikey: config.anonKey,
      Authorization: `Bearer ${session ? session.accessToken : config.anonKey}`,
    };

    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (preferRepresentation) {
      headers.Prefer = 'return=representation';
    }

    let response: Response;
    try {
      response = await fetchFn(`${config.url}/rest/v1/${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new BackendError(
        'Impossible de joindre le serveur de données. Vérifiez votre connexion.',
        'NETWORK',
      );
    }

    if (!response.ok) {
      const msg = await parseErrorMessage(
        response,
        `Erreur serveur (${response.status}).`,
      );
      if (response.status === 401 || response.status === 403) {
        throw new BackendError(msg, 'UNAUTHORIZED', response.status);
      }
      throw new BackendError(msg, 'SERVER', response.status);
    }

    if (response.status === 204 || method === 'DELETE') {
      return undefined as T;
    }

    return (await response.json()) as T;
  };

  return {
    mode: 'supabase',
    isConfigured: true,

    async fetchPublicCatalog(): Promise<LoadedCatalog> {
      const [subjects, themes, chapters] = await Promise.all([
        restRequest<RawSubjectRow[]>(
          'subjects?select=id,slug,name,category,description,sort_order&order=sort_order.asc,name.asc',
        ),
        restRequest<RawThemeRow[]>(
          'themes?select=id,subject_id,name,sort_order&order=sort_order.asc,name.asc',
        ),
        restRequest<RawChapterRow[]>(
          'chapters?select=id,subject_id,theme_id,slug,title,keywords,status,updated_at,sort_order,resources&status=eq.published&order=sort_order.asc,title.asc',
        ),
      ]);

      const raw = assembleCatalog({
        subjects: subjects.map(mapSubjectRow),
        themes: themes.map(mapThemeRow),
        chapters: chapters.map(mapChapterRow),
      });

      return loadCatalog(raw, { includeDrafts: false });
    },

    getSession(): AuthSession | null {
      return getValidSession();
    },

    async signIn(email: string, password: string): Promise<AuthSession> {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        throw new BackendError(
          'Veuillez renseigner votre adresse e-mail et votre mot de passe.',
          'VALIDATION',
        );
      }

      let response: Response;
      try {
        response = await fetchFn(`${config.url}/auth/v1/token?grant_type=password`, {
          method: 'POST',
          headers: {
            apikey: config.anonKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: trimmedEmail,
            password,
          }),
        });
      } catch {
        throw new BackendError(
          'Impossible de joindre le service d’authentification.',
          'NETWORK',
        );
      }

      if (!response.ok) {
        const fallbackMsg =
          response.status === 400 || response.status === 401
            ? 'Identifiants invalides.'
            : `Échec de la connexion (${response.status}).`;
        const msg = await parseErrorMessage(response, fallbackMsg);
        throw new BackendError(
          msg,
          response.status === 400 || response.status === 401 ? 'UNAUTHORIZED' : 'SERVER',
          response.status,
        );
      }

      const data = (await response.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_at?: number;
        user: { id: string; email?: string };
      };

      const session: AuthSession = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: data.expires_at,
        user: {
          id: data.user.id,
          email: data.user.email ?? trimmedEmail,
        },
      };

      setSession(session);
      return session;
    },

    async signOut(): Promise<void> {
      const session = getValidSession();
      setSession(null);
      if (!session) return;
      try {
        await fetchFn(`${config.url}/auth/v1/logout`, {
          method: 'POST',
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${session.accessToken}`,
          },
        });
      } catch {
        // Session locale déjà effacée
      }
    },

    async fetchAdminData(): Promise<AdminDataset> {
      requireSession();
      const [subjects, themes, chapters] = await Promise.all([
        restRequest<RawSubjectRow[]>(
          'subjects?select=id,slug,name,category,description,sort_order&order=sort_order.asc,name.asc',
          { authRequired: true },
        ),
        restRequest<RawThemeRow[]>(
          'themes?select=id,subject_id,name,sort_order&order=sort_order.asc,name.asc',
          { authRequired: true },
        ),
        restRequest<RawChapterRow[]>(
          'chapters?select=id,subject_id,theme_id,slug,title,keywords,status,updated_at,sort_order,resources&order=sort_order.asc,title.asc',
          { authRequired: true },
        ),
      ]);

      return {
        subjects: subjects.map(mapSubjectRow),
        themes: themes.map(mapThemeRow),
        chapters: chapters.map(mapChapterRow),
      };
    },

    async createSubject(input: SubjectInput): Promise<AdminSubjectRecord> {
      const rows = await restRequest<RawSubjectRow[]>('subjects', {
        method: 'POST',
        authRequired: true,
        preferRepresentation: true,
        body: {
          slug: input.slug.trim(),
          name: input.name.trim(),
          category: input.category,
          description: input.description?.trim() || null,
          sort_order: input.sortOrder ?? 0,
        },
      });
      return mapSubjectRow(rows[0]);
    },

    async updateSubject(
      id: string,
      input: Partial<SubjectInput>,
    ): Promise<AdminSubjectRecord> {
      const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (input.slug !== undefined) payload.slug = input.slug.trim();
      if (input.name !== undefined) payload.name = input.name.trim();
      if (input.category !== undefined) payload.category = input.category;
      if (input.description !== undefined) payload.description = input.description.trim() || null;
      if (input.sortOrder !== undefined) payload.sort_order = input.sortOrder;

      const rows = await restRequest<RawSubjectRow[]>(
        `subjects?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          authRequired: true,
          preferRepresentation: true,
          body: payload,
        },
      );
      return mapSubjectRow(rows[0]);
    },

    async deleteSubject(id: string): Promise<void> {
      await restRequest<void>(`subjects?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        authRequired: true,
      });
    },

    async createTheme(input: ThemeInput): Promise<AdminThemeRecord> {
      const rows = await restRequest<RawThemeRow[]>('themes', {
        method: 'POST',
        authRequired: true,
        preferRepresentation: true,
        body: {
          subject_id: input.subjectId,
          name: input.name.trim(),
          sort_order: input.sortOrder ?? 0,
        },
      });
      return mapThemeRow(rows[0]);
    },

    async updateTheme(
      id: string,
      input: Partial<Pick<ThemeInput, 'name' | 'sortOrder'>>,
    ): Promise<AdminThemeRecord> {
      const payload: Record<string, unknown> = {};
      if (input.name !== undefined) payload.name = input.name.trim();
      if (input.sortOrder !== undefined) payload.sort_order = input.sortOrder;

      const rows = await restRequest<RawThemeRow[]>(
        `themes?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          authRequired: true,
          preferRepresentation: true,
          body: payload,
        },
      );
      return mapThemeRow(rows[0]);
    },

    async renameTheme(id: string, name: string): Promise<AdminThemeRecord> {
      return this.updateTheme(id, { name });
    },

    async deleteTheme(id: string): Promise<void> {
      await restRequest<void>(`themes?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        authRequired: true,
      });
    },

    async createChapter(input: ChapterInput): Promise<AdminChapterRecord> {
      const rows = await restRequest<RawChapterRow[]>('chapters', {
        method: 'POST',
        authRequired: true,
        preferRepresentation: true,
        body: {
          subject_id: input.subjectId,
          theme_id: input.themeId ?? null,
          slug: input.slug.trim(),
          title: input.title.trim(),
          keywords: input.keywords ?? [],
          status: input.status,
          updated_at: input.updatedAt,
          sort_order: input.sortOrder ?? 0,
          resources: input.resources,
        },
      });
      return mapChapterRow(rows[0]);
    },

    async updateChapter(
      id: string,
      input: Partial<ChapterInput>,
    ): Promise<AdminChapterRecord> {
      const payload: Record<string, unknown> = {};
      if (input.subjectId !== undefined) payload.subject_id = input.subjectId;
      if (input.themeId !== undefined) payload.theme_id = input.themeId;
      if (input.slug !== undefined) payload.slug = input.slug.trim();
      if (input.title !== undefined) payload.title = input.title.trim();
      if (input.keywords !== undefined) payload.keywords = input.keywords;
      if (input.status !== undefined) payload.status = input.status;
      if (input.updatedAt !== undefined) payload.updated_at = input.updatedAt;
      if (input.sortOrder !== undefined) payload.sort_order = input.sortOrder;
      if (input.resources !== undefined) payload.resources = input.resources;

      const rows = await restRequest<RawChapterRow[]>(
        `chapters?id=eq.${encodeURIComponent(id)}`,
        {
          method: 'PATCH',
          authRequired: true,
          preferRepresentation: true,
          body: payload,
        },
      );
      return mapChapterRow(rows[0]);
    },

    async setChapterStatus(id: string, status: ChapterStatus): Promise<AdminChapterRecord> {
      return this.updateChapter(id, { status });
    },

    async deleteChapter(id: string): Promise<void> {
      await restRequest<void>(`chapters?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        authRequired: true,
      });
    },

    async uploadChapterFile(
      subjectSlug: string,
      chapterSlug: string,
      kind: UploadFileKind,
      file: File,
    ): Promise<UploadedFileResult> {
      const validation = validateUploadFile(file, kind);
      if (!validation.ok) {
        throw new BackendError(validation.error, 'VALIDATION');
      }

      const session = requireSession();
      const storagePath = buildStorageObjectPath(subjectSlug, chapterSlug, kind);
      const endpoint = `${config.url}/storage/v1/object/${encodeURIComponent(
        config.storageBucket,
      )}/${storagePath}`;

      let response: Response;
      try {
        response = await fetchFn(endpoint, {
          method: 'POST',
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${session.accessToken}`,
            'x-upsert': 'true',
            'Content-Type':
              kind === 'pdf' ? 'application/pdf' : 'application/octet-stream',
          },
          body: file,
        });
      } catch {
        throw new BackendError(
          'Impossible de téléverser le fichier (erreur réseau).',
          'NETWORK',
        );
      }

      if (!response.ok) {
        const msg = await parseErrorMessage(
          response,
          `Échec du téléversement (${response.status}).`,
        );
        throw new BackendError(
          msg,
          response.status === 401 || response.status === 403 ? 'UNAUTHORIZED' : 'SERVER',
          response.status,
        );
      }

      const publicUrl = `${config.url}/storage/v1/object/public/${encodeURIComponent(
        config.storageBucket,
      )}/${storagePath}`;

      return {
        publicUrl,
        storagePath,
        fileName: file.name,
        size: file.size,
      };
    },

    async deleteStorageFile(storagePath: string): Promise<void> {
      const session = requireSession();
      const endpoint = `${config.url}/storage/v1/object/${encodeURIComponent(
        config.storageBucket,
      )}/${storagePath.replace(/^\/+/, '')}`;

      let response: Response;
      try {
        response = await fetchFn(endpoint, {
          method: 'DELETE',
          headers: {
            apikey: config.anonKey,
            Authorization: `Bearer ${session.accessToken}`,
          },
        });
      } catch {
        throw new BackendError(
          'Impossible de supprimer le fichier distant (erreur réseau).',
          'NETWORK',
        );
      }

      if (!response.ok && response.status !== 404) {
        const msg = await parseErrorMessage(
          response,
          `Échec de la suppression du fichier (${response.status}).`,
        );
        throw new BackendError(
          msg,
          response.status === 401 || response.status === 403 ? 'UNAUTHORIZED' : 'SERVER',
          response.status,
        );
      }
    },
  };
}

export function createCatalogBackend(
  env?: Record<string, string | undefined>,
  fetchFn?: FetchLike,
): CatalogBackend {
  const config = readBackendConfig(env);
  if (!config) {
    return createFallbackBackend();
  }
  return createSupabaseBackend(config, fetchFn);
}

export const catalogBackend: CatalogBackend = createCatalogBackend();
