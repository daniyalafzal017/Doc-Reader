import type { Request, Response } from 'express'
import { AdminService } from './admin.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'

export const AdminController = {
  overview: asyncHandler(async (_req: Request, res: Response) => {
    res.json(await AdminService.getOverview())
  }),
}
