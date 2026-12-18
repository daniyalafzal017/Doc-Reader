import { apiClient, mockDb } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { WorkspaceSettings, UpdateSettingsPayload } from '../types'

export const settingsService = {
  getSettings: async (workspaceId: string): Promise<WorkspaceSettings> => {
    return apiClient.get<WorkspaceSettings>(
      API_ENDPOINTS.SETTINGS.WORKSPACE(workspaceId),
      () => {
        const ws = mockDb.getWorkspaceById(workspaceId) || mockDb.getWorkspaces()[0]
        return {
          id: ws.id,
          name: ws.name,
          plan: ws.plan,
          retrievalModel: 'gemini-2.0-flash',
          chunkSize: 512,
          twoFactorEnforced: true,
        }
      }
    )
  },

  updateSettings: async (
    workspaceId: string,
    payload: UpdateSettingsPayload
  ): Promise<WorkspaceSettings> => {
    return apiClient.put<WorkspaceSettings, UpdateSettingsPayload>(
      API_ENDPOINTS.SETTINGS.UPDATE_WORKSPACE(workspaceId),
      payload,
      () => {
        const ws = mockDb.getWorkspaceById(workspaceId)
        if (ws) {
          ws.name = payload.name
        }
        return {
          id: workspaceId,
          name: payload.name,
          plan: ws ? ws.plan : 'Pro Tenant',
          retrievalModel: payload.retrievalModel,
          chunkSize: payload.chunkSize,
          twoFactorEnforced: payload.twoFactorEnforced ?? true,
        }
      }
    )
  },
}
