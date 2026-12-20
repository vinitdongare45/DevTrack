import cookieParser from 'cookie-parser'
import express from 'express'
import { errorHandler, notFound } from './middleware/errorMiddleware.js'
import analyticsRoutes from './routes/analyticsRoutes.js'
import authRoutes from './routes/authRoutes.js'
import healthRoutes from './routes/healthRoutes.js'
import issueRoutes from './routes/issueRoutes.js'

const app = express()

app.use(express.json({ limit: '100kb' }))
app.use(cookieParser())
app.use('/api/health', healthRoutes)
app.use('/api/analytics', analyticsRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/issues', issueRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
