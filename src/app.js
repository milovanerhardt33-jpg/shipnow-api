import express from 'express'
import routes from './routes/index.js'
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js'

const app = express()

app.use(express.json())

app.get('/health', (_req, res) => res.json({ status: 'success', message: 'ShipNow API funcionando' }))
app.use('/api', routes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
