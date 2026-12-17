import { readPriceResponse } from './lib/prices.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const result = await readPriceResponse();
  if (result.status !== 200) console.error('Prices API error:', result.body.error);
  res.setHeader('Cache-Control', result.cacheControl);
  return res.status(result.status).json(result.body);
}
