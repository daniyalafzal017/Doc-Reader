import type { Request, Response } from 'express'
import { StorageService } from './storage.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'

export const StorageController = {
  overview: asyncHandler(async (req: Request, res: Response) => {
    res.json(await StorageService.getMetrics(undefined, req.user?.id))
  }),

  byWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    res.json(await StorageService.getMetrics(workspaceId, req.user?.id))
  }),

  upgradePlan: asyncHandler(async (req: Request, res: Response) => {
    const { plan = 'Enterprise' } = (req.body || {}) as { plan?: string }
    res.json({
      success: true,
      message: `Plan upgrade request recorded for ${plan}.`,
    })
  }),
}
