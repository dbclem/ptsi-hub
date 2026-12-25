import { useState, type ChangeEvent } from 'react';
import { listInteractiveOptions } from '../../components/interactiveRegistry';
import type { AdminChapterRecord, UploadedFileResult } from '../../data/backend';
import {
  formatFileSize,
  UPLOAD_CONSTRAINTS,
  validateUploadFile,
  type UploadFileKind,
} from '../../data/fileValidation';
import { fileNameFromResourceUrl } from './mediaHelpers';

interface ChapterMediaSectionProps {
  chapter: AdminChapterRecord;
  busy: boolean;
  quotaWarning: string | null;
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

interface CardFeedback {
  kind: 'ok' | 'error';
  text: string;
}

interface FileCardProps {
  chapter: AdminChapterRecord;
  kind: UploadFileKind;
  title: string;
  uploadLabel: string;
  inputId: string;
  disabled: boolean;
  onUploadFile: (
    chapter: AdminChapterRecord,
    kind: UploadFileKind,
    file: File,
  ) => Promise<UploadedFileResult>;
  onRemoveFile: (chapter: AdminChapterRecord, kind: UploadFileKind) => Promise<void>;
}

function FileResourceCard({
  chapter,
  kind,
  title,
  uploadLabel,
  inputId,
  disabled,
  onUploadFile,
  onRemoveFile,
}: FileCardProps) {
  const constraint = UPLOAD_CONSTRAINTS[kind];
  const currentUrl =
    kind === 'anki' ? chapter.resources.ankiUrl : chapter.resources.pdfUrl;
  const currentFileName = fileNameFromResourceUrl(currentUrl);

  const [cardBusy, setCardBusy] = useState<'idle' | 'uploading' | 'removing'>('idle');
  const [feedback, setFeedback] = useState<CardFeedback | null>(null);
  const [lastUploadedSize, setLastUploadedSize] = useState<number | null>(null);

  const isDisabled = disabled || cardBusy !== 'idle';

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }

    const validation = validateUploadFile(file, kind);
    if (!validation.ok) {
      setFeedback({ kind: 'error', text: validation.error });
      return;
    }

    setCardBusy('uploading');
    setFeedback(null);
    try {
      const result = await onUploadFile(chapter, kind, file);
      setLastUploadedSize(result.size);
      setFeedback({ kind: 'ok', text: 'Fichier enregistré.' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erreur lors du téléversement du fichier.',
      });
    } finally {
      setCardBusy('idle');
    }
  };

  const handleRemove = async () => {
    setCardBusy('removing');
    setFeedback(null);
    try {
      await onRemoveFile(chapter, kind);
      setLastUploadedSize(null);
      setFeedback({ kind: 'ok', text: 'Fichier supprimé.' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erreur lors de la suppression du fichier.',
      });
    } finally {
      setCardBusy('idle');
    }
  };

  return (
    <article className="admin-media__card">
      <h3 className="admin-media__card-title">{title}</h3>

      <div className="admin-media__status">
        {currentUrl ? (
          <>
            <span className="admin-media__file-name mono">
              {currentFileName ?? currentUrl}
            </span>
            {lastUploadedSize !== null && (
              <span className="admin-media__file-size mono">
                {formatFileSize(lastUploadedSize)}
              </span>
            )}
            <a
              className="admin-media__file-link"
              href={currentUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Tester le téléchargement
            </a>
          </>
        ) : (
          <span className="admin-media__empty">Aucun fichier</span>
        )}
      </div>

      <div className="admin-media__actions">
        <input
          id={inputId}
          type="file"
          accept={constraint.extension}
          className="sr-only"
          disabled={isDisabled}
          onChange={(e) => void handleFileChange(e)}
        />
        <label
          htmlFor={inputId}
          className={`btn btn--secondary admin-media__file-label${
            isDisabled ? ' admin-media__file-label--disabled' : ''
          }`}
          aria-disabled={isDisabled}
        >
          {cardBusy === 'uploading'
            ? 'Téléversement…'
            : currentUrl
              ? 'Remplacer'
              : uploadLabel}
        </label>

        {currentUrl && (
          <button
            type="button"
            className="btn btn--danger-outline"
            disabled={isDisabled}
            onClick={() => void handleRemove()}
          >
            {cardBusy === 'removing' ? 'Suppression…' : 'Supprimer'}
          </button>
        )}
      </div>

      {feedback && (
        <p
          className={
            feedback.kind === 'error'
              ? 'admin-notice admin-notice--error admin-media__feedback'
              : 'admin-media__feedback admin-media__feedback--ok'
          }
          role={feedback.kind === 'error' ? 'alert' : 'status'}
        >
          {feedback.text}
        </p>
      )}

      <p className="admin-media__constraint">
        Format <span className="mono">{constraint.extension}</span> uniquement —{' '}
        <span className="mono">{formatFileSize(constraint.maxBytes)}</span> max.
      </p>
    </article>
  );
}

export function ChapterMediaSection({
  chapter,
  busy,
  quotaWarning,
  onUploadFile,
  onRemoveFile,
  onChangeInteractiveId,
}: ChapterMediaSectionProps) {
  const interactiveOptions = listInteractiveOptions();
  const [interactiveBusy, setInteractiveBusy] = useState(false);
  const [interactiveFeedback, setInteractiveFeedback] = useState<CardFeedback | null>(
    null,
  );

  const handleInteractiveChange = async (event: ChangeEvent<HTMLSelectElement>) => {
    const nextValue = event.target.value.trim() || null;
    setInteractiveBusy(true);
    setInteractiveFeedback(null);
    try {
      await onChangeInteractiveId(chapter, nextValue);
      setInteractiveFeedback({ kind: 'ok', text: 'Espace 3D mis à jour.' });
    } catch (err) {
      setInteractiveFeedback({
        kind: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erreur lors de la mise à jour de l’espace 3D.',
      });
    } finally {
      setInteractiveBusy(false);
    }
  };

  return (
    <section className="admin-media" aria-labelledby="admin-media-heading">
      <h2 id="admin-media-heading" className="admin-media__title">
        Fichiers &amp; Espace 3D
      </h2>

      {quotaWarning && (
        <div className="admin-media__quota-warn" role="status">
          {quotaWarning}
        </div>
      )}

      <div className="admin-media__grid">
        <FileResourceCard
          chapter={chapter}
          kind="anki"
          title="Paquet Anki (.apkg)"
          uploadLabel="Téléverser .apkg"
          inputId={`admin-upload-anki-${chapter.id}`}
          disabled={busy}
          onUploadFile={onUploadFile}
          onRemoveFile={onRemoveFile}
        />

        <FileResourceCard
          chapter={chapter}
          kind="pdf"
          title="Cours PDF (.pdf)"
          uploadLabel="Téléverser .pdf"
          inputId={`admin-upload-pdf-${chapter.id}`}
          disabled={busy}
          onUploadFile={onUploadFile}
          onRemoveFile={onRemoveFile}
        />

        <article className="admin-media__card">
          <h3 className="admin-media__card-title">Espace visuel interactif 3D</h3>

          <div className="form-field">
            <label htmlFor={`admin-interactive-${chapter.id}`} className="sr-only">
              Espace visuel interactif 3D
            </label>
            <select
              id={`admin-interactive-${chapter.id}`}
              className="form-select"
              value={chapter.resources.interactiveId ?? ''}
              disabled={busy || interactiveBusy}
              onChange={(e) => void handleInteractiveChange(e)}
            >
              <option value="">Aucun espace 3D</option>
              {interactiveOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label} ({option.id})
                </option>
              ))}
            </select>
          </div>

          {interactiveBusy && (
            <p className="admin-media__feedback admin-media__empty" role="status">
              Enregistrement…
            </p>
          )}

          {!interactiveBusy && interactiveFeedback && (
            <p
              className={
                interactiveFeedback.kind === 'error'
                  ? 'admin-notice admin-notice--error admin-media__feedback'
                  : 'admin-media__feedback admin-media__feedback--ok'
              }
              role={interactiveFeedback.kind === 'error' ? 'alert' : 'status'}
            >
              {interactiveFeedback.text}
            </p>
          )}

          <p className="admin-media__note">
            Rattache un module 3D existant développé en code.
          </p>
        </article>
      </div>
    </section>
  );
}
