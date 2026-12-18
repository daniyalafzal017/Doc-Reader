import * as React from 'react'
import {
  Crown,
  Shield,
  ShieldAlert,
  User,
  Users,
  Eye,
  Edit3,
  UploadCloud,
  Sparkles,
  Lock,
} from 'lucide-react'
import { cn } from '../utils/cn'

export type AnyRole =
  | 'creator'
  | 'admin'
  | 'member'
  | 'owner'
  | 'guest'
  | 'contributor'
  | 'editor'
  | 'viewer'
  | 'superadmin'
  | 'user'
  | string

export type RoleBadgeSize = 'xs' | 'sm' | 'md' | 'lg'
export type RoleBadgeType = 'workspace' | 'folder' | 'system' | 'auto'

export interface RoleBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  role: AnyRole
  type?: RoleBadgeType
  size?: RoleBadgeSize
  showIcon?: boolean
  label?: string
  className?: string
}

interface RoleConfig {
  label: string
  icon: React.ReactNode
  classes: string
}

const roleConfigs: Record<string, RoleConfig> = {
  // --- Workspace & Folder Creator ---
  creator: {
    label: 'Creator',
    icon: <Crown className="h-3 w-3 shrink-0" />,
    classes: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },
  owner: {
    label: 'Owner',
    icon: <Crown className="h-3 w-3 shrink-0" />,
    classes: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
  },

  // --- Admin ---
  admin: {
    label: 'Admin',
    icon: <Shield className="h-3 w-3 shrink-0" />,
    classes: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  },
  superadmin: {
    label: 'Super Admin',
    icon: <Sparkles className="h-3 w-3 shrink-0" />,
    classes: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
  },

  // --- Member / User ---
  member: {
    label: 'Member',
    icon: <User className="h-3 w-3 shrink-0" />,
    classes: 'bg-muted text-muted-foreground border-border/80',
  },
  user: {
    label: 'User',
    icon: <User className="h-3 w-3 shrink-0" />,
    classes: 'bg-muted text-muted-foreground border-border/80',
  },
  guest: {
    label: 'Guest',
    icon: <Users className="h-3 w-3 shrink-0" />,
    classes: 'bg-muted/70 text-muted-foreground border-border/60',
  },

  // --- Folder Roles ---
  contributor: {
    label: 'Contributor',
    icon: <UploadCloud className="h-3 w-3 shrink-0" />,
    classes: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
  },
  editor: {
    label: 'Editor',
    icon: <Edit3 className="h-3 w-3 shrink-0" />,
    classes: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  },
  viewer: {
    label: 'Viewer',
    icon: <Eye className="h-3 w-3 shrink-0" />,
    classes: 'bg-muted text-muted-foreground border-border/80',
  },
}

const sizeClasses: Record<RoleBadgeSize, { badge: string; icon: string; text: string }> = {
  xs: { badge: 'px-1.5 py-0.2 gap-1 rounded text-[10px]', icon: 'h-2.5 w-2.5', text: 'text-[10px]' },
  sm: { badge: 'px-2 py-0.5 gap-1 rounded-full text-[11px]', icon: 'h-3 w-3', text: 'text-[11px]' },
  md: { badge: 'px-2.5 py-0.5 gap-1.5 rounded-full text-xs font-semibold', icon: 'h-3.5 w-3.5', text: 'text-xs' },
  lg: { badge: 'px-3 py-1 gap-1.5 rounded-full text-xs font-bold', icon: 'h-4 w-4', text: 'text-xs' },
}

export const RoleBadge: React.FC<RoleBadgeProps> = ({
  role,
  type = 'auto',
  size = 'sm',
  showIcon = true,
  label,
  className,
  ...props
}) => {
  const normalizedKey = (role || 'member').toLowerCase().trim()
  const config = roleConfigs[normalizedKey] || {
    label: role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Member',
    icon: <User className="h-3 w-3 shrink-0" />,
    classes: 'bg-muted text-muted-foreground border-border/80',
  }

  const currentSize = sizeClasses[size] || sizeClasses.sm

  // Compute label text if user didn't provide custom label
  const resolvedLabel =
    label ??
    (type === 'workspace' && normalizedKey === 'creator'
      ? 'Creator'
      : type === 'workspace' && normalizedKey === 'admin'
      ? 'Admin'
      : config.label)

  return (
    <span
      className={cn(
        'inline-flex items-center font-bold border transition-colors select-none tracking-tight',
        currentSize.badge,
        config.classes,
        className
      )}
      {...props}
    >
      {showIcon && config.icon}
      <span>{resolvedLabel}</span>
    </span>
  )
}

// Aliases for seamless imports
export const ThemeRoleBadge = RoleBadge
export const WorkspaceRoleBadge = RoleBadge
export const FolderRoleBadge = RoleBadge

export default RoleBadge
