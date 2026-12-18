import { createApp } from './app.js'
import { env } from './config/environment.js'
import { pool } from './config/database.js'
import { cache } from './config/redis.js'

const app = createApp()

const server = app.listen(env.port, () => {
  console.log(
    `[Server] Intelli Docs Modular Monolith running at http://localhost:${env.port}`
  )
  console.log(
    `[Server] Cache mode: ${cache.mode()} | Health: http://localhost:${env.port}/api/health/services`
  )
})

async function shutdown(signal: string) {
  console.log(`[Server] Received ${signal}. Closing HTTP server, DB pool, and cache...`)
  server.close(async () => {
    await Promise.all([pool.end(), cache.close()])
    process.exit(0)
  })
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
