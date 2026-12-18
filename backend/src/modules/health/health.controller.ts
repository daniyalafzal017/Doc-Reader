import type { Request, Response } from 'express'
import { HealthService } from './health.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'

export const HealthController = {
  liveness: asyncHandler(async (_req: Request, res: Response) => {
    res.json(HealthService.getLiveness())
  }),

  services: asyncHandler(async (_req: Request, res: Response) => {
    const { statusCode, payload } = await HealthService.getServicesHealth()
    res.status(statusCode).json(payload)
  }),
}
