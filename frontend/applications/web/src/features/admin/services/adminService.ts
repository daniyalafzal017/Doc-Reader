import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type {
  AdminOverview,
  AiModelsCatalog,
  PaginatedResponse,
  PaginationQueryParams,
  ServicesHealth,
  Workspace,
} from '../../../types/models'

export const adminService = {
  getOverview: (): Promise<AdminOverview> =>
    apiClient.get<AdminOverview>(API_ENDPOINTS.ADMIN.OVERVIEW),

  getWorkspaces: (params?: PaginationQueryParams): Promise<PaginatedResponse<Workspace>> =>
    apiClient.get<PaginatedResponse<Workspace>>(
      withPagination(API_ENDPOINTS.WORKSPACES.LIST, params)
    ),

  getAiModels: (): Promise<AiModelsCatalog> =>
    apiClient.get<AiModelsCatalog>(API_ENDPOINTS.AI.MODELS),

  getServicesHealth: (): Promise<ServicesHealth> =>
    apiClient.get<ServicesHealth>(API_ENDPOINTS.HEALTH.SERVICES),
}
