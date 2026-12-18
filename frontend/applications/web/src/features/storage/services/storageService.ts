import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { StorageMetrics } from '../types'

export const storageService = {
  getStorageMetrics: async (workspaceId?: string): Promise<StorageMetrics> => {
    return apiClient.get<StorageMetrics>(
      workspaceId
        ? API_ENDPOINTS.STORAGE.WORKSPACE_QUOTA(workspaceId)
        : API_ENDPOINTS.STORAGE.OVERVIEW
    )
  },

  upgradePlan: async (planName: string): Promise<{ success: boolean; message: string }> => {
    return apiClient.post<{ success: boolean; message: string }, { plan: string }>(
      API_ENDPOINTS.STORAGE.UPGRADE,
      { plan: planName }
    )
  },
}
