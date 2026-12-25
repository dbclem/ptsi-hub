import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  getChapterResourceBadges,
  type ChapterResources,
  type ChapterStatus,
  type SubjectCategory,
  type TextResourceKey,
} from '../catalog';
import {
  catalogBackend,
  type AdminChapterRecord,
  type AdminDataset,
  type AdminSubjectRecord,
  type AdminThemeRecord,
  type AuthSession,
  type CatalogBackend,
  type UploadedFileResult,
} from '../data/backend';
import { listInteractiveIds } from '../components/interactiveRegistry';
import { rawCatalog } from '../data/catalog';
import type { UploadFileKind } from '../data/fileValidation';
import { homeHref } from '../router';
import {
  computeReorderUpdates,
  filterAdminChapters,
  formatKeywordsInput,
  parseKeywordsInput,
  slugify,
  sortAdminSubjects,
  sortAdminThemes,
  todayIsoDate,
  validateChapterMetadataForm,
  validateSubjectForm,
  validateThemeForm,
  type AdminChapterStatusFilter,
  type ReorderDirection,
} from './admin/adminHelpers';
import { ConfirmDeleteDialog } from './admin/ConfirmDeleteDialog';
import { ChapterContentEditor } from './admin/ChapterContentEditor';
import { AdminSearch } from './admin/AdminSearch';
import type { AdminSearchTarget } from './admin/adminSearchHelpers';
import {
  countMissingLocalChapters,
  importLocalCatalogToBackend,
} from './admin/localCatalogImport';
import {
  applyFileResourceUpdate,
  applyInteractiveIdUpdate,
  extractStoragePathFromUrl,
  getFreeTierStorageWarning,
} from './admin/mediaHelpers';

type AdminTab = 'chapters' | 'subjects' | 'themes';

interface PendingDelete {
  kind: 'subject' | 'theme' | 'chapter';
  id: string;
  label: string;
  description: string;
}

interface NoticeBanner {
  kind: 'ok' | 'error';
  text: string;
}

interface AdminPageProps {
  backend?: CatalogBackend;
  onCatalogMutated?: () => void;
}

export function AdminPage({
  backend = catalogBackend,
  onCatalogMutated,
}: AdminPageProps) {
  const [session, setSession] = useState<AuthSession | null>(() => backend.getSession());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [dataset, setDataset] = useState<AdminDataset>({
    subjects: [],
    themes: [],
    chapters: [],
  });
  const [dataStatus, setDataStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [dataError, setDataError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<AdminTab>('chapters');
  const [notice, setNotice] = useState<NoticeBanner | null>(null);
  const [mutationBusy, setMutationBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [openChapterMenuId, setOpenChapterMenuId] = useState<string | null>(null);

  // Filtres chapitres
  const [chapterSubjectFilter, setChapterSubjectFilter] = useState<string>('all');
  const [chapterStatusFilter, setChapterStatusFilter] =
    useState<AdminChapterStatusFilter>('all');

  // Formulaire chapitre (création / édition métadonnées)
  const [chapterFormOpen, setChapterFormOpen] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [contentEditorChapterId, setContentEditorChapterId] = useState<string | null>(null);
  const [contentEditorInitialResource, setContentEditorInitialResource] =
    useState<TextResourceKey>('cours');
  const [contentEditorSession, setContentEditorSession] = useState(0);
  const [chSubjectId, setChSubjectId] = useState('');
  const [chThemeId, setChThemeId] = useState('');
  const [chTitle, setChTitle] = useState('');
  const [chSlug, setChSlug] = useState('');
  const [chSlugTouched, setChSlugTouched] = useState(false);
  const [chKeywords, setChKeywords] = useState('');
  const [chUpdatedAt, setChUpdatedAt] = useState(todayIsoDate());
  const [chStatus, setChStatus] = useState<ChapterStatus>('draft');

  // Formulaire matière
  const [subjectFormOpen, setSubjectFormOpen] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subSlug, setSubSlug] = useState('');
  const [subSlugTouched, setSubSlugTouched] = useState(false);
  const [subCategory, setSubCategory] = useState<SubjectCategory>('Principale');
  const [subDescription, setSubDescription] = useState('');

  // Gestion thèmes
  const [themeSubjectId, setThemeSubjectId] = useState<string>('');
  const [newThemeName, setNewThemeName] = useState('');
  const [renamingThemeId, setRenamingThemeId] = useState<string | null>(null);
  const [renamingThemeValue, setRenamingThemeValue] = useState('');

  const loadAdminDataset = useCallback(async () => {
    setDataStatus('loading');
    setDataError(null);
    try {
      const next = await backend.fetchAdminData();
      setDataset(next);
      setDataStatus('ready');
      setThemeSubjectId((prev) =>
        prev && next.subjects.some((s) => s.id === prev)
          ? prev
          : next.subjects[0]?.id ?? '',
      );
    } catch (err) {
      setDataStatus('error');
      setDataError(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données d’administration.',
      );
    }
  }, [backend]);

  useEffect(() => {
    if (session) {
      void loadAdminDataset();
    }
  }, [session, loadAdminDataset]);

  useEffect(() => {
    if (!openChapterMenuId) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenChapterMenuId(null);
      }
    };
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.admin-menu')) {
        setOpenChapterMenuId(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [openChapterMenuId]);

  const orderedSubjects = useMemo(
    () => sortAdminSubjects(dataset.subjects),
    [dataset.subjects],
  );

  const subjectOrderMap = useMemo(
    () => new Map<string, number>(orderedSubjects.map((s, idx) => [s.id, idx])),
    [orderedSubjects],
  );

  const subjectById = useMemo(
    () => new Map<string, AdminSubjectRecord>(orderedSubjects.map((s) => [s.id, s])),
    [orderedSubjects],
  );
  const themeById = useMemo(
    () => new Map<string, AdminThemeRecord>(dataset.themes.map((t) => [t.id, t])),
    [dataset.themes],
  );

  const filteredChapters = useMemo(
    () =>
      filterAdminChapters(
        dataset.chapters,
        {
          subjectId: chapterSubjectFilter,
          status: chapterStatusFilter,
        },
        subjectOrderMap,
      ),
    [dataset.chapters, chapterSubjectFilter, chapterStatusFilter, subjectOrderMap],
  );

  const canReorderChapters =
    chapterSubjectFilter !== 'all' && chapterStatusFilter === 'all';

  const themesForChapterSubject = useMemo(
    () => sortAdminThemes(dataset.themes.filter((t) => t.subjectId === chSubjectId)),
    [dataset.themes, chSubjectId],
  );

  const themesForSelectedSubject = useMemo(
    () => sortAdminThemes(dataset.themes.filter((t) => t.subjectId === themeSubjectId)),
    [dataset.themes, themeSubjectId],
  );

  const missingLocalCount = useMemo(
    () =>
      backend.mode === 'supabase' ? countMissingLocalChapters(rawCatalog, dataset) : 0,
    [backend.mode, dataset],
  );

  const handleImportLocalCatalog = async () => {
    setImportBusy(true);
    setNotice(null);
    try {
      const summary = await importLocalCatalogToBackend(rawCatalog, dataset, backend);
      await loadAdminDataset();
      onCatalogMutated?.();
      setNotice({
        kind: 'ok',
        text: `Transfert terminé : ${summary.subjectsCreated} matière(s), ${summary.themesCreated} thème(s) et ${summary.chaptersCreated} chapitre(s) ajoutés (${summary.chaptersSkipped} déjà présent(s)).`,
      });
    } catch (err) {
      setNotice({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erreur lors du transfert des cours locaux vers Supabase.',
      });
    } finally {
      setImportBusy(false);
    }
  };

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const nextSession = await backend.signIn(email, password);
      setSession(nextSession);
      setPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Échec de la connexion.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await backend.signOut();
    setSession(null);
    setLoginError(null);
    setNotice(null);
    setDataStatus('idle');
    onCatalogMutated?.();
  };

  const openCreateChapter = () => {
    setNotice(null);
    setEditingChapterId(null);
    const defaultSubject =
      chapterSubjectFilter !== 'all'
        ? chapterSubjectFilter
        : dataset.subjects[0]?.id ?? '';
    setChSubjectId(defaultSubject);
    setChThemeId('');
    setChTitle('');
    setChSlug('');
    setChSlugTouched(false);
    setChKeywords('');
    setChUpdatedAt(todayIsoDate());
    setChStatus('draft');
    setChapterFormOpen(true);
  };

  const openEditChapter = (chapter: AdminChapterRecord) => {
    setNotice(null);
    setEditingChapterId(chapter.id);
    setChSubjectId(chapter.subjectId);
    setChThemeId(chapter.themeId ?? '');
    setChTitle(chapter.title);
    setChSlug(chapter.slug);
    setChSlugTouched(true);
    setChKeywords(formatKeywordsInput(chapter.keywords));
    setChUpdatedAt(chapter.updatedAt);
    setChStatus(chapter.status);
    setChapterFormOpen(true);
  };

  const handleSaveChapter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateChapterMetadataForm({
      subjectId: chSubjectId,
      title: chTitle,
      slug: chSlug,
      updatedAt: chUpdatedAt,
      status: chStatus,
    });
    if (validationError) {
      setNotice({ kind: 'error', text: validationError });
      return;
    }

    setMutationBusy(true);
    setNotice(null);
    try {
      const keywords = parseKeywordsInput(chKeywords);
      if (editingChapterId) {
        await backend.updateChapter(editingChapterId, {
          subjectId: chSubjectId,
          themeId: chThemeId || null,
          title: chTitle.trim(),
          slug: chSlug.trim(),
          keywords,
          updatedAt: chUpdatedAt.trim(),
          status: chStatus,
        });
        setNotice({ kind: 'ok', text: `Chapitre « ${chTitle.trim()} » mis à jour.` });
      } else {
        const subjectChapters = dataset.chapters.filter((c) => c.subjectId === chSubjectId);
        const nextSortOrder =
          subjectChapters.length > 0
            ? Math.max(...subjectChapters.map((c) => c.sortOrder)) + 1
            : 0;
        await backend.createChapter({
          subjectId: chSubjectId,
          themeId: chThemeId || null,
          title: chTitle.trim(),
          slug: chSlug.trim(),
          keywords,
          updatedAt: chUpdatedAt.trim(),
          sortOrder: nextSortOrder,
          status: chStatus,
          resources: {},
        });
        setNotice({ kind: 'ok', text: `Chapitre « ${chTitle.trim()} » créé.` });
      }
      setChapterFormOpen(false);
      setEditingChapterId(null);
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement du chapitre.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleSaveChapterResources = async (
    chapterId: string,
    nextResources: ChapterResources,
  ) => {
    setMutationBusy(true);
    setNotice(null);
    try {
      await backend.updateChapter(chapterId, {
        resources: nextResources,
        updatedAt: todayIsoDate(),
      });
      setNotice({
        kind: 'ok',
        text: 'Contenus textuels enregistrés et synchronisés.',
      });
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erreur lors de l’enregistrement des contenus.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleUploadChapterFile = async (
    chapter: AdminChapterRecord,
    kind: UploadFileKind,
    file: File,
  ): Promise<UploadedFileResult> => {
    const subjectSlug = subjectById.get(chapter.subjectId)?.slug;
    if (!subjectSlug) {
      throw new Error('Matière introuvable pour ce chapitre.');
    }

    setMutationBusy(true);
    setNotice(null);
    try {
      const uploaded = await backend.uploadChapterFile(
        subjectSlug,
        chapter.slug,
        kind,
        file,
      );
      const nextResources = applyFileResourceUpdate(
        chapter.resources,
        kind,
        uploaded.publicUrl,
      );
      await backend.updateChapter(chapter.id, {
        resources: nextResources,
        updatedAt: todayIsoDate(),
      });
      setNotice({
        kind: 'ok',
        text:
          kind === 'anki'
            ? `Paquet Anki « ${uploaded.fileName} » enregistré.`
            : `Cours PDF « ${uploaded.fileName} » enregistré.`,
      });
      await loadAdminDataset();
      onCatalogMutated?.();
      return uploaded;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erreur lors du téléversement du fichier.';
      setNotice({ kind: 'error', text: message });
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setMutationBusy(false);
    }
  };

  const handleRemoveChapterFile = async (
    chapter: AdminChapterRecord,
    kind: UploadFileKind,
  ): Promise<void> => {
    const currentUrl =
      kind === 'anki' ? chapter.resources.ankiUrl : chapter.resources.pdfUrl;
    const storagePath = extractStoragePathFromUrl(currentUrl);
    const nextResources = applyFileResourceUpdate(chapter.resources, kind, null);

    setMutationBusy(true);
    setNotice(null);
    try {
      await backend.updateChapter(chapter.id, {
        resources: nextResources,
        updatedAt: todayIsoDate(),
      });
      if (storagePath) {
        await backend.deleteStorageFile(storagePath);
      }
      setNotice({
        kind: 'ok',
        text:
          kind === 'anki'
            ? 'Paquet Anki supprimé du chapitre.'
            : 'Cours PDF supprimé du chapitre.',
      });
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la suppression du fichier.';
      setNotice({ kind: 'error', text: message });
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setMutationBusy(false);
    }
  };

  const handleChangeChapterInteractiveId = async (
    chapter: AdminChapterRecord,
    interactiveId: string | null,
  ): Promise<void> => {
    const result = applyInteractiveIdUpdate(
      chapter.resources,
      interactiveId,
      listInteractiveIds(),
    );
    if (!result.ok) {
      setNotice({ kind: 'error', text: result.error });
      throw new Error(result.error);
    }

    setMutationBusy(true);
    setNotice(null);
    try {
      await backend.updateChapter(chapter.id, {
        resources: result.resources,
        updatedAt: todayIsoDate(),
      });
      setNotice({
        kind: 'ok',
        text: interactiveId
          ? `Espace 3D « ${interactiveId} » rattaché au chapitre.`
          : 'Espace 3D détaché du chapitre.',
      });
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Erreur lors de la mise à jour de l’espace 3D.';
      setNotice({ kind: 'error', text: message });
      throw err instanceof Error ? err : new Error(message);
    } finally {
      setMutationBusy(false);
    }
  };

  const handleToggleChapterStatus = async (chapter: AdminChapterRecord) => {
    const nextStatus: ChapterStatus = chapter.status === 'published' ? 'draft' : 'published';
    setMutationBusy(true);
    setNotice(null);
    try {
      await backend.setChapterStatus(chapter.id, nextStatus);
      setNotice({
        kind: 'ok',
        text:
          nextStatus === 'published'
            ? `Chapitre « ${chapter.title} » publié et visible en consultation publique.`
            : `Chapitre « ${chapter.title} » repassé en brouillon (masqué du site public).`,
      });
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Impossible de modifier le statut.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const openCreateSubject = () => {
    setNotice(null);
    setEditingSubjectId(null);
    setSubName('');
    setSubSlug('');
    setSubSlugTouched(false);
    setSubCategory('Principale');
    setSubDescription('');
    setSubjectFormOpen(true);
  };

  const openEditSubject = (subject: AdminSubjectRecord) => {
    setNotice(null);
    setEditingSubjectId(subject.id);
    setSubName(subject.name);
    setSubSlug(subject.slug);
    setSubSlugTouched(true);
    setSubCategory(subject.category);
    setSubDescription(subject.description ?? '');
    setSubjectFormOpen(true);
  };

  const handleSelectSearchTarget = (target: AdminSearchTarget) => {
    setNotice(null);
    setOpenChapterMenuId(null);

    if (target.kind === 'subject') {
      setContentEditorChapterId(null);
      setActiveTab('subjects');
      openEditSubject(target.subject);
      return;
    }

    if (target.kind === 'theme') {
      setContentEditorChapterId(null);
      setActiveTab('themes');
      setThemeSubjectId(target.subject.id);
      setRenamingThemeId(null);
      return;
    }

    setActiveTab('chapters');
    setChapterFormOpen(false);
    setContentEditorInitialResource(target.initialResource ?? 'cours');
    setContentEditorSession((prev) => prev + 1);
    setContentEditorChapterId(target.chapter.id);
  };

  const handleSaveSubject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateSubjectForm({
      name: subName,
      slug: subSlug,
      category: subCategory,
    });
    if (validationError) {
      setNotice({ kind: 'error', text: validationError });
      return;
    }

    setMutationBusy(true);
    setNotice(null);
    try {
      if (editingSubjectId) {
        await backend.updateSubject(editingSubjectId, {
          name: subName.trim(),
          slug: subSlug.trim(),
          category: subCategory,
          description: subDescription.trim(),
        });
        setNotice({ kind: 'ok', text: `Matière « ${subName.trim()} » mise à jour.` });
      } else {
        const nextSortOrder =
          orderedSubjects.length > 0
            ? Math.max(...orderedSubjects.map((s) => s.sortOrder)) + 1
            : 0;
        await backend.createSubject({
          name: subName.trim(),
          slug: subSlug.trim(),
          category: subCategory,
          description: subDescription.trim(),
          sortOrder: nextSortOrder,
        });
        setNotice({ kind: 'ok', text: `Matière « ${subName.trim()} » créée.` });
      }
      setSubjectFormOpen(false);
      setEditingSubjectId(null);
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de l’enregistrement de la matière.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleCreateTheme = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationError = validateThemeForm({
      subjectId: themeSubjectId,
      name: newThemeName,
    });
    if (validationError) {
      setNotice({ kind: 'error', text: validationError });
      return;
    }

    setMutationBusy(true);
    setNotice(null);
    try {
      const nextSortOrder =
        themesForSelectedSubject.length > 0
          ? Math.max(...themesForSelectedSubject.map((t) => t.sortOrder)) + 1
          : 0;
      await backend.createTheme({
        subjectId: themeSubjectId,
        name: newThemeName.trim(),
        sortOrder: nextSortOrder,
      });
      setNotice({ kind: 'ok', text: `Thème « ${newThemeName.trim()} » ajouté.` });
      setNewThemeName('');
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la création du thème.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleConfirmRenameTheme = async (themeId: string) => {
    if (!renamingThemeValue.trim()) {
      setNotice({ kind: 'error', text: 'Le nom du thème ne peut pas être vide.' });
      return;
    }
    setMutationBusy(true);
    setNotice(null);
    try {
      await backend.renameTheme(themeId, renamingThemeValue.trim());
      setNotice({ kind: 'ok', text: `Thème renommé en « ${renamingThemeValue.trim()} ».` });
      setRenamingThemeId(null);
      setRenamingThemeValue('');
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors du renommage du thème.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleReorderSubject = async (index: number, direction: ReorderDirection) => {
    const updates = computeReorderUpdates(orderedSubjects, index, direction);
    if (updates.length === 0) return;

    setMutationBusy(true);
    setNotice(null);
    try {
      await Promise.all(
        updates.map((u) => backend.updateSubject(u.id, { sortOrder: u.sortOrder })),
      );
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors du réordonnancement des matières.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleReorderTheme = async (index: number, direction: ReorderDirection) => {
    const updates = computeReorderUpdates(themesForSelectedSubject, index, direction);
    if (updates.length === 0) return;

    setMutationBusy(true);
    setNotice(null);
    try {
      await Promise.all(
        updates.map((u) => backend.updateTheme(u.id, { sortOrder: u.sortOrder })),
      );
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors du réordonnancement des thèmes.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleReorderChapter = async (index: number, direction: ReorderDirection) => {
    const updates = computeReorderUpdates(filteredChapters, index, direction);
    if (updates.length === 0) return;

    setMutationBusy(true);
    setNotice(null);
    try {
      await Promise.all(
        updates.map((u) => backend.updateChapter(u.id, { sortOrder: u.sortOrder })),
      );
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors du réordonnancement des chapitres.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setMutationBusy(true);
    setNotice(null);
    try {
      if (pendingDelete.kind === 'subject') {
        await backend.deleteSubject(pendingDelete.id);
        setNotice({ kind: 'ok', text: `Matière « ${pendingDelete.label} » supprimée.` });
      } else if (pendingDelete.kind === 'theme') {
        await backend.deleteTheme(pendingDelete.id);
        setNotice({
          kind: 'ok',
          text: `Thème « ${pendingDelete.label} » supprimé (chapitres conservés sans thème).`,
        });
      } else {
        await backend.deleteChapter(pendingDelete.id);
        setNotice({ kind: 'ok', text: `Chapitre « ${pendingDelete.label} » supprimé.` });
      }
      setPendingDelete(null);
      await loadAdminDataset();
      onCatalogMutated?.();
    } catch (err) {
      setNotice({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la suppression.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const activeContentChapter = useMemo(
    () =>
      contentEditorChapterId
        ? dataset.chapters.find((c) => c.id === contentEditorChapterId) ?? null
        : null,
    [dataset.chapters, contentEditorChapterId],
  );

  if (!session) {
    return (
      <div className="admin-login-shell">
        <main className="container">
          <section className="admin-login-card" aria-labelledby="admin-login-title">
            <span className="chapter-eyebrow mono">ACCÈS AUTEUR</span>
            <h1 id="admin-login-title" className="admin-login-card__title">
              Administration
            </h1>
            <p className="admin-login-card__subtitle">
              Connectez-vous avec le compte auteur unique pour gérer le catalogue.
            </p>

            {!backend.isConfigured && (
              <div className="admin-notice admin-notice--warn" role="status">
                Mode hors-ligne / démonstration actif : renseignez{' '}
                <code className="mono">VITE_SUPABASE_URL</code> et{' '}
                <code className="mono">VITE_SUPABASE_ANON_KEY</code> pour activer
                l’authentification et la persistance dynamique.
              </div>
            )}

            <form className="admin-login-form" onSubmit={handleLogin} noValidate>
              <div className="form-field">
                <label htmlFor="admin-email" className="form-label">
                  Adresse e-mail
                </label>
                <input
                  id="admin-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  className="form-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loginBusy || !backend.isConfigured}
                />
              </div>

              <div className="form-field">
                <label htmlFor="admin-password" className="form-label">
                  Mot de passe
                </label>
                <input
                  id="admin-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  className="form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loginBusy || !backend.isConfigured}
                />
              </div>

              {loginError && (
                <div className="admin-notice admin-notice--error" role="alert">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                className="btn btn--primary admin-login-form__submit"
                disabled={loginBusy || !backend.isConfigured}
              >
                {loginBusy ? 'Connexion en cours…' : 'Se connecter'}
              </button>
            </form>

            <div className="admin-login-card__footer">
              <a className="admin-back-link" href={homeHref()}>
                ← Retour à la consultation publique
              </a>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="admin-shell">
      <header className="site-header">
        <div className="container site-header__inner">
          <div className="site-header__left">
            <a className="site-brand" href={homeHref()}>
              PTSI-Hub
            </a>
            <span className="badge badge--accent">ADMIN</span>
          </div>
          <div className="site-header__right">
            <a className="site-nav-link" href={homeHref()}>
              Voir le site
            </a>
            <button
              type="button"
              className="btn btn--secondary admin-logout-btn"
              onClick={handleLogout}
            >
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="container site-main admin-main">
        <div className="admin-top-row">
          <div>
            <h1>Tableau de bord</h1>
            <p className="admin-session-card__meta">
              Compte auteur : <span className="mono">{session.user.email}</span>
            </p>
          </div>
        </div>

        <AdminSearch
          dataset={dataset}
          disabled={dataStatus !== 'ready'}
          onSelectTarget={handleSelectSearchTarget}
        />

        <nav className="admin-tabs" aria-label="Sections d’administration" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'chapters'}
            className={`chapter-tab${activeTab === 'chapters' ? ' chapter-tab--active' : ''}`}
            onClick={() => setActiveTab('chapters')}
          >
            Chapitres ({dataset.chapters.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'subjects'}
            className={`chapter-tab${activeTab === 'subjects' ? ' chapter-tab--active' : ''}`}
            onClick={() => setActiveTab('subjects')}
          >
            Matières ({dataset.subjects.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'themes'}
            className={`chapter-tab${activeTab === 'themes' ? ' chapter-tab--active' : ''}`}
            onClick={() => setActiveTab('themes')}
          >
            Thèmes ({dataset.themes.length})
          </button>
        </nav>

        {notice && (
          <div
            className={`admin-notice admin-notice--${notice.kind} admin-notice--dismissible`}
            role={notice.kind === 'error' ? 'alert' : 'status'}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              className="admin-notice__close"
              aria-label="Fermer le message"
              onClick={() => setNotice(null)}
            >
              Fermer
            </button>
          </div>
        )}

        {dataStatus === 'loading' ? (
          <section className="catalog-loading-panel" role="status" aria-live="polite">
            <p className="catalog-loading-panel__text">Chargement des données d’administration…</p>
            <div className="catalog-skeleton-bar catalog-skeleton-bar--wide" aria-hidden="true" />
            <div className="catalog-skeleton-bar catalog-skeleton-bar--medium" aria-hidden="true" />
          </section>
        ) : dataStatus === 'error' ? (
          <section className="catalog-error-panel" role="alert">
            <h2 className="catalog-error-panel__title">Erreur de chargement</h2>
            <p className="catalog-error-panel__message">{dataError}</p>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => void loadAdminDataset()}
            >
              Réessayer
            </button>
          </section>
        ) : (
          <>
            {missingLocalCount > 0 && !activeContentChapter && (
              <section className="surface-card admin-import-banner" aria-label="Import des cours locaux">
                <p className="admin-import-banner__text">
                  <strong className="mono">{missingLocalCount}</strong> chapitre(s) locaux ne sont pas encore transférés sur Supabase.
                </p>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={importBusy || mutationBusy}
                  onClick={() => void handleImportLocalCatalog()}
                >
                  {importBusy
                    ? 'Transfert en cours…'
                    : 'Transférer les cours locaux vers Supabase'}
                </button>
              </section>
            )}

            {activeTab === 'chapters' && activeContentChapter && (
              <ChapterContentEditor
                key={`${activeContentChapter.id}-${contentEditorSession}`}
                chapter={activeContentChapter}
                subjectName={
                  subjectById.get(activeContentChapter.subjectId)?.name ?? 'Matière'
                }
                themeName={
                  activeContentChapter.themeId
                    ? themeById.get(activeContentChapter.themeId)?.name
                    : undefined
                }
                initialResource={contentEditorInitialResource}
                busy={mutationBusy}
                quotaWarning={getFreeTierStorageWarning(dataset.chapters)}
                onBack={() => setContentEditorChapterId(null)}
                onToggleStatus={handleToggleChapterStatus}
                onSaveResources={handleSaveChapterResources}
                onUploadFile={handleUploadChapterFile}
                onRemoveFile={handleRemoveChapterFile}
                onChangeInteractiveId={handleChangeChapterInteractiveId}
              />
            )}

            {activeTab === 'chapters' && !activeContentChapter && (
              <section className="admin-section" aria-label="Gestion des chapitres">
                <div className="admin-toolbar">
                  <div className="admin-toolbar__filters">
                    <select
                      aria-label="Filtrer par matière"
                      className="form-select admin-toolbar__select"
                      value={chapterSubjectFilter}
                      onChange={(e) => setChapterSubjectFilter(e.target.value)}
                    >
                      <option value="all">Toutes les matières</option>
                      {orderedSubjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name}
                        </option>
                      ))}
                    </select>

                    <div
                      className="resources-filter-chips"
                      role="group"
                      aria-label="Filtrer par statut"
                    >
                      {(
                        [
                          { key: 'all', label: 'Tous' },
                          { key: 'published', label: 'Publiés' },
                          { key: 'draft', label: 'Brouillons' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.key}
                          type="button"
                          className={`filter-chip${
                            chapterStatusFilter === opt.key ? ' filter-chip--active' : ''
                          }`}
                          aria-pressed={chapterStatusFilter === opt.key}
                          onClick={() => setChapterStatusFilter(opt.key)}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn--primary admin-toolbar__cta"
                    onClick={openCreateChapter}
                    disabled={dataset.subjects.length === 0 || mutationBusy}
                  >
                    + Nouveau chapitre
                  </button>
                </div>

                {dataset.subjects.length === 0 && (
                  <div className="admin-notice admin-notice--warn" role="status">
                    Créez d’abord une matière dans l’onglet « Matières » avant d’ajouter un chapitre.
                  </div>
                )}

                {chapterFormOpen && (
                  <form className="surface-card admin-form" onSubmit={handleSaveChapter} noValidate>
                    <h2 className="admin-form__title">
                      {editingChapterId ? 'Modifier le chapitre' : 'Nouveau chapitre'}
                    </h2>

                    <div className="admin-form__grid">
                      <div className="form-field">
                        <label htmlFor="ch-title" className="form-label">
                          Titre
                        </label>
                        <input
                          id="ch-title"
                          type="text"
                          className="form-input"
                          value={chTitle}
                          onChange={(e) => {
                            const val = e.target.value;
                            setChTitle(val);
                            if (!chSlugTouched) {
                              setChSlug(slugify(val));
                            }
                          }}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="ch-subject" className="form-label">
                          Matière
                        </label>
                        <select
                          id="ch-subject"
                          className="form-select"
                          value={chSubjectId}
                          onChange={(e) => {
                            setChSubjectId(e.target.value);
                            setChThemeId('');
                          }}
                        >
                          {orderedSubjects.map((subject) => (
                            <option key={subject.id} value={subject.id}>
                              {subject.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field">
                        <label htmlFor="ch-theme" className="form-label">
                          Thème (optionnel)
                        </label>
                        <select
                          id="ch-theme"
                          className="form-select"
                          value={chThemeId}
                          onChange={(e) => setChThemeId(e.target.value)}
                        >
                          <option value="">Sans thème</option>
                          {themesForChapterSubject.map((theme) => (
                            <option key={theme.id} value={theme.id}>
                              {theme.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <fieldset className="admin-status-fieldset">
                      <legend className="form-label">Statut éditorial</legend>
                      <div className="admin-status-radios">
                        <label className="admin-radio-option">
                          <input
                            type="radio"
                            name="chapter-status"
                            value="draft"
                            checked={chStatus === 'draft'}
                            onChange={() => setChStatus('draft')}
                          />
                          <span>Brouillon (masqué en public)</span>
                        </label>
                        <label className="admin-radio-option">
                          <input
                            type="radio"
                            name="chapter-status"
                            value="published"
                            checked={chStatus === 'published'}
                            onChange={() => setChStatus('published')}
                          />
                          <span>Publié (visible en consultation publique)</span>
                        </label>
                      </div>
                    </fieldset>

                    <details
                      key={editingChapterId ?? 'new-chapter'}
                      className="admin-details"
                      open={!editingChapterId}
                    >
                      <summary className="admin-details__summary">
                        Métadonnées &amp; indexation
                      </summary>
                      <div className="admin-details__body admin-form__grid">
                        <div className="form-field">
                          <label htmlFor="ch-slug" className="form-label">
                            Slug (URL)
                          </label>
                          <input
                            id="ch-slug"
                            type="text"
                            className="form-input mono"
                            value={chSlug}
                            onChange={(e) => {
                              setChSlugTouched(true);
                              setChSlug(e.target.value);
                            }}
                            required
                          />
                        </div>

                        <div className="form-field">
                          <label htmlFor="ch-updated" className="form-label">
                            Date de mise à jour (AAAA-MM-JJ)
                          </label>
                          <input
                            id="ch-updated"
                            type="date"
                            className="form-input mono"
                            value={chUpdatedAt}
                            onChange={(e) => setChUpdatedAt(e.target.value)}
                            required
                          />
                        </div>

                        <div className="form-field admin-form__span-full">
                          <label htmlFor="ch-keywords" className="form-label">
                            Mots-clés (séparés par des virgules)
                          </label>
                          <input
                            id="ch-keywords"
                            type="text"
                            className="form-input"
                            placeholder="ex. convergence, récurrence, gendarmes"
                            value={chKeywords}
                            onChange={(e) => setChKeywords(e.target.value)}
                          />
                        </div>
                      </div>
                    </details>

                    <div className="admin-form__actions">
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => {
                          setChapterFormOpen(false);
                          setEditingChapterId(null);
                        }}
                        disabled={mutationBusy}
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="btn btn--primary"
                        disabled={mutationBusy}
                      >
                        {mutationBusy ? 'Enregistrement…' : 'Enregistrer'}
                      </button>
                    </div>
                  </form>
                )}

                {filteredChapters.length === 0 ? (
                  <div className="resources-empty">
                    <p className="resources-empty__message">
                      Aucun chapitre ne correspond aux filtres sélectionnés.
                    </p>
                  </div>
                ) : (
                  <div className="admin-list" role="list">
                    {filteredChapters.map((chapter, index) => {
                      const subject = subjectById.get(chapter.subjectId);
                      const theme = chapter.themeId ? themeById.get(chapter.themeId) : undefined;
                      const resourceLabels = getChapterResourceBadges({
                        slug: chapter.slug,
                        title: chapter.title,
                        updatedAt: chapter.updatedAt,
                        resources: chapter.resources,
                      })
                        .map((b) => b.label)
                        .join(', ');

                      const metaParts = [
                        subject?.name ?? 'Matière',
                        theme?.name,
                        resourceLabels || undefined,
                        chapter.updatedAt,
                      ].filter(Boolean);
                      const isMenuOpen = openChapterMenuId === chapter.id;

                      return (
                        <article key={chapter.id} role="listitem" className="admin-row">
                          <div className="admin-row__main">
                            <div className="admin-row__title-line">
                              <button
                                type="button"
                                className="admin-row__title-btn"
                                onClick={() => {
                                  setNotice(null);
                                  setChapterFormOpen(false);
                                  setOpenChapterMenuId(null);
                                  setContentEditorInitialResource('cours');
                                  setContentEditorSession((prev) => prev + 1);
                                  setContentEditorChapterId(chapter.id);
                                }}
                                disabled={mutationBusy}
                              >
                                {chapter.title}
                              </button>
                              <span
                                className={`badge ${
                                  chapter.status === 'published' ? 'badge--ok' : 'badge--warn'
                                }`}
                              >
                                {chapter.status === 'published' ? 'Publié' : 'Brouillon'}
                              </span>
                            </div>
                            <p className="admin-row__subline">{metaParts.join(' · ')}</p>
                          </div>

                          <div className="admin-row__actions">
                            {canReorderChapters && (
                              <div
                                className="admin-reorder-group"
                                role="group"
                                aria-label={`Ordre de ${chapter.title}`}
                              >
                                <button
                                  type="button"
                                  className="admin-reorder-btn"
                                  aria-label={`Monter ${chapter.title}`}
                                  title="Monter"
                                  disabled={mutationBusy || index === 0}
                                  onClick={() => void handleReorderChapter(index, 'up')}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="admin-reorder-btn"
                                  aria-label={`Descendre ${chapter.title}`}
                                  title="Descendre"
                                  disabled={
                                    mutationBusy || index === filteredChapters.length - 1
                                  }
                                  onClick={() => void handleReorderChapter(index, 'down')}
                                >
                                  ↓
                                </button>
                              </div>
                            )}

                            <button
                              type="button"
                              className="admin-action-link"
                              onClick={() => void handleToggleChapterStatus(chapter)}
                              disabled={mutationBusy}
                            >
                              {chapter.status === 'published' ? 'Dépublier' : 'Publier'}
                            </button>

                            <div className="admin-menu">
                              <button
                                type="button"
                                className="admin-menu-trigger"
                                aria-haspopup="menu"
                                aria-expanded={isMenuOpen}
                                aria-label={`Plus d’actions pour ${chapter.title}`}
                                onClick={() =>
                                  setOpenChapterMenuId(isMenuOpen ? null : chapter.id)
                                }
                                disabled={mutationBusy}
                              >
                                ···
                              </button>
                              {isMenuOpen && (
                                <div className="admin-menu-popover" role="menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="admin-menu-item"
                                    onClick={() => {
                                      setOpenChapterMenuId(null);
                                      setNotice(null);
                                      setChapterFormOpen(false);
                                      setContentEditorInitialResource('cours');
                                      setContentEditorSession((prev) => prev + 1);
                                      setContentEditorChapterId(chapter.id);
                                    }}
                                  >
                                    Éditer les contenus
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="admin-menu-item"
                                    onClick={() => {
                                      setOpenChapterMenuId(null);
                                      openEditChapter(chapter);
                                    }}
                                  >
                                    Métadonnées
                                  </button>
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className="admin-menu-item admin-menu-item--danger"
                                    onClick={() => {
                                      setOpenChapterMenuId(null);
                                      setPendingDelete({
                                        kind: 'chapter',
                                        id: chapter.id,
                                        label: chapter.title,
                                        description:
                                          'Le chapitre et ses ressources enregistrées seront supprimés définitivement.',
                                      });
                                    }}
                                  >
                                    Supprimer
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'subjects' && (
              <section className="admin-section" aria-label="Gestion des matières">
                <div className="admin-toolbar">
                  <p className="resources-summary__count mono">
                    {dataset.subjects.length}{' '}
                    {dataset.subjects.length <= 1 ? 'matière' : 'matières'}
                  </p>
                  <button
                    type="button"
                    className="btn btn--primary admin-toolbar__cta"
                    onClick={openCreateSubject}
                    disabled={mutationBusy}
                  >
                    + Nouvelle matière
                  </button>
                </div>

                {subjectFormOpen && (
                  <form className="surface-card admin-form" onSubmit={handleSaveSubject} noValidate>
                    <h2 className="admin-form__title">
                      {editingSubjectId ? 'Modifier la matière' : 'Nouvelle matière'}
                    </h2>

                    <div className="admin-form__grid">
                      <div className="form-field">
                        <label htmlFor="sub-name" className="form-label">
                          Nom
                        </label>
                        <input
                          id="sub-name"
                          type="text"
                          className="form-input"
                          value={subName}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSubName(val);
                            if (!subSlugTouched) {
                              setSubSlug(slugify(val));
                            }
                          }}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="sub-slug" className="form-label">
                          Slug (URL)
                        </label>
                        <input
                          id="sub-slug"
                          type="text"
                          className="form-input mono"
                          value={subSlug}
                          onChange={(e) => {
                            setSubSlugTouched(true);
                            setSubSlug(e.target.value);
                          }}
                          required
                        />
                      </div>

                      <div className="form-field">
                        <label htmlFor="sub-category" className="form-label">
                          Catégorie
                        </label>
                        <select
                          id="sub-category"
                          className="form-select"
                          value={subCategory}
                          onChange={(e) => setSubCategory(e.target.value as SubjectCategory)}
                        >
                          <option value="Principale">Principale</option>
                          <option value="Annexe">Annexe</option>
                        </select>
                      </div>

                      <div className="form-field">
                        <label htmlFor="sub-description" className="form-label">
                          Description (optionnelle)
                        </label>
                        <input
                          id="sub-description"
                          type="text"
                          className="form-input"
                          value={subDescription}
                          onChange={(e) => setSubDescription(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="admin-form__actions">
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => {
                          setSubjectFormOpen(false);
                          setEditingSubjectId(null);
                        }}
                        disabled={mutationBusy}
                      >
                        Annuler
                      </button>
                      <button type="submit" className="btn btn--primary" disabled={mutationBusy}>
                        {mutationBusy ? 'Enregistrement…' : 'Enregistrer'}
                      </button>
                    </div>
                  </form>
                )}

                {orderedSubjects.length === 0 ? (
                  <div className="resources-empty">
                    <p className="resources-empty__message">Aucune matière enregistrée.</p>
                  </div>
                ) : (
                  <div className="admin-list" role="list">
                    {orderedSubjects.map((subject, index) => {
                      const themeCount = dataset.themes.filter(
                        (t) => t.subjectId === subject.id,
                      ).length;
                      const chapterCount = dataset.chapters.filter(
                        (c) => c.subjectId === subject.id,
                      ).length;

                      return (
                        <article key={subject.id} role="listitem" className="admin-row">
                          <div className="admin-row__main">
                            <div className="admin-row__title-line">
                              <span
                                className="admin-subject-dot"
                                data-subject={subject.slug}
                                aria-hidden="true"
                              />
                              <button
                                type="button"
                                className="admin-row__title-btn"
                                onClick={() => openEditSubject(subject)}
                                disabled={mutationBusy}
                              >
                                {subject.name}
                              </button>
                            </div>
                            <p className="admin-row__subline">
                              {subject.category} · {themeCount}{' '}
                              {themeCount <= 1 ? 'thème' : 'thèmes'} · {chapterCount}{' '}
                              {chapterCount <= 1 ? 'chapitre' : 'chapitres'}
                            </p>
                          </div>

                          <div className="admin-row__actions">
                            <div
                              className="admin-reorder-group"
                              role="group"
                              aria-label={`Ordre de ${subject.name}`}
                            >
                              <button
                                type="button"
                                className="admin-reorder-btn"
                                aria-label={`Monter ${subject.name}`}
                                title="Monter"
                                disabled={mutationBusy || index === 0}
                                onClick={() => void handleReorderSubject(index, 'up')}
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                className="admin-reorder-btn"
                                aria-label={`Descendre ${subject.name}`}
                                title="Descendre"
                                disabled={
                                  mutationBusy || index === orderedSubjects.length - 1
                                }
                                onClick={() => void handleReorderSubject(index, 'down')}
                              >
                                ↓
                              </button>
                            </div>
                            <button
                              type="button"
                              className="admin-action-link"
                              onClick={() => openEditSubject(subject)}
                              disabled={mutationBusy}
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              className="admin-action-link admin-action-link--danger"
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'subject',
                                  id: subject.id,
                                  label: subject.name,
                                  description:
                                    'La matière ainsi que tous ses thèmes et chapitres rattachés seront supprimés définitivement.',
                                })
                              }
                              disabled={mutationBusy}
                            >
                              Supprimer
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'themes' && (
              <section className="admin-section" aria-label="Gestion des thèmes">
                {dataset.subjects.length === 0 ? (
                  <div className="admin-notice admin-notice--warn" role="status">
                    Créez d’abord une matière avant d’ajouter des thèmes.
                  </div>
                ) : (
                  <>
                    <form
                      className="surface-card admin-theme-create"
                      onSubmit={handleCreateTheme}
                      noValidate
                    >
                      <div className="form-field">
                        <label htmlFor="theme-subject" className="form-label">
                          Matière parente
                        </label>
                        <select
                          id="theme-subject"
                          className="form-select"
                          value={themeSubjectId}
                          onChange={(e) => {
                            setThemeSubjectId(e.target.value);
                            setRenamingThemeId(null);
                          }}
                        >
                          {orderedSubjects.map((subject) => (
                            <option key={subject.id} value={subject.id}>
                              {subject.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-field admin-theme-create__name">
                        <label htmlFor="theme-name-input" className="form-label">
                          Nouveau thème
                        </label>
                        <input
                          id="theme-name-input"
                          type="text"
                          className="form-input"
                          placeholder="ex. Mécanique, Analyse…"
                          value={newThemeName}
                          onChange={(e) => setNewThemeName(e.target.value)}
                          required
                        />
                      </div>

                      <button
                        type="submit"
                        className="btn btn--primary admin-theme-create__btn"
                        disabled={mutationBusy}
                      >
                        Ajouter le thème
                      </button>
                    </form>

                    {themesForSelectedSubject.length === 0 ? (
                      <div className="resources-empty">
                        <p className="resources-empty__message">
                          Aucun thème défini pour cette matière.
                        </p>
                      </div>
                    ) : (
                      <div className="admin-list" role="list">
                        {themesForSelectedSubject.map((theme, index) => {
                          const linkedCount = dataset.chapters.filter(
                            (c) => c.themeId === theme.id,
                          ).length;
                          const isRenaming = renamingThemeId === theme.id;

                          return (
                            <article key={theme.id} role="listitem" className="admin-row">
                              <div className="admin-row__main">
                                {isRenaming ? (
                                  <div className="admin-inline-rename">
                                    <label
                                      htmlFor={`rename-${theme.id}`}
                                      className="sr-only"
                                    >
                                      Nouveau nom du thème
                                    </label>
                                    <input
                                      id={`rename-${theme.id}`}
                                      type="text"
                                      className="form-input"
                                      value={renamingThemeValue}
                                      onChange={(e) => setRenamingThemeValue(e.target.value)}
                                    />
                                  </div>
                                ) : (
                                  <>
                                    <h3 className="admin-row__title">{theme.name}</h3>
                                    <p className="admin-row__subline">
                                      {linkedCount}{' '}
                                      {linkedCount <= 1 ? 'chapitre' : 'chapitres'}
                                    </p>
                                  </>
                                )}
                              </div>

                              <div className="admin-row__actions">
                                {isRenaming ? (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn--primary"
                                      onClick={() => void handleConfirmRenameTheme(theme.id)}
                                      disabled={mutationBusy}
                                    >
                                      Valider
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn--secondary"
                                      onClick={() => {
                                        setRenamingThemeId(null);
                                        setRenamingThemeValue('');
                                      }}
                                      disabled={mutationBusy}
                                    >
                                      Annuler
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <div
                                      className="admin-reorder-group"
                                      role="group"
                                      aria-label={`Ordre de ${theme.name}`}
                                    >
                                      <button
                                        type="button"
                                        className="admin-reorder-btn"
                                        aria-label={`Monter ${theme.name}`}
                                        title="Monter"
                                        disabled={mutationBusy || index === 0}
                                        onClick={() => void handleReorderTheme(index, 'up')}
                                      >
                                        ↑
                                      </button>
                                      <button
                                        type="button"
                                        className="admin-reorder-btn"
                                        aria-label={`Descendre ${theme.name}`}
                                        title="Descendre"
                                        disabled={
                                          mutationBusy ||
                                          index === themesForSelectedSubject.length - 1
                                        }
                                        onClick={() => void handleReorderTheme(index, 'down')}
                                      >
                                        ↓
                                      </button>
                                    </div>
                                    <button
                                      type="button"
                                      className="admin-action-link"
                                      onClick={() => {
                                        setRenamingThemeId(theme.id);
                                        setRenamingThemeValue(theme.name);
                                      }}
                                      disabled={mutationBusy}
                                    >
                                      Renommer
                                    </button>
                                    <button
                                      type="button"
                                      className="admin-action-link admin-action-link--danger"
                                      onClick={() =>
                                        setPendingDelete({
                                          kind: 'theme',
                                          id: theme.id,
                                          label: theme.name,
                                          description:
                                            'Les chapitres rattachés à ce thème seront conservés sans thème.',
                                        })
                                      }
                                      disabled={mutationBusy}
                                    >
                                      Supprimer
                                    </button>
                                  </>
                                )}
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
          </>
        )}
      </main>

      {pendingDelete && (
        <ConfirmDeleteDialog
          title={`Supprimer « ${pendingDelete.label} » ?`}
          description={pendingDelete.description}
          busy={mutationBusy}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}
