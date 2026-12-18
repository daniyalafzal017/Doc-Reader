import type { Workspace, WorkspaceFolder, WorkspaceMember, WorkspaceRole, FolderMemberRole } from '../../../data/mockDb'

export type { WorkspaceRole, WorkspaceMember, WorkspaceFolder, Workspace, FolderMemberRole }

export interface WorkspaceWithUserMeta extends Workspace {
  currentUserRole: WorkspaceRole
  accessibleFoldersCount: number
}

export interface WorkspaceDetailWithUserMeta extends Workspace {
  currentUserRole: WorkspaceRole
  accessibleFolders: WorkspaceFolder[]
}

export interface DeleteWorkspaceResponse {
  success: boolean
  message: string
}

export interface LeaveWorkspaceResponse {
  success: boolean
  message: string
}
