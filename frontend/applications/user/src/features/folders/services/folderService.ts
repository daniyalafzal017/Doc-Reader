import { apiClient, mockDb } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type {
  WorkspaceFolder,
  DocumentItem,
  FolderMember,
  UploadDocumentPayload,
  AddFolderMemberPayload,
} from '../types'

export const folderService = {
  // Get folder details by ID
  getFolderById: async (folderId: string): Promise<WorkspaceFolder> => {
    return apiClient.get<WorkspaceFolder>(
      API_ENDPOINTS.FOLDERS.DETAIL(folderId),
      () => {
        const folder = mockDb.getFolderById(folderId)
        if (!folder) throw new Error(`Folder ${folderId} not found`)
        return folder
      }
    )
  },

  // Get documents inside folder
  getFolderDocuments: async (folderId: string): Promise<DocumentItem[]> => {
    return apiClient.get<DocumentItem[]>(
      API_ENDPOINTS.FOLDERS.DOCUMENTS(folderId),
      () => mockDb.getFolderContent(folderId)
    )
  },

  // Get members of folder
  getFolderMembers: async (folderId: string): Promise<FolderMember[]> => {
    return apiClient.get<FolderMember[]>(
      API_ENDPOINTS.FOLDERS.MEMBERS(folderId),
      () => mockDb.getFolderMembers(folderId)
    )
  },

  // Upload/add document to folder
  uploadDocument: async (
    folderId: string,
    payload: UploadDocumentPayload
  ): Promise<DocumentItem> => {
    return apiClient.post<DocumentItem, UploadDocumentPayload>(
      API_ENDPOINTS.DOCUMENTS.UPLOAD,
      payload,
      () => {
        const currentUser = mockDb.getCurrentUser()
        const newDoc = mockDb.addDocumentToFolder(folderId, {
          ...payload,
          authorId: currentUser.id,
        })
        if (!newDoc) throw new Error('Failed to upload document')
        return newDoc
      }
    )
  },

  // Add or update member in folder
  addFolderMember: async (
    folderId: string,
    payload: AddFolderMemberPayload
  ): Promise<FolderMember> => {
    return apiClient.post<FolderMember, AddFolderMemberPayload>(
      API_ENDPOINTS.FOLDERS.ADD_MEMBER(folderId),
      payload,
      () => {
        const member = mockDb.addMemberToFolder(folderId, payload.userId, payload.role)
        if (!member) throw new Error('Failed to add folder member')
        return member
      }
    )
  },
}
