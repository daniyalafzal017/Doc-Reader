import express from 'express'
import compression from 'compression'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/environment.js'
import { attachUser } from './middlewares/auth.middleware.js'
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js'
import { opaqueIdMiddleware } from './middlewares/opaqueId.middleware.js'
import {
  aiRateLimiter,
  apiRateLimiter,
  authRateLimiter,
} from './middlewares/rateLimit.middleware.js'
import { responseTimeMiddleware } from './utils/response.js'
import { healthRouter } from './modules/health/health.routes.js'
import { authRouter, adminAuthRouter } from './modules/auth/auth.routes.js'
import { usersRouter } from './modules/users/user.routes.js'
import { workspacesRouter } from './modules/workspaces/workspace.routes.js'
import { foldersRouter } from './modules/folders/folder.routes.js'
import { filesRouter } from './modules/files/file.routes.js'
import { storageRouter } from './modules/storage/storage.routes.js'
import { aiRouter } from './modules/ai/ai.routes.js'
import { agentRouter } from './modules/agent/agent.routes.js'
import { meetingsRouter } from './modules/meetings/meeting.routes.js'
import { trashRouter } from './modules/trash/trash.routes.js'
import { settingsRouter } from './modules/settings/settings.routes.js'
import { adminRouter } from './modules/admin/admin.routes.js'
import { notificationsRouter } from './modules/notifications/notification.routes.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')

  if (env.isProduction || env.isStaging) {
    app.set('trust proxy', 1)
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'no-referrer' },
    })
  )
  app.use(
    compression({
      filter: (req, res) => {
        if (
          req.headers.accept?.includes('text/event-stream') ||
          req.path.includes('/notifications/stream') ||
          req.path.includes('/rag/stream') ||
          req.path.endsWith('/stream')
        ) {
          return false
        }
        return compression.filter(req, res)
      },
    })
  )
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true)
        const normalized = origin.replace(/\/+$/, '')
        if (env.corsOrigins.includes(normalized)) {
          return callback(null, true)
        }
        return callback(new Error(`CORS origin not allowed: ${origin}`))
      },
      credentials: true,
    })
  )
  morgan.token('safe-url', (req) => {
    const raw = (req as express.Request).originalUrl || req.url || ''
    return raw.replace(/([?&]token=)[^&]+/gi, '$1[REDACTED]')
  })
  app.use(responseTimeMiddleware)
  app.use(
    morgan(
      env.isProduction
        ? ':remote-addr - :method :safe-url HTTP/:http-version :status :res[content-length] - :response-time ms'
        : ':method :safe-url :status :response-time ms - :res[content-length]'
    )
  )
  app.use(express.json({ limit: '15mb' }))
  app.use(express.urlencoded({ extended: true }))
  app.use(attachUser)
  app.use('/api', apiRateLimiter)
  app.use(opaqueIdMiddleware)

  app.get('/', (_req, res) => {
    res.json({
      name: 'Intelli Docs API',
      environment: env.appEnv,
      architecture: 'Modular Monolith (Node.js + Express + Neon)',
      health: '/api/health',
      servicesHealth: '/api/health/services',
    })
  })

  app.use('/api/health', healthRouter)
  app.use('/api/auth', authRateLimiter, authRouter)
  app.use('/api/admin/auth', authRateLimiter, adminAuthRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api/users', usersRouter)
  app.use('/api/workspaces', workspacesRouter)
  app.use('/api', foldersRouter)
  app.use('/api/documents', filesRouter)
  app.use('/api/files', filesRouter)
  app.use('/api/storage', storageRouter)
  app.use('/api/ai', aiRateLimiter, aiRouter)
  app.use('/api/agent', aiRateLimiter, agentRouter)
  app.use('/api/meetings', meetingsRouter)
  app.use('/api/trash', trashRouter)
  app.use('/api/settings', settingsRouter)
  app.use('/api/notifications', notificationsRouter)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
