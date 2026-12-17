// Public CoinGecko prices for the header ticker. No API key.
// ORE id "ore" is the Solana mint oreoU2P8bN6jkk3jbaiVxYnG1dCXcYxwhwyK9jSybcp.
// A quote older than 15 minutes is dropped. A failed fetch does not invent prices.

export const COINGECKO_SIMPLE_PRICE_URL = 'https://api.coingecko.com/api/v3/simple/price?ids=solana,bitcoin,ore&vs_currencies=usd&include_24hr_change=true&include_last_updated_at=true';

export const PRICE_MAX_AGE_SEC = 15 * 60;
export const PRICE_CACHE_MS = 60 * 1000;

const sharedCache = { at: 0, value: null };

export function quoteFromCoin(coin, nowMs = Date.now()) {
  if (!coin || typeof coin !== 'object') return null;
  const price = coin.usd;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return null;
  if (typeof coin.last_updated_at === 'number' && Number.isFinite(coin.last_updated_at)) {
    const ageSec = nowMs / 1000 - coin.last_updated_at;
    if (ageSec > PRICE_MAX_AGE_SEC) return null;
  }
  const change = coin.usd_24h_change;
  const changeOk = typeof change === 'number' && Number.isFinite(change);
  return { price, change: changeOk ? change : null };
}

export function parseCoinGeckoPrices(data, nowMs = Date.now()) {
  const source = data && typeof data === 'object' ? data : {};
  return {
    sol: quoteFromCoin(source.solana, nowMs),
    btc: quoteFromCoin(source.bitcoin, nowMs),
    ore: quoteFromCoin(source.ore, nowMs),
  };
}

export async function loadPrices(fetchImpl = fetch, now = () => Date.now(), cache = sharedCache) {
  const time = now();
  if (cache.value && time - cache.at < PRICE_CACHE_MS) return cache.value;

  const response = await fetchImpl(COINGECKO_SIMPLE_PRICE_URL, {
    headers: { accept: 'application/json' },
  });
  if (!response.ok) {
    const error = new Error('price request failed');
    error.status = response.status;
    throw error;
  }

  const prices = parseCoinGeckoPrices(await response.json(), time);
  if (!prices.sol && !prices.btc && !prices.ore) {
    throw new Error('price payload was empty');
  }

  cache.at = time;
  cache.value = prices;
  return prices;
}

export async function readPriceResponse(fetchImpl = fetch, now = () => Date.now(), cache = sharedCache) {
  try {
    const prices = await loadPrices(fetchImpl, now, cache);
    return {
      status: 200,
      cacheControl: 'public, max-age=30, s-maxage=60, must-revalidate',
      body: prices,
    };
  } catch {
    return {
      status: 503,
      cacheControl: 'no-store',
      body: { error: 'Prices unavailable' },
    };
  }
}
