import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { queryKeys } from '../../../config/queryKeys'
import { folderService } from '../../folders/services/folderService'
import {
  contentService,
  type UpdateContentPayload,
} from '../services/contentService'

export const useContentDetail = (folderId?: string, fileId?: string) => {
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuthStore()

  const fileQuery = useQuery({
    queryKey: queryKeys.documents.detail(fileId),
    queryFn: () => contentService.getFileById(fileId!),
    enabled: isAuthenticated && Boolean(fileId),
    retry: false,
  })

  const folderQuery = useQuery({
    queryKey: queryKeys.folders.detail(folderId),
    queryFn: () => folderService.getFolderById(folderId!),
    enabled: isAuthenticated && Boolean(folderId),
    retry: false,
  })

  const invalidateScope = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.documents.detail(fileId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.detail(folderId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.docsAll(folderId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.trash.all() })
  }

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateContentPayload) => {
      if (!fileId) throw new Error('No file selected')
      return contentService.updateFile(fileId, payload)
    },
    onSuccess: invalidateScope,
  })

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!fileId) throw new Error('No file selected')
      return contentService.deleteFile(fileId)
    },
    onSuccess: invalidateScope,
  })

  return {
    file: fileQuery.data || null,
    folder: folderQuery.data || null,
    isLoading: fileQuery.isLoading || folderQuery.isLoading,
    isError: fileQuery.isError || folderQuery.isError,
    error: fileQuery.error || folderQuery.error,
    updateFile: updateMutation.mutateAsync,
    isUpdatingFile: updateMutation.isPending,
    deleteFile: deleteMutation.mutateAsync,
    isDeletingFile: deleteMutation.isPending,
  }
}
