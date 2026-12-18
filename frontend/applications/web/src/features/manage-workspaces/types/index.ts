import type {
  Workspace,
  WorkspaceFolder,
  WorkspaceMember,
  WorkspaceRole,
  FolderMemberRole,
} from '../../../types/models'

export type WorkspaceWithUserMeta = Workspace
export type WorkspaceDetailWithUserMeta = Workspace

export type {
  WorkspaceRole,
  WorkspaceMember,
  WorkspaceFolder,
  Workspace,
  FolderMemberRole,
}

export interface DeleteWorkspaceResponse {
  success: boolean
  message: string
}

export interface LeaveWorkspaceResponse {
  success: boolean
  message: string
}
