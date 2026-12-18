import type { Request, Response } from 'express'
import { SettingsService } from './settings.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import type { UpdateWorkspaceSettingsInput } from './settings.types.js'

export const SettingsController = {
  getWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    res.json(await SettingsService.getWorkspaceSettings(workspaceId))
  }),

  updateWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    res.json(
      await SettingsService.updateWorkspaceSettings(
        workspaceId,
        req.body as UpdateWorkspaceSettingsInput
      )
    )
  }),

  aiModels: asyncHandler(async (_req: Request, res: Response) => {
    res.json(SettingsService.getAiModels())
  }),
}
