import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { storageService } from '../services/storageService'

export const useStorage = (workspaceId?: string) => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const storageQuery = useQuery({
    queryKey: queryKeys.storage.metrics(workspaceId),
    queryFn: () => storageService.getStorageMetrics(workspaceId),
    enabled: isAuthenticated,
  })

  const upgradeMutation = useMutation({
    mutationFn: (planName: string) => storageService.upgradePlan(planName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
    },
  })

  return {
    metrics: storageQuery.data || null,
    isLoading: storageQuery.isLoading,
    isError: storageQuery.isError,
    refetch: storageQuery.refetch,
    upgradePlan: upgradeMutation.mutateAsync,
    isUpgrading: upgradeMutation.isPending,
  }
}
