import * as React from 'react'
import { MoreVertical } from 'lucide-react'
import { cn } from '../utils/cn'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/DropdownMenu'

export interface ActionMenuItem {
  id: string
  label: string
  description?: string
  icon?: React.ReactNode
  onClick: () => void
  destructive?: boolean
  disabled?: boolean
  hidden?: boolean
  separatorBefore?: boolean
}

export interface ActionMenuPopoverProps {
  items: ActionMenuItem[]
  triggerIcon?: React.ReactNode
  ariaLabel?: string
  align?: 'start' | 'center' | 'end'
  size?: 'sm' | 'md'
  triggerClassName?: string
  contentClassName?: string
}

export const ActionMenuPopover: React.FC<ActionMenuPopoverProps> = ({
  items,
  triggerIcon,
  ariaLabel = 'Open actions',
  align = 'end',
  size = 'md',
  triggerClassName,
  contentClassName,
}) => {
  const visibleItems = items.filter((item) => !item.hidden)
  if (visibleItems.length === 0) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          title={ariaLabel}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'inline-flex items-center justify-center rounded-xl border border-border bg-card text-foreground transition-all',
            'hover:bg-muted hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shadow-xs',
            size === 'sm' ? 'h-8 w-8' : 'h-9 w-9',
            triggerClassName
          )}
        >
          {triggerIcon || <MoreVertical className={size === 'sm' ? 'h-4 w-4' : 'h-4 w-4'} />}
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={align}
        sideOffset={6}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          'min-w-[205px] rounded-2xl border border-border bg-popover/98 backdrop-blur-xl p-1.5 shadow-xl',
          contentClassName
        )}
      >
        {visibleItems.map((item, idx) => (
          <React.Fragment key={item.id}>
            {item.separatorBefore && idx > 0 && <DropdownMenuSeparator className="my-1.5" />}
            <DropdownMenuItem
              disabled={item.disabled}
              onSelect={(e) => {
                e.stopPropagation()
                item.onClick()
              }}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                'flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors',
                item.destructive
                  ? 'text-destructive focus:bg-destructive/10 focus:text-destructive'
                  : 'text-foreground focus:bg-muted focus:text-foreground'
              )}
            >
              {item.icon && (
                <span
                  className={cn(
                    'mt-0.5 shrink-0',
                    item.destructive ? 'text-destructive' : 'text-muted-foreground'
                  )}
                >
                  {item.icon}
                </span>
              )}
              <span className="flex flex-col min-w-0 leading-snug">
                <span className="font-semibold truncate">{item.label}</span>
                {item.description && (
                  <span
                    className={cn(
                      'text-[11px] font-normal truncate',
                      item.destructive ? 'text-destructive/80' : 'text-muted-foreground'
                    )}
                  >
                    {item.description}
                  </span>
                )}
              </span>
            </DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default ActionMenuPopover
