import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { trashService } from '../services/trashService'
import type { PaginationQueryParams } from '../../../types/models'

export const useTrash = (
  workspaceId?: string,
  params: PaginationQueryParams = { page: 1, limit: 15 }
) => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const trashQuery = useQuery({
    queryKey: queryKeys.trash.list(workspaceId, params),
    queryFn: () => trashService.getTrashItems(workspaceId!, params),
    enabled: isAuthenticated && Boolean(workspaceId),
    placeholderData: keepPreviousData,
  })

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.trash.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
  }

  const restoreMutation = useMutation({
    mutationFn: (itemId: string) => trashService.restoreItem(itemId),
    onSuccess: invalidateAll,
  })

  const deleteMutation = useMutation({
    mutationFn: (itemId: string) => trashService.permanentDelete(itemId),
    onSuccess: invalidateAll,
  })

  const emptyMutation = useMutation({
    mutationFn: () => {
      if (!workspaceId) throw new Error('No workspace selected')
      return trashService.emptyTrash(workspaceId)
    },
    onSuccess: invalidateAll,
  })

  return {
    items: trashQuery.data?.data || [],
    pagination: trashQuery.data?.pagination,
    isLoading: trashQuery.isLoading,
    isFetching: trashQuery.isFetching,
    restoreItem: restoreMutation.mutateAsync,
    permanentDelete: deleteMutation.mutateAsync,
    emptyTrash: emptyMutation.mutateAsync,
  }
}
