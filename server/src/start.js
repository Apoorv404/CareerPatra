import { resolve } from 'node:path'
import express from 'express'
import { createApi } from './api.js'

const app = express()
app.disable('x-powered-by')
app.use('/api', createApi())
app.use(express.static(resolve(import.meta.dirname, '../../client/dist')))

const port = Number(process.env.PORT || 3000)
const host = process.env.HOST || '127.0.0.1'
app.listen(port, host, () => console.log('CareerPatra listening on http://' + host + ':' + port))
