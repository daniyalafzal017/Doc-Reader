import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { userService } from '../services/userService'

export const useInfiniteUsersDirectory = (
  options: { limit?: number; search?: string; enabled?: boolean } = {}
) => {
  const { isAuthenticated } = useAuthStore()
  const limit = options.limit ?? 12
  const search = options.search?.trim() || undefined
  const enabled = isAuthenticated && (options.enabled ?? true)

  const infiniteQuery = useInfiniteQuery({
    queryKey: ['users', 'directory-infinite', { limit, search: search || '' }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      userService.listUsers({
        page: pageParam,
        limit,
        search,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage ? lastPage.pagination.page + 1 : undefined,
    enabled,
  })

  const pages = infiniteQuery.data?.pages || []
  const users = pages.flatMap((p) => p.data)
  const lastPagination = pages[pages.length - 1]?.pagination

  return {
    users,
    totalCount: lastPagination?.total ?? users.length,
    hasNextPage: Boolean(infiniteQuery.hasNextPage),
    isLoading: infiniteQuery.isLoading,
    isFetching: infiniteQuery.isFetching,
    isFetchingNextPage: infiniteQuery.isFetchingNextPage,
    fetchNextPage: infiniteQuery.fetchNextPage,
    refetch: infiniteQuery.refetch,
  }
}

export const useUserDetail = (userId?: string) => {
  const { isAuthenticated } = useAuthStore()

  const userQuery = useQuery({
    queryKey: queryKeys.users.detail(userId),
    queryFn: () => userService.getUserById(userId!),
    enabled: isAuthenticated && Boolean(userId),
    retry: false,
  })

  const sharedQuery = useQuery({
    queryKey: queryKeys.users.shared(userId),
    queryFn: () => userService.getSharedResources(userId!),
    enabled: isAuthenticated && Boolean(userId),
    retry: false,
  })

  return {
    profile: userQuery.data || null,
    sharedWorkspaces: sharedQuery.data?.workspaces || [],
    sharedFolders: sharedQuery.data?.folders || [],
    isLoading: userQuery.isLoading,
    isSharedLoading: sharedQuery.isLoading,
    isError: userQuery.isError,
    error: userQuery.error,
  }
}
