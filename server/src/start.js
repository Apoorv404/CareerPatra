import { resolve } from 'node:path'
import express from 'express'
import { createApi } from './api.js'
import { postgresPool, postgresStore } from './postgres.js'

const production = process.env.NODE_ENV === 'production'
const backend = (process.env.INKMYCV_DB ?? process.env.CAREERPATRA_DB) || (production ? 'postgres' : 'sqlite')
if (!['sqlite', 'postgres'].includes(backend)) throw new Error('Unknown INKMYCV_DB')
if (backend === 'sqlite' && (production || process.env.RENDER)) {
  throw new Error('SQLite is for local testing only. Configure PostgreSQL for deployment.')
}
const pool = backend === 'postgres' ? postgresPool() : null
const db = pool ? postgresStore(pool) : undefined
if (db && !await db.stats()) throw new Error('Missing InkMyCV statistics row')
const app = express()
app.disable('x-powered-by')
app.get('/healthz', (req, res) => res.sendStatus(200))
app.use('/api', createApi(undefined, undefined, db))
app.use(express.static(resolve(import.meta.dirname, '../../client/dist')))

const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
const server = app.listen(port, host, () => console.log('InkMyCV listening on http://' + host + ':' + port, backend))
process.once('SIGTERM', () => {
  server.close(async () => {
    await pool?.end()
  })
})
