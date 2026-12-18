import * as React from 'react'
import { cn } from '../../utils/cn'

export interface KPICardProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string
  value?: string | number
  icon?: React.ReactNode
  trend?: string
  trendPositive?: boolean
  description?: string
}

export function KPICardRoot({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'relative bg-card/60 backdrop-blur-sm border border-border/60 rounded-xl p-4 flex flex-col justify-between transition-all hover:border-primary/40',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function KPICardHeader({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex items-center justify-between text-xs text-muted-foreground font-medium', className)} {...props}>
      {children}
    </div>
  )
}

export function KPICardIcon({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('h-8 w-8 rounded-lg bg-muted text-foreground flex items-center justify-center shrink-0', className)} {...props}>
      {children}
    </div>
  )
}

export function KPICard({
  title,
  value,
  icon,
  trend,
  trendPositive = true,
  description,
  className,
  ...props
}: KPICardProps) {
  return (
    <KPICardRoot className={className} {...props}>
      <div>
        <KPICardHeader>
          <span>{title}</span>
          {icon && <KPICardIcon>{icon}</KPICardIcon>}
        </KPICardHeader>
        <div className="mt-2 text-2xl font-black tracking-tight text-foreground">{value}</div>
      </div>
      {(trend || description) && (
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          {trend && (
            <span className={cn('font-semibold', trendPositive ? 'text-emerald-500' : 'text-rose-500')}>
              {trend}
            </span>
          )}
          {description && <span className="text-muted-foreground">{description}</span>}
        </div>
      )}
    </KPICardRoot>
  )
}

KPICard.Root = KPICardRoot
KPICard.Header = KPICardHeader
KPICard.Icon = KPICardIcon
