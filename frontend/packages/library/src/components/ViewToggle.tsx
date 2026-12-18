import * as React from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { cn } from '../utils/cn'

export type ViewMode = 'grid' | 'list'

export interface ViewToggleProps {
  /** Current active view */
  view: ViewMode
  /** Callback when view changes */
  onChange: (view: ViewMode) => void
  /** Size variant */
  size?: 'sm' | 'md'
  /** Optional class names */
  className?: string
  /** Grid button label/tooltip */
  gridLabel?: string
  /** List button label/tooltip */
  listLabel?: string
}

export const ViewToggle: React.FC<ViewToggleProps> = ({
  view,
  onChange,
  size = 'sm',
  className,
  gridLabel = 'Grid View',
  listLabel = 'List View',
}) => {
  const isSm = size === 'sm'

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-lg border border-border bg-card p-0.5 shadow-xs select-none',
        className
      )}
      role="group"
      aria-label="View toggle"
    >
      <button
        type="button"
        onClick={() => onChange('grid')}
        title={gridLabel}
        aria-pressed={view === 'grid'}
        className={cn(
          'flex items-center gap-1.5 rounded-md font-medium transition-all duration-150',
          isSm ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs',
          view === 'grid'
            ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
        )}
      >
        <LayoutGrid className={isSm ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        <span className="hidden sm:inline">Grid</span>
      </button>

      <button
        type="button"
        onClick={() => onChange('list')}
        title={listLabel}
        aria-pressed={view === 'list'}
        className={cn(
          'flex items-center gap-1.5 rounded-md font-medium transition-all duration-150',
          isSm ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs',
          view === 'list'
            ? 'bg-primary text-primary-foreground shadow-xs font-semibold'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
        )}
      >
        <List className={isSm ? 'h-3.5 w-3.5' : 'h-4 w-4'} />
        <span className="hidden sm:inline">List</span>
      </button>
    </div>
  )
}

export default ViewToggle
