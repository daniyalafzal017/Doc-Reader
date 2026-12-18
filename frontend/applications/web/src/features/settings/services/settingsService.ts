import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { WorkspaceSettings, UpdateSettingsPayload } from '../types'

export const settingsService = {
  getSettings: async (workspaceId: string): Promise<WorkspaceSettings> => {
    return apiClient.get<WorkspaceSettings>(
      API_ENDPOINTS.SETTINGS.WORKSPACE(workspaceId)
    )
  },

  updateSettings: async (
    workspaceId: string,
    payload: UpdateSettingsPayload
  ): Promise<WorkspaceSettings> => {
    return apiClient.put<WorkspaceSettings, UpdateSettingsPayload>(
      API_ENDPOINTS.SETTINGS.UPDATE_WORKSPACE(workspaceId),
      payload
    )
  },

  getAiModels: async (): Promise<{ models: string[] }> => {
    return apiClient.get<{ models: string[] }>(API_ENDPOINTS.SETTINGS.AI_MODELS)
  },
}
