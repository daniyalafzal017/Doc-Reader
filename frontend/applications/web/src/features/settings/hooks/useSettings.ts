import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { settingsService } from '../services/settingsService'
import type {
  CreateAiModelConfigPayload,
  TestAiModelPayload,
  UpdateAiModelConfigPayload,
  UpdateSettingsPayload,
} from '../types'

const getAiConfigsKey = () =>
  queryKeys.settings?.aiConfigs?.() ?? (['settings', 'ai-configs'] as const)

const getAiModelsKey = () =>
  queryKeys.settings?.aiModels?.() ?? (['settings', 'ai-models'] as const)

export const useSettings = (workspaceId?: string) => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings.workspace(workspaceId),
    queryFn: () => settingsService.getSettings(workspaceId!),
    enabled: isAuthenticated && Boolean(workspaceId),
  })

  const aiModelsQuery = useQuery({
    queryKey: getAiModelsKey(),
    queryFn: () => settingsService.getAiModels(),
    enabled: isAuthenticated,
  })

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateSettingsPayload) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return settingsService.updateSettings(workspaceId, payload)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.settings.workspace(workspaceId), updated)
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    },
  })

  return {
    settings: settingsQuery.data || null,
    availableModels: aiModelsQuery.data?.models || [],
    isLoading: settingsQuery.isLoading,
    updateSettings: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  }
}

export const useAiUsage = (days = 30) => {
  const { isAuthenticated, user } = useAuthStore()
  const usageQuery = useQuery({
    queryKey: [...queryKeys.settings.aiUsage(days), user?.id || 'anon'],
    queryFn: () => settingsService.getAiUsage(days),
    enabled: isAuthenticated,
    staleTime: 30_000,
  })
  // Provider quota hits external APIs -> separate, lazier query so usage renders instantly
  const quotaQuery = useQuery({
    queryKey: [...queryKeys.settings.aiQuota(), user?.id || 'anon'],
    queryFn: () => settingsService.getAiQuota(),
    enabled: isAuthenticated,
    staleTime: 60_000,
  })
  return {
    usage: usageQuery.data || null,
    isLoading: usageQuery.isLoading,
    isFetching: usageQuery.isFetching,
    refetch: () => {
      void usageQuery.refetch()
      void quotaQuery.refetch()
    },
    quotas: quotaQuery.data?.quotas || [],
    isQuotaLoading: quotaQuery.isLoading,
  }
}

export const useAiModelConfigs = () => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const configsQuery = useQuery({
    queryKey: getAiConfigsKey(),
    queryFn: () => settingsService.getAiConfigs(),
    enabled: isAuthenticated,
  })

  const invalidateConfigs = () => {
    void queryClient.invalidateQueries({ queryKey: getAiConfigsKey() })
    void queryClient.invalidateQueries({ queryKey: getAiModelsKey() })
  }

  const createMutation = useMutation({
    mutationFn: (payload: CreateAiModelConfigPayload) =>
      settingsService.createAiConfig(payload),
    onSuccess: invalidateConfigs,
  })

  const updateMutation = useMutation({
    mutationFn: ({
      configId,
      payload,
    }: {
      configId: string
      payload: UpdateAiModelConfigPayload
    }) => settingsService.updateAiConfig(configId, payload),
    onSuccess: invalidateConfigs,
  })

  const activateMutation = useMutation({
    mutationFn: (configId: string) => settingsService.activateAiConfig(configId),
    onSuccess: invalidateConfigs,
  })

  const deleteMutation = useMutation({
    mutationFn: (configId: string) => settingsService.deleteAiConfig(configId),
    onSuccess: invalidateConfigs,
  })

  const testMutation = useMutation({
    mutationFn: (payload: TestAiModelPayload) =>
      settingsService.testAiConfig(payload),
    onSuccess: invalidateConfigs,
  })

  const configs = configsQuery.data?.configs || []
  const activeConfig =
    configs.find((c) => c.isActive) ||
    configs.find((c) => c.id === configsQuery.data?.activeConfigId) ||
    null

  return {
    configs,
    activeConfig,
    presets: configsQuery.data?.presets || [],
    isLoading: configsQuery.isLoading,
    isFetching: configsQuery.isFetching,
    createConfig: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateConfig: (configId: string, payload: UpdateAiModelConfigPayload) =>
      updateMutation.mutateAsync({ configId, payload }),
    isUpdating: updateMutation.isPending,
    activateConfig: activateMutation.mutateAsync,
    isActivating: activateMutation.isPending,
    deleteConfig: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    testConfig: testMutation.mutateAsync,
    isTesting: testMutation.isPending,
  }
}
