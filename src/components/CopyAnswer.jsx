import { useEffect, useRef, useState } from 'react';
import { readableAnswerText } from '../../shared/shareOnX.js';

function copyWithTextarea(value) {
  const area = document.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.focus();
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  if (!ok) throw new Error('copy failed');
}

export default function CopyAnswer({ text }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function onCopy() {
    const value = readableAnswerText(text);
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else copyWithTextarea(value);
    } catch {
      try {
        copyWithTextarea(value);
      } catch {
        return;
      }
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      className="copy-answer"
      data-testid="copy-answer"
      data-copied={copied ? 'true' : 'false'}
      aria-live="polite"
      aria-label={copied ? 'Copied' : 'Copy answer'}
      onClick={onCopy}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}
