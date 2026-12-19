import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS, withPagination } from '../../../api/endpoints'
import type { PaginatedResponse, PaginationQueryParams } from '../../../types/models'
import type {
  WorkspaceFolder,
  DocumentItem,
  FolderMember,
  FolderMemberRole,
  UserAccount,
  UploadFilePayload,
  AddFolderMemberPayload,
  UpdateFolderPayload,
} from '../types'

export const folderService = {
  getFolderById: async (folderId: string): Promise<WorkspaceFolder> => {
    return apiClient.get<WorkspaceFolder>(API_ENDPOINTS.FOLDERS.DETAIL(folderId))
  },

  updateFolder: async (
    folderId: string,
    payload: UpdateFolderPayload
  ): Promise<WorkspaceFolder> => {
    return apiClient.patch<WorkspaceFolder, UpdateFolderPayload>(
      API_ENDPOINTS.FOLDERS.UPDATE(folderId),
      payload
    )
  },

  deleteFolder: async (folderId: string): Promise<{ success: boolean; id: string }> => {
    return apiClient.delete<{ success: boolean; id: string }>(
      API_ENDPOINTS.FOLDERS.DELETE(folderId)
    )
  },

  getFolderDocuments: async (
    folderId: string,
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<DocumentItem>> => {
    return apiClient.get<PaginatedResponse<DocumentItem>>(
      withPagination(API_ENDPOINTS.FOLDERS.DOCUMENTS(folderId), params)
    )
  },

  getFolderMembers: async (
    folderId: string,
    params?: PaginationQueryParams
  ): Promise<PaginatedResponse<FolderMember>> => {
    return apiClient.get<PaginatedResponse<FolderMember>>(
      withPagination(API_ENDPOINTS.FOLDERS.MEMBERS(folderId), params)
    )
  },

  uploadFile: async (
    folderId: string,
    payload: UploadFilePayload
  ): Promise<DocumentItem> => {
    const formData = new FormData()
    formData.append('folderId', folderId)
    if (payload.workspaceId) formData.append('workspaceId', payload.workspaceId)
    if (payload.summary) formData.append('summary', payload.summary)
    if (payload.tags && payload.tags.length > 0) {
      formData.append('tags', payload.tags.join(','))
    }
    formData.append('file', payload.file)

    return apiClient.postFormData<DocumentItem>(
      API_ENDPOINTS.DOCUMENTS.UPLOAD,
      formData
    )
  },

  getDownloadUrl: async (
    documentId: string
  ): Promise<{ id: string; name: string; url: string }> => {
    return apiClient.get<{ id: string; name: string; url: string }>(
      API_ENDPOINTS.DOCUMENTS.DOWNLOAD_URL(documentId)
    )
  },

  getFileTextContent: async (documentId: string): Promise<string> => {
    return apiClient.getText(API_ENDPOINTS.DOCUMENTS.CONTENT(documentId))
  },

  deleteDocument: async (
    documentId: string
  ): Promise<{ success: boolean; id: string }> => {
    return apiClient.delete<{ success: boolean; id: string }>(
      API_ENDPOINTS.DOCUMENTS.DELETE(documentId)
    )
  },

  bulkMoveFiles: async (
    fileIds: string[],
    targetFolderId: string
  ): Promise<{
    movedCount: number
    skippedCount: number
    movedIds: string[]
    targetFolderId: string
    targetWorkspaceId: string
  }> => {
    return apiClient.post(API_ENDPOINTS.DOCUMENTS.BULK_MOVE, {
      fileIds,
      targetFolderId,
    })
  },

  bulkDeleteFiles: async (
    fileIds: string[],
    permanent = false
  ): Promise<{
    deletedCount: number
    skippedCount: number
    deletedIds: string[]
    errors: string[]
  }> => {
    return apiClient.post(API_ENDPOINTS.DOCUMENTS.BULK_DELETE, {
      fileIds,
      permanent,
    })
  },

  bulkMoveFolders: async (
    folderIds: string[],
    targetWorkspaceId: string
  ): Promise<{
    movedCount: number
    skippedCount: number
    movedIds: string[]
    targetWorkspaceId: string
  }> => {
    return apiClient.post(API_ENDPOINTS.FOLDERS.BULK_MOVE, {
      folderIds,
      targetWorkspaceId,
    })
  },

  bulkDeleteFolders: async (
    folderIds: string[]
  ): Promise<{
    deletedCount: number
    skippedCount: number
    deletedIds: string[]
    errors: string[]
  }> => {
    return apiClient.post(API_ENDPOINTS.FOLDERS.BULK_DELETE, {
      folderIds,
    })
  },

  addFolderMember: async (
    folderId: string,
    payload: AddFolderMemberPayload
  ): Promise<FolderMember> => {
    return apiClient.post<FolderMember, AddFolderMemberPayload>(
      API_ENDPOINTS.FOLDERS.ADD_MEMBER(folderId),
      payload
    )
  },

  updateFolderMemberRole: async (
    folderId: string,
    userId: string,
    role: FolderMemberRole
  ): Promise<FolderMember> => {
    return apiClient.patch<FolderMember, { role: FolderMemberRole }>(
      API_ENDPOINTS.FOLDERS.UPDATE_MEMBER_ROLE(folderId, userId),
      { role }
    )
  },

  removeFolderMember: async (
    folderId: string,
    userId: string
  ): Promise<{ success: boolean }> => {
    return apiClient.delete<{ success: boolean }>(
      API_ENDPOINTS.FOLDERS.REMOVE_MEMBER(folderId, userId)
    )
  },

  uploadFolderAvatar: async (
    folderId: string,
    file: File
  ): Promise<WorkspaceFolder> => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.postFormData<WorkspaceFolder>(
      API_ENDPOINTS.FOLDERS.AVATAR_UPLOAD(folderId),
      formData
    )
  },

  removeFolderAvatar: async (folderId: string): Promise<WorkspaceFolder> => {
    return apiClient.delete<WorkspaceFolder>(
      API_ENDPOINTS.FOLDERS.AVATAR_DELETE(folderId)
    )
  },

  uploadFolderCover: async (
    folderId: string,
    file: File
  ): Promise<WorkspaceFolder> => {
    const formData = new FormData()
    formData.append('file', file)
    return apiClient.postFormData<WorkspaceFolder>(
      API_ENDPOINTS.FOLDERS.COVER_UPLOAD(folderId),
      formData
    )
  },

  removeFolderCover: async (folderId: string): Promise<WorkspaceFolder> => {
    return apiClient.delete<WorkspaceFolder>(
      API_ENDPOINTS.FOLDERS.COVER_DELETE(folderId)
    )
  },

  listUsers: async (
    params?: PaginationQueryParams | string
  ): Promise<PaginatedResponse<UserAccount>> => {
    const queryParams =
      typeof params === 'string' ? { search: params } : params
    return apiClient.get<PaginatedResponse<UserAccount>>(
      withPagination(API_ENDPOINTS.USERS.LIST, queryParams)
    )
  },
}
