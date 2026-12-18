import type { Request, Response } from 'express'
import { StorageService } from './storage.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'

export const StorageController = {
  overview: asyncHandler(async (_req: Request, res: Response) => {
    res.json(await StorageService.getMetrics())
  }),

  byWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    res.json(await StorageService.getMetrics(workspaceId))
  }),

  upgradePlan: asyncHandler(async (req: Request, res: Response) => {
    const { plan = 'Enterprise' } = (req.body || {}) as { plan?: string }
    res.json({
      success: true,
      message: `Plan upgrade request recorded for ${plan}.`,
    })
  }),
}
