export interface WorkspaceColorTheme {
  gradient: string
  bgSoft: string
  text: string
  border: string
  activeGlow: string
}

export const DEFAULT_WORKSPACE_COLORS: WorkspaceColorTheme[] = [
  {
    gradient: 'bg-gradient-to-br from-blue-500 via-indigo-500 to-violet-600',
    bgSoft: 'bg-blue-500/15',
    text: 'text-blue-500 dark:text-blue-400',
    border: 'border-blue-500/30',
    activeGlow: 'ring-2 ring-indigo-500/60 shadow-md shadow-indigo-500/25',
  },
  {
    gradient: 'bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-600',
    bgSoft: 'bg-emerald-500/15',
    text: 'text-emerald-500 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    activeGlow: 'ring-2 ring-teal-500/60 shadow-md shadow-teal-500/25',
  },
  {
    gradient: 'bg-gradient-to-br from-amber-500 via-orange-500 to-rose-600',
    bgSoft: 'bg-amber-500/15',
    text: 'text-amber-500 dark:text-amber-400',
    border: 'border-amber-500/30',
    activeGlow: 'ring-2 ring-orange-500/60 shadow-md shadow-orange-500/25',
  },
]

export interface ApiListMeta {
  total: number
  cached?: boolean
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: PaginationMeta
}

export interface PaginationParams {
  page: number
  limit: number
  offset: number
  search?: string
}

