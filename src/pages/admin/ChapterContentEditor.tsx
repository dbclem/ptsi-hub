import { useState } from 'react';
import type { ChapterResources, ChapterStatus, TextResourceKey } from '../../catalog';
import { MathContent, MathInlineText } from '../../components/MathContent';
import type { AdminChapterRecord, UploadedFileResult } from '../../data/backend';
import type { UploadFileKind } from '../../data/fileValidation';
import { ChapterMediaSection } from './ChapterMediaSection';
import {
  buildMergedChapterResources,
  createEmptySection,
  extractEditableTextResources,
  moveSection,
  removeSection,
  TEXT_RESOURCE_TABS,
  updateSection,
  type EditableSection,
  type EditableTextResources,
} from './sectionHelpers';

interface ChapterContentEditorProps {
  chapter: AdminChapterRecord;
  subjectName: string;
  themeName?: string;
  initialResource?: TextResourceKey;
  busy: boolean;
  quotaWarning: string | null;
  onBack: () => void;
  onToggleStatus: (chapter: AdminChapterRecord) => Promise<void>;
  onSaveResources: (chapterId: string, nextResources: ChapterResources) => Promise<void>;
  onUploadFile: (
    chapter: AdminChapterRecord,
    kind: UploadFileKind,
    file: File,
  ) => Promise<UploadedFileResult>;
  onRemoveFile: (chapter: AdminChapterRecord, kind: UploadFileKind) => Promise<void>;
  onChangeInteractiveId: (
    chapter: AdminChapterRecord,
    interactiveId: string | null,
  ) => Promise<void>;
}

function LivePreviewPane({
  resourceKey,
  sections,
}: {
  resourceKey: TextResourceKey;
  sections: readonly EditableSection[];
}) {
  if (sections.length === 0) {
    return (
      <p className="admin-preview__empty">
        Aucune section à prévisualiser pour cet onglet.
      </p>
    );
  }

  if (resourceKey === 'cours') {
    return (
      <div className="chapter-sections">
        {sections.map((section, idx) => (
          <section key={`${section.id}-${idx}`} className="chapter-section">
            {section.level === 3 ? (
              <h3 className="chapter-section__heading">
                <MathInlineText
                  text={section.title || `Section ${idx + 1} (sans titre)`}
                  reportErrors
                />
              </h3>
            ) : (
              <h2 className="chapter-section__heading">
                <MathInlineText
                  text={section.title || `Section ${idx + 1} (sans titre)`}
                  reportErrors
                />
              </h2>
            )}
            <MathContent content={section.content} reportErrors />
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="chapter-callouts">
      {sections.map((section, idx) => (
        <section key={`${section.id}-${idx}`} className="callout">
          <h2 className="callout__title">
            <MathInlineText
              text={section.title || `Section ${idx + 1} (sans titre)`}
              reportErrors
            />
          </h2>
          <MathContent content={section.content} reportErrors />
        </section>
      ))}
    </div>
  );
}

export function ChapterContentEditor({
  chapter,
  subjectName,
  themeName,
  initialResource = 'cours',
  busy,
  quotaWarning,
  onBack,
  onToggleStatus,
  onSaveResources,
  onUploadFile,
  onRemoveFile,
  onChangeInteractiveId,
}: ChapterContentEditorProps) {
  const [activeResource, setActiveResource] = useState<TextResourceKey>(initialResource);
  const [mobileMode, setMobileMode] = useState<'edit' | 'preview'>('edit');
  const [editable, setEditable] = useState<EditableTextResources>(() =>
    extractEditableTextResources(chapter.resources),
  );
  const [isDirty, setIsDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const currentSections = editable[activeResource];

  const updateCurrentSections = (
    updater: (prev: EditableSection[]) => EditableSection[],
  ) => {
    setEditable((prev) => ({
      ...prev,
      [activeResource]: updater(prev[activeResource]),
    }));
    setIsDirty(true);
    setValidationError(null);
  };

  const handleSave = async () => {
    const merged = buildMergedChapterResources(chapter.resources, editable);
    if (!merged.ok) {
      setValidationError(merged.error);
      return;
    }
    setValidationError(null);
    await onSaveResources(chapter.id, merged.resources);
    setIsDirty(false);
  };

  const statusLabel = (status: ChapterStatus) =>
    status === 'published' ? 'Publié' : 'Brouillon';

  return (
    <section className="admin-editor" aria-label="Éditeur des contenus textuels">
      <header className="admin-editor__header surface-card">
        <div className="admin-editor__header-left">
          <button
            type="button"
            className="btn btn--secondary admin-editor__back"
            onClick={onBack}
            disabled={busy}
          >
            ← Retour aux chapitres
          </button>
          <div className="admin-editor__title-block">
            <span className="admin-row__context mono">
              {themeName ? `${subjectName} • ${themeName}` : subjectName}
            </span>
            <h2 className="admin-editor__title">{chapter.title}</h2>
          </div>
        </div>

        <div className="admin-editor__header-right">
          <span
            className={`badge ${
              chapter.status === 'published' ? 'badge--ok' : 'badge--warn'
            }`}
          >
            {statusLabel(chapter.status)}
          </span>
          {isDirty && (
            <span className="admin-editor__dirty" role="status">
              Modifications non enregistrées
            </span>
          )}
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => void onToggleStatus(chapter)}
            disabled={busy}
          >
            {chapter.status === 'published' ? 'Passer en brouillon' : 'Publier'}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void handleSave()}
            disabled={busy}
          >
            {busy ? 'Enregistrement…' : 'Enregistrer les contenus'}
          </button>
        </div>
      </header>

      <div className="admin-editor__tabs-row">
        <nav
          className="admin-tabs"
          aria-label="Ressources textuelles du chapitre"
          role="tablist"
        >
          {TEXT_RESOURCE_TABS.map((tab) => {
            const count = editable[tab.key].length;
            const isSelected = activeResource === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`chapter-tab${isSelected ? ' chapter-tab--active' : ''}`}
                onClick={() => {
                  setActiveResource(tab.key);
                  setValidationError(null);
                }}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </nav>

        <div
          className="admin-editor__mobile-toggle"
          role="group"
          aria-label="Mode d’affichage mobile"
        >
          <button
            type="button"
            className={`filter-chip${mobileMode === 'edit' ? ' filter-chip--active' : ''}`}
            aria-pressed={mobileMode === 'edit'}
            onClick={() => setMobileMode('edit')}
          >
            Édition
          </button>
          <button
            type="button"
            className={`filter-chip${mobileMode === 'preview' ? ' filter-chip--active' : ''}`}
            aria-pressed={mobileMode === 'preview'}
            onClick={() => setMobileMode('preview')}
          >
            Aperçu KaTeX
          </button>
        </div>
      </div>

      {validationError && (
        <div className="admin-notice admin-notice--error" role="alert">
          {validationError}
        </div>
      )}

      <div className="admin-editor__split">
        <div
          className={`admin-editor__column${
            mobileMode === 'preview' ? ' admin-editor__column--hidden-mobile' : ''
          }`}
        >
          {currentSections.length === 0 ? (
            <div className="resources-empty">
              <p className="resources-empty__message">
                Aucune section pour cette ressource.
              </p>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() =>
                  updateCurrentSections((prev) => [...prev, createEmptySection(prev)])
                }
                disabled={busy}
              >
                + Ajouter une section
              </button>
            </div>
          ) : (
            <>
              {currentSections.map((section, index) => (
                <article key={`sec-${activeResource}-${index}`} className="surface-card admin-section-card">
                  <div className="admin-section-card__top">
                    <div className="form-field admin-section-card__title-field">
                      <label
                        htmlFor={`sec-title-${activeResource}-${index}`}
                        className="form-label"
                      >
                        Titre de section
                      </label>
                      <input
                        id={`sec-title-${activeResource}-${index}`}
                        type="text"
                        className="form-input"
                        value={section.title}
                        onChange={(e) =>
                          updateCurrentSections((prev) =>
                            updateSection(prev, index, { title: e.target.value }),
                          )
                        }
                      />
                    </div>

                    <div className="form-field admin-section-card__level-field">
                      <label
                        htmlFor={`sec-level-${activeResource}-${index}`}
                        className="form-label"
                      >
                        Niveau
                      </label>
                      <select
                        id={`sec-level-${activeResource}-${index}`}
                        className="form-select"
                        value={section.level}
                        onChange={(e) =>
                          updateCurrentSections((prev) =>
                            updateSection(prev, index, {
                              level: Number(e.target.value) === 3 ? 3 : 2,
                            }),
                          )
                        }
                      >
                        <option value={2}>H2</option>
                        <option value={3}>H3</option>
                      </select>
                    </div>
                  </div>

                  <div className="admin-section-card__id-row">
                    <label
                      htmlFor={`sec-id-${activeResource}-${index}`}
                      className="admin-section-card__id-label mono"
                    >
                      Ancre (#id)
                    </label>
                    <input
                      id={`sec-id-${activeResource}-${index}`}
                      type="text"
                      className="form-input mono admin-section-card__id-input"
                      value={section.id}
                      onChange={(e) =>
                        updateCurrentSections((prev) =>
                          updateSection(prev, index, { id: e.target.value }),
                        )
                      }
                    />
                  </div>

                  <div className="form-field">
                    <label
                      htmlFor={`sec-content-${activeResource}-${index}`}
                      className="form-label"
                    >
                      Contenu (texte &amp; LaTeX/KaTeX)
                    </label>
                    <textarea
                      id={`sec-content-${activeResource}-${index}`}
                      className="form-textarea admin-section-card__textarea mono"
                      value={section.content}
                      onChange={(e) =>
                        updateCurrentSections((prev) =>
                          updateSection(prev, index, { content: e.target.value }),
                        )
                      }
                    />
                  </div>

                  <div className="admin-section-card__controls">
                    <button
                      type="button"
                      className="btn btn--secondary"
                      aria-label={`Monter la section ${index + 1}`}
                      onClick={() =>
                        updateCurrentSections((prev) => moveSection(prev, index, -1))
                      }
                      disabled={index === 0 || busy}
                    >
                      ↑ Monter
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      aria-label={`Descendre la section ${index + 1}`}
                      onClick={() =>
                        updateCurrentSections((prev) => moveSection(prev, index, 1))
                      }
                      disabled={index === currentSections.length - 1 || busy}
                    >
                      ↓ Descendre
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger-outline"
                      onClick={() =>
                        updateCurrentSections((prev) => removeSection(prev, index))
                      }
                      disabled={busy}
                    >
                      Supprimer la section
                    </button>
                  </div>
                </article>
              ))}

              <button
                type="button"
                className="btn btn--secondary admin-editor__add-btn"
                onClick={() =>
                  updateCurrentSections((prev) => [...prev, createEmptySection(prev)])
                }
                disabled={busy}
              >
                + Ajouter une section
              </button>
            </>
          )}
        </div>

        <aside
          className={`admin-preview${
            mobileMode === 'edit' ? ' admin-preview--hidden-mobile' : ''
          }`}
          aria-label="Prévisualisation en direct KaTeX"
        >
          <div className="admin-preview__header mono">
            PRÉVISUALISATION EN DIRECT — KATEX
          </div>
          <div className="admin-preview__body">
            <LivePreviewPane
              resourceKey={activeResource}
              sections={currentSections}
            />
          </div>
        </aside>
      </div>

      <ChapterMediaSection
        chapter={chapter}
        busy={busy}
        quotaWarning={quotaWarning}
        onUploadFile={onUploadFile}
        onRemoveFile={onRemoveFile}
        onChangeInteractiveId={onChangeInteractiveId}
      />
    </section>
  );
}
