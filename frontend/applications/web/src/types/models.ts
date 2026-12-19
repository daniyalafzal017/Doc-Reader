export type SystemRole = 'superadmin' | 'admin' | 'user'
export type WorkspaceRole = 'creator' | 'admin' | 'member'
export type FolderMemberRole = 'creator' | 'contributor' | 'editor' | 'viewer'

export interface FolderPermissionSet {
  canManageFolder: boolean
  canManageMembers: boolean
  canUploadFiles: boolean
  canEditFiles: boolean
  canDeleteFiles: boolean
  canViewFiles: boolean
}

export interface NotificationItem {
  id: string
  recipientUserId: string
  actorUserId: string | null
  actorName: string | null
  workspaceId: string | null
  workspaceRef?: string | null
  folderId: string | null
  folderRef?: string | null
  entityType: string
  entityId: string | null
  entityRef?: string | null
  eventType: string
  title: string
  message: string
  metadata: Record<string, unknown>
  isRead: boolean
  createdAt: string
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

export interface PaginationQueryParams {
  page?: number
  limit?: number
  search?: string
}

export interface UserProfileStats {
  workspacesCount: number
  foldersCount: number
  documentsCount: number
  storageUsedBytes: number
}

export interface UserAccount {
  id: string
  ref?: string
  name: string
  email: string
  role: SystemRole | string
  avatar?: string
  coverImage?: string
  designation?: string
  department?: string
  bio?: string
  phone?: string
  location?: string
  createdAt?: string
  updatedAt?: string
  stats?: UserProfileStats
}

export interface DocumentAuthor {
  id: string
  ref?: string
  name: string
  email: string
  avatar: string
}

export interface DocumentItem {
  id: string
  ref?: string
  folderId: string
  folderRef?: string
  workspaceId: string
  workspaceRef?: string
  name: string
  extension: string
  fileCategory?: string
  sizeBytes: number
  sizeFormatted: string
  type: string
  status: string
  storageBucket?: string
  storageKey?: string
  downloadUrl?: string
  summary: string
  tags: string[]
  createdAt: string
  updatedAt: string
  author?: DocumentAuthor
}

export interface FolderMember {
  userId: string
  userRef?: string
  name: string
  email: string
  avatar: string
  role: FolderMemberRole | string
  addedAt: string
}

export interface WorkspaceFolder {
  id: string
  ref?: string
  workspaceId: string
  workspaceRef?: string
  name: string
  avatar?: string
  coverImage?: string
  description: string
  isPrivate: boolean
  createdAt: string
  updatedAt: string
  filesCount: number
  membersCount: number
  currentUserRole?: FolderMemberRole | string | null
  permissions?: FolderPermissionSet
  creator: DocumentAuthor
}

export interface WorkspaceMember {
  userId: string
  userRef?: string
  name: string
  email: string
  avatar: string
  workspaceRole: WorkspaceRole | string
  joinedAt: string
  status: string
}

export interface WorkspaceColorTheme {
  gradient: string
  bgSoft: string
  text: string
  border: string
  activeGlow: string
}

export interface Workspace {
  id: string
  ref?: string
  ownerId: string
  name: string
  slug: string
  description: string
  avatar: string
  coverImage?: string
  iconName: string
  color: WorkspaceColorTheme
  plan: string
  storageQuotaBytes: number
  storageUsedBytes: number
  createdAt: string
  updatedAt: string
  currentUserRole?: WorkspaceRole | string
  defaultFolderId?: string | null
  defaultFolderRef?: string | null
  foldersCount: number
  membersCount: number
  filesCount: number
}

export interface AdminOverview {
  tenantsCount: number
  usersCount: number
  foldersCount: number
  documentsCount: number
  storageBytes: number
  aiCallsCount: number
  aiTokensCount: number
}

export interface ServicesHealth {
  status: 'ok' | 'degraded'
  timestamp: string
  services: {
    postgres: { status: string; latencyMs: number; database?: string; pgVersion?: string; tablesCount?: number; error?: string }
    auth: { status: string; baseUrl: string; jwksKeysCount?: number; latencyMs: number; error?: string }
    objectStorage: { status: string; bucket: string; region: string; objectCount?: number; latencyMs: number; error?: string }
    aiGateway: { status: string; baseUrl: string; totalModels?: number; enabledModels?: number; unavailableReason?: string; recoveryUrl?: string; latencyMs: number; error?: string }
    cache: { status: string; mode: string; entriesCount: number; latencyMs: number }
  }
}

export interface AiModelsCatalog {
  defaultProvider: string
  neonGateway: {
    baseUrl: string
    totalModels: number
    enabledCount: number
    unavailableReason?: string
    recoveryUrl?: string
    models: Array<{ id: string; name?: string; owned_by?: string; enabled?: boolean }>
  }
  freeProviders: {
    groq: { configured: boolean; defaultModel: string }
    gemini: { configured: boolean; defaultModel: string }
    openrouter: { configured: boolean; defaultModel: string }
  }
}

export function getOnlyMeFolder(folders?: WorkspaceFolder[] | null): WorkspaceFolder | undefined {
  if (!folders || folders.length === 0) return undefined
  return (
    folders.find((f) => f.isPrivate || f.name.toLowerCase() === 'only me') ||
    folders[0]
  )
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}
