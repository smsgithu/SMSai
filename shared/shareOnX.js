import twitterText from 'twitter-text';

// X's published counter (twitter-text). URLs and bare domains count as 23,
// the t.co length, instead of their real length. Other characters use X's
// weights: most letters are 1, emoji and CJK are 2.
export const SHARE_LIMIT = 280;
export const SHARE_ELLIPSIS = '...';
export const SHARE_FOOTER =
  '\n\nLearned this from SMSai, the AI guide to Solana by @solmadesimple and @smsonx. Try it free: smsai.fun\nsolanamadesimple.com';
export const SHARE_INTENT_BASE = 'https://x.com/intent/post';

const URL_WEIGHT = 23;
const LIGHT_RANGES = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247],
];

export function xWeightedLength(text) {
  return twitterText.parseTweet(String(text ?? '')).weightedLength;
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

// Visible answer text only: markdown markers gone, whitespace collapsed to spaces.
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
  return text.replace(/\s+/g, ' ').trim();
}

function isLightCodeUnit(code) {
  return LIGHT_RANGES.some(([start, end]) => code >= start && code <= end);
}

function dropLastGrapheme(value) {
  if (!value) return '';
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    const parts = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(value)];
    if (parts.length <= 1) return '';
    return value.slice(0, parts[parts.length - 1].index);
  }
  const chars = [...value];
  chars.pop();
  return chars.join('');
}

function softenCut(snippet, end) {
  const hard = snippet.slice(0, end).replace(/\s+$/u, '');
  const space = hard.lastIndexOf(' ');
  if (space > 24 && space >= hard.length - 48) {
    return hard.slice(0, space).replace(/\s+$/u, '');
  }
  const last = hard.charCodeAt(hard.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) return hard.slice(0, -1);
  return hard;
}

// Longest prefix whose X length fits in `budget`. Complete URLs stay intact
// when they fit. A final measured shrink in buildSharePost covers the cases
// where cutting a token changes whether X treats it as a link.
function fitSnippet(snippet, budget) {
  if (budget <= 0 || !snippet) return '';
  if (xWeightedLength(snippet) <= budget) return snippet;

  const urls = twitterText.extractUrlsWithIndices(snippet);
  let urlCursor = 0;
  let weight = 0;
  let end = 0;

  for (let index = 0; index < snippet.length;) {
    const url = urls[urlCursor];
    if (url && url.indices[0] === index) {
      if (weight + URL_WEIGHT > budget) break;
      weight += URL_WEIGHT;
      index = url.indices[1];
      end = index;
      urlCursor += 1;
      continue;
    }
    if (url && url.indices[0] < index) urlCursor += 1;

    const code = snippet.charCodeAt(index);
    const pair = code >= 0xd800 && code <= 0xdbff && index + 1 < snippet.length;
    const step = pair ? 2 : 1;
    const charWeight = isLightCodeUnit(code) ? 1 : 2;
    if (weight + charWeight > budget) break;
    weight += charWeight;
    index += step;
    end = index;
  }

  return softenCut(snippet, end);
}

export function buildSharePost(answer) {
  const snippet = plainAnswerSnippet(answer);
  const intact = `${snippet}${SHARE_FOOTER}`;
  if (xWeightedLength(intact) <= SHARE_LIMIT) return intact;

  const room = SHARE_LIMIT - xWeightedLength(`${SHARE_ELLIPSIS}${SHARE_FOOTER}`);
  let cut = fitSnippet(snippet, room);
  let post = `${cut}${SHARE_ELLIPSIS}${SHARE_FOOTER}`;
  while (cut && xWeightedLength(post) > SHARE_LIMIT) {
    cut = dropLastGrapheme(cut).replace(/\s+$/u, '');
    post = `${cut}${SHARE_ELLIPSIS}${SHARE_FOOTER}`;
  }
  return post;
}

export function shareIntentUrl(answer) {
  return `${SHARE_INTENT_BASE}?text=${encodeURIComponent(buildSharePost(answer))}`;
}

// New tab when the browser allows it. Solana Seeker and other dApp webviews
// often block window.open. The anchor href is the fallback, opened in place.
export function openShareLink(event) {
  const anchor = event.currentTarget;
  const href = anchor?.href;
  const canOpen = typeof window !== 'undefined' && typeof window.open === 'function';
  if (!canOpen || !href) {
    if (anchor) anchor.target = '_self';
    return;
  }
  try {
    const popup = window.open(href, '_blank');
    if (popup) {
      event.preventDefault();
      try {
        popup.opener = null;
      } catch {
        // Some webviews expose a window that rejects opener writes.
      }
      return;
    }
  } catch {
    // window.open threw. Let the real link navigate.
  }
  anchor.target = '_self';
}
