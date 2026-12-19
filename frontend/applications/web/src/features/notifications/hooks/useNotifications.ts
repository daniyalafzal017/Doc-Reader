import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { useUIStore } from '../../../store/useUIStore'
import { useOcrProgressStore } from '../../../store/useOcrProgressStore'
import { queryKeys } from '../../../config/queryKeys'
import { appRoutes } from '../../../utils/routes'
import type { OcrProgressEvent } from '../../ai/types'
import { workspaceService } from '../../workspace/services/workspaceService'
import { notificationService } from '../services/notificationService'
import type {
  NotificationItem,
  PaginatedResponse,
  PaginationQueryParams,
} from '../../../types/models'

export const useNotifications = (
  params: PaginationQueryParams = { page: 1, limit: 15 }
) => {
  const queryClient = useQueryClient()
  const { isAuthenticated, user } = useAuthStore()
  const showNotice = useUIStore((s) => s.showNotice)
  const location = useLocation()
  const navigate = useNavigate()

  const locationRef = useRef(location.pathname)
  const navigateRef = useRef(navigate)
  const showNoticeRef = useRef(showNotice)

  useEffect(() => {
    locationRef.current = location.pathname
  }, [location.pathname])

  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  useEffect(() => {
    showNoticeRef.current = showNotice
  }, [showNotice])

  const [isStreamConnected, setIsStreamConnected] = useState(false)

  const limit = params.limit ?? 15

  const listQuery = useInfiniteQuery({
    queryKey: ['notifications', 'infinite', { limit }],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      notificationService.listNotifications({ page: pageParam, limit }),
    getNextPageParam: (lastPage) =>
      lastPage.pagination.hasNextPage ? lastPage.pagination.page + 1 : undefined,
    enabled: isAuthenticated,
  })

  const unreadQuery = useQuery({
    queryKey: queryKeys.notifications.unreadCount(),
    queryFn: () => notificationService.getUnreadCount(),
    enabled: isAuthenticated,
  })

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setIsStreamConnected(false)
      return
    }

    const streamUrl = notificationService.getStreamUrl()
    const eventSource = new EventSource(streamUrl, { withCredentials: true })

    eventSource.addEventListener('connected', () => {
      setIsStreamConnected(true)
    })

    const refreshActiveKey = async (key: readonly unknown[]) => {
      await queryClient.invalidateQueries({ queryKey: key })
      await queryClient.refetchQueries({ queryKey: key, type: 'active' })
    }

    const redirectAwayFromRemovedFolder = async (
      removedFolderId: string | null,
      removedFolderRef?: string | null,
      workspaceIdHint?: string | null,
      workspaceRefHint?: string | null,
      noticeText?: string
    ) => {
      const path = locationRef.current
      const folderMatch =
        path.match(/^\/s\/([^/]+)\/f\/([^/]+)(?:\/c\/([^/]+))?/) ||
        path.match(/^\/workspaces\/([^/]+)\/folders\/([^/]+)(?:\/files\/([^/]+))?/)
      if (!folderMatch) return

      const currentWsId = decodeURIComponent(folderMatch[1])
      const currentFolderId = decodeURIComponent(folderMatch[2])
      const matchesRemovedFolder =
        (removedFolderId && currentFolderId === removedFolderId) ||
        (removedFolderRef && currentFolderId === removedFolderRef)
      if ((removedFolderId || removedFolderRef) && !matchesRemovedFolder) return

      showNoticeRef.current(
        noticeText || 'You were removed from this folder.',
        'warning'
      )

      const targetWsId = workspaceIdHint || currentWsId
      const targetWsRef = workspaceRefHint || targetWsId
      try {
        const foldersRes = await workspaceService.getFolders(targetWsId, {
          page: 1,
          limit: 10,
        })
        const nextFolder = foldersRes.data.find(
          (f) => f.id !== currentFolderId && f.ref !== currentFolderId
        )
        if (nextFolder) {
          navigateRef.current(appRoutes.folder(targetWsRef, nextFolder), {
            replace: true,
          })
          return
        }
      } catch {
        // Fallback to user workspaces if parent workspace folders fail
      }

      try {
        const wsRes = await workspaceService.getWorkspaces({ page: 1, limit: 10 })
        for (const ws of wsRes.data) {
          const defaultFldRef = ws.defaultFolderRef || ws.defaultFolderId
          if (
            defaultFldRef &&
            ws.defaultFolderId !== currentFolderId &&
            ws.defaultFolderRef !== currentFolderId
          ) {
            navigateRef.current(appRoutes.folder(ws, defaultFldRef), {
              replace: true,
            })
            return
          }
        }
        if (wsRes.data[0]) {
          navigateRef.current(appRoutes.workspaceOverview(wsRes.data[0]), {
            replace: true,
          })
          return
        }
      } catch {
        // Fallback to workspace directory
      }

      navigateRef.current('/manage-workspaces', { replace: true })
    }

    eventSource.addEventListener('notification', (event) => {
      try {
        const incoming = JSON.parse((event as MessageEvent).data) as NotificationItem

        queryClient.setQueryData<{ unreadCount: number }>(
          queryKeys.notifications.unreadCount(),
          (prev) => ({
            unreadCount: (prev?.unreadCount ?? 0) + (incoming.isRead ? 0 : 1),
          })
        )

        queryClient.setQueriesData<InfiniteData<PaginatedResponse<NotificationItem>>>(
          { queryKey: ['notifications', 'infinite'] },
          (old) => {
            if (!old || old.pages.length === 0) return old
            const firstPage = old.pages[0]
            if (firstPage.data.some((n) => n.id === incoming.id)) return old
            const updatedFirstPage: PaginatedResponse<NotificationItem> = {
              data: [incoming, ...firstPage.data].slice(0, firstPage.pagination.limit),
              pagination: {
                ...firstPage.pagination,
                total: firstPage.pagination.total + 1,
              },
            }
            return {
              ...old,
              pages: [updatedFirstPage, ...old.pages.slice(1)],
            }
          }
        )

        const evt = incoming.eventType

        if (evt === 'folder.member_removed' || evt === 'folder.deleted') {
          if (incoming.folderId) {
            queryClient.removeQueries({
              queryKey: queryKeys.folders.detail(incoming.folderId),
            })
            queryClient.removeQueries({
              queryKey: queryKeys.folders.docsAll(incoming.folderId),
            })
            queryClient.removeQueries({
              queryKey: queryKeys.folders.membersAll(incoming.folderId),
            })
          }
          if (incoming.folderRef) {
            queryClient.removeQueries({
              queryKey: queryKeys.folders.detail(incoming.folderRef),
            })
            queryClient.removeQueries({
              queryKey: queryKeys.folders.docsAll(incoming.folderRef),
            })
            queryClient.removeQueries({
              queryKey: queryKeys.folders.membersAll(incoming.folderRef),
            })
          }
          void refreshActiveKey(queryKeys.folders.all())
          void refreshActiveKey(queryKeys.workspaces.all())
          void refreshActiveKey(queryKeys.storage.all())
          void redirectAwayFromRemovedFolder(
            incoming.folderId,
            incoming.folderRef,
            incoming.workspaceId,
            incoming.workspaceRef,
            incoming.message
          )
        } else if (
          evt === 'folder.member_added' ||
          evt === 'folder.created' ||
          evt === 'folder.updated'
        ) {
          void refreshActiveKey(queryKeys.folders.all())
          void refreshActiveKey(queryKeys.workspaces.all())
        } else if (evt === 'folder.member_role_updated') {
          if (incoming.folderId) {
            void refreshActiveKey(queryKeys.folders.detail(incoming.folderId))
            void refreshActiveKey(queryKeys.folders.membersAll(incoming.folderId))
          }
          if (incoming.workspaceId) {
            void refreshActiveKey(queryKeys.folders.byWorkspaceAll(incoming.workspaceId))
          }
          showNoticeRef.current(
            incoming.message || 'Your folder permissions were updated.',
            'info'
          )
        } else if (
          evt === 'file.uploaded' ||
          evt === 'file.updated' ||
          evt === 'file.deleted' ||
          evt === 'file.analyzed'
        ) {
          if (incoming.folderId) {
            void refreshActiveKey(queryKeys.folders.docsAll(incoming.folderId))
            void refreshActiveKey(queryKeys.folders.detail(incoming.folderId))
          }
          if (incoming.workspaceId) {
            void refreshActiveKey(queryKeys.folders.byWorkspaceAll(incoming.workspaceId))
          }
          if (incoming.entityId) {
            void refreshActiveKey(queryKeys.documents.detail(incoming.entityId))
            if (evt === 'file.analyzed') {
              void refreshActiveKey(queryKeys.ai.analysis(incoming.entityId))
            }
          }
          void refreshActiveKey(queryKeys.workspaces.all())
          void refreshActiveKey(queryKeys.storage.all())
          void refreshActiveKey(queryKeys.trash.all())

          if (evt === 'file.deleted' && (incoming.entityId || incoming.entityRef)) {
            const fileMatch =
              locationRef.current.match(/^\/s\/([^/]+)\/f\/([^/]+)\/c\/([^/]+)/) ||
              locationRef.current.match(
                /^\/workspaces\/([^/]+)\/folders\/([^/]+)\/files\/([^/]+)/
              )
            const currentFileParam = fileMatch ? decodeURIComponent(fileMatch[3]) : ''
            if (
              fileMatch &&
              (currentFileParam === incoming.entityId ||
                (incoming.entityRef && currentFileParam === incoming.entityRef))
            ) {
              showNoticeRef.current(
                incoming.message || 'This file was removed.',
                'warning'
              )
              navigateRef.current(
                appRoutes.folder(
                  decodeURIComponent(fileMatch[1]),
                  decodeURIComponent(fileMatch[2])
                ),
                { replace: true }
              )
            }
          }
        } else if (evt === 'workspace.member_removed') {
          void refreshActiveKey(queryKeys.workspaces.all())
          void refreshActiveKey(queryKeys.folders.all())
          const wsMatch =
            locationRef.current.match(/^\/s\/([^/]+)/) ||
            locationRef.current.match(/^\/workspaces\/([^/]+)/)
          const currentWsParam = wsMatch ? decodeURIComponent(wsMatch[1]) : ''
          if (
            wsMatch &&
            ((incoming.workspaceId && currentWsParam === incoming.workspaceId) ||
              (incoming.workspaceRef && currentWsParam === incoming.workspaceRef))
          ) {
            showNoticeRef.current(
              incoming.message || 'You were removed from this workspace.',
              'warning'
            )
            navigateRef.current('/', { replace: true })
          }
        } else if (
          evt === 'workspace.member_added' ||
          evt === 'workspace.member_role_updated'
        ) {
          void refreshActiveKey(queryKeys.workspaces.all())
        } else if (evt === 'meeting.started') {
          void refreshActiveKey(queryKeys.meetings.all())
        }
      } catch {
        // ignore malformed SSE event frames
      }
    })

    eventSource.onerror = () => {
      setIsStreamConnected(false)
    }

    eventSource.addEventListener('ocr_progress', (event) => {
      try {
        const progressEvt = JSON.parse((event as MessageEvent).data) as OcrProgressEvent
        useOcrProgressStore.getState().setProgress(progressEvt)

        if (progressEvt.stage === 'completed' || progressEvt.stage === 'failed') {
          void refreshActiveKey(queryKeys.documents.detail(progressEvt.documentId))
          void refreshActiveKey(queryKeys.ai.analysis(progressEvt.documentId))
          if (progressEvt.folderId) {
            void refreshActiveKey(queryKeys.folders.docsAll(progressEvt.folderId))
            void refreshActiveKey(queryKeys.folders.detail(progressEvt.folderId))
          }
          setTimeout(() => {
            useOcrProgressStore.getState().clearProgress(progressEvt.documentId)
          }, 4000)
        }
      } catch {
        // ignore malformed OCR SSE frame
      }
    })

    return () => {
      setIsStreamConnected(false)
      eventSource.close()
    }
  }, [isAuthenticated, user?.id, queryClient])

  const markReadMutation = useMutation({
    mutationFn: (notificationId: string) =>
      notificationService.markRead(notificationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all() })
    },
  })

  const markAllReadMutation = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all() })
    },
  })

  const pages = listQuery.data?.pages || []
  const notifications = pages.flatMap((p) => p.data)
  const lastPagination = pages[pages.length - 1]?.pagination

  return {
    notifications,
    totalCount: lastPagination?.total ?? notifications.length,
    hasNextPage: Boolean(listQuery.hasNextPage),
    fetchNextPage: listQuery.fetchNextPage,
    isFetchingNextPage: listQuery.isFetchingNextPage,
    unreadCount: unreadQuery.data?.unreadCount ?? 0,
    isLoading: listQuery.isLoading,
    isFetching: listQuery.isFetching,
    isStreamConnected,
    markRead: markReadMutation.mutateAsync,
    markAllRead: markAllReadMutation.mutateAsync,
    isMarkingAllRead: markAllReadMutation.isPending,
  }
}
