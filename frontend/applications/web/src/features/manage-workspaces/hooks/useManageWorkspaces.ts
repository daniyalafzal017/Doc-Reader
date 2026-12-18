import {
  keepPreviousData,
  useInfiniteQuery,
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

export function useInfiniteManageWorkspaces(
  options: { limit?: number; search?: string } = {}
) {
  const queryClient = useQueryClient()
  const { user, isAuthenticated } = useAuthStore()
  const userId = user?.id || ''
  const limit = options.limit ?? 10
  const search = options.search?.trim() || undefined

  const infiniteQuery = useInfiniteQuery({
    queryKey: ['workspaces', 'list-infinite', userId || 'anon', { limit, search: search || '' }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      manageWorkspacesService.getUserWorkspaces({
        page: pageParam,
        limit,
        search,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage ? lastPage.pagination.page + 1 : undefined,
    enabled: isAuthenticated,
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

  const pages = infiniteQuery.data?.pages || []
  const workspaces = pages.flatMap((p) => p.data)
  const lastPagination = pages[pages.length - 1]?.pagination

  return {
    workspaces,
    totalCount: lastPagination?.total ?? workspaces.length,
    hasNextPage: Boolean(infiniteQuery.hasNextPage),
    isLoading: infiniteQuery.isLoading,
    isFetching: infiniteQuery.isFetching,
    isFetchingNextPage: infiniteQuery.isFetchingNextPage,
    fetchNextPage: infiniteQuery.fetchNextPage,
    isError: infiniteQuery.isError,
    error: infiniteQuery.error,
    refetch: infiniteQuery.refetch,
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

  const invalidateDetailScope = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    queryClient.invalidateQueries({
      queryKey: queryKeys.workspaces.detail(workspaceId, userId),
    })
  }

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: File) =>
      workspaceService.uploadWorkspaceAvatar(workspaceId || '', file),
    onSuccess: invalidateDetailScope,
  })

  const removeAvatarMutation = useMutation({
    mutationFn: () => workspaceService.removeWorkspaceAvatar(workspaceId || ''),
    onSuccess: invalidateDetailScope,
  })

  const uploadCoverMutation = useMutation({
    mutationFn: (file: File) =>
      workspaceService.uploadWorkspaceCover(workspaceId || '', file),
    onSuccess: invalidateDetailScope,
  })

  const removeCoverMutation = useMutation({
    mutationFn: () => workspaceService.removeWorkspaceCover(workspaceId || ''),
    onSuccess: invalidateDetailScope,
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
    uploadAvatar: uploadAvatarMutation.mutateAsync,
    isUploadingAvatar: uploadAvatarMutation.isPending,
    removeAvatar: removeAvatarMutation.mutateAsync,
    isRemovingAvatar: removeAvatarMutation.isPending,
    uploadCover: uploadCoverMutation.mutateAsync,
    isUploadingCover: uploadCoverMutation.isPending,
    removeCover: removeCoverMutation.mutateAsync,
    isRemovingCover: removeCoverMutation.isPending,
  }
}
