import type { Request, Response } from 'express'
import { AiService } from './ai.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import type { ChatRequestInput } from './ai.types.js'

export const AiController = {
  models: asyncHandler(async (_req: Request, res: Response) => {
    const models = await AiService.getModels()
    res.json(models)
  }),

  chat: asyncHandler(async (req: Request, res: Response) => {
    const outcome = await AiService.chat(
      req.body as ChatRequestInput,
      req.user?.id || 'usr-1'
    )
    if (!outcome.ok) {
      res.status(502).json(outcome.error)
      return
    }
    res.json(outcome.data)
  }),
}
