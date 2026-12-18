import { Router } from 'express'
import { StorageController } from './storage.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { upgradePlanBodySchema } from './storage.validation.js'

export const storageRouter = Router()

storageRouter.get('/overview', StorageController.overview)
storageRouter.get('/workspaces/:workspaceId', StorageController.byWorkspace)
storageRouter.post(
  '/upgrade-plan',
  validate({ body: upgradePlanBodySchema }),
  StorageController.upgradePlan
)
