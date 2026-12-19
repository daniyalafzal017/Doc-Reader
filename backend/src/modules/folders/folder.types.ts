import type {
  FolderMemberRole,
  FolderPermissionSet,
} from '../../shared/constants/roles.js'

export interface FolderRow {
  id: string
  workspace_id: string
  name: string
  description: string | null
  is_private: boolean
  creator_id: string | null
  creator_name?: string | null
  creator_email?: string | null
  creator_avatar?: string | null
  avatar?: string | null
  avatar_storage_key?: string | null
  cover_image?: string | null
  cover_storage_key?: string | null
  created_at: string
  updated_at: string
}

export interface FolderMemberDto {
  userId: string
  userRef?: string
  name: string
  email: string
  avatar: string
  role: FolderMemberRole | string
  addedAt: string
}

export interface FolderDocumentSummaryDto {
  id: string
  ref: string
  folderId: string
  folderRef: string
  workspaceId: string
  workspaceRef: string
  name: string
  extension: string
  fileCategory: string
  sizeBytes: number
  sizeFormatted: string
  type: string
  status: string
  storageBucket: string
  storageKey: string
  downloadUrl?: string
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
  ref: string
  workspaceId: string
  workspaceRef: string
  name: string
  avatar: string
  coverImage: string
  description: string
  isPrivate: boolean
  createdAt: string
  updatedAt: string
  filesCount: number
  membersCount: number
  creator: {
    id: string
    ref?: string
    name: string
    email: string
    avatar: string
  }
  currentUserRole?: FolderMemberRole | string | null
  permissions: FolderPermissionSet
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
