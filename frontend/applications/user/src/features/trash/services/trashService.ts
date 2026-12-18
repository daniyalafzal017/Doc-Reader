import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { TrashItem } from '../types'

const MOCK_TRASH_ITEMS: TrashItem[] = [
  {
    id: 'tr-1',
    name: 'Deprecated-Vector-Cache-v1.json',
    originalLocation: 'Architecture RFCs',
    deletedAt: '2 days ago',
    size: '1.4 MB',
    type: 'JSON',
  },
  {
    id: 'tr-2',
    name: 'Old-Onboarding-Runbook-2024.docx',
    originalLocation: 'Frontend Monorepo Docs',
    deletedAt: '5 days ago',
    size: '840 KB',
    type: 'DOCX',
  },
]

export const trashService = {
  getTrashItems: async (workspaceId?: string): Promise<TrashItem[]> => {
    return apiClient.get<TrashItem[]>(
      API_ENDPOINTS.TRASH.LIST(workspaceId || 'ws-1'),
      () => MOCK_TRASH_ITEMS
    )
  },

  restoreItem: async (itemId: string): Promise<{ success: boolean }> => {
    return apiClient.post(API_ENDPOINTS.TRASH.RESTORE(itemId), {}, () => ({
      success: true,
    }))
  },

  permanentDelete: async (itemId: string): Promise<{ success: boolean }> => {
    return apiClient.delete(API_ENDPOINTS.TRASH.PERMANENT_DELETE(itemId), () => ({
      success: true,
    }))
  },

  emptyTrash: async (workspaceId: string): Promise<{ success: boolean }> => {
    return apiClient.post(API_ENDPOINTS.TRASH.EMPTY(workspaceId), {}, () => ({
      success: true,
    }))
  },
}
