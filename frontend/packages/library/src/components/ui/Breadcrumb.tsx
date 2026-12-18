import * as React from 'react'
import { ChevronRight, MoreHorizontal, ChevronDown } from 'lucide-react'
import { cn } from '../../utils/cn'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from './DropdownMenu'

export const Breadcrumb = React.forwardRef<
  HTMLElement,
  React.ComponentPropsWithoutRef<'nav'> & {
    separator?: React.ReactNode
  }
>(({ ...props }, ref) => <nav ref={ref} aria-label="breadcrumb" {...props} />)
Breadcrumb.displayName = 'Breadcrumb'

export const BreadcrumbList = React.forwardRef<
  HTMLOListElement,
  React.ComponentPropsWithoutRef<'ol'>
>(({ className, ...props }, ref) => (
  <ol
    ref={ref}
    className={cn(
      'flex flex-wrap items-center gap-1.5 break-words text-xs text-muted-foreground sm:gap-2 select-none',
      className
    )}
    {...props}
  />
))
BreadcrumbList.displayName = 'BreadcrumbList'

export const BreadcrumbItem = React.forwardRef<
  HTMLLIElement,
  React.ComponentPropsWithoutRef<'li'>
>(({ className, ...props }, ref) => (
  <li
    ref={ref}
    className={cn('inline-flex items-center gap-1.5', className)}
    {...props}
  />
))
BreadcrumbItem.displayName = 'BreadcrumbItem'

export interface BreadcrumbLinkProps
  extends React.ComponentPropsWithoutRef<'button'> {
  asChild?: boolean
  href?: string
}

export const BreadcrumbLink = React.forwardRef<
  HTMLButtonElement,
  BreadcrumbLinkProps
>(({ className, href, onClick, ...props }, ref) => {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      className={cn(
        'transition-colors hover:text-foreground text-muted-foreground font-medium flex items-center gap-1 text-xs focus:outline-none focus-visible:ring-1 focus-visible:ring-primary rounded px-1 -mx-1 py-0.5',
        className
      )}
      {...props}
    />
  )
})
BreadcrumbLink.displayName = 'BreadcrumbLink'

export const BreadcrumbPage = React.forwardRef<
  HTMLSpanElement,
  React.ComponentPropsWithoutRef<'span'>
>(({ className, ...props }, ref) => (
  <span
    ref={ref}
    role="link"
    aria-disabled="true"
    aria-current="page"
    className={cn('font-semibold text-foreground text-xs px-1 -mx-1 py-0.5', className)}
    {...props}
  />
))
BreadcrumbPage.displayName = 'BreadcrumbPage'

export const BreadcrumbSeparator = ({
  children,
  className,
  ...props
}: React.ComponentProps<'li'>) => (
  <li
    role="presentation"
    aria-hidden="true"
    className={cn('[&>svg]:w-3.5 [&>svg]:h-3.5 text-muted-foreground/60', className)}
    {...props}
  >
    {children ?? <ChevronRight className="h-3.5 w-3.5" />}
  </li>
)
BreadcrumbSeparator.displayName = 'BreadcrumbSeparator'

export const BreadcrumbEllipsis = ({
  className,
  ...props
}: React.ComponentProps<'span'>) => (
  <span
    role="presentation"
    aria-hidden="true"
    className={cn('flex h-7 w-7 items-center justify-center', className)}
    {...props}
  >
    <MoreHorizontal className="h-4 w-4" />
    <span className="sr-only">More</span>
  </span>
)
BreadcrumbEllipsis.displayName = 'BreadcrumbEllipsis'

export interface BreadcrumbMenuOption {
  label: string
  value: string
  icon?: React.ReactNode
  description?: string
  badge?: string
}

export interface BreadcrumbMenuProps {
  label: string
  icon?: React.ReactNode
  options: BreadcrumbMenuOption[]
  activeValue?: string
  onSelect: (option: BreadcrumbMenuOption) => void
  className?: string
  onClickLabel?: () => void
}

/**
 * Clickable breadcrumb item with an interactive dropdown menu
 */
export const BreadcrumbMenu: React.FC<BreadcrumbMenuProps> = ({
  label,
  icon,
  options,
  activeValue,
  onSelect,
  className,
  onClickLabel,
}) => {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <div className={cn('inline-flex items-center gap-0.5 group', className)}>
      {onClickLabel ? (
        <button
          type="button"
          onClick={onClickLabel}
          className="text-muted-foreground hover:text-foreground font-medium text-xs flex items-center gap-1.5 transition-colors px-1 py-0.5 rounded hover:bg-muted/50"
        >
          {icon && <span>{icon}</span>}
          <span>{label}</span>
        </button>
      ) : (
        <span className="text-foreground font-semibold text-xs flex items-center gap-1.5 px-1 py-0.5">
          {icon && <span>{icon}</span>}
          <span>{label}</span>
        </span>
      )}

      {options.length > 0 && (
        <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                'h-5 w-5 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all',
                isOpen && 'bg-muted text-foreground'
              )}
              title={`Switch ${label}`}
            >
              <ChevronDown className={cn('h-3 w-3 transition-transform duration-150', isOpen && 'rotate-180')} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            sideOffset={4}
            className="w-56 p-1.5 shadow-xl border border-border/80 bg-card/95 backdrop-blur-xl rounded-xl z-50 animate-in fade-in-0 zoom-in-95"
          >
            {options.map((opt) => {
              const isSelected = activeValue === opt.value
              return (
                <DropdownMenuItem
                  key={opt.value}
                  onClick={() => {
                    setIsOpen(false)
                    onSelect(opt)
                  }}
                  className={cn(
                    'flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors',
                    isSelected
                      ? 'bg-muted text-foreground font-semibold'
                      : 'hover:bg-muted/70 text-foreground'
                  )}
                >
                  <div className="flex items-center gap-2 truncate">
                    {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                    <span className="truncate">{opt.label}</span>
                  </div>
                  {opt.badge && (
                    <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.2 rounded shrink-0">
                      {opt.badge}
                    </span>
                  )}
                </DropdownMenuItem>
              )
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  )
}
