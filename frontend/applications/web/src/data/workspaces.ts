/**
 * Workspace data bridge connected directly to the global mock database (mockDb.ts).
 * Keeps 100% backward compatibility for all components while providing rich mockDb integration.
 */
import {
  mockDb,
  MOCK_WORKSPACES,
  type Workspace,
  type WorkspaceFolder,
  type WorkspaceColorTheme,
} from './mockDb'

export type UserWorkspace = Workspace
export type { WorkspaceFolder, WorkspaceColorTheme }

// Re-export full mockDb & all models
export * from './mockDb'

// Default export of workspaces from mockDb
export const WORKSPACES: UserWorkspace[] = MOCK_WORKSPACES

export const getWorkspaceById = (id?: string | null): UserWorkspace => {
  return mockDb.getWorkspaceById(id || '') || WORKSPACES[0]
}

export const getOnlyMeFolder = (workspace: UserWorkspace): WorkspaceFolder => {
  return mockDb.getOnlyMeFolder(workspace)
}
