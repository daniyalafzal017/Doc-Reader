import * as React from 'react'
import { FolderInput, Trash2, X } from 'lucide-react'
import { cn } from '../utils/cn'
import { Checkbox } from './primitives/Checkbox'
import { ThemeButton } from './ThemeButton'

export interface SelectAllControlProps {
  totalCount: number
  selectedCount: number
  onToggleAll: (checked: boolean) => void
  label?: string
  className?: string
  disabled?: boolean
}

export const SelectAllControl: React.FC<SelectAllControlProps> = ({
  totalCount,
  selectedCount,
  onToggleAll,
  label = 'Select all',
  className,
  disabled = false,
}) => {
  if (totalCount === 0) return null
  const allSelected = selectedCount > 0 && selectedCount >= totalCount

  return (
    <label
      className={cn(
        'inline-flex items-center gap-2 h-8 px-2.5 rounded-lg border border-border bg-card text-xs font-medium text-foreground select-none cursor-pointer transition-colors hover:bg-muted/60',
        allSelected && 'border-primary/50 bg-primary/10 text-primary',
        disabled && 'opacity-50 pointer-events-none',
        className
      )}
    >
      <Checkbox
        checked={allSelected}
        disabled={disabled}
        onCheckedChange={(checked) => onToggleAll(checked === true)}
        aria-label={allSelected ? 'Deselect all items' : 'Select all items'}
      />
      <span className="whitespace-nowrap">
        {selectedCount > 0 ? `${selectedCount} selected` : label}
      </span>
    </label>
  )
}

export interface SelectionActionBarProps {
  selectedCount: number
  totalCount: number
  itemLabel?: string
  allSelected?: boolean
  onSelectAll: () => void
  onClear: () => void
  onMove?: () => void
  moveLabel?: string
  onDelete?: () => void
  deleteLabel?: string
  isDeleting?: boolean
  isMoving?: boolean
  extraActions?: React.ReactNode
  className?: string
}

export const SelectionActionBar: React.FC<SelectionActionBarProps> = ({
  selectedCount,
  totalCount,
  itemLabel = 'items',
  allSelected,
  onSelectAll,
  onClear,
  onMove,
  moveLabel = 'Move',
  onDelete,
  deleteLabel = 'Delete',
  isDeleting = false,
  isMoving = false,
  extraActions,
  className,
}) => {
  if (selectedCount <= 0) return null
  const isAll = allSelected ?? selectedCount >= totalCount

  return (
    <div
      className={cn(
        'rounded-2xl border border-primary/35 bg-card/95 backdrop-blur-md shadow-md px-3.5 py-2.5',
        'flex flex-col sm:flex-row sm:items-center justify-between gap-2.5',
        'animate-in fade-in-0 slide-in-from-top-1 duration-200',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-primary text-primary-foreground shadow-xs">
          {selectedCount} {itemLabel} selected
        </span>

        {totalCount > 0 && (
          <button
            type="button"
            onClick={isAll ? onClear : onSelectAll}
            className="text-xs font-semibold text-primary hover:underline transition-colors"
          >
            {isAll ? 'Deselect all' : `Select all (${totalCount})`}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {extraActions}

        {onMove && (
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            isLoading={isMoving}
            leftIcon={<FolderInput className="h-3.5 w-3.5" />}
            onClick={onMove}
          >
            {moveLabel}
          </ThemeButton>
        )}

        {onDelete && (
          <ThemeButton
            type="button"
            variant="destructive"
            size="sm"
            isLoading={isDeleting}
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={onDelete}
          >
            {deleteLabel}
          </ThemeButton>
        )}

        <button
          type="button"
          onClick={onClear}
          aria-label="Clear selection"
          title="Clear selection"
          className="h-8 w-8 rounded-lg border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

export default SelectionActionBar
