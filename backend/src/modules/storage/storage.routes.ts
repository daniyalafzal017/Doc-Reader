import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { StorageController } from './storage.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { upgradePlanBodySchema } from './storage.validation.js'

export const storageRouter = Router()

storageRouter.use(requireAuth)
storageRouter.get('/overview', StorageController.overview)
storageRouter.get('/workspaces/:workspaceId', StorageController.byWorkspace)
storageRouter.post(
  '/upgrade-plan',
  validate({ body: upgradePlanBodySchema }),
  StorageController.upgradePlan
)
