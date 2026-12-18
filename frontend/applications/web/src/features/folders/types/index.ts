import type {
  WorkspaceFolder,
  DocumentItem,
  FolderMember,
  FolderMemberRole,
} from '../../../data/mockDb'

export type { WorkspaceFolder, DocumentItem, FolderMember, FolderMemberRole }

export interface UploadDocumentPayload {
  name: string
  extension: string
  sizeBytes: number
  type: string
  summary: string
  tags: string[]
}

export interface AddFolderMemberPayload {
  userId: string
  role: FolderMemberRole
}
