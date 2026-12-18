import type { FC } from 'react'
import { cn } from '../utils/cn'

export interface LogoProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  badge?: string
  badgeVariant?: 'admin' | 'user' | 'default'
  showSubtitle?: boolean
  subtitleText?: string
}

export const Logo: FC<LogoProps> = ({
  className,
  size = 'md',
  badge,
  badgeVariant = 'default',
  showSubtitle = false,
  subtitleText = 'AI Knowledge & Workspace',
}) => {
  const iconSize = {
    sm: 'w-7 h-7',
    md: 'w-10 h-10',
    lg: 'w-13 h-13',
  }[size]

  const textSize = {
    sm: 'text-lg',
    md: 'text-2xl',
    lg: 'text-3xl',
  }[size]

  return (
    <div className={cn('flex items-center gap-3 select-none', className)}>
      <div className={cn('relative flex items-center justify-center rounded-xl bg-gradient-to-tr from-primary via-indigo-600 to-accent p-0.5 shadow-glow-primary', iconSize)}>
        <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-background/90 backdrop-blur-md">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3/5 w-3/5 text-primary"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <path d="M9 13h6" className="text-accent stroke-accent stroke-[2.5]" />
            <path d="M9 17h3" className="stroke-primary" />
            <circle cx="15.5" cy="17" r="1.5" className="fill-accent stroke-accent" />
          </svg>
        </div>
      </div>

      <div className="flex flex-col">
        <div className="flex items-center gap-2">
          <span className={cn('font-extrabold tracking-tight', textSize)}>
            <span className="bg-gradient-to-r from-primary via-sky-400 to-accent bg-clip-text text-transparent">
              Intelli
            </span>{' '}
            <span className="text-foreground">Docs</span>
          </span>

          {badge && (
            <span
              className={cn(
                'rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider',
                badgeVariant === 'admin'
                  ? 'border border-primary/40 bg-primary/20 text-primary'
                  : badgeVariant === 'user'
                  ? 'border border-primary/30 bg-primary/15 text-primary'
                  : 'border border-muted bg-muted/60 text-muted-foreground'
              )}
            >
              {badge}
            </span>
          )}
        </div>

        {showSubtitle && (
          <span className="text-[11px] font-medium tracking-wide text-muted-foreground">
            {subtitleText}
          </span>
        )}
      </div>
    </div>
  )
}
