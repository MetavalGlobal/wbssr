import { app } from './app.js'
import { PORT, HOST } from './config/env.js'
import { initDatabase } from './lib/db.js'

try {
  await initDatabase()
} catch (err) {
  console.error('[db] Error initializing database at startup:', err)
}

const server = app.listen(PORT, HOST, () => {
  const displayHost = HOST === '0.0.0.0' ? 'localhost' : HOST
  console.log(`W&B Instruments (SSR) on http://${displayHost}:${PORT}`)
})

function gracefulShutdown(signal) {
  console.log(`Received ${signal}. Closing HTTP server gracefully...`)
  server.close(() => {
    console.log('Server shut down cleanly.')
    process.exit(0)
  })
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
process.on('SIGINT', () => gracefulShutdown('SIGINT'))

export { app, server }
