import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { NotificationController } from './notification.controller.js'

export const notificationsRouter = Router()

notificationsRouter.use(requireAuth)

notificationsRouter.get('/stream', NotificationController.stream)
notificationsRouter.get('/', NotificationController.list)
notificationsRouter.get('/unread-count', NotificationController.unreadCount)
notificationsRouter.patch('/read-all', NotificationController.markAllRead)
notificationsRouter.patch('/:notificationId/read', NotificationController.markRead)
