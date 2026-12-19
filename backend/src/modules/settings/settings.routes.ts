import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { SettingsController } from './settings.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { updateSettingsBodySchema } from './settings.validation.js'

export const settingsRouter = Router()

settingsRouter.use(requireAuth)
settingsRouter.get('/workspaces/:workspaceId', SettingsController.getWorkspace)
settingsRouter.put(
  '/workspaces/:workspaceId',
  validate({ body: updateSettingsBodySchema }),
  SettingsController.updateWorkspace
)
settingsRouter.get('/ai-models', SettingsController.aiModels)
