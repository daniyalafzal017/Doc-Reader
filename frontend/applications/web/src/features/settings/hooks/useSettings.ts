import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { settingsService } from '../services/settingsService'
import type { UpdateSettingsPayload } from '../types'

export const useSettings = (workspaceId?: string) => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const settingsQuery = useQuery({
    queryKey: queryKeys.settings.workspace(workspaceId),
    queryFn: () => settingsService.getSettings(workspaceId!),
    enabled: isAuthenticated && Boolean(workspaceId),
  })

  const aiModelsQuery = useQuery({
    queryKey: queryKeys.settings.aiModels(),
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
