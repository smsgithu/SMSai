import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PRICE_CACHE_MS,
  loadPrices,
  parseCoinGeckoPrices,
  quoteFromCoin,
  readPriceResponse,
} from './prices.js';

const NOW = 1_797_509_100_000;

function coin(price, change, updatedAt = NOW) {
  return { usd: price, usd_24h_change: change, last_updated_at: Math.floor(updatedAt / 1000) };
}

test('price parser keeps real quotes and drops empty or stale ones', () => {
  const parsed = parseCoinGeckoPrices({
    solana: coin(57.03, 3.19),
    bitcoin: coin(45686, -1.25),
    ore: coin(80.63, 7.32),
  }, NOW);
  assert.deepEqual(parsed.sol, { price: 57.03, change: 3.19 });
  assert.deepEqual(parsed.btc, { price: 45686, change: -1.25 });
  assert.deepEqual(parsed.ore, { price: 80.63, change: 7.32 });

  assert.equal(quoteFromCoin({ usd: 0, usd_24h_change: 1 }, NOW), null);
  assert.deepEqual(quoteFromCoin({ usd: 10 }, NOW), { price: 10, change: null });
  assert.equal(quoteFromCoin(coin(80, 1, NOW - 16 * 60 * 1000), NOW), null);
  assert.deepEqual(parseCoinGeckoPrices({}, NOW), { sol: null, btc: null, ore: null });
  assert.deepEqual(parseCoinGeckoPrices(null, NOW), { sol: null, btc: null, ore: null });
});

test('price loader caches a real response and does not invent a fallback', async () => {
  const cache = { at: 0, value: null };
  let calls = 0;
  const okFetch = async (url) => {
    calls += 1;
    assert.match(url, /api\.coingecko\.com\/api\/v3\/simple\/price/);
    assert.match(url, /ids=solana,bitcoin,ore/);
    return {
      ok: true,
      json: async () => ({
        solana: coin(57.03, 3.19),
        bitcoin: coin(45686, 3.89),
        ore: coin(80.63, 7.32),
      }),
    };
  };

  const first = await loadPrices(okFetch, () => NOW, cache);
  const second = await loadPrices(okFetch, () => NOW + 10_000, cache);
  assert.equal(calls, 1);
  assert.equal(second, first);

  await loadPrices(okFetch, () => NOW + PRICE_CACHE_MS, cache);
  assert.equal(calls, 2);

  const failed = await readPriceResponse(async () => ({
    ok: false,
    status: 429,
    json: async () => ({ bitcoin: { usd: 1, usd_24h_change: 0 } }),
  }), () => NOW + PRICE_CACHE_MS * 3, { at: 0, value: null });
  assert.equal(failed.status, 503);
  assert.equal(failed.cacheControl, 'no-store');
  assert.deepEqual(failed.body, { error: 'Prices unavailable' });
  assert.equal(Object.hasOwn(failed.body, 'sol'), false);
});

test('the ticker reads /api/prices and has no baked-in prices', () => {
  const app = readFileSync(new URL('../../src/App.jsx', import.meta.url), 'utf8');
  const route = readFileSync(new URL('../prices.js', import.meta.url), 'utf8');
  assert.match(app, /\/api\/prices/);
  assert.match(app, />n\/a</);
  assert.doesNotMatch(app, /coingecko\.com/);
  assert.doesNotMatch(app, /\$57\.03|\$45\.7|\$80\./);
  assert.match(route, /readPriceResponse/);
  assert.match(route, /Cache-Control/);
  assert.doesNotMatch(route, /api[_-]?key|x-cg-/i);
});
