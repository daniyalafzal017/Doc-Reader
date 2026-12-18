import type {
  Workspace,
  WorkspaceMember,
  WorkspaceFolder,
  WorkspaceColorTheme,
} from '../../../types/models'

export type { Workspace, WorkspaceMember, WorkspaceFolder, WorkspaceColorTheme }

export interface CreateWorkspacePayload {
  name: string
  description?: string
  plan?: string
  iconName?: 'Layers' | 'Sparkles' | 'ShieldCheck'
}

export interface CreateFolderPayload {
  name: string
  description?: string
  isPrivate?: boolean
}
