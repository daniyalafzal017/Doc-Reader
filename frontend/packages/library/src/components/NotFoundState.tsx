import * as React from 'react'
import {
  Compass,
  FileX2,
  FolderX,
  Layers,
  SearchX,
  UserX,
  VideoOff,
} from 'lucide-react'
import { ThemeButton } from './ThemeButton'
import { cn } from '../utils/cn'

export type NotFoundResourceType =
  | 'page'
  | 'workspace'
  | 'folder'
  | 'content'
  | 'user'
  | 'meeting'
  | 'generic'

export interface NotFoundAction {
  label: string
  onClick: () => void
  icon?: React.ReactNode
}

export interface NotFoundStateProps {
  resource?: NotFoundResourceType
  code?: string
  title?: string
  description?: string
  hint?: string
  icon?: React.ReactNode
  primaryAction?: NotFoundAction
  secondaryAction?: NotFoundAction
  fullScreen?: boolean
  className?: string
}

const RESOURCE_PRESETS: Record<
  NotFoundResourceType,
  {
    label: string
    title: string
    description: string
    icon: React.ReactNode
  }
> = {
  page: {
    label: 'Page',
    title: 'Page not found',
    description:
      'The page you are looking for does not exist or may have been moved to another location.',
    icon: <Compass className="h-8 w-8 sm:h-9 sm:w-9 text-primary" />,
  },
  workspace: {
    label: 'Workspace',
    title: 'Workspace not found',
    description:
      'This workspace does not exist, was deleted, or you do not have permission to view it.',
    icon: <Layers className="h-8 w-8 sm:h-9 sm:w-9 text-primary" />,
  },
  folder: {
    label: 'Folder',
    title: 'Folder not found',
    description:
      'This folder does not exist, was removed, or your access to it has been revoked.',
    icon: <FolderX className="h-8 w-8 sm:h-9 sm:w-9 text-primary" />,
  },
  content: {
    label: 'Content',
    title: 'Content not found',
    description:
      'This file or document could not be found, was deleted, or you do not have folder access.',
    icon: <FileX2 className="h-8 w-8 sm:h-9 sm:w-9 text-primary" />,
  },
  user: {
    label: 'User',
    title: 'User not found',
    description:
      'The requested user profile could not be located or is no longer available.',
    icon: <UserX className="h-8 w-8 sm:h-9 sm:w-9 text-primary" />,
  },
  meeting: {
    label: 'Meeting',
    title: 'Meeting not found',
    description:
      'This meeting session does not exist, has ended, or you do not have access to it.',
    icon: <VideoOff className="h-8 w-8 sm:h-9 sm:w-9 text-primary" />,
  },
  generic: {
    label: 'Resource',
    title: 'Resource not found',
    description:
      'The requested item could not be found or is currently unavailable.',
    icon: <SearchX className="h-8 w-8 sm:h-9 sm:w-9 text-primary" />,
  },
}

export const NotFoundState: React.FC<NotFoundStateProps> = ({
  resource = 'page',
  code = '404',
  title,
  description,
  hint,
  icon,
  primaryAction,
  secondaryAction,
  fullScreen = false,
  className,
}) => {
  const preset = RESOURCE_PRESETS[resource] || RESOURCE_PRESETS.generic
  const resolvedTitle = title || preset.title
  const resolvedDescription = description || preset.description
  const resolvedIcon = icon || preset.icon

  return (
    <div
      className={cn(
        'w-full flex items-center justify-center px-4 py-10 sm:py-16',
        fullScreen ? 'min-h-screen bg-background text-foreground' : 'min-h-[55vh]',
        className
      )}
    >
      <div className="relative w-full max-w-lg rounded-3xl border border-border bg-card p-7 sm:p-10 text-center overflow-hidden shadow-sm">
        {/* Subtle ambient glow using app.css semantic tokens */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-44 w-72 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col items-center space-y-5">
          {/* Icon Emblem */}
          <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 shadow-xs">
            {resolvedIcon}
          </div>

          {/* Status Pill */}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            <span className="text-primary">{code}</span>
            <span aria-hidden="true">•</span>
            <span>{preset.label}</span>
          </span>

          {/* Heading & Description */}
          <div className="space-y-2 max-w-md mx-auto">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              {resolvedTitle}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {resolvedDescription}
            </p>
          </div>

          {/* Optional Hint Callout */}
          {hint && (
            <div className="w-full rounded-xl border border-border/70 bg-muted/40 px-3.5 py-2.5 text-[11px] sm:text-xs text-muted-foreground">
              {hint}
            </div>
          )}

          {/* Action Buttons */}
          {(primaryAction || secondaryAction) && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full sm:w-auto pt-1">
              {secondaryAction && (
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={secondaryAction.icon}
                  onClick={secondaryAction.onClick}
                  className="w-full sm:w-auto"
                >
                  {secondaryAction.label}
                </ThemeButton>
              )}
              {primaryAction && (
                <ThemeButton
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={primaryAction.icon}
                  onClick={primaryAction.onClick}
                  className="w-full sm:w-auto"
                >
                  {primaryAction.label}
                </ThemeButton>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
