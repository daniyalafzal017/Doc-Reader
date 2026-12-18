import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { workspaceService } from '../services/workspaceService'
import type { Workspace, WorkspaceFolder } from '../types'

export const useWorkspace = (workspaceId?: string) => {
  const queryClient = useQueryClient()

  // Query: Workspace list
  const workspacesQuery = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => workspaceService.getAllWorkspaces(),
  })

  // Query: Current workspace detail
  const currentWorkspaceQuery = useQuery({
    queryKey: ['workspace', workspaceId],
    queryFn: () => (workspaceId ? workspaceService.getWorkspaceById(workspaceId) : null),
    enabled: Boolean(workspaceId),
  })

  // Mutation: Create Folder
  const createFolderMutation = useMutation({
    mutationFn: (data: { name: string; description: string; isPrivate?: boolean }) => {
      if (!workspaceId) throw new Error('No workspace selected')
      return workspaceService.createFolder(workspaceId, data)
    },
    onSuccess: (newFolder) => {
      queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  // Derived metrics
  const workspace = currentWorkspaceQuery.data || null
  const totalFiles = workspace
    ? workspace.folders.reduce((acc, f) => acc + (f.filesCount || f.content?.length || 0), 0)
    : 0

  return {
    workspaces: workspacesQuery.data || [],
    workspace,
    isLoading: currentWorkspaceQuery.isLoading || workspacesQuery.isLoading,
    isError: currentWorkspaceQuery.isError,
    error: currentWorkspaceQuery.error,
    totalFiles,
    createFolder: createFolderMutation.mutateAsync,
    isCreatingFolder: createFolderMutation.isPending,
  }
}
