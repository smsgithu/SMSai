import { useState } from 'react';
import {
  SHARE_FILE_NAME,
  SHARE_HINT,
  SHARE_TEXT,
  filesCanBeShared,
  isMobileShareDevice,
  openShareIntent,
  shareAnswerCard,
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

function downloadPng(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name || SHARE_FILE_NAME;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function copyPng(file) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') return;
  const blob = file.type === 'image/png' ? file : new Blob([file], { type: 'image/png' });
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export default function ShareOnX({ answer }) {
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const href = shareIntentUrl();

  async function onClick(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setHint('');
    try {
      const blob = await renderShareCard(answer);
      const file = new File([blob], SHARE_FILE_NAME, { type: 'image/png' });
      const mobile = isMobileShareDevice({
        userAgent: navigator.userAgent || '',
        coarsePointer: window.matchMedia?.('(pointer: coarse)')?.matches === true,
      });
      const result = await shareAnswerCard({
        file,
        text: SHARE_TEXT,
        mobile,
        canShareFiles: filesCanBeShared(navigator.canShare?.bind(navigator), file),
        share: (data) => navigator.share(data),
        download: downloadPng,
        copyImage: copyPng,
        openIntent: () => openShareIntent(href),
      });
      if (result === 'saved') setHint(SHARE_HINT);
    } catch {
      openShareIntent(href);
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
      {hint ? (
        <span className="share-on-x-hint" role="status" data-testid="share-on-x-hint">
          {hint}
        </span>
      ) : null}
    </span>
  );
}
