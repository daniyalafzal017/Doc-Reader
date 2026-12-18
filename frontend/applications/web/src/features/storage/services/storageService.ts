import { apiClient, mockDb } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { StorageMetrics } from '../types'

export const storageService = {
  getStorageMetrics: async (workspaceId?: string): Promise<StorageMetrics> => {
    return apiClient.get<StorageMetrics>(
      workspaceId
        ? API_ENDPOINTS.STORAGE.WORKSPACE_QUOTA(workspaceId)
        : API_ENDPOINTS.STORAGE.OVERVIEW,
      () => {
        const ws = workspaceId ? mockDb.getWorkspaceById(workspaceId) : mockDb.getWorkspaces()[0]
        const quota = ws ? ws.storageQuotaBytes : 50 * 1024 * 1024 * 1024
        const used = ws ? ws.storageUsedBytes : 12.4 * 1024 * 1024 * 1024
        const available = Math.max(0, quota - used)
        const percentage = Math.round((used / quota) * 1000) / 10

        return {
          usedBytes: used,
          usedFormatted: '12.4 GB',
          quotaBytes: quota,
          quotaFormatted: '50.0 GB',
          availableBytes: available,
          availableFormatted: '37.6 GB',
          percentageUsed: percentage,
          docsCount: 142,
          vectorsCount: 1536,
          rawFilesCount: 84,
          trashBytes: 200 * 1024 * 1024,
          breakdown: [
            {
              label: 'Documents & PDFs',
              sizeBytes: 7.0 * 1024 * 1024 * 1024,
              sizeFormatted: '7.0 GB',
              color: 'bg-primary',
              percentage: 14.0,
            },
            {
              label: 'Vector Embeddings',
              sizeBytes: 4.0 * 1024 * 1024 * 1024,
              sizeFormatted: '4.0 GB',
              color: 'bg-accent',
              percentage: 8.0,
            },
            {
              label: 'Media & Attachments',
              sizeBytes: 1.2 * 1024 * 1024 * 1024,
              sizeFormatted: '1.2 GB',
              color: 'bg-amber-500',
              percentage: 2.4,
            },
            {
              label: 'Trash Cache',
              sizeBytes: 200 * 1024 * 1024,
              sizeFormatted: '200 MB',
              color: 'bg-muted-foreground/30',
              percentage: 0.4,
            },
          ],
        }
      }
    )
  },

  upgradePlan: async (planName: string): Promise<{ success: boolean; message: string }> => {
    return apiClient.post(API_ENDPOINTS.STORAGE.UPGRADE, { plan: planName }, () => ({
      success: true,
      message: `Successfully requested plan upgrade to ${planName}.`,
    }))
  },
}
