import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type {
  NotificationItem,
  PaginatedResponse,
  PaginationQueryParams,
} from '../../../types/models'

export const notificationService = {
  listNotifications: async (
    params: PaginationQueryParams = { page: 1, limit: 15 },
    unreadOnly = false
  ): Promise<PaginatedResponse<NotificationItem>> => {
    const base = withPagination(API_ENDPOINTS.NOTIFICATIONS.LIST, params)
    const url = unreadOnly ? `${base}${base.includes('?') ? '&' : '?'}unreadOnly=true` : base
    return apiClient.get<PaginatedResponse<NotificationItem>>(url)
  },

  getUnreadCount: async (): Promise<{ unreadCount: number }> => {
    return apiClient.get<{ unreadCount: number }>(
      API_ENDPOINTS.NOTIFICATIONS.UNREAD_COUNT
    )
  },

  markRead: async (notificationId: string): Promise<NotificationItem> => {
    return apiClient.patch<NotificationItem, Record<string, never>>(
      API_ENDPOINTS.NOTIFICATIONS.MARK_READ(notificationId),
      {}
    )
  },

  markAllRead: async (): Promise<{ success: boolean; updatedCount: number }> => {
    return apiClient.patch<{ success: boolean; updatedCount: number }, Record<string, never>>(
      API_ENDPOINTS.NOTIFICATIONS.MARK_ALL_READ,
      {}
    )
  },

  getStreamUrl: (): string => {
    return apiClient.getStreamUrl(API_ENDPOINTS.NOTIFICATIONS.STREAM)
  },
}
