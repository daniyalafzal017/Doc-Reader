import { HttpError } from '../../middlewares/error.middleware.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { NotificationHub } from './notification.hub.js'
import { NotificationModel } from './notification.model.js'
import type {
  CreateNotificationInput,
  NotificationDto,
} from './notification.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

export const NotificationService = {
  async listForUser(
    userId: string,
    params: PaginationParams = DEFAULT_PAGINATION,
    unreadOnly = false
  ): Promise<PaginatedResponse<NotificationDto>> {
    const { items, total } = await NotificationModel.findByRecipient(
      userId,
      params,
      unreadOnly
    )
    return buildPaginatedResponse(items, total, params.page, params.limit)
  },

  async getUnreadCount(userId: string): Promise<{ unreadCount: number }> {
    const unreadCount = await NotificationModel.countUnread(userId)
    return { unreadCount }
  },

  async markRead(notificationId: string, userId: string): Promise<NotificationDto> {
    const updated = await NotificationModel.markRead(notificationId, userId)
    if (!updated) {
      throw new HttpError(404, `Notification not found: ${notificationId}`)
    }
    return updated
  },

  async markAllRead(userId: string): Promise<{ success: boolean; updatedCount: number }> {
    const updatedCount = await NotificationModel.markAllRead(userId)
    return { success: true, updatedCount }
  },

  /**
   * Persist notifications for targeted recipients (excluding actor by default)
   * and immediately emit them over SSE to connected clients.
   */
  async notifyUsers(input: CreateNotificationInput): Promise<NotificationDto[]> {
    const uniqueRecipients = Array.from(
      new Set(input.recipientUserIds.filter(Boolean))
    ).filter((uid) => input.includeActor || uid !== input.actorUserId)

    if (uniqueRecipients.length === 0) return []

    const created = await NotificationModel.createMany(
      uniqueRecipients.map((recipientUserId) => ({
        recipientUserId,
        actorUserId: input.actorUserId,
        actorName: input.actorName,
        workspaceId: input.workspaceId,
        folderId: input.folderId,
        entityType: input.entityType,
        entityId: input.entityId,
        eventType: input.eventType,
        title: input.title,
        message: input.message,
        metadata: input.metadata,
      }))
    )

    for (const notification of created) {
      NotificationHub.emitToUser(
        notification.recipientUserId,
        'notification',
        notification,
        notification.id
      )
    }

    return created
  },

  async notifyFolderUsers(
    folderId: string,
    event: Omit<CreateNotificationInput, 'recipientUserIds'> & {
      extraRecipientIds?: string[]
    }
  ): Promise<NotificationDto[]> {
    const memberIds = await NotificationModel.getFolderRecipientIds(folderId)
    const recipients = [...memberIds, ...(event.extraRecipientIds || [])]
    return this.notifyUsers({
      ...event,
      folderId: event.folderId ?? folderId,
      recipientUserIds: recipients,
    })
  },

  async notifyWorkspaceUsers(
    workspaceId: string,
    event: Omit<CreateNotificationInput, 'recipientUserIds'> & {
      extraRecipientIds?: string[]
    }
  ): Promise<NotificationDto[]> {
    const memberIds = await NotificationModel.getWorkspaceRecipientIds(workspaceId)
    const recipients = [...memberIds, ...(event.extraRecipientIds || [])]
    return this.notifyUsers({
      ...event,
      workspaceId: event.workspaceId ?? workspaceId,
      recipientUserIds: recipients,
    })
  },

  /**
   * Push an ephemeral live SSE frame (e.g. `ocr_progress`) to all active
   * collaborators in a folder without persisting a notification row.
   */
  async emitFolderLiveEvent(
    folderId: string,
    eventName: string,
    payload: unknown,
    extraRecipientIds: string[] = []
  ): Promise<void> {
    const memberIds = await NotificationModel.getFolderRecipientIds(folderId)
    const uniqueRecipients = Array.from(
      new Set([...memberIds, ...extraRecipientIds].filter(Boolean))
    )
    for (const userId of uniqueRecipients) {
      NotificationHub.emitToUser(userId, eventName, payload)
    }
  },
}
