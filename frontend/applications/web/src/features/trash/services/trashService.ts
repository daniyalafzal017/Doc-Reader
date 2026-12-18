import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type { PaginatedResponse, PaginationQueryParams } from '../../../types/models'
import type { TrashItem } from '../types'

export const trashService = {
  getTrashItems: async (
    workspaceId: string,
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<TrashItem>> => {
    return apiClient.get<PaginatedResponse<TrashItem>>(
      withPagination(API_ENDPOINTS.TRASH.LIST(workspaceId), params)
    )
  },

  restoreItem: async (itemId: string): Promise<{ success: boolean }> => {
    return apiClient.post<{ success: boolean }, Record<string, never>>(
      API_ENDPOINTS.TRASH.RESTORE(itemId),
      {}
    )
  },

  permanentDelete: async (itemId: string): Promise<{ success: boolean }> => {
    return apiClient.delete<{ success: boolean }>(
      API_ENDPOINTS.TRASH.PERMANENT_DELETE(itemId)
    )
  },

  emptyTrash: async (
    workspaceId: string
  ): Promise<{ success: boolean; removedCount?: number }> => {
    return apiClient.post<{ success: boolean; removedCount?: number }, Record<string, never>>(
      API_ENDPOINTS.TRASH.EMPTY(workspaceId),
      {}
    )
  },
}
