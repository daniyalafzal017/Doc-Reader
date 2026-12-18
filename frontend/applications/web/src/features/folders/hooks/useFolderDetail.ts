import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { queryKeys } from '../../../config/queryKeys'
import { folderService } from '../services/folderService'
import type { PaginationQueryParams } from '../../../types/models'
import type {
  UploadFilePayload,
  AddFolderMemberPayload,
  FolderMemberRole,
} from '../types'

export const useUsers = (
  params?: PaginationQueryParams | string,
  enabled = true
) => {
  const normalized: PaginationQueryParams =
    typeof params === 'string'
      ? { page: 1, limit: 20, search: params }
      : { page: params?.page ?? 1, limit: params?.limit ?? 20, search: params?.search }

  const query = useQuery({
    queryKey: queryKeys.users.list(normalized),
    queryFn: () => folderService.listUsers(normalized),
    enabled,
    placeholderData: keepPreviousData,
  })

  return {
    ...query,
    users: query.data?.data || [],
    pagination: query.data?.pagination,
  }
}

export interface UseFolderDetailOptions {
  docsParams?: PaginationQueryParams
  membersParams?: PaginationQueryParams
}

export const useFolderDetail = (
  folderId?: string,
  options: UseFolderDetailOptions = {}
) => {
  const queryClient = useQueryClient()
  const docsParams = options.docsParams ?? { page: 1, limit: 12 }
  const membersParams = options.membersParams ?? { page: 1, limit: 20 }

  const folderQuery = useQuery({
    queryKey: queryKeys.folders.detail(folderId),
    queryFn: () => folderService.getFolderById(folderId!),
    enabled: Boolean(folderId),
  })

  const documentsQuery = useQuery({
    queryKey: queryKeys.folders.docs(folderId, docsParams),
    queryFn: () => folderService.getFolderDocuments(folderId!, docsParams),
    enabled: Boolean(folderId),
    placeholderData: keepPreviousData,
  })

  const membersQuery = useQuery({
    queryKey: queryKeys.folders.members(folderId, membersParams),
    queryFn: () => folderService.getFolderMembers(folderId!, membersParams),
    enabled: Boolean(folderId),
    placeholderData: keepPreviousData,
  })

  const invalidateFolderScope = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.detail(folderId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.docsAll(folderId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.membersAll(folderId) })
    queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
    queryClient.invalidateQueries({ queryKey: queryKeys.trash.all() })
  }

  const uploadMutation = useMutation({
    mutationFn: (payload: UploadFilePayload) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.uploadFile(folderId, payload)
    },
    onSuccess: invalidateFolderScope,
  })

  const deleteDocumentMutation = useMutation({
    mutationFn: (documentId: string) => folderService.deleteDocument(documentId),
    onSuccess: invalidateFolderScope,
  })

  const addMemberMutation = useMutation({
    mutationFn: (payload: AddFolderMemberPayload) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.addFolderMember(folderId, payload)
    },
    onSuccess: invalidateFolderScope,
  })

  const updateMemberRoleMutation = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: FolderMemberRole }) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.updateFolderMemberRole(folderId, userId, role)
    },
    onSuccess: invalidateFolderScope,
  })

  const removeMemberMutation = useMutation({
    mutationFn: (userId: string) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.removeFolderMember(folderId, userId)
    },
    onSuccess: invalidateFolderScope,
  })

  return {
    folder: folderQuery.data || null,
    documents: documentsQuery.data?.data || [],
    docsPagination: documentsQuery.data?.pagination,
    members: membersQuery.data?.data || [],
    membersPagination: membersQuery.data?.pagination,
    isLoading: folderQuery.isLoading || documentsQuery.isLoading,
    isDocsFetching: documentsQuery.isFetching,
    isMembersFetching: membersQuery.isFetching,
    isError: folderQuery.isError,
    error: folderQuery.error,
    uploadFile: uploadMutation.mutateAsync,
    isUploading: uploadMutation.isPending,
    deleteDocument: deleteDocumentMutation.mutateAsync,
    isDeletingDocument: deleteDocumentMutation.isPending,
    addMember: addMemberMutation.mutateAsync,
    isAddingMember: addMemberMutation.isPending,
    updateMemberRole: updateMemberRoleMutation.mutateAsync,
    removeMember: removeMemberMutation.mutateAsync,
  }
}
