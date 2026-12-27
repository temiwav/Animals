// Persistent PawMart API server — bootstrap.
import { createApp } from './app.js'
import { validateEnv, PORT } from './config.js'
import { startJobs } from './jobs/index.js'

const { ok, missing } = validateEnv()
if (!ok) {
  console.error(`Missing required env vars: ${missing.join(', ')}`)
  process.exit(1)
}

const app = createApp()
const server = app.listen(PORT, () => {
  console.log(`pawmart-api listening on :${PORT}`)
})
const stopJobs = startJobs()

function shutdown(signal) {
  console.log(`${signal} — shutting down`)
  stopJobs()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 10_000).unref() // hard exit if connections hang
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
