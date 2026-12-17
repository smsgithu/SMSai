import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DISCORD_INVITE_URL, SOLANA_PURPLE, SOLANA_PURPLE_TEXT } from '../../shared/product.js';

function read(path) {
  return readFileSync(new URL(path, import.meta.url), 'utf8');
}

function channel(hex, index) {
  return parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
}

function luminance(hex) {
  const linear = [0, 1, 2].map((index) => {
    const value = channel(hex, index);
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(foreground, background) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

test('purple text clears AA on the night surfaces and brand purple stays on fills', () => {
  assert.equal(SOLANA_PURPLE, '#9945FF');
  assert.equal(SOLANA_PURPLE_TEXT, '#A55CFF');
  assert.ok(contrast(SOLANA_PURPLE, '#0B0B0B') < 4.5);
  assert.ok(contrast(SOLANA_PURPLE_TEXT, '#0B0B0B') >= 4.5);
  assert.ok(contrast(SOLANA_PURPLE_TEXT, '#161616') >= 4.5);

  const css = read('../../src/index.css');
  assert.match(css, /--sms-purple-text:\s*#A55CFF/);
  assert.match(css, /\.text-brand-purple\s*\{[^}]*color:\s*var\(--sms-purple-text\)/);
  assert.match(css, /\.header-compact-btn-accent\s*\{[^}]*color:\s*var\(--sms-purple-text\)/);

  const app = read('../../src/App.jsx');
  assert.match(app, /text-brand-purple/);
  assert.doesNotMatch(app, /text-\[#9945FF\]/);
  const board = read('../../src/components/LeaderboardModal.jsx');
  assert.match(board, /text-xs text-brand-purple/);
  assert.doesNotMatch(board, /text-xs text-\[#9945FF\]/);
});

test('the booking link points at the active 30 minute call', () => {
  const app = read('../../src/App.jsx');
  assert.match(app, /https:\/\/calendly\.com\/seanmsuvie\/30-minute-call-with-sms/);
  assert.doesNotMatch(app, /calendly\.com\/seanmsuvie\/30min/);
  assert.match(app, /Mondays and Thursdays, 7:00 to 8:30 AM Central Time/);
  assert.match(app, /Let's chat/);
});

test('Get Help and About link to the Solana Made Simple Discord', () => {
  assert.equal(DISCORD_INVITE_URL, 'https://discord.gg/jMqsFFmzXu');
  const product = read('../../shared/product.js');
  assert.deepEqual(product.match(/https:\/\/discord\.gg\/[A-Za-z0-9]+/g), [DISCORD_INVITE_URL]);

  const help = read('../../src/components/HelpModal.jsx');
  const about = read('../../src/components/InfoModal.jsx');
  const link = read('../../src/components/DiscordInviteLink.jsx');
  assert.match(help, /DiscordInviteLink/);
  assert.match(about, /Replies come from Solana Made Simple\./);
  assert.match(about, /<DiscordInviteLink \/>/);
  assert.match(link, /Join our Discord/);
  assert.match(link, /href=\{DISCORD_INVITE_URL\}/);
  assert.match(link, /target="_blank"/);
  assert.match(link, /rel="noopener noreferrer"/);
  assert.match(link, /linear-gradient\(135deg, #9945FF 0%, #14F195 100%\)/);
  assert.doesNotMatch(`${help}\n${about}\n${link}`, /—|–/);
});

test('about copy is visitor facing and keeps the known product facts', () => {
  const about = read('../../src/components/InfoModal.jsx');
  assert.match(about, /AI onboarding guide to Solana/);
  assert.match(about, /5 free questions/);
  assert.match(about, /Solana Mobile Seeker dApp Store/);
  assert.match(about, /Solana Made Simple \(SMS\)/);
  assert.match(about, /web browsers/);
  assert.doesNotMatch(about, /re-checked|same starting points|does not claim|physical Seeker|not connected yet|The server counts/);
  assert.doesNotMatch(about, /—|–/);
});

test('chat answers restore list markers without the typography plugin', () => {
  const config = read('../../tailwind.config.js');
  assert.match(config, /plugins:\s*\[\s*\]/);
  const css = read('../../src/index.css');
  assert.match(css, /\.chat-markdown ul\s*\{[^}]*list-style:\s*disc outside/);
  assert.match(css, /\.chat-markdown ol\s*\{[^}]*list-style:\s*decimal outside/);
  const app = read('../../src/App.jsx');
  assert.match(app, /chat-markdown-assistant/);
  assert.match(app, /chat-markdown-user/);
  assert.doesNotMatch(app, /prose-invert|className=\{`prose/);
});

test('small type is at least 12px and social links have a 44px mobile target', () => {
  const sources = [
    '../../src/App.jsx',
    '../../src/components/HelpModal.jsx',
    '../../src/components/LeaderboardModal.jsx',
    '../../src/index.css',
  ].map(read).join('\n');
  assert.doesNotMatch(sources, /text-\[10px\]|text-\[11px\]|font-size:\s*11px|font-size:\s*10px/);
  const css = read('../../src/index.css');
  assert.match(css, /\.social-link\s*\{[^}]*min-height:\s*44px/);
  assert.match(css, /\.social-link\s*\{[^}]*min-width:\s*44px/);
});

test('the wordmark is sized for its slot and named SMSai', () => {
  const app = read('../../src/App.jsx');
  assert.match(app, /alt="SMSai"/);
  assert.doesNotMatch(app, /alt="Solana Made Simple"/);
  assert.match(app, /logo-wordmark-white\.png" alt="SMSai" width="660" height="269"/);
  assert.match(app, /<h1 className="font-display font-bold text-white text-base sm:text-xl leading-none">SMSai<\/h1>/);
  const css = read('../../src/index.css');
  assert.match(css, /\.wordmark\s*\{[^}]*aspect-ratio:\s*660 \/ 269/);
});

test('escape closes the app modals and copy says Copied', () => {
  const app = read('../../src/App.jsx');
  assert.match(app, /event\.key !== 'Escape'/);
  for (const flag of ['showHelp', 'showInfo', 'showLeaderboard', 'profileOpen', 'showWalletPrompt', 'showChatHistory']) {
    assert.match(app, new RegExp(`if \\(${flag}\\)`));
  }
  const copy = read('../../src/components/CopyAnswer.jsx');
  assert.match(copy, /Copied/);
  assert.match(copy, /aria-live="polite"/);
});

test('the public page has factual search and answer-engine metadata', () => {
  const html = read('../../index.html');
  const description = 'SMSai is an AI onboarding guide to Solana from Solana Made Simple. You get 5 free questions in a web browser or on the Solana Mobile Seeker dApp Store.';
  assert.match(html, /<title>SMSai \| Your AI Guide to Solana<\/title>/);
  assert.match(html, new RegExp(`name="description" content="${description.replace(/[.]/g, '\\.')}"`));
  assert.ok(description.length <= 160, description.length);
  assert.match(html, /rel="canonical" href="https:\/\/www\.smsai\.fun\/"/);
  assert.match(html, /property="og:image" content="https:\/\/www\.smsai\.fun\/og\.png"/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /<h1[^>]*>SMSai<\/h1>/);
  assert.match(html, /<noscript>/);

  const json = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const types = json['@graph'].map((node) => node['@type']);
  assert.deepEqual(types, ['WebApplication', 'Organization']);
  const app = json['@graph'][0];
  assert.equal(app.name, 'SMSai');
  assert.equal(app.url, 'https://www.smsai.fun/');
  assert.equal(app.isAccessibleForFree, true);
  assert.equal(app.offers.price, '0');
  assert.equal(app.publisher.name, 'Solana Made Simple');
  assert.equal(json['@graph'][1].url, 'https://solanamadesimple.com');
  assert.ok(json['@graph'][1].sameAs.includes('https://x.com/solmadesimple'));
  assert.equal(JSON.stringify(json).includes('aggregateRating'), false);
  assert.equal(JSON.stringify(json).includes('ratingCount'), false);

  const robots = read('../../public/robots.txt');
  assert.match(robots, /Allow: \//);
  assert.match(robots, /Sitemap: https:\/\/www\.smsai\.fun\/sitemap\.xml/);
  const sitemap = read('../../public/sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/www\.smsai\.fun\/<\/loc>/);
  assert.match(sitemap, /privacy\.html/);
  assert.match(sitemap, /terms\.html/);
  assert.match(sitemap, /copyright\.html/);
  const llms = read('../../public/llms.txt');
  assert.match(llms, /^# SMSai/);
  assert.match(llms, /5 free questions/);
  assert.match(llms, /Solana Mobile Seeker dApp Store/);
  assert.doesNotMatch(`${html}\n${robots}\n${sitemap}\n${llms}`, /—|–/);
});
