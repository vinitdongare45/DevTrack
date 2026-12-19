import cookieParser from 'cookie-parser'
import express from 'express'
import { errorHandler, notFound } from './middleware/errorMiddleware.js'
import healthRoutes from './routes/healthRoutes.js'

const app = express()

app.use(express.json())
app.use(cookieParser())
app.use('/api/health', healthRoutes)
app.use(notFound)
app.use(errorHandler)

export default app
