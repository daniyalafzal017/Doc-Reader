import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type {
  AiConfigsListResponse,
  AiProviderPreset,
  AiQuotaInfo,
  AiUsageSummary,
  CreateAiModelConfigPayload,
  TestAiModelPayload,
  TestAiModelResult,
  UpdateAiModelConfigPayload,
  UpdateSettingsPayload,
  UserAiModelConfig,
  WorkspaceSettings,
} from '../types'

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

  getAiModels: async (): Promise<{
    models: string[]
    configs?: UserAiModelConfig[]
    presets?: AiProviderPreset[]
  }> => {
    return apiClient.get(API_ENDPOINTS.SETTINGS.AI_MODELS)
  },

  getAiConfigs: async (): Promise<AiConfigsListResponse> => {
    return apiClient.get<AiConfigsListResponse>(
      API_ENDPOINTS.SETTINGS.AI_CONFIGS ?? '/api/settings/ai-configs'
    )
  },

  createAiConfig: async (
    payload: CreateAiModelConfigPayload
  ): Promise<UserAiModelConfig> => {
    return apiClient.post<UserAiModelConfig, CreateAiModelConfigPayload>(
      API_ENDPOINTS.SETTINGS.AI_CONFIGS ?? '/api/settings/ai-configs',
      payload
    )
  },

  updateAiConfig: async (
    configId: string,
    payload: UpdateAiModelConfigPayload
  ): Promise<UserAiModelConfig> => {
    return apiClient.patch<UserAiModelConfig, UpdateAiModelConfigPayload>(
      API_ENDPOINTS.SETTINGS.AI_CONFIG_DETAIL?.(configId) ??
        `/api/settings/ai-configs/${configId}`,
      payload
    )
  },

  activateAiConfig: async (configId: string): Promise<UserAiModelConfig> => {
    return apiClient.post<UserAiModelConfig, Record<string, never>>(
      API_ENDPOINTS.SETTINGS.AI_CONFIG_ACTIVATE?.(configId) ??
        `/api/settings/ai-configs/${configId}/activate`,
      {}
    )
  },

  deleteAiConfig: async (
    configId: string
  ): Promise<{ success: boolean; id: string }> => {
    return apiClient.delete<{ success: boolean; id: string }>(
      API_ENDPOINTS.SETTINGS.AI_CONFIG_DETAIL?.(configId) ??
        `/api/settings/ai-configs/${configId}`
    )
  },

  testAiConfig: async (
    payload: TestAiModelPayload
  ): Promise<TestAiModelResult> => {
    return apiClient.post<TestAiModelResult, TestAiModelPayload>(
      API_ENDPOINTS.SETTINGS.AI_CONFIG_TEST ?? '/api/settings/ai-configs/test',
      payload
    )
  },

  getAiUsage: async (days = 30): Promise<AiUsageSummary> => {
    return apiClient.get<AiUsageSummary>(
      `${API_ENDPOINTS.SETTINGS.AI_USAGE ?? '/api/settings/ai-usage'}?days=${days}`
    )
  },

  getAiQuota: async (): Promise<{ quotas: AiQuotaInfo[] }> => {
    return apiClient.get<{ quotas: AiQuotaInfo[] }>(
      API_ENDPOINTS.SETTINGS.AI_USAGE_QUOTA ?? '/api/settings/ai-usage/quota'
    )
  },
}
