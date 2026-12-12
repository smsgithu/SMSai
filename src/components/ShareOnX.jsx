import { useCallback, useEffect, useState } from 'react';
import {
  OPEN_X_HINT,
  SHARE_FILE_NAME,
  SHARE_TEXT,
  canCopyImage,
  filesCanBeShared,
  imageClipboardItem,
  openShareIntent,
  shareFilesPayload,
  shareIntentUrl,
} from '../../shared/shareOnX.js';
import { renderShareCard } from '../lib/shareCard.js';

function XIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.748l7.73-8.835L1.254 2.25H8.08l4.253 5.622 5.911-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function saveImageFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name || SHARE_FILE_NAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function SharePreview({ blob, canCopy, canShare, onClose }) {
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const href = shareIntentUrl();

  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setPreviewUrl(url);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      URL.revokeObjectURL(url);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [blob, onClose]);

  function onCopy() {
    const write = navigator.clipboard.write([imageClipboardItem(blob)]);
    write.then(() => {
      setCopied(true);
      setNote('');
    }).catch(() => {
      setCopied(false);
      setNote('Could not copy the image.');
    });
  }

  function onShare() {
    const file = new File([blob], SHARE_FILE_NAME, { type: 'image/png' });
    const share = navigator.share(shareFilesPayload(file));
    share.catch((error) => {
      if (error?.name === 'AbortError') return;
      setNote('Could not open the share sheet.');
    });
  }

  function onOpenX(event) {
    event.preventDefault();
    setNote(OPEN_X_HINT);
    openShareIntent(href);
  }

  function onSave() {
    const file = new File([blob], SHARE_FILE_NAME, { type: 'image/png' });
    saveImageFile(file);
  }

  return (
    <div className="share-sheet-backdrop" onClick={onClose}>
      <div
        className="share-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-sheet-title"
        data-testid="share-preview"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="share-sheet-head">
          <h2 id="share-sheet-title">Share on X</h2>
          <button type="button" className="share-sheet-close" onClick={onClose} aria-label="Close" data-testid="share-close">
            <CloseIcon />
          </button>
        </div>
        {previewUrl ? (
          <img className="share-sheet-card" src={previewUrl} alt="Preview of the answer card" />
        ) : null}
        <p className="share-sheet-label">Post text</p>
        <p className="share-sheet-text" data-testid="share-post-text">{SHARE_TEXT}</p>
        <div className="share-sheet-actions">
          {canCopy ? (
            <button type="button" className="share-sheet-primary" onClick={onCopy} data-testid="share-copy">
              {copied ? 'Copied' : 'Copy image'}
            </button>
          ) : null}
          {canShare ? (
            <button type="button" className="share-sheet-primary" onClick={onShare} data-testid="share-native">
              Share
            </button>
          ) : null}
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="share-sheet-secondary"
            onClick={onOpenX}
            data-testid="share-open-x"
          >
            Open X
          </a>
          <button type="button" className="share-sheet-quiet" onClick={onSave} data-testid="share-save">
            Save image
          </button>
        </div>
        <p className="share-sheet-hint" role="status" data-testid="share-note">
          {note || OPEN_X_HINT}
        </p>
      </div>
    </div>
  );
}

export default function ShareOnX({ answer, question = '' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const href = shareIntentUrl();
  const closePreview = useCallback(() => setPreview(null), []);

  async function onClick(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const blob = await renderShareCard(answer, question);
      const file = new File([blob], SHARE_FILE_NAME, { type: 'image/png' });
      setPreview({
        blob,
        canCopy: canCopyImage(),
        canShare: filesCanBeShared(navigator.canShare?.bind(navigator), file),
      });
    } catch {
      setError('Could not prepare the image. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="share-on-x-wrap">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="share-on-x"
        data-testid="share-on-x"
        aria-busy={busy}
        onClick={onClick}
      >
        <XIcon />
        Share on X
      </a>
      {error ? (
        <span className="share-on-x-hint" role="status">{error}</span>
      ) : null}
      {preview ? (
        <SharePreview
          blob={preview.blob}
          canCopy={preview.canCopy}
          canShare={preview.canShare}
          onClose={closePreview}
        />
      ) : null}
    </span>
  );
}
