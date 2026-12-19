import type { PaginationQueryParams } from '@/types/models'

function normalizeParams(params?: PaginationQueryParams) {
  return {
    page: params?.page ?? 1,
    limit: params?.limit ?? 20,
    search: (params?.search ?? '').trim(),
  }
}

export const queryKeys = {
  users: {
    all: () => ['users'] as const,
    list: (params?: PaginationQueryParams) =>
      ['users', 'list', normalizeParams(params)] as const,
    me: () => ['users', 'me'] as const,
    detail: (userId?: string) => ['users', 'detail', userId || ''] as const,
    shared: (userId?: string) => ['users', 'shared', userId || ''] as const,
  },
  workspaces: {
    all: () => ['workspaces'] as const,
    list: (userId?: string, params?: PaginationQueryParams) =>
      ['workspaces', 'list', userId || 'anon', normalizeParams(params)] as const,
    detail: (workspaceId?: string, userId?: string) =>
      ['workspaces', 'detail', workspaceId || '', userId || 'anon'] as const,
    membersAll: (workspaceId?: string) =>
      ['workspaces', 'members', workspaceId || ''] as const,
    members: (workspaceId?: string, params?: PaginationQueryParams) =>
      ['workspaces', 'members', workspaceId || '', normalizeParams(params)] as const,
  },
  folders: {
    all: () => ['folders'] as const,
    byWorkspaceAll: (workspaceId?: string) =>
      ['folders', 'ws', workspaceId || ''] as const,
    byWorkspace: (workspaceId?: string, params?: PaginationQueryParams) =>
      ['folders', 'ws', workspaceId || '', normalizeParams(params)] as const,
    detail: (folderId?: string) => ['folders', 'detail', folderId || ''] as const,
    docsAll: (folderId?: string) => ['folders', 'docs', folderId || ''] as const,
    docs: (folderId?: string, params?: PaginationQueryParams) =>
      ['folders', 'docs', folderId || '', normalizeParams(params)] as const,
    membersAll: (folderId?: string) => ['folders', 'members', folderId || ''] as const,
    members: (folderId?: string, params?: PaginationQueryParams) =>
      ['folders', 'members', folderId || '', normalizeParams(params)] as const,
  },
  documents: {
    all: () => ['documents'] as const,
    detail: (documentId?: string) => ['documents', 'detail', documentId || ''] as const,
    search: (filters?: Record<string, unknown>) =>
      ['documents', 'search', filters || {}] as const,
  },
  storage: {
    all: () => ['storage'] as const,
    metrics: (workspaceId?: string) => ['storage', workspaceId || 'all'] as const,
  },
  trash: {
    all: () => ['trash'] as const,
    listAll: (workspaceId?: string) => ['trash', workspaceId || ''] as const,
    list: (workspaceId?: string, params?: PaginationQueryParams) =>
      ['trash', workspaceId || '', normalizeParams(params)] as const,
  },
  settings: {
    workspace: (workspaceId?: string) => ['settings', workspaceId || ''] as const,
    aiModels: () => ['settings', 'ai-models'] as const,
    aiConfigs: () => ['settings', 'ai-configs'] as const,
    aiUsage: (days = 30) => ['settings', 'ai-usage', days] as const,
    aiQuota: () => ['settings', 'ai-usage', 'quota'] as const,
  },
  meetings: {
    all: () => ['meetings'] as const,
    listAll: (workspaceId?: string) => ['meetings', workspaceId || ''] as const,
    list: (workspaceId?: string, params?: PaginationQueryParams) =>
      ['meetings', workspaceId || '', normalizeParams(params)] as const,
    detail: (meetingId?: string) => ['meetings', 'detail', meetingId || ''] as const,
  },
  admin: {
    overview: () => ['admin', 'overview'] as const,
    aiModels: () => ['admin', 'ai-models'] as const,
    healthServices: () => ['admin', 'health-services'] as const,
  },
  notifications: {
    all: () => ['notifications'] as const,
    list: (params?: PaginationQueryParams) =>
      ['notifications', 'list', normalizeParams(params)] as const,
    unreadCount: () => ['notifications', 'unread-count'] as const,
  },
  ai: {
    models: () => ['ai', 'models'] as const,
    analysis: (fileId?: string) => ['ai', 'analysis', fileId || ''] as const,
    chats: (folderId?: string, userId?: string) =>
      ['ai', 'chats', userId || 'anon', folderId || ''] as const,
    chatMessages: (sessionId?: string, userId?: string) =>
      ['ai', 'chat-messages', userId || 'anon', sessionId || ''] as const,
  },
}
