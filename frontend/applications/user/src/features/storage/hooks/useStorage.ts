import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { storageService } from '../services/storageService'
import type { StorageMetrics } from '../types'

export const useStorage = (workspaceId?: string) => {
  const queryClient = useQueryClient()

  const storageQuery = useQuery({
    queryKey: ['storage', workspaceId],
    queryFn: () => storageService.getStorageMetrics(workspaceId),
  })

  const upgradeMutation = useMutation({
    mutationFn: (planName: string) => storageService.upgradePlan(planName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['storage'] })
    },
  })

  return {
    metrics: storageQuery.data || null,
    isLoading: storageQuery.isLoading,
    isError: storageQuery.isError,
    upgradePlan: upgradeMutation.mutateAsync,
    isUpgrading: upgradeMutation.isPending,
  }
}
