import type { Request, Response } from 'express'
import { SettingsService } from './settings.service.js'
import { AiConfigService } from './aiConfig.service.js'
import { AiUsageService } from './aiUsage.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import type {
  CreateAiConfigInput,
  TestAiConfigInput,
  UpdateAiConfigInput,
  UpdateWorkspaceSettingsInput,
} from './settings.types.js'

export const SettingsController = {
  getWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    res.json(await SettingsService.getWorkspaceSettings(workspaceId, req.user?.id))
  }),

  updateWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    res.json(
      await SettingsService.updateWorkspaceSettings(
        workspaceId,
        req.body as UpdateWorkspaceSettingsInput,
        req.user?.id
      )
    )
  }),

  aiModels: asyncHandler(async (req: Request, res: Response) => {
    res.json(await SettingsService.getAiModels(req.user?.id))
  }),

  listAiConfigs: asyncHandler(async (req: Request, res: Response) => {
    res.json(await AiConfigService.list(req.user?.id))
  }),

  createAiConfig: asyncHandler(async (req: Request, res: Response) => {
    const created = await AiConfigService.create(
      req.user?.id,
      req.body as CreateAiConfigInput
    )
    res.status(201).json(created)
  }),

  updateAiConfig: asyncHandler(async (req: Request, res: Response) => {
    const configId = String(req.params.configId)
    res.json(
      await AiConfigService.update(
        configId,
        req.user?.id,
        req.body as UpdateAiConfigInput
      )
    )
  }),

  activateAiConfig: asyncHandler(async (req: Request, res: Response) => {
    const configId = String(req.params.configId)
    res.json(await AiConfigService.activate(configId, req.user?.id))
  }),

  deleteAiConfig: asyncHandler(async (req: Request, res: Response) => {
    const configId = String(req.params.configId)
    res.json(await AiConfigService.remove(configId, req.user?.id))
  }),

  testAiConfig: asyncHandler(async (req: Request, res: Response) => {
    res.json(await AiConfigService.testConfig(req.user?.id, req.body as TestAiConfigInput))
  }),

  aiUsage: asyncHandler(async (req: Request, res: Response) => {
    res.json(await AiUsageService.getSummary(req.user?.id, req.query.days))
  }),

  aiQuota: asyncHandler(async (req: Request, res: Response) => {
    res.json({ quotas: await AiUsageService.getQuotas(req.user?.id) })
  }),
}
