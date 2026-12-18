import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { settingsService } from '../services/settingsService'
import type { UpdateSettingsPayload } from '../types'

export const useSettings = (workspaceId: string = 'ws-1') => {
  const queryClient = useQueryClient()

  const settingsQuery = useQuery({
    queryKey: ['settings', workspaceId],
    queryFn: () => settingsService.getSettings(workspaceId),
  })

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateSettingsPayload) =>
      settingsService.updateSettings(workspaceId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['settings', workspaceId], updated)
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  return {
    settings: settingsQuery.data || null,
    isLoading: settingsQuery.isLoading,
    updateSettings: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  }
}
