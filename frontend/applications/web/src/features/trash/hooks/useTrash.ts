import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { trashService } from '../services/trashService'
import type { TrashItem } from '../types'

export const useTrash = (workspaceId?: string) => {
  const queryClient = useQueryClient()

  const trashQuery = useQuery({
    queryKey: ['trash', workspaceId],
    queryFn: () => trashService.getTrashItems(workspaceId),
  })

  const restoreMutation = useMutation({
    mutationFn: (itemId: string) => trashService.restoreItem(itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trash'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (itemId: string) => trashService.permanentDelete(itemId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trash'] })
    },
  })

  const emptyMutation = useMutation({
    mutationFn: () => trashService.emptyTrash(workspaceId || 'ws-1'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trash'] })
    },
  })

  return {
    items: trashQuery.data || [],
    isLoading: trashQuery.isLoading,
    restoreItem: restoreMutation.mutateAsync,
    permanentDelete: deleteMutation.mutateAsync,
    emptyTrash: emptyMutation.mutateAsync,
  }
}
