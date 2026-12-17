import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readPriceResponse } from './api/lib/prices.js'

function pricesDevApi() {
  return {
    name: 'prices-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url?.split('?')[0]
        if (path !== '/api/prices') return next()
        if (req.method === 'OPTIONS') {
          res.statusCode = 200
          res.setHeader('Access-Control-Allow-Origin', '*')
          res.end()
          return
        }
        if (req.method !== 'GET') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: 'Method not allowed' }))
          return
        }
        const result = await readPriceResponse()
        if (result.status !== 200) console.error('Prices API error:', result.body.error)
        res.statusCode = result.status
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', result.cacheControl)
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.end(JSON.stringify(result.body))
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), pricesDevApi()],
})
