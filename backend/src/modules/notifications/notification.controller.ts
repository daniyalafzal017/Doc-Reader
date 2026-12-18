import type { Request, Response } from 'express'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import { NotificationHub } from './notification.hub.js'
import { NotificationService } from './notification.service.js'

export const NotificationController = {
  stream: (req: Request, res: Response) => {
    const userId = req.user!.id
    NotificationHub.subscribe(userId, req, res)
  },

  list: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const unreadOnly = req.query.unreadOnly === 'true'
    const result = await NotificationService.listForUser(userId, pagination, unreadOnly)
    res.json(result)
  }),

  unreadCount: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const count = await NotificationService.getUnreadCount(userId)
    res.json(count)
  }),

  markRead: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const notificationId = String(req.params.notificationId)
    const updated = await NotificationService.markRead(notificationId, userId)
    res.json(updated)
  }),

  markAllRead: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const result = await NotificationService.markAllRead(userId)
    res.json(result)
  }),
}
