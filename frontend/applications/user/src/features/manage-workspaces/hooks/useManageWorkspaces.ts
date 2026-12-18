import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { manageWorkspacesService } from '../services/manageWorkspacesService'
import { useAuthStore } from '../../../store/useAuthStore'

export function useManageWorkspaces() {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const userId = user?.id || 'usr-1'

  const workspacesQuery = useQuery({
    queryKey: ['manage-workspaces', userId],
    queryFn: () => manageWorkspacesService.getUserWorkspaces(userId),
    enabled: Boolean(userId),
  })

  const deleteMutation = useMutation({
    mutationFn: (workspaceId: string) =>
      manageWorkspacesService.deleteWorkspace(workspaceId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['manage-workspaces'] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  const leaveMutation = useMutation({
    mutationFn: (workspaceId: string) =>
      manageWorkspacesService.leaveWorkspace(workspaceId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['manage-workspaces'] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  return {
    workspaces: workspacesQuery.data || [],
    isLoading: workspacesQuery.isLoading,
    isError: workspacesQuery.isError,
    error: workspacesQuery.error,
    refetch: workspacesQuery.refetch,
    deleteWorkspace: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    leaveWorkspace: leaveMutation.mutateAsync,
    isLeaving: leaveMutation.isPending,
  }
}

export function useManageWorkspaceDetail(workspaceId?: string) {
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const userId = user?.id || 'usr-1'

  const detailQuery = useQuery({
    queryKey: ['manage-workspace-detail', workspaceId, userId],
    queryFn: () => manageWorkspacesService.getWorkspaceDetail(workspaceId || '', userId),
    enabled: Boolean(workspaceId && userId),
  })

  const deleteMutation = useMutation({
    mutationFn: () => manageWorkspacesService.deleteWorkspace(workspaceId || '', userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['manage-workspaces'] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  const leaveMutation = useMutation({
    mutationFn: () => manageWorkspacesService.leaveWorkspace(workspaceId || '', userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['manage-workspaces'] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  return {
    workspace: detailQuery.data,
    isLoading: detailQuery.isLoading,
    isError: detailQuery.isError,
    error: detailQuery.error,
    refetch: detailQuery.refetch,
    deleteWorkspace: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    leaveWorkspace: leaveMutation.mutateAsync,
    isLeaving: leaveMutation.isPending,
  }
}
