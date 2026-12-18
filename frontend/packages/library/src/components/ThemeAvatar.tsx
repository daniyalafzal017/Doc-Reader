import * as React from 'react'
import { cn } from '../utils/cn'

export type ThemeAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'

export interface ThemeAvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  src?: string | null
  alt?: string
  name?: string
  size?: ThemeAvatarSize
  bordered?: boolean
  ringed?: boolean
  imageClassName?: string
  fallbackClassName?: string
  status?: 'online' | 'offline' | 'busy' | 'away'
}

const sizeClasses: Record<ThemeAvatarSize, { container: string; text: string; status: string }> = {
  xs: { container: 'h-5 w-5', text: 'text-[9px]', status: 'h-1.5 w-1.5' },
  sm: { container: 'h-6 w-6', text: 'text-[10px]', status: 'h-2 w-2' },
  md: { container: 'h-7 w-7', text: 'text-xs', status: 'h-2 w-2' },
  lg: { container: 'h-9 w-9', text: 'text-sm', status: 'h-2.5 w-2.5' },
  xl: { container: 'h-10 w-10', text: 'text-sm font-bold', status: 'h-3 w-3' },
  '2xl': { container: 'h-12 w-12', text: 'text-base font-bold', status: 'h-3.5 w-3.5' },
}

const statusColors: Record<NonNullable<ThemeAvatarProps['status']>, string> = {
  online: 'bg-emerald-500',
  offline: 'bg-muted-foreground/60',
  busy: 'bg-rose-500',
  away: 'bg-amber-500',
}

// Generate consistent harmonic background colors for initials fallback
const fallbackPalette = [
  'bg-primary/15 text-primary border-primary/25',
  'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25',
  'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/25',
  'bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/25',
  'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
  'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25',
]

function getFallbackColor(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }
  const index = Math.abs(hash) % fallbackPalette.length
  return fallbackPalette[index]
}

export const ThemeAvatar = React.forwardRef<HTMLDivElement, ThemeAvatarProps>(
  (
    {
      src,
      alt,
      name = '',
      size = 'md',
      bordered = true,
      ringed = false,
      imageClassName,
      fallbackClassName,
      status,
      className,
      title,
      ...props
    },
    ref
  ) => {
    const [imageError, setImageError] = React.useState(false)

    // Reset error state if src changes
    React.useEffect(() => {
      setImageError(false)
    }, [src])

    const displayName = name || alt || ''
    const initial = displayName.trim().charAt(0).toUpperCase() || '?'
    const tooltipText = title || displayName

    const sizeCfg = sizeClasses[size] || sizeClasses.md
    const fallbackColor = getFallbackColor(displayName || 'default')

    const hasValidImage = Boolean(src && !imageError)

    return (
      <div
        ref={ref}
        title={tooltipText || undefined}
        className={cn(
          'relative shrink-0 select-none rounded-full inline-flex items-center justify-center font-bold overflow-hidden',
          sizeCfg.container,
          bordered && 'border border-border',
          ringed && 'ring-2 ring-background',
          className
        )}
        {...props}
      >
        {hasValidImage ? (
          <img
            src={src as string}
            alt={alt || displayName || 'Avatar'}
            onError={() => setImageError(true)}
            className={cn('h-full w-full object-cover rounded-full', imageClassName)}
            loading="lazy"
          />
        ) : (
          <div
            className={cn(
              'h-full w-full flex items-center justify-center rounded-full font-bold uppercase transition-colors',
              sizeCfg.text,
              fallbackColor,
              fallbackClassName
            )}
          >
            {initial}
          </div>
        )}

        {status && (
          <span
            className={cn(
              'absolute bottom-0 right-0 rounded-full ring-2 ring-background',
              sizeCfg.status,
              statusColors[status]
            )}
          />
        )}
      </div>
    )
  }
)
ThemeAvatar.displayName = 'ThemeAvatar'

/**
 * Avatar Group Component
 * Displays overlapping avatars with a customizable max count and an overflow badge (e.g., +2).
 */
export interface AvatarGroupItem {
  id?: string
  src?: string | null
  name?: string
  alt?: string
  role?: string
}

export interface ThemeAvatarGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  items?: AvatarGroupItem[]
  max?: number
  size?: ThemeAvatarSize
  spacing?: 'tight' | 'normal' | 'relaxed'
  overflowClassName?: string
  children?: React.ReactNode
}

const spacingClasses = {
  tight: '-space-x-2',
  normal: '-space-x-1.5',
  relaxed: '-space-x-1',
}

export const ThemeAvatarGroup = React.forwardRef<HTMLDivElement, ThemeAvatarGroupProps>(
  (
    {
      items,
      children,
      max = 3,
      size = 'sm',
      spacing = 'normal',
      className,
      overflowClassName,
      ...props
    },
    ref
  ) => {
    const sizeCfg = sizeClasses[size] || sizeClasses.sm

    // If items array is provided
    if (items && items.length > 0) {
      const visibleItems = items.slice(0, max)
      const remainingCount = items.length - max

      return (
        <div
          ref={ref}
          className={cn('flex items-center', spacingClasses[spacing], className)}
          {...props}
        >
          {visibleItems.map((item, idx) => (
            <ThemeAvatar
              key={item.id || item.name || idx}
              src={item.src}
              name={item.name}
              alt={item.alt || item.name}
              title={item.role ? `${item.name} (${item.role})` : item.name}
              size={size}
              ringed
            />
          ))}

          {remainingCount > 0 && (
            <div
              title={`${remainingCount} more member${remainingCount > 1 ? 's' : ''}`}
              className={cn(
                'relative shrink-0 select-none rounded-full inline-flex items-center justify-center font-bold tracking-tight',
                'bg-muted text-muted-foreground ring-2 ring-background border border-border/80 shadow-sm',
                sizeCfg.container,
                sizeCfg.text,
                overflowClassName
              )}
            >
              +{remainingCount}
            </div>
          )}
        </div>
      )
    }

    // If children are passed directly
    const childrenArray = React.Children.toArray(children)
    const visibleChildren = childrenArray.slice(0, max)
    const remainingCount = childrenArray.length - max

    return (
      <div
        ref={ref}
        className={cn('flex items-center', spacingClasses[spacing], className)}
        {...props}
      >
        {visibleChildren.map((child, idx) => (
          <div key={idx} className="relative inline-block ring-2 ring-background rounded-full">
            {child}
          </div>
        ))}

        {remainingCount > 0 && (
          <div
            title={`${remainingCount} more`}
            className={cn(
              'relative shrink-0 select-none rounded-full inline-flex items-center justify-center font-bold tracking-tight',
              'bg-muted text-muted-foreground ring-2 ring-background border border-border/80 shadow-sm',
              sizeCfg.container,
              sizeCfg.text,
              overflowClassName
            )}
          >
            +{remainingCount}
          </div>
        )}
      </div>
    )
  }
)
ThemeAvatarGroup.displayName = 'ThemeAvatarGroup'

// Export aliases to guarantee support for any spelling or naming convention
export const TheamAvatar = ThemeAvatar
export const AvatarGroup = ThemeAvatarGroup
export const TheamAvatarGroup = ThemeAvatarGroup
