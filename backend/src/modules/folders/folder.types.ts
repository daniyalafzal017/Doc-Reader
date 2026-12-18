import type { FolderMemberRole } from '../../shared/constants/roles.js'

export interface FolderRow {
  id: string
  workspace_id: string
  name: string
  description: string | null
  is_private: boolean
  creator_id: string | null
  created_at: string
  updated_at: string
}

export interface FolderMemberDto {
  userId: string
  name: string
  email: string
  avatar: string
  role: FolderMemberRole | string
  addedAt: string
}

export interface FolderDocumentSummaryDto {
  id: string
  folderId: string
  workspaceId: string
  name: string
  extension: string
  fileCategory: string
  sizeBytes: number
  sizeFormatted: string
  type: string
  status: string
  storageBucket: string
  storageKey: string
  summary: string
  tags: unknown
  createdAt: string
  updatedAt: string
  author?: {
    id: string
    name: string
    email: string
    avatar: string
  }
}

export interface FolderDto {
  id: string
  workspaceId: string
  name: string
  description: string
  isPrivate: boolean
  createdAt: string
  updatedAt: string
  filesCount: number
  currentUserRole?: FolderMemberRole | string | null
  members: FolderMemberDto[]
  content: FolderDocumentSummaryDto[]
}

export interface CreateFolderInput {
  name: string
  description?: string
  isPrivate?: boolean
  members?: Array<{
    userId?: string
    email?: string
    role?: FolderMemberRole
  }>
}

export interface UpdateFolderInput {
  name?: string
  description?: string
  isPrivate?: boolean
}

export interface AddFolderMemberInput {
  userId?: string
  email?: string
  role: FolderMemberRole
}
