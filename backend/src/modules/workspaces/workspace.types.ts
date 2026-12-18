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
  storage_quota_bytes: string
  storage_used_bytes: string
  created_at: string
  updated_at: string
}

export interface WorkspaceMemberDto {
  userId: string
  name: string
  email: string
  avatar: string
  workspaceRole: WorkspaceRole | string
  joinedAt: string
  status: string
}

export interface WorkspaceFolderSummaryDto {
  id: string
  workspaceId: string
  name: string
  description: string
  isPrivate: boolean
  createdAt: string
  updatedAt: string
  filesCount: number
  content: unknown[]
  members: unknown[]
}

export interface WorkspaceDto {
  id: string
  ownerId: string
  name: string
  slug: string
  description: string
  avatar: string
  iconName: string
  color: WorkspaceColorTheme
  plan: string
  storageQuotaBytes: number
  storageUsedBytes: number
  createdAt: string
  updatedAt: string
  currentUserRole: WorkspaceRole | string
  accessibleFoldersCount: number
  accessibleFolders: WorkspaceFolderSummaryDto[]
  members: WorkspaceMemberDto[]
  folders: WorkspaceFolderSummaryDto[]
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
