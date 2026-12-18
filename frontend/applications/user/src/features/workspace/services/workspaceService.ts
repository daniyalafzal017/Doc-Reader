import { apiClient, mockDb } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { Workspace, WorkspaceFolder, CreateWorkspacePayload } from '../types'

export const workspaceService = {
  // Get all workspaces for current user
  getAllWorkspaces: async (): Promise<Workspace[]> => {
    return apiClient.get<Workspace[]>(API_ENDPOINTS.WORKSPACES.LIST, () =>
      mockDb.getWorkspaces()
    )
  },

  // Get single workspace by ID
  getWorkspaceById: async (workspaceId: string): Promise<Workspace> => {
    return apiClient.get<Workspace>(
      API_ENDPOINTS.WORKSPACES.DETAIL(workspaceId),
      () => {
        const ws = mockDb.getWorkspaceById(workspaceId)
        if (!ws) throw new Error(`Workspace not found: ${workspaceId}`)
        return ws
      }
    )
  },

  // Get folders for workspace
  getFolders: async (workspaceId: string): Promise<WorkspaceFolder[]> => {
    return apiClient.get<WorkspaceFolder[]>(
      API_ENDPOINTS.FOLDERS.BY_WORKSPACE(workspaceId),
      () => mockDb.getFoldersByWorkspaceId(workspaceId)
    )
  },

  // Create folder inside workspace
  createFolder: async (
    workspaceId: string,
    data: { name: string; description: string; isPrivate?: boolean }
  ): Promise<WorkspaceFolder> => {
    return apiClient.post<WorkspaceFolder>(
      API_ENDPOINTS.FOLDERS.CREATE(workspaceId),
      data,
      () => {
        const currentUser = mockDb.getCurrentUser()
        const newFolder = mockDb.createFolder(workspaceId, {
          ...data,
          creatorId: currentUser.id,
        })
        if (!newFolder) throw new Error('Could not create folder')
        return newFolder
      }
    )
  },

  // Create new workspace
  createWorkspace: async (payload: CreateWorkspacePayload): Promise<Workspace> => {
    return apiClient.post<Workspace, CreateWorkspacePayload>(
      API_ENDPOINTS.WORKSPACES.CREATE,
      payload,
      () => {
        const currentUser = mockDb.getCurrentUser()
        const newWs: Workspace = {
          id: `ws-${Date.now()}`,
          ownerId: currentUser.id,
          name: payload.name,
          slug: payload.name.toLowerCase().replace(/\s+/g, '-'),
          description: payload.description || 'New collaborative workspace',
          avatar: '',
          iconName: 'Layers',
          plan: payload.plan || 'Pro Tenant',
          storageQuotaBytes: 50 * 1024 * 1024 * 1024,
          storageUsedBytes: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          color: {
            gradient: 'bg-gradient-to-br from-indigo-500 to-purple-600',
            bgSoft: 'bg-indigo-500/15',
            text: 'text-indigo-500',
            border: 'border-indigo-500/30',
            activeGlow: 'ring-2 ring-indigo-500/60',
          },
          members: [
            {
              userId: currentUser.id,
              name: currentUser.name,
              email: currentUser.email,
              avatar: currentUser.avatar,
              workspaceRole: 'creator',
              joinedAt: new Date().toISOString(),
              status: 'active',
            },
          ],
          folders: [],
        }
        mockDb.getWorkspaces().push(newWs)
        return newWs
      }
    )
  },
}
