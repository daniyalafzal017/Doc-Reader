import { useState, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Check, CheckCheck, Clock } from 'lucide-react'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  ThemeButton,
  Spinner,
  LoadMorePagination,
} from '@packages/library'
import { useNotifications } from '../hooks/useNotifications'
import { appRoutes } from '../../../utils/routes'
import type { NotificationItem } from '../../../types/models'

export const NotificationBell: FC = () => {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const {
    notifications,
    totalCount,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    unreadCount,
    isLoading,
    isStreamConnected,
    markRead,
    markAllRead,
    isMarkingAllRead,
  } = useNotifications({ limit: 15 })

  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markRead(item.id).catch(() => {})
    }
    setOpen(false)
    const wsRef = item.workspaceRef || item.workspaceId
    const fldRef = item.folderRef || item.folderId
    const docRef = item.entityRef || item.entityId
    if (
      wsRef &&
      fldRef &&
      docRef &&
      (item.eventType === 'file.uploaded' || item.eventType === 'file.updated')
    ) {
      navigate(appRoutes.content(wsRef, fldRef, docRef))
    } else if (wsRef && fldRef) {
      navigate(appRoutes.folder(wsRef, fldRef))
    } else if (wsRef) {
      navigate(appRoutes.workspaceOverview(wsRef))
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="h-9 w-9 rounded-lg border border-border bg-card text-foreground/80 hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors relative"
          title={
            isStreamConnected
              ? 'Live SSE Notifications (Connected)'
              : 'Notifications'
          }
          aria-label="Open notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shadow-sm">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
          <span
            className={`absolute bottom-1 right-1 h-1.5 w-1.5 rounded-full ${
              isStreamConnected ? 'bg-primary' : 'bg-muted-foreground/40'
            }`}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-[calc(100vw-2rem)] sm:w-96 p-0 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-card">
          <div className="flex items-center gap-2">
            <h3 className="text-xs sm:text-sm font-bold text-foreground">
              Notifications
            </h3>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                isStreamConnected
                  ? 'bg-primary/10 text-primary'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isStreamConnected ? 'bg-primary animate-pulse' : 'bg-muted-foreground'
                }`}
              />
              {isStreamConnected ? 'Live' : 'Syncing'}
            </span>
          </div>

          {unreadCount > 0 && (
            <ThemeButton
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px]"
              isLoading={isMarkingAllRead}
              onClick={() => void markAllRead()}
              leftIcon={<CheckCheck className="h-3 w-3" />}
            >
              Mark all read
            </ThemeButton>
          )}
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-border/50 custom-scrollbar bg-card">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Spinner size="sm" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <Bell className="h-7 w-7 text-muted-foreground/40 mx-auto" />
              <p className="text-xs font-semibold text-foreground">All caught up</p>
              <p className="text-[11px] text-muted-foreground">
                Real-time workspace and folder alerts will appear here.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => void handleNotificationClick(item)}
                className={`w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors flex items-start gap-2.5 ${
                  item.isRead ? 'opacity-75' : 'bg-primary/5'
                }`}
              >
                <div
                  className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
                    item.isRead ? 'bg-muted-foreground/30' : 'bg-primary'
                  }`}
                />
                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground truncate">
                      {item.title}
                    </span>
                    {!item.isRead && (
                      <Check className="h-3 w-3 text-primary shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                    {item.message}
                  </p>
                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground/80 pt-0.5">
                    <Clock className="h-2.5 w-2.5" />
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                  </div>
                </div>
              </button>
            ))
          )}
          {notifications.length > 0 && (hasNextPage || totalCount > notifications.length) && (
            <div className="p-3 bg-card">
              <LoadMorePagination
                loadedCount={notifications.length}
                totalCount={totalCount}
                hasNextPage={hasNextPage}
                isLoadingMore={isFetchingNextPage}
                onLoadMore={() => void fetchNextPage()}
                itemLabel="notifications"
                showProgress={false}
                className="pt-1 border-t-0"
              />
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
