import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  CARD_CHAR_LIMIT,
  SHARE_HINT,
  SHARE_INTENT_BASE,
  SHARE_TEXT,
  cardAnswerText,
  ellipsizeLines,
  filesCanBeShared,
  isMobileShareDevice,
  openShareIntent,
  plainAnswerSnippet,
  shareAnswerCard,
  shareIntentUrl,
  wrapText,
} from './shareOnX.js';

test('the post text is the short credit line and nothing else', () => {
  assert.equal(SHARE_TEXT, 'Just learned this on smsai.fun @solmadesimple\nsolanamadesimple.com');
  assert.equal(SHARE_TEXT.includes('#'), false);
  assert.equal(SHARE_TEXT.includes('@smsonx'), false);
  assert.equal(SHARE_TEXT.includes('\u2014'), false);
  assert.equal(SHARE_TEXT.includes('\u2013'), false);
  assert.equal(SHARE_HINT, 'Image saved, attach it in X');
  assert.equal(SHARE_HINT.includes('\u2014'), false);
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
  assert.match(href, /%0A/);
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

test('mobile file share sends the png and the credit text', async () => {
  const file = { name: 'smsai-answer.png', type: 'image/png' };
  let shared = null;
  const result = await shareAnswerCard({
    file,
    mobile: true,
    canShareFiles: true,
    share: async (data) => { shared = data; },
    download: () => { throw new Error('should not download'); },
    openIntent: () => { throw new Error('should not open X'); },
  });
  assert.equal(result, 'shared');
  assert.equal(shared.text, SHARE_TEXT);
  assert.deepEqual(shared.files, [file]);
});

test('cancelling the share sheet does not download the image', async () => {
  let downloaded = false;
  const error = new Error('dismissed');
  error.name = 'AbortError';
  const result = await shareAnswerCard({
    file: { name: 'smsai-answer.png' },
    mobile: true,
    canShareFiles: true,
    share: async () => { throw error; },
    download: () => { downloaded = true; },
    openIntent: () => { downloaded = true; },
  });
  assert.equal(result, 'cancelled');
  assert.equal(downloaded, false);
});

test('desktop and blocked webviews save the image and open the intent', async () => {
  const file = { name: 'smsai-answer.png' };
  const calls = [];
  const result = await shareAnswerCard({
    file,
    mobile: false,
    canShareFiles: true,
    share: async () => { throw new Error('desktop should not share files'); },
    download: (value) => calls.push(['download', value]),
    copyImage: async () => { throw new Error('clipboard blocked'); },
    openIntent: () => calls.push(['intent']),
  });
  assert.equal(result, 'saved');
  assert.deepEqual(calls, [['download', file], ['intent']]);

  calls.length = 0;
  const blocked = new Error('not allowed');
  blocked.name = 'NotAllowedError';
  const seeker = await shareAnswerCard({
    file,
    mobile: true,
    canShareFiles: true,
    share: async () => { throw blocked; },
    download: (value) => calls.push(['download', value]),
    copyImage: async (value) => calls.push(['copy', value]),
    openIntent: () => calls.push(['intent']),
  });
  assert.equal(seeker, 'saved');
  assert.deepEqual(calls, [['download', file], ['copy', file], ['intent']]);
});

test('Seeker and coarse pointers count as mobile share devices', () => {
  assert.equal(isMobileShareDevice({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Seeker) AppleWebKit/537.36' }), true);
  assert.equal(isMobileShareDevice({ coarsePointer: true, userAgent: 'desktop' }), true);
  assert.equal(isMobileShareDevice({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' }), false);
  assert.equal(filesCanBeShared(() => true, { name: 'a.png' }), true);
  assert.equal(filesCanBeShared(() => { throw new Error('no files'); }, { name: 'a.png' }), false);
  assert.equal(filesCanBeShared(undefined, { name: 'a.png' }), false);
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
  assert.match(component, /SHARE_HINT/);
  assert.equal(/\bXP\b/.test(component), false);
  assert.equal(/leaderboard/i.test(component), false);
  assert.equal(/hashtag/i.test(component), false);
  assert.equal(card.includes('@smsonx'), false);
});
