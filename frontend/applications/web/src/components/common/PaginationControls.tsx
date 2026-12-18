import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ThemeButton } from '@packages/library'
import type { PaginationMeta } from '@/types/models'

interface PaginationControlsProps {
  pagination?: PaginationMeta
  onPageChange: (nextPage: number) => void
  itemLabel?: string
  isFetching?: boolean
  className?: string
}

export const PaginationControls: React.FC<PaginationControlsProps> = ({
  pagination,
  onPageChange,
  itemLabel = 'items',
  isFetching = false,
  className = '',
}) => {
  if (!pagination || pagination.total === 0) return null

  const { page, limit, total, totalPages, hasPrevPage, hasNextPage } = pagination
  const start = (page - 1) * limit + 1
  const end = Math.min(page * limit, total)

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border/60 ${className}`}
    >
      <p className="text-xs sm:text-sm text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{start}</span>–
        <span className="font-semibold text-foreground">{end}</span> of{' '}
        <span className="font-semibold text-foreground">{total}</span> {itemLabel}
      </p>

      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasPrevPage || isFetching}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
          >
            Previous
          </ThemeButton>
          <span className="text-xs font-medium text-muted-foreground px-2 whitespace-nowrap">
            Page <span className="text-foreground font-semibold">{page}</span> of{' '}
            <span className="text-foreground font-semibold">{totalPages}</span>
          </span>
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            disabled={!hasNextPage || isFetching}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
          >
            Next
          </ThemeButton>
        </div>
      )}
    </div>
  )
}
