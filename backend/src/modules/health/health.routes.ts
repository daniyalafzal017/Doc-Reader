import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { HealthController } from './health.controller.js'

export const healthRouter = Router()

healthRouter.get('/', HealthController.liveness)
healthRouter.get('/services', requireAuth, HealthController.services)
