import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { workspaceService } from '../services/workspaceService'
import type { PaginationQueryParams } from '../../../types/models'
import type { CreateFolderPayload, CreateWorkspacePayload } from '../types'

export const useWorkspaces = (params: PaginationQueryParams = { page: 1, limit: 20 }) => {
  const queryClient = useQueryClient()
  const { user, isAuthenticated } = useAuthStore()

  const workspacesQuery = useQuery({
    queryKey: queryKeys.workspaces.list(user?.id, params),
    queryFn: () => workspaceService.getWorkspaces(params),
    enabled: isAuthenticated,
    placeholderData: keepPreviousData,
  })

  const createWorkspaceMutation = useMutation({
    mutationFn: (payload: CreateWorkspacePayload) =>
      workspaceService.createWorkspace(payload),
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
    createWorkspace: createWorkspaceMutation.mutateAsync,
    isCreatingWorkspace: createWorkspaceMutation.isPending,
  }
}

export const useWorkspaceFolders = (
  workspaceId?: string,
  params: PaginationQueryParams = { page: 1, limit: 20 },
  enabled = true
) => {
  const { isAuthenticated } = useAuthStore()

  const foldersQuery = useQuery({
    queryKey: queryKeys.folders.byWorkspace(workspaceId, params),
    queryFn: () => workspaceService.getFolders(workspaceId!, params),
    enabled: isAuthenticated && Boolean(workspaceId) && enabled,
    placeholderData: keepPreviousData,
  })

  return {
    folders: foldersQuery.data?.data || [],
    pagination: foldersQuery.data?.pagination,
    isLoading: foldersQuery.isLoading,
    isFetching: foldersQuery.isFetching,
    isError: foldersQuery.isError,
    error: foldersQuery.error,
    refetch: foldersQuery.refetch,
  }
}

export const useInfiniteWorkspaceFolders = (
  workspaceId?: string,
  options: { limit?: number; search?: string } = {},
  enabled = true
) => {
  const { isAuthenticated } = useAuthStore()
  const limit = options.limit ?? 9
  const search = options.search?.trim() || undefined

  const infiniteQuery = useInfiniteQuery({
    queryKey: ['folders', 'ws-infinite', workspaceId || '', { limit, search: search || '' }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      workspaceService.getFolders(workspaceId!, {
        page: pageParam,
        limit,
        search,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage ? lastPage.pagination.page + 1 : undefined,
    enabled: isAuthenticated && Boolean(workspaceId) && enabled,
  })

  const pages = infiniteQuery.data?.pages || []
  const folders = pages.flatMap((p) => p.data)
  const lastPagination = pages[pages.length - 1]?.pagination

  return {
    folders,
    totalCount: lastPagination?.total ?? folders.length,
    hasNextPage: Boolean(infiniteQuery.hasNextPage),
    isLoading: infiniteQuery.isLoading,
    isFetchingNextPage: infiniteQuery.isFetchingNextPage,
    fetchNextPage: infiniteQuery.fetchNextPage,
    isError: infiniteQuery.isError,
    error: infiniteQuery.error,
    refetch: infiniteQuery.refetch,
  }
}

export const useWorkspaceMembers = (
  workspaceId?: string,
  params: PaginationQueryParams = { page: 1, limit: 20 },
  enabled = true
) => {
  const { isAuthenticated } = useAuthStore()

  const membersQuery = useQuery({
    queryKey: queryKeys.workspaces.members(workspaceId, params),
    queryFn: () => workspaceService.getMembers(workspaceId!, params),
    enabled: isAuthenticated && Boolean(workspaceId) && enabled,
    placeholderData: keepPreviousData,
  })

  return {
    members: membersQuery.data?.data || [],
    pagination: membersQuery.data?.pagination,
    isLoading: membersQuery.isLoading,
    isFetching: membersQuery.isFetching,
    isError: membersQuery.isError,
    error: membersQuery.error,
    refetch: membersQuery.refetch,
  }
}

export const useWorkspace = (workspaceId?: string) => {
  const queryClient = useQueryClient()
  const { user, isAuthenticated } = useAuthStore()

  const currentWorkspaceQuery = useQuery({
    queryKey: queryKeys.workspaces.detail(workspaceId, user?.id),
    queryFn: () => workspaceService.getWorkspaceById(workspaceId!),
    enabled: isAuthenticated && Boolean(workspaceId),
  })

  const createFolderMutation = useMutation({
    mutationFn: (data: CreateFolderPayload) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return workspaceService.createFolder(workspaceId, data)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      queryClient.invalidateQueries({
        queryKey: queryKeys.folders.byWorkspaceAll(workspaceId),
      })
      queryClient.invalidateQueries({
        queryKey: ['folders', 'ws-infinite', workspaceId || ''],
      })
    },
  })

  const invalidateWorkspaceScope = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    queryClient.invalidateQueries({
      queryKey: queryKeys.workspaces.detail(workspaceId, user?.id),
    })
  }

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: File) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return workspaceService.uploadWorkspaceAvatar(workspaceId, file)
    },
    onSuccess: invalidateWorkspaceScope,
  })

  const removeAvatarMutation = useMutation({
    mutationFn: () => {
      if (!workspaceId) throw new Error('No workspace selected')
      return workspaceService.removeWorkspaceAvatar(workspaceId)
    },
    onSuccess: invalidateWorkspaceScope,
  })

  const uploadCoverMutation = useMutation({
    mutationFn: (file: File) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return workspaceService.uploadWorkspaceCover(workspaceId, file)
    },
    onSuccess: invalidateWorkspaceScope,
  })

  const removeCoverMutation = useMutation({
    mutationFn: () => {
      if (!workspaceId) throw new Error('No workspace selected')
      return workspaceService.removeWorkspaceCover(workspaceId)
    },
    onSuccess: invalidateWorkspaceScope,
  })

  const workspace = currentWorkspaceQuery.data || null

  return {
    workspace,
    isLoading: currentWorkspaceQuery.isLoading,
    isError: currentWorkspaceQuery.isError,
    error: currentWorkspaceQuery.error,
    totalFiles: workspace?.filesCount || 0,
    createFolder: createFolderMutation.mutateAsync,
    isCreatingFolder: createFolderMutation.isPending,
    uploadWorkspaceAvatar: uploadAvatarMutation.mutateAsync,
    isUploadingAvatar: uploadAvatarMutation.isPending,
    removeWorkspaceAvatar: removeAvatarMutation.mutateAsync,
    isRemovingAvatar: removeAvatarMutation.isPending,
    uploadWorkspaceCover: uploadCoverMutation.mutateAsync,
    isUploadingCover: uploadCoverMutation.isPending,
    removeWorkspaceCover: removeCoverMutation.mutateAsync,
    isRemovingCover: removeCoverMutation.isPending,
  }
}
