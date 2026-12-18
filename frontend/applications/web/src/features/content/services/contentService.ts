import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { DocumentItem } from '../../../types/models'

export interface UpdateContentPayload {
  name?: string
  summary?: string
  tags?: string[]
}

export const contentService = {
  getFileById: async (fileId: string): Promise<DocumentItem> => {
    return apiClient.get<DocumentItem>(API_ENDPOINTS.DOCUMENTS.DETAIL(fileId))
  },

  updateFile: async (
    fileId: string,
    payload: UpdateContentPayload
  ): Promise<DocumentItem> => {
    return apiClient.patch<DocumentItem, UpdateContentPayload>(
      API_ENDPOINTS.DOCUMENTS.DETAIL(fileId),
      payload
    )
  },

  deleteFile: async (fileId: string): Promise<{ success: boolean; id: string }> => {
    return apiClient.delete<{ success: boolean; id: string }>(
      API_ENDPOINTS.DOCUMENTS.DELETE(fileId)
    )
  },

  getDownloadUrl: async (
    fileId: string
  ): Promise<{ id: string; name: string; url: string }> => {
    return apiClient.get<{ id: string; name: string; url: string }>(
      API_ENDPOINTS.DOCUMENTS.DOWNLOAD_URL(fileId)
    )
  },

  getFileTextContent: async (fileId: string): Promise<string> => {
    return apiClient.getText(API_ENDPOINTS.DOCUMENTS.CONTENT(fileId))
  },
}
