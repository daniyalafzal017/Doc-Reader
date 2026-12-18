import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../utils/cn'
import { ThemeButton } from './ThemeButton'

export interface LoadMorePaginationProps {
  /** Number of items currently loaded across fetched pages */
  loadedCount: number
  /** Total count reported by backend pagination metadata */
  totalCount?: number
  /** Whether a subsequent page exists on the backend */
  hasNextPage?: boolean
  /** Loading indicator for fetching the next page */
  isLoadingMore?: boolean
  /** Callback invoked when the user clicks Load Next or auto-load triggers */
  onLoadMore: () => void
  /** Plural noun for items (e.g. 'files', 'folders', 'workspaces') */
  itemLabel?: string
  /** Custom CTA label (defaults to 'Load Next') */
  buttonLabel?: string
  /** Custom loading label */
  loadingLabel?: string
  /** Optional custom completion label when all pages are loaded */
  endLabel?: string
  /** Show count progress bar (default: true) */
  showProgress?: boolean
  /** Enable IntersectionObserver auto-loading when scrolled into view */
  autoLoad?: boolean
  className?: string
}

export const LoadMorePagination: React.FC<LoadMorePaginationProps> = ({
  loadedCount,
  totalCount,
  hasNextPage = false,
  isLoadingMore = false,
  onLoadMore,
  itemLabel = 'items',
  buttonLabel = 'Load Next',
  loadingLabel = 'Loading more...',
  endLabel,
  showProgress = true,
  autoLoad = false,
  className,
}) => {
  const sentinelRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (!autoLoad || !hasNextPage || isLoadingMore) return
    const target = sentinelRef.current
    if (!target || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore()
        }
      },
      { rootMargin: '120px' }
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [autoLoad, hasNextPage, isLoadingMore, onLoadMore])

  if (loadedCount === 0 && !hasNextPage) return null

  const resolvedTotal = typeof totalCount === 'number' && totalCount >= loadedCount
    ? totalCount
    : loadedCount
  const remaining = Math.max(0, resolvedTotal - loadedCount)
  const progressPct =
    resolvedTotal > 0 ? Math.min(100, Math.round((loadedCount / resolvedTotal) * 100)) : 0

  return (
    <div
      className={cn(
        'flex flex-col items-center gap-3 pt-4 border-t border-border/60 w-full',
        className
      )}
    >
      {showProgress && resolvedTotal > 0 && (
        <div className="w-full max-w-xs space-y-1.5 text-center">
          <p className="text-xs text-muted-foreground">
            Showing <span className="font-semibold text-foreground">{loadedCount}</span> of{' '}
            <span className="font-semibold text-foreground">{resolvedTotal}</span>{' '}
            {itemLabel}
          </p>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {hasNextPage ? (
        <div ref={sentinelRef} className="flex items-center justify-center">
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            isLoading={isLoadingMore}
            loadingText={loadingLabel}
            onClick={onLoadMore}
            rightIcon={<ChevronDown className="h-3.5 w-3.5" />}
          >
            {remaining > 0 ? `${buttonLabel} (${remaining} remaining)` : buttonLabel}
          </ThemeButton>
        </div>
      ) : (
        <p className="text-[11px] font-medium text-muted-foreground">
          {endLabel || `All ${resolvedTotal} ${itemLabel} loaded`}
        </p>
      )}
    </div>
  )
}

export const LoadNextPagination = LoadMorePagination
