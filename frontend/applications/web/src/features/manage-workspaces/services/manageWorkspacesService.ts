import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import { mockDb } from '../../../data/mockDb'
import type {
  WorkspaceWithUserMeta,
  WorkspaceDetailWithUserMeta,
  DeleteWorkspaceResponse,
  LeaveWorkspaceResponse,
} from '../types'

export const manageWorkspacesService = {
  /**
   * Fetch all workspaces the specified user belongs to with role and accessible folder counts
   */
  async getUserWorkspaces(userId: string): Promise<WorkspaceWithUserMeta[]> {
    return apiClient.get<WorkspaceWithUserMeta[]>(
      API_ENDPOINTS.WORKSPACES.LIST,
      () => mockDb.getUserWorkspacesWithMeta(userId)
    )
  },

  /**
   * Fetch a single workspace with user-specific accessible folders and computed role
   */
  async getWorkspaceDetail(
    workspaceId: string,
    userId: string
  ): Promise<WorkspaceDetailWithUserMeta | null> {
    return apiClient.get<WorkspaceDetailWithUserMeta | null>(
      API_ENDPOINTS.WORKSPACES.DETAIL(workspaceId),
      () => mockDb.getWorkspaceWithUserMeta(workspaceId, userId)
    )
  },

  /**
   * Delete a workspace. Allowed ONLY if the user is the creator.
   */
  async deleteWorkspace(
    workspaceId: string,
    userId: string
  ): Promise<DeleteWorkspaceResponse> {
    return apiClient.delete<DeleteWorkspaceResponse>(
      API_ENDPOINTS.WORKSPACES.DELETE(workspaceId),
      () => mockDb.deleteWorkspace(workspaceId, userId)
    )
  },

  /**
   * Leave a workspace. Available to any member.
   */
  async leaveWorkspace(
    workspaceId: string,
    userId: string
  ): Promise<LeaveWorkspaceResponse> {
    return apiClient.post<LeaveWorkspaceResponse>(
      `/api/workspaces/${workspaceId}/leave`,
      { userId },
      () => mockDb.leaveWorkspace(workspaceId, userId)
    )
  },
}
