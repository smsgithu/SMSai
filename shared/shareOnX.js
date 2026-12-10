export const SHARE_TEXT = 'Just learned this on smsai.fun @solmadesimple';
export const OPEN_X_HINT = 'Paste the copied image into the post.';
export const SHARE_INTENT_BASE = 'https://x.com/intent/post';
export const SHARE_FILE_NAME = 'smsai-answer.png';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 675;
export const CARD_SCALE = 2;
export const CARD_CHAR_LIMIT = 320;

export function shareIntentUrl() {
  return `${SHARE_INTENT_BASE}?text=${encodeURIComponent(SHARE_TEXT)}`;
}

function normalize(text) {
  const value = String(text ?? '');
  return typeof value.normalize === 'function' ? value.normalize('NFC') : value;
}

function stripEmphasis(text) {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1$2')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1$2')
    .replace(/~~([^~]+)~~/g, '$1');
}

// Visible answer text: markdown markers gone, whitespace collapsed.
export function plainAnswerSnippet(markdown) {
  let text = normalize(markdown).replace(/\r\n/g, '\n');
  text = text.replace(/```[^\n]*\n([\s\S]*?)```/g, '$1');
  text = text.replace(/```([\s\S]*?)```/g, '$1');
  text = text.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1');
  text = text.replace(/\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, url) => (
    String(label).trim() ? label : url
  ));
  text = text.replace(/<((?:https?:\/\/)[^>\s]+)>/g, '$1');
  text = text.replace(/`([^`]+)`/g, '$1');
  text = stripEmphasis(text);
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/^>\s?/gm, '');
  text = text.replace(/^\s*[-*+]\s+/gm, '');
  text = text.replace(/^\s*\d+[.)]\s+/gm, '');
  text = text.replace(/<\/?[a-z][^>]*>/gi, '');
  text = text.replace(/\s*\u2014\s*/g, ', ').replace(/\s*\u2013\s*/g, '-');
  return text.replace(/\s+/g, ' ').trim();
}

export function cardAnswerText(markdown) {
  const plain = plainAnswerSnippet(markdown);
  if (plain.length <= CARD_CHAR_LIMIT) return plain;
  const cut = plain.slice(0, CARD_CHAR_LIMIT);
  const space = cut.lastIndexOf(' ');
  const base = (space > CARD_CHAR_LIMIT * 0.55 ? cut.slice(0, space) : cut)
    .replace(/[\s.,;:]+$/u, '');
  return `${base}...`;
}

export function wrapText(text, maxWidth, measure) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';

  const piecesOf = (word) => {
    if (measure(word) <= maxWidth) return [word];
    const pieces = [];
    let chunk = '';
    for (const char of word) {
      const next = chunk + char;
      if (measure(next) <= maxWidth) chunk = next;
      else {
        if (chunk) pieces.push(chunk);
        chunk = char;
      }
    }
    if (chunk) pieces.push(chunk);
    return pieces;
  };

  for (const word of words) {
    for (const piece of piecesOf(word)) {
      const next = line ? `${line} ${piece}` : piece;
      if (!line || measure(next) <= maxWidth) line = next;
      else {
        lines.push(line);
        line = piece;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function ellipsizeLines(lines, maxLines, maxWidth, measure) {
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1].replace(/[\s.,;:]+$/u, '');
  while (last && measure(`${last}...`) > maxWidth) last = [...last].slice(0, -1).join('');
  kept[maxLines - 1] = `${last}...`;
  return kept;
}

export function filesCanBeShared(canShare, file) {
  if (typeof canShare !== 'function' || !file) return false;
  try {
    return canShare({ files: [file] }) === true;
  } catch {
    return false;
  }
}

export function canCopyImage(env = {}) {
  const Item = env.ClipboardItem ?? globalThis.ClipboardItem;
  const clipboard = env.clipboard ?? globalThis.navigator?.clipboard;
  if (typeof Item !== 'function' || typeof clipboard?.write !== 'function') return false;
  if (typeof Item.supports === 'function') return Item.supports('image/png') === true;
  return true;
}

// Safari keeps the user gesture only when ClipboardItem receives a Promise.
export function imageClipboardItem(blob, ClipboardItemImpl = globalThis.ClipboardItem) {
  return new ClipboardItemImpl({
    'image/png': Promise.resolve(blob),
  });
}

export function shareFilesPayload(file, text = SHARE_TEXT) {
  return { files: [file], text };
}

export function openShareIntent(href = shareIntentUrl()) {
  const canOpen = typeof window !== 'undefined' && typeof window.open === 'function';
  if (!canOpen) {
    if (typeof window !== 'undefined' && window.location?.assign) window.location.assign(href);
    return 'link';
  }
  try {
    const popup = window.open(href, '_blank');
    if (popup) {
      try {
        popup.opener = null;
      } catch {
        // Some webviews expose a window that rejects opener writes.
      }
      return 'popup';
    }
  } catch {
    // window.open threw. Follow the link in this view.
  }
  if (window.location?.assign) window.location.assign(href);
  return 'link';
}
