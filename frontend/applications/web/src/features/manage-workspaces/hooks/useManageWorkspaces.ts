import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { workspaceService } from '../../workspace/services/workspaceService'
import { manageWorkspacesService } from '../services/manageWorkspacesService'
import type { PaginationQueryParams } from '../../../types/models'
import type { CreateWorkspacePayload } from '../../workspace/types'

export function useManageWorkspaces(
  params: PaginationQueryParams = { page: 1, limit: 10 }
) {
  const queryClient = useQueryClient()
  const { user, isAuthenticated } = useAuthStore()
  const userId = user?.id || ''

  const workspacesQuery = useQuery({
    queryKey: queryKeys.workspaces.list(userId, params),
    queryFn: () => manageWorkspacesService.getUserWorkspaces(params),
    enabled: isAuthenticated,
    placeholderData: keepPreviousData,
  })

  const createMutation = useMutation({
    mutationFn: (payload: CreateWorkspacePayload) =>
      workspaceService.createWorkspace(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (workspaceId: string) =>
      manageWorkspacesService.deleteWorkspace(workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    },
  })

  const leaveMutation = useMutation({
    mutationFn: (workspaceId: string) =>
      manageWorkspacesService.leaveWorkspace(workspaceId, userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    },
  })

  return {
    workspaces: workspacesQuery.data?.data || [],
    pagination: workspacesQuery.data?.pagination,
    isLoading: workspacesQuery.isLoading,
    isFetching: workspacesQuery.isFetching,
    isError: workspacesQuery.isError,
    error: workspacesQuery.error,
    refetch: workspacesQuery.refetch,
    createWorkspace: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    deleteWorkspace: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
    leaveWorkspace: leaveMutation.mutateAsync,
    isLeaving: leaveMutation.isPending,
  }
}

export function useManageWorkspaceDetail(workspaceId?: string) {
  const queryClient = useQueryClient()
  const { user, isAuthenticated } = useAuthStore()
  const userId = user?.id || ''

  const detailQuery = useQuery({
    queryKey: queryKeys.workspaces.detail(workspaceId, userId),
    queryFn: () => manageWorkspacesService.getWorkspaceDetail(workspaceId || ''),
    enabled: isAuthenticated && Boolean(workspaceId),
  })

  const deleteMutation = useMutation({
    mutationFn: () => manageWorkspacesService.deleteWorkspace(workspaceId || ''),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    },
  })

  const leaveMutation = useMutation({
    mutationFn: () => manageWorkspacesService.leaveWorkspace(workspaceId || '', userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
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
