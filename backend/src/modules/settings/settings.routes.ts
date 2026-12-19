import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { SettingsController } from './settings.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  createAiConfigBodySchema,
  testAiConfigBodySchema,
  updateAiConfigBodySchema,
  updateSettingsBodySchema,
} from './settings.validation.js'

export const settingsRouter = Router()

settingsRouter.use(requireAuth)

settingsRouter.get('/workspaces/:workspaceId', SettingsController.getWorkspace)
settingsRouter.put(
  '/workspaces/:workspaceId',
  validate({ body: updateSettingsBodySchema }),
  SettingsController.updateWorkspace
)
settingsRouter.get('/ai-models', SettingsController.aiModels)

// Per-user token usage + provider quota (separate endpoints so slow provider calls never block usage)
settingsRouter.get('/ai-usage', SettingsController.aiUsage)
settingsRouter.get('/ai-usage/quota', SettingsController.aiQuota)

// User-managed AI Model & API Key CRUD (BYOK free / paid models)
settingsRouter.get('/ai-configs', SettingsController.listAiConfigs)
settingsRouter.post(
  '/ai-configs',
  validate({ body: createAiConfigBodySchema }),
  SettingsController.createAiConfig
)
settingsRouter.post(
  '/ai-configs/test',
  validate({ body: testAiConfigBodySchema }),
  SettingsController.testAiConfig
)
settingsRouter.patch(
  '/ai-configs/:configId',
  validate({ body: updateAiConfigBodySchema }),
  SettingsController.updateAiConfig
)
settingsRouter.post(
  '/ai-configs/:configId/activate',
  SettingsController.activateAiConfig
)
settingsRouter.delete('/ai-configs/:configId', SettingsController.deleteAiConfig)
