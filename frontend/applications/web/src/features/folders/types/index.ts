import type {
  WorkspaceFolder,
  DocumentItem,
  FolderMember,
  FolderMemberRole,
  UserAccount,
} from '../../../types/models'

export type {
  WorkspaceFolder,
  DocumentItem,
  FolderMember,
  FolderMemberRole,
  UserAccount,
}

export interface UploadFilePayload {
  workspaceId?: string
  file: File
  summary?: string
  tags?: string[]
}

export interface AddFolderMemberPayload {
  userId?: string
  email?: string
  role: FolderMemberRole
}

export interface UpdateFolderPayload {
  name?: string
  description?: string
  isPrivate?: boolean
}
