import type { WorkspaceRole } from '../../shared/constants/roles.js'
import type { WorkspaceColorTheme } from '../../shared/types/common.types.js'

export interface WorkspaceRow {
  id: string
  owner_id: string | null
  name: string
  slug: string
  description: string | null
  plan: string
  icon_name: string
  color_index: number
  avatar?: string | null
  avatar_storage_key?: string | null
  cover_image?: string | null
  cover_storage_key?: string | null
  storage_quota_bytes: string
  storage_used_bytes: string
  created_at: string
  updated_at: string
}

export interface WorkspaceMemberDto {
  userId: string
  userRef?: string
  name: string
  email: string
  avatar: string
  workspaceRole: WorkspaceRole | string
  joinedAt: string
  status: string
}

export interface WorkspaceDto {
  id: string
  ref: string
  ownerId: string
  name: string
  slug: string
  description: string
  avatar: string
  coverImage?: string
  iconName: string
  color: WorkspaceColorTheme
  plan: string
  storageQuotaBytes: number
  storageUsedBytes: number
  createdAt: string
  updatedAt: string
  currentUserRole: WorkspaceRole | string
  defaultFolderId: string | null
  defaultFolderRef: string | null
  foldersCount: number
  membersCount: number
  filesCount: number
}

export interface CreateWorkspaceInput {
  name: string
  description?: string
  plan?: string
  iconName?: string
}

export interface UpdateWorkspaceInput {
  name?: string
  description?: string
  plan?: string
}

export interface AddWorkspaceMemberInput {
  userId?: string
  email?: string
  workspaceRole?: WorkspaceRole
}
