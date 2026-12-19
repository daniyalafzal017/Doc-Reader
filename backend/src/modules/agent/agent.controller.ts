import type { Request, Response } from 'express'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { AgentService } from './agent.service.js'
import type { AgentChatRequestInput } from './agent.types.js'

export const AgentController = {
  listTools: asyncHandler(async (_req: Request, res: Response) => {
    const data = AgentService.listAvailableTools()
    res.json(data)
  }),

  chat: asyncHandler(async (req: Request, res: Response) => {
    const userId = requireUserId(req.user?.id)
    const result = await AgentService.chat(req.body as AgentChatRequestInput, {
      id: userId,
      name: req.user?.name,
      role: req.user?.role,
    })
    res.json(result)
  }),

  chatStream: async (req: Request, res: Response) => {
    const userId = requireUserId(req.user?.id)

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders?.()

    const abortController = new AbortController()
    let closed = false
    res.on('close', () => {
      closed = true
      abortController.abort()
    })

    const writeEvent = (payload: unknown) => {
      if (closed || res.writableEnded) return
      res.write(`data: ${JSON.stringify(payload)}\n\n`)
    }

    try {
      await AgentService.chat(
        req.body as AgentChatRequestInput,
        {
          id: userId,
          name: req.user?.name,
          role: req.user?.role,
        },
        {
          signal: abortController.signal,
          onEvent: (event) => writeEvent(event),
        }
      )
    } catch (err) {
      if (!closed) {
        writeEvent({
          type: 'error',
          message:
            err instanceof Error
              ? err.message
              : 'Agent execution failed unexpectedly.',
        })
      }
    } finally {
      if (!res.writableEnded) {
        res.end()
      }
    }
  },
}
