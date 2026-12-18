import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { folderService } from '../services/folderService'
import type { UploadDocumentPayload, AddFolderMemberPayload } from '../types'

export const useFolderDetail = (folderId?: string) => {
  const queryClient = useQueryClient()

  // Query: Folder metadata
  const folderQuery = useQuery({
    queryKey: ['folder', folderId],
    queryFn: () => (folderId ? folderService.getFolderById(folderId) : null),
    enabled: Boolean(folderId),
  })

  // Query: Documents in folder
  const documentsQuery = useQuery({
    queryKey: ['folder-docs', folderId],
    queryFn: () => (folderId ? folderService.getFolderDocuments(folderId) : []),
    enabled: Boolean(folderId),
  })

  // Query: Members of folder
  const membersQuery = useQuery({
    queryKey: ['folder-members', folderId],
    queryFn: () => (folderId ? folderService.getFolderMembers(folderId) : []),
    enabled: Boolean(folderId),
  })

  // Mutation: Upload document
  const uploadMutation = useMutation({
    mutationFn: (payload: UploadDocumentPayload) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.uploadDocument(folderId, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folder-docs', folderId] })
      queryClient.invalidateQueries({ queryKey: ['folder', folderId] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  // Mutation: Add member
  const addMemberMutation = useMutation({
    mutationFn: (payload: AddFolderMemberPayload) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.addFolderMember(folderId, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['folder-members', folderId] })
    },
  })

  return {
    folder: folderQuery.data || null,
    documents: documentsQuery.data || [],
    members: membersQuery.data || [],
    isLoading: folderQuery.isLoading || documentsQuery.isLoading,
    isError: folderQuery.isError,
    uploadDocument: uploadMutation.mutateAsync,
    isUploading: uploadMutation.isPending,
    addMember: addMemberMutation.mutateAsync,
    isAddingMember: addMemberMutation.isPending,
  }
}
