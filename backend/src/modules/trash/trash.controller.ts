import type { Request, Response } from 'express'
import { TrashService } from './trash.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'

export const TrashController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId =
      typeof req.query.workspaceId === 'string' ? req.query.workspaceId : 'ws-1'
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    res.json(await TrashService.list(workspaceId, pagination))
  }),

  restore: asyncHandler(async (req: Request, res: Response) => {
    const itemId = String(req.params.itemId)
    res.json(await TrashService.restore(itemId))
  }),

  permanentDelete: asyncHandler(async (req: Request, res: Response) => {
    const itemId = String(req.params.itemId)
    res.json(await TrashService.permanentDelete(itemId))
  }),

  empty: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId =
      typeof req.query.workspaceId === 'string' ? req.query.workspaceId : 'ws-1'
    res.json(await TrashService.empty(workspaceId))
  }),
}
