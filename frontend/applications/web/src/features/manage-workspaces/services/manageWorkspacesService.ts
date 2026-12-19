import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type { PaginatedResponse, PaginationQueryParams } from '../../../types/models'
import type {
  WorkspaceWithUserMeta,
  WorkspaceDetailWithUserMeta,
  DeleteWorkspaceResponse,
  LeaveWorkspaceResponse,
} from '../types'

export const manageWorkspacesService = {
  async getUserWorkspaces(
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<WorkspaceWithUserMeta>> {
    return apiClient.get<PaginatedResponse<WorkspaceWithUserMeta>>(
      withPagination(API_ENDPOINTS.WORKSPACES.LIST, params)
    )
  },

  async getWorkspaceDetail(
    workspaceId: string
  ): Promise<WorkspaceDetailWithUserMeta | null> {
    return apiClient.get<WorkspaceDetailWithUserMeta>(
      API_ENDPOINTS.WORKSPACES.DETAIL(workspaceId)
    )
  },

  async deleteWorkspace(workspaceId: string): Promise<DeleteWorkspaceResponse> {
    return apiClient.delete<DeleteWorkspaceResponse>(
      API_ENDPOINTS.WORKSPACES.DELETE(workspaceId)
    )
  },

  async bulkDeleteWorkspaces(workspaceIds: string[]): Promise<{
    deletedCount: number
    skippedCount: number
    deletedIds: string[]
    errors: string[]
  }> {
    return apiClient.post(API_ENDPOINTS.WORKSPACES.BULK_DELETE, {
      workspaceIds,
    })
  },

  async leaveWorkspace(
    workspaceId: string,
    userId: string
  ): Promise<LeaveWorkspaceResponse> {
    return apiClient.post<LeaveWorkspaceResponse, { userId: string }>(
      API_ENDPOINTS.WORKSPACES.LEAVE(workspaceId),
      { userId }
    )
  },
}
