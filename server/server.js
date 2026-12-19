import 'dotenv/config'
import app from './app.js'
import connectDB from './config/db.js'

const startServer = async () => {
  await connectDB()

  const port = process.env.PORT || 5000
  app.listen(port, () => {
    console.log(`Server listening on port ${port}`)
  })
}

startServer().catch((error) => {
  console.error('Server startup failed:', error)
  process.exitCode = 1
})
