import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CARD_CHAR_LIMIT,
  OPEN_X_HINT,
  SHARE_INTENT_BASE,
  SHARE_TEXT,
  canCopyImage,
  cardAnswerText,
  ellipsizeLines,
  filesCanBeShared,
  imageClipboardItem,
  openShareIntent,
  plainAnswerSnippet,
  shareFilesPayload,
  shareIntentUrl,
  wrapText,
} from './shareOnX.js';

test('the post text is the short credit line and nothing else', () => {
  assert.equal(SHARE_TEXT, 'Just learned this on smsai.fun @solmadesimple');
  assert.equal(SHARE_TEXT.includes('solanamadesimple.com'), false);
  assert.equal(SHARE_TEXT.includes('\n'), false);
  assert.equal(SHARE_TEXT.includes('#'), false);
  assert.equal(SHARE_TEXT.includes('@smsonx'), false);
  assert.equal(SHARE_TEXT.includes('\u2014'), false);
  assert.equal(SHARE_TEXT.includes('\u2013'), false);
  assert.equal(OPEN_X_HINT, 'Paste the copied image into the post.');
  assert.equal(OPEN_X_HINT.includes('\u2014'), false);
});

test('intent URL round-trips that exact text and adds no hashtag', () => {
  const href = shareIntentUrl();
  const url = new URL(href);
  assert.equal(`${url.origin}${url.pathname}`, SHARE_INTENT_BASE);
  assert.equal(url.searchParams.get('text'), SHARE_TEXT);
  assert.equal(url.searchParams.get('url'), null);
  assert.equal(url.searchParams.get('hashtags'), null);
  assert.match(href, /^https:\/\/x\.com\/intent\/post\?text=/);
  assert.equal(href.includes('+'), false);
  assert.equal(href.includes('%0A'), false);
  assert.equal(href.includes('solanamadesimple.com'), false);
  const decoded = decodeURIComponent(href.slice(href.indexOf('?text=') + 6));
  assert.equal(decoded, SHARE_TEXT);
  assert.equal(shareIntentUrl('ignored answer'), href);
});

test('markdown is stripped and a long answer is trimmed with an ellipsis', () => {
  const plain = plainAnswerSnippet('A **wallet** holds keys, not coins.\n\nNever share a `seed phrase`.');
  assert.equal(plain, 'A wallet holds keys, not coins. Never share a seed phrase.');
  assert.equal(cardAnswerText('A wallet holds keys, not coins.'), 'A wallet holds keys, not coins.');
  assert.equal(plainAnswerSnippet('Fees are low \u2014 really low.'), 'Fees are low, really low.');

  const long = `Wallets on Solana keep keys. ${'Rewards stay on the network. '.repeat(40)}`;
  const card = cardAnswerText(long);
  assert.ok(card.endsWith('...'));
  assert.ok(card.length < long.length);
  assert.ok(card.length <= CARD_CHAR_LIMIT + 3);
  assert.equal(card.includes('\u2014'), false);
});

test('wrapped lines gain an ellipsis only when they overflow the card', () => {
  const measure = (value) => value.length * 10;
  const lines = wrapText('alpha beta gamma delta epsilon', 110, measure);
  assert.deepEqual(lines, ['alpha beta', 'gamma delta', 'epsilon']);
  assert.deepEqual(ellipsizeLines(lines, 4, 200, measure), lines);
  const trimmed = ellipsizeLines(lines, 2, 200, measure);
  assert.equal(trimmed.length, 2);
  assert.ok(trimmed[1].endsWith('...'));
});

test('clipboard copy passes a Promise so the gesture stays intact', async () => {
  const blob = new Blob(['png'], { type: 'image/png' });
  class FakeItem {
    constructor(items) { this.items = items; }
  }
  const item = imageClipboardItem(blob, FakeItem);
  assert.ok(item.items['image/png'] instanceof Promise);
  assert.equal(await item.items['image/png'], blob);
});

test('copy and file share buttons follow what the browser supports', () => {
  class Item {}
  Item.supports = (type) => type === 'image/png';
  assert.equal(canCopyImage({ ClipboardItem: Item, clipboard: { write() {} } }), true);
  Item.supports = () => false;
  assert.equal(canCopyImage({ ClipboardItem: Item, clipboard: { write() {} } }), false);
  assert.equal(canCopyImage({ ClipboardItem: undefined, clipboard: { write() {} } }), false);

  const file = { name: 'smsai-answer.png', type: 'image/png' };
  assert.equal(filesCanBeShared(() => true, file), true);
  assert.equal(filesCanBeShared(() => { throw new Error('no files'); }, file), false);
  assert.equal(filesCanBeShared(undefined, file), false);
  assert.deepEqual(shareFilesPayload(file), { files: [file], text: SHARE_TEXT });
});

test('a blocked popup follows the intent link in place', () => {
  const assigned = [];
  const previous = globalThis.window;
  globalThis.window = {
    open() { return null; },
    location: { assign(url) { assigned.push(url); } },
  };
  try {
    assert.equal(openShareIntent('https://x.com/intent/post?text=hi'), 'link');
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
  assert.deepEqual(assigned, ['https://x.com/intent/post?text=hi']);
});

test('a successful popup does not navigate the page', () => {
  const popup = { opener: { name: 'page' } };
  let opened = null;
  const assigned = [];
  const previous = globalThis.window;
  globalThis.window = {
    open(href, target) {
      opened = { href, target };
      return popup;
    },
    location: { assign(url) { assigned.push(url); } },
  };
  try {
    assert.equal(openShareIntent('https://x.com/intent/post?text=hi'), 'popup');
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
  assert.equal(popup.opener, null);
  assert.deepEqual(opened, { href: 'https://x.com/intent/post?text=hi', target: '_blank' });
  assert.deepEqual(assigned, []);
});

test('share copy has no em dash and does not mention rewards', () => {
  const component = readFileSync(new URL('../src/components/ShareOnX.jsx', import.meta.url), 'utf8');
  const card = readFileSync(new URL('../src/lib/shareCard.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  for (const source of [component, card, css]) {
    assert.equal(source.includes('\u2014'), false);
    assert.equal(source.includes('\u2013'), false);
  }
  assert.match(component, /Share on X/);
  assert.match(component, /Copy image/);
  assert.match(component, /Save image/);
  assert.match(component, /Open X/);
  assert.match(component, /imageClipboardItem/);
  assert.match(component, /OPEN_X_HINT/);
  assert.equal(component.includes('solanamadesimple.com'), false);
  assert.match(card, /solanamadesimple.com/);
  assert.equal(/\bXP\b/.test(component), false);
  assert.equal(/leaderboard/i.test(component), false);
  assert.equal(/hashtag/i.test(component), false);
  assert.equal(card.includes('@smsonx'), false);
  assert.match(css, /min-height:\s*44px/);
});
