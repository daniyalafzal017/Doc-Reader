import type {
  Workspace,
  WorkspaceMember,
  WorkspaceFolder,
  WorkspaceColorTheme,
} from '../../../data/mockDb'

export type { Workspace, WorkspaceMember, WorkspaceFolder, WorkspaceColorTheme }

export interface CreateWorkspacePayload {
  name: string
  description?: string
  plan?: string
}

export interface WorkspaceMetrics {
  totalFolders: number
  totalFiles: number
  storageUsedBytes: number
  storageQuotaBytes: number
  complianceStatus: string
}
