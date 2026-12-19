import 'dotenv/config'
import app from './app.js'
import connectDB from './config/db.js'
import { getAuthConfig } from './config/auth.js'

const startServer = async () => {
  // Validate JWT configuration before starting the server
  getAuthConfig()

  await connectDB()

  const port = process.env.PORT || 5000

  app.listen(port, () => {
    console.log(`Server listening on port ${port}`)
  })
}

startServer().catch((error) => {
  console.error('Server startup failed:', error.name)
  process.exitCode = 1
})