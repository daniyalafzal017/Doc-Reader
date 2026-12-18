import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type {
  PaginatedResponse,
  PaginationQueryParams,
  WorkspaceMember,
} from '../../../types/models'
import type {
  Workspace,
  WorkspaceFolder,
  CreateWorkspacePayload,
  CreateFolderPayload,
} from '../types'

export const workspaceService = {
  getWorkspaces: async (
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<Workspace>> => {
    return apiClient.get<PaginatedResponse<Workspace>>(
      withPagination(API_ENDPOINTS.WORKSPACES.LIST, params)
    )
  },

  getWorkspaceById: async (workspaceId: string): Promise<Workspace> => {
    return apiClient.get<Workspace>(API_ENDPOINTS.WORKSPACES.DETAIL(workspaceId))
  },

  getFolders: async (
    workspaceId: string,
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<WorkspaceFolder>> => {
    return apiClient.get<PaginatedResponse<WorkspaceFolder>>(
      withPagination(API_ENDPOINTS.FOLDERS.BY_WORKSPACE(workspaceId), params)
    )
  },

  getMembers: async (
    workspaceId: string,
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<WorkspaceMember>> => {
    return apiClient.get<PaginatedResponse<WorkspaceMember>>(
      withPagination(API_ENDPOINTS.WORKSPACES.MEMBERS(workspaceId), params)
    )
  },

  createFolder: async (
    workspaceId: string,
    data: CreateFolderPayload
  ): Promise<WorkspaceFolder> => {
    return apiClient.post<WorkspaceFolder, CreateFolderPayload>(
      API_ENDPOINTS.FOLDERS.CREATE(workspaceId),
      data
    )
  },

  createWorkspace: async (payload: CreateWorkspacePayload): Promise<Workspace> => {
    return apiClient.post<Workspace, CreateWorkspacePayload>(
      API_ENDPOINTS.WORKSPACES.CREATE,
      payload
    )
  },

  uploadWorkspaceAvatar: async (
    workspaceId: string,
    file: File
  ): Promise<Workspace> => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.postFormData<Workspace>(
      API_ENDPOINTS.WORKSPACES.AVATAR_UPLOAD(workspaceId),
      formData
    )
  },

  removeWorkspaceAvatar: async (workspaceId: string): Promise<Workspace> => {
    return apiClient.delete<Workspace>(
      API_ENDPOINTS.WORKSPACES.AVATAR_DELETE(workspaceId)
    )
  },

  uploadWorkspaceCover: async (
    workspaceId: string,
    file: File
  ): Promise<Workspace> => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.postFormData<Workspace>(
      API_ENDPOINTS.WORKSPACES.COVER_UPLOAD(workspaceId),
      formData
    )
  },

  removeWorkspaceCover: async (workspaceId: string): Promise<Workspace> => {
    return apiClient.delete<Workspace>(
      API_ENDPOINTS.WORKSPACES.COVER_DELETE(workspaceId)
    )
  },
}
