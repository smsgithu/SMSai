import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import twitterText from 'twitter-text';
import { WELCOME_MESSAGE } from './product.js';
import {
  SHARE_ELLIPSIS,
  SHARE_FOOTER,
  SHARE_INTENT_BASE,
  SHARE_LIMIT,
  buildSharePost,
  openShareLink,
  plainAnswerSnippet,
  shareIntentUrl,
  xWeightedLength,
} from './shareOnX.js';

const footerUrls = ['smsai.fun', 'solanamadesimple.com'];

function postBody(post) {
  assert.ok(post.endsWith(SHARE_FOOTER));
  return post.slice(0, -SHARE_FOOTER.length);
}

test('footer matches the share template and X counts both domains as 23', () => {
  assert.equal(
    SHARE_FOOTER,
    '\n\nLearned this from SMSai, the AI guide to Solana by @solmadesimple and @smsonx. Try it free: smsai.fun\nsolanamadesimple.com',
  );
  assert.equal(SHARE_FOOTER.includes('#'), false);
  assert.equal(SHARE_FOOTER.includes('\u2014'), false);
  const extracted = twitterText.extractUrls(SHARE_FOOTER);
  assert.deepEqual(extracted, footerUrls);
  const expanded = SHARE_FOOTER.length
    + footerUrls.reduce((extra, domain) => extra + (23 - domain.length), 0);
  assert.equal(xWeightedLength(SHARE_FOOTER), expanded);
  assert.equal(xWeightedLength('smsai.fun'), 23);
  assert.equal(xWeightedLength('solanamadesimple.com'), 23);
});

test('markdown is stripped and whitespace collapses before the snippet is measured', () => {
  const plain = plainAnswerSnippet([
    '## Wallets',
    '',
    'A **wallet** holds keys, not coins.',
    '',
    '- Never share a `seed phrase`',
    '- Read [Jupiter](https://jup.ag/swap)',
    '',
    '> Stay safe.',
  ].join('\n'));
  assert.equal(
    plain,
    'Wallets A wallet holds keys, not coins. Never share a seed phrase Read Jupiter Stay safe.',
  );
  assert.equal(plain.includes('**'), false);
  assert.equal(plain.includes('#'), false);
});

test('a short answer keeps the full snippet and adds no ellipsis', () => {
  const answer = 'A wallet holds keys, not coins.';
  const post = buildSharePost(answer);
  assert.equal(post, `${answer}${SHARE_FOOTER}`);
  assert.equal(post.includes(SHARE_ELLIPSIS), false);
  assert.ok(xWeightedLength(post) <= SHARE_LIMIT);
});

test('a long answer is cut with an ellipsis and still fits X counting', () => {
  const sentence = 'Validators on Solana vote on blocks and earn rewards for staying online. ';
  const answer = sentence.repeat(12);
  const plain = plainAnswerSnippet(answer);
  const post = buildSharePost(answer);
  const body = postBody(post);
  assert.ok(body.endsWith(SHARE_ELLIPSIS));
  const snippet = body.slice(0, -SHARE_ELLIPSIS.length);
  assert.equal(snippet.endsWith(' '), false);
  assert.ok(plain.startsWith(snippet));
  assert.notEqual(snippet, plain);
  assert.ok(xWeightedLength(post) <= SHARE_LIMIT);
  assert.equal(post.includes('#'), false);
  assert.equal(post.includes('\u2014'), false);
});

test('the intact post is used when it is exactly at the limit', () => {
  const room = SHARE_LIMIT - xWeightedLength(SHARE_FOOTER);
  const answer = 'A'.repeat(room);
  const post = buildSharePost(answer);
  assert.equal(post, `${answer}${SHARE_FOOTER}`);
  assert.equal(xWeightedLength(post), SHARE_LIMIT);
});

test('one character over the limit adds an ellipsis and stays within 280', () => {
  const room = SHARE_LIMIT - xWeightedLength(SHARE_FOOTER);
  const answer = 'B'.repeat(room + 1);
  const post = buildSharePost(answer);
  const body = postBody(post);
  assert.ok(body.endsWith(SHARE_ELLIPSIS));
  assert.ok(xWeightedLength(post) <= SHARE_LIMIT);
  assert.ok(body.length < answer.length + SHARE_ELLIPSIS.length);
});

test('a long link counts as 23, so the snippet can keep the whole link', () => {
  const link = `https://example.com/${'a'.repeat(180)}`;
  const answer = `Start here ${link} then read the guide.`;
  const post = buildSharePost(answer);
  assert.ok(post.includes(link));
  assert.equal(post.endsWith(SHARE_FOOTER), true);
  assert.ok(xWeightedLength(post) <= SHARE_LIMIT);
  assert.equal(xWeightedLength(link), 23);
  assert.ok(link.length > 23);
});

test('intent URL round-trips the post and does not add a hashtag or a separate url param', () => {
  const answer = 'Staking locks SOL with a validator. You can unstake later.';
  const post = buildSharePost(answer);
  const href = shareIntentUrl(answer);
  const url = new URL(href);
  assert.equal(`${url.origin}${url.pathname}`, SHARE_INTENT_BASE);
  assert.equal(url.searchParams.get('text'), post);
  assert.equal(url.searchParams.get('url'), null);
  assert.equal(url.searchParams.get('hashtags'), null);
  assert.match(href, /^https:\/\/x\.com\/intent\/post\?text=/);
  assert.equal(href.includes('+'), false);
  assert.match(href, /%0A/);
  assert.match(href, /%20/);
  const decoded = decodeURIComponent(href.slice(href.indexOf('?text=') + 6));
  assert.equal(decoded, post);
});

test('the welcome answer fits the limit', () => {
  const post = buildSharePost(WELCOME_MESSAGE);
  assert.ok(post.endsWith(SHARE_FOOTER));
  assert.ok(xWeightedLength(post) <= SHARE_LIMIT);
  assert.equal(plainAnswerSnippet(WELCOME_MESSAGE).includes('**'), false);
});

test('a blocked popup leaves the anchor as a normal link', () => {
  const anchor = { href: 'https://x.com/intent/post?text=hi', target: '_blank' };
  let prevented = false;
  const event = {
    currentTarget: anchor,
    preventDefault() { prevented = true; },
  };
  const previous = globalThis.window;
  globalThis.window = { open() { return null; } };
  try {
    openShareLink(event);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
  assert.equal(prevented, false);
  assert.equal(anchor.target, '_self');
});

test('a thrown window.open still falls back to the link', () => {
  const anchor = { href: 'https://x.com/intent/post?text=hi', target: '_blank' };
  let prevented = false;
  const event = {
    currentTarget: anchor,
    preventDefault() { prevented = true; },
  };
  const previous = globalThis.window;
  globalThis.window = {
    open() { throw new Error('webview blocked'); },
  };
  try {
    openShareLink(event);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
  assert.equal(prevented, false);
  assert.equal(anchor.target, '_self');
});

test('a successful popup opens a new tab and does not follow the link twice', () => {
  const anchor = { href: 'https://x.com/intent/post?text=hi', target: '_blank' };
  const popup = { opener: { name: 'page' } };
  let prevented = false;
  let opened = null;
  const event = {
    currentTarget: anchor,
    preventDefault() { prevented = true; },
  };
  const previous = globalThis.window;
  globalThis.window = {
    open(href, target) {
      opened = { href, target };
      return popup;
    },
  };
  try {
    openShareLink(event);
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
  assert.equal(prevented, true);
  assert.equal(anchor.target, '_blank');
  assert.equal(popup.opener, null);
  assert.deepEqual(opened, { href: anchor.href, target: '_blank' });
});

test('the button copy has no em dash and does not mention rewards', () => {
  const source = readFileSync(new URL('../src/components/ShareOnX.jsx', import.meta.url), 'utf8');
  assert.match(source, /Share on X/);
  assert.equal(source.includes('\u2014'), false);
  assert.equal(source.includes('\u2013'), false);
  assert.equal(/\bXP\b/.test(source), false);
  assert.equal(/leaderboard/i.test(source), false);
  assert.equal(/hashtag/i.test(source), false);
});
