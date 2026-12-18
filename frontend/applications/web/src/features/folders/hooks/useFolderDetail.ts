import {
  keepPreviousData,
  useInfiniteQuery,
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
  UpdateFolderPayload,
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

  const updateFolderMutation = useMutation({
    mutationFn: (payload: UpdateFolderPayload) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.updateFolder(folderId, payload)
    },
    onSuccess: invalidateFolderScope,
  })

  const deleteFolderMutation = useMutation({
    mutationFn: () => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.deleteFolder(folderId)
    },
    onSuccess: invalidateFolderScope,
  })

  const uploadFolderAvatarMutation = useMutation({
    mutationFn: (file: File) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.uploadFolderAvatar(folderId, file)
    },
    onSuccess: invalidateFolderScope,
  })

  const removeFolderAvatarMutation = useMutation({
    mutationFn: () => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.removeFolderAvatar(folderId)
    },
    onSuccess: invalidateFolderScope,
  })

  const uploadFolderCoverMutation = useMutation({
    mutationFn: (file: File) => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.uploadFolderCover(folderId, file)
    },
    onSuccess: invalidateFolderScope,
  })

  const removeFolderCoverMutation = useMutation({
    mutationFn: () => {
      if (!folderId) throw new Error('No folder selected')
      return folderService.removeFolderCover(folderId)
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
    updateFolder: updateFolderMutation.mutateAsync,
    isUpdatingFolder: updateFolderMutation.isPending,
    deleteFolder: deleteFolderMutation.mutateAsync,
    isDeletingFolder: deleteFolderMutation.isPending,
    uploadFolderAvatar: uploadFolderAvatarMutation.mutateAsync,
    isUploadingFolderAvatar: uploadFolderAvatarMutation.isPending,
    removeFolderAvatar: removeFolderAvatarMutation.mutateAsync,
    isRemovingFolderAvatar: removeFolderAvatarMutation.isPending,
    uploadFolderCover: uploadFolderCoverMutation.mutateAsync,
    isUploadingFolderCover: uploadFolderCoverMutation.isPending,
    removeFolderCover: removeFolderCoverMutation.mutateAsync,
    isRemovingFolderCover: removeFolderCoverMutation.isPending,
  }
}

export const useInfiniteFolderDocuments = (
  folderId?: string,
  options: { limit?: number; search?: string } = {}
) => {
  const limit = options.limit ?? 12
  const search = options.search?.trim() || undefined

  const infiniteQuery = useInfiniteQuery({
    queryKey: ['folders', 'docs-infinite', folderId || '', { limit, search: search || '' }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      folderService.getFolderDocuments(folderId!, {
        page: pageParam,
        limit,
        search,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage ? lastPage.pagination.page + 1 : undefined,
    enabled: Boolean(folderId),
  })

  const pages = infiniteQuery.data?.pages || []
  const documents = pages.flatMap((p) => p.data)
  const lastPagination = pages[pages.length - 1]?.pagination

  return {
    documents,
    totalCount: lastPagination?.total ?? documents.length,
    hasNextPage: Boolean(infiniteQuery.hasNextPage),
    isLoading: infiniteQuery.isLoading,
    isFetchingNextPage: infiniteQuery.isFetchingNextPage,
    fetchNextPage: infiniteQuery.fetchNextPage,
    refetch: infiniteQuery.refetch,
  }
}
