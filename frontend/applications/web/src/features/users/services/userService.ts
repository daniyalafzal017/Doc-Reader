import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type {
  PaginatedResponse,
  PaginationQueryParams,
  UserAccount,
} from '../../../types/models'

export interface SharedWorkspaceSummary {
  id: string
  ref?: string
  name: string
  slug: string
  plan: string
  iconName: string
  foldersCount: number
}

export interface SharedFolderSummary {
  id: string
  ref?: string
  workspaceId: string
  workspaceRef?: string
  workspaceName: string
  name: string
  isPrivate: boolean
  filesCount: number
}

export interface SharedResourcesResponse {
  workspaces: SharedWorkspaceSummary[]
  folders: SharedFolderSummary[]
}

export const userService = {
  listUsers: async (
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<UserAccount>> => {
    return apiClient.get<PaginatedResponse<UserAccount>>(
      withPagination(API_ENDPOINTS.USERS.LIST, params)
    )
  },

  getUserById: async (userId: string): Promise<UserAccount> => {
    return apiClient.get<UserAccount>(API_ENDPOINTS.USERS.DETAIL(userId))
  },

  getSharedResources: async (userId: string): Promise<SharedResourcesResponse> => {
    return apiClient.get<SharedResourcesResponse>(
      API_ENDPOINTS.USERS.SHARED(userId)
    )
  },
}
