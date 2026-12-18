import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { adminService } from '../services/adminService'
import type { PaginationQueryParams } from '../../../types/models'

export const useAdmin = (workspaceParams: PaginationQueryParams = { page: 1, limit: 10 }) => {
  const { user, isAuthenticated } = useAuthStore()

  const overviewQuery = useQuery({
    queryKey: queryKeys.admin.overview(),
    queryFn: () => adminService.getOverview(),
    enabled: isAuthenticated,
  })

  const workspacesQuery = useQuery({
    queryKey: queryKeys.workspaces.list(user?.id, workspaceParams),
    queryFn: () => adminService.getWorkspaces(workspaceParams),
    enabled: isAuthenticated,
    placeholderData: keepPreviousData,
  })

  const aiModelsQuery = useQuery({
    queryKey: queryKeys.admin.aiModels(),
    queryFn: () => adminService.getAiModels(),
    enabled: isAuthenticated,
  })

  const healthQuery = useQuery({
    queryKey: queryKeys.admin.healthServices(),
    queryFn: () => adminService.getServicesHealth(),
    enabled: isAuthenticated,
  })

  return {
    overview: overviewQuery.data || null,
    workspaces: workspacesQuery.data?.data || [],
    workspacesPagination: workspacesQuery.data?.pagination,
    isWorkspacesFetching: workspacesQuery.isFetching,
    aiModels: aiModelsQuery.data || null,
    servicesHealth: healthQuery.data || null,
    isLoading:
      overviewQuery.isLoading ||
      workspacesQuery.isLoading ||
      aiModelsQuery.isLoading,
    isCheckingHealth: healthQuery.isFetching,
    runHealthCheck: healthQuery.refetch,
  }
}
