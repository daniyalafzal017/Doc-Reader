import type { FC, MouseEvent } from 'react'
import { Layers, ShieldCheck, Sparkles } from 'lucide-react'
import { cn } from '@packages/library'

export interface WorkspaceEmblemProps {
  name: string
  avatar?: string
  iconName?: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
  active?: boolean
  className?: string
  title?: string
  onClick?: (e: MouseEvent<HTMLDivElement>) => void
}

const CONTAINER_SIZES: Record<NonNullable<WorkspaceEmblemProps['size']>, string> = {
  xs: 'h-5 w-5 rounded',
  sm: 'h-7 w-7 rounded-lg',
  md: 'h-11 w-11 rounded-xl',
  lg: 'h-14 w-14 rounded-2xl',
}

const ICON_SIZES: Record<NonNullable<WorkspaceEmblemProps['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-3.5 w-3.5',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
}

export const WorkspaceEmblem: FC<WorkspaceEmblemProps> = ({
  name,
  avatar,
  iconName,
  size = 'md',
  active = false,
  className,
  title,
  onClick,
}) => {
  const IconComponent =
    iconName === 'Sparkles'
      ? Sparkles
      : iconName === 'ShieldCheck'
        ? ShieldCheck
        : Layers

  return (
    <div
      onClick={onClick}
      title={title}
      className={cn(
        'overflow-hidden flex items-center justify-center shrink-0 transition-all shadow-sm',
        CONTAINER_SIZES[size],
        avatar
          ? 'bg-muted border border-border/70'
          : 'bg-gradient-to-br from-primary to-primary-hover text-primary-foreground border border-primary/25',
        active && 'ring-2 ring-primary/50 scale-105',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {avatar ? (
        <img src={avatar} alt={name} className="h-full w-full object-cover" />
      ) : (
        <IconComponent className={cn('stroke-[2.2]', ICON_SIZES[size])} />
      )}
    </div>
  )
}
