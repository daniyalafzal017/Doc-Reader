import type { PaginationQueryParams } from '@/types/models'

export function withPagination(
  baseUrl: string,
  params?: PaginationQueryParams & { q?: string }
): string {
  if (!params) return baseUrl
  const searchParams = new URLSearchParams()
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  if (params.limit !== undefined) searchParams.set('limit', String(params.limit))
  const searchVal = (params.search ?? params.q ?? '').trim()
  if (searchVal) searchParams.set('search', searchVal)

  const qs = searchParams.toString()
  if (!qs) return baseUrl
  return baseUrl.includes('?') ? `${baseUrl}&${qs}` : `${baseUrl}?${qs}`
}

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/auth/login',
    ADMIN_LOGIN: '/api/admin/auth/login',
    LOGOUT: '/api/auth/logout',
    REGISTER: '/api/auth/register',
    ME: '/api/auth/me',
    STATUS: '/api/auth/status',
  },

  USERS: {
    LIST: '/api/users',
    SEARCH: (q: string) => `/api/users?search=${encodeURIComponent(q)}`,
    ME: '/api/users/me',
    DETAIL: (userId: string) => `/api/users/${userId}`,
    SHARED: (userId: string) => `/api/users/${userId}/shared`,
    UPDATE_ME: '/api/users/me',
    AVATAR_UPLOAD: '/api/users/me/avatar',
    AVATAR_DELETE: '/api/users/me/avatar',
    COVER_UPLOAD: '/api/users/me/cover',
    COVER_DELETE: '/api/users/me/cover',
  },

  WORKSPACES: {
    LIST: '/api/workspaces',
    DETAIL: (id: string) => `/api/workspaces/${id}`,
    CREATE: '/api/workspaces',
    UPDATE: (id: string) => `/api/workspaces/${id}`,
    DELETE: (id: string) => `/api/workspaces/${id}`,
    BULK_DELETE: '/api/workspaces/bulk-delete',
    LEAVE: (id: string) => `/api/workspaces/${id}/leave`,
    AVATAR_UPLOAD: (id: string) => `/api/workspaces/${id}/avatar`,
    AVATAR_DELETE: (id: string) => `/api/workspaces/${id}/avatar`,
    COVER_UPLOAD: (id: string) => `/api/workspaces/${id}/cover`,
    COVER_DELETE: (id: string) => `/api/workspaces/${id}/cover`,
    MEMBERS: (workspaceId: string) => `/api/workspaces/${workspaceId}/members`,
    ADD_MEMBER: (workspaceId: string) => `/api/workspaces/${workspaceId}/members`,
    UPDATE_MEMBER_ROLE: (workspaceId: string, userId: string) =>
      `/api/workspaces/${workspaceId}/members/${userId}`,
    REMOVE_MEMBER: (workspaceId: string, userId: string) =>
      `/api/workspaces/${workspaceId}/members/${userId}`,
  },

  FOLDERS: {
    BY_WORKSPACE: (workspaceId: string) => `/api/workspaces/${workspaceId}/folders`,
    DETAIL: (folderId: string) => `/api/folders/${folderId}`,
    CREATE: (workspaceId: string) => `/api/workspaces/${workspaceId}/folders`,
    UPDATE: (folderId: string) => `/api/folders/${folderId}`,
    DELETE: (folderId: string) => `/api/folders/${folderId}`,
    BULK_MOVE: '/api/folders/bulk-move',
    BULK_DELETE: '/api/folders/bulk-delete',
    AVATAR_UPLOAD: (folderId: string) => `/api/folders/${folderId}/avatar`,
    AVATAR_DELETE: (folderId: string) => `/api/folders/${folderId}/avatar`,
    COVER_UPLOAD: (folderId: string) => `/api/folders/${folderId}/cover`,
    COVER_DELETE: (folderId: string) => `/api/folders/${folderId}/cover`,
    MEMBERS: (folderId: string) => `/api/folders/${folderId}/members`,
    ADD_MEMBER: (folderId: string) => `/api/folders/${folderId}/members`,
    UPDATE_MEMBER_ROLE: (folderId: string, userId: string) =>
      `/api/folders/${folderId}/members/${userId}`,
    REMOVE_MEMBER: (folderId: string, userId: string) =>
      `/api/folders/${folderId}/members/${userId}`,
    DOCUMENTS: (folderId: string) => `/api/folders/${folderId}/documents`,
  },

  DOCUMENTS: {
    BY_FOLDER: (folderId: string) => `/api/folders/${folderId}/documents`,
    DETAIL: (documentId: string) => `/api/documents/${documentId}`,
    DOWNLOAD_URL: (documentId: string) => `/api/documents/${documentId}/download-url`,
    CONTENT: (documentId: string) => `/api/documents/${documentId}/content`,
    UPLOAD: '/api/documents/upload',
    DELETE: (documentId: string) => `/api/documents/${documentId}`,
    BULK_MOVE: '/api/documents/bulk-move',
    BULK_DELETE: '/api/documents/bulk-delete',
    SEARCH: '/api/documents/search',
  },

  NOTIFICATIONS: {
    STREAM: '/api/notifications/stream',
    LIST: '/api/notifications',
    UNREAD_COUNT: '/api/notifications/unread-count',
    MARK_READ: (notificationId: string) => `/api/notifications/${notificationId}/read`,
    MARK_ALL_READ: '/api/notifications/read-all',
  },

  STORAGE: {
    OVERVIEW: '/api/storage/overview',
    WORKSPACE_QUOTA: (workspaceId: string) => `/api/storage/workspaces/${workspaceId}`,
    UPGRADE: '/api/storage/upgrade-plan',
  },

  MEETINGS: {
    LIST: (workspaceId: string) => `/api/meetings?workspaceId=${workspaceId}`,
    DETAIL: (meetingId: string) => `/api/meetings/${meetingId}`,
    CREATE: '/api/meetings',
    TOKEN: (meetingId: string) => `/api/meetings/${meetingId}/token`,
    PARTICIPANTS: (meetingId: string) => `/api/meetings/${meetingId}/participants`,
    MUTE_PARTICIPANT: (meetingId: string, identity: string) =>
      `/api/meetings/${meetingId}/participants/${encodeURIComponent(identity)}/mute`,
    REMOVE_PARTICIPANT: (meetingId: string, identity: string) =>
      `/api/meetings/${meetingId}/participants/${encodeURIComponent(identity)}`,
    RECORDINGS: (meetingId: string) => `/api/meetings/${meetingId}/recordings`,
    DELETE_RECORDING: (meetingId: string, recordingId: string) =>
      `/api/meetings/${meetingId}/recordings/${recordingId}`,
    RECORDING_SUMMARY: (meetingId: string, recordingId: string) =>
      `/api/meetings/${meetingId}/recordings/${recordingId}/summary`,
    LEAVE: (meetingId: string) => `/api/meetings/${meetingId}/leave`,
    END: (meetingId: string) => `/api/meetings/${meetingId}/end`,
  },

  TRASH: {
    LIST: (workspaceId: string) => `/api/trash?workspaceId=${workspaceId}`,
    RESTORE: (itemId: string) => `/api/trash/${itemId}/restore`,
    EMPTY: (workspaceId: string) => `/api/trash/empty?workspaceId=${workspaceId}`,
    PERMANENT_DELETE: (itemId: string) => `/api/trash/${itemId}`,
  },

  SETTINGS: {
    WORKSPACE: (workspaceId: string) => `/api/settings/workspaces/${workspaceId}`,
    UPDATE_WORKSPACE: (workspaceId: string) => `/api/settings/workspaces/${workspaceId}`,
    AI_MODELS: '/api/settings/ai-models',
    AI_CONFIGS: '/api/settings/ai-configs',
    AI_CONFIG_DETAIL: (configId: string) => `/api/settings/ai-configs/${configId}`,
    AI_CONFIG_ACTIVATE: (configId: string) =>
      `/api/settings/ai-configs/${configId}/activate`,
    AI_CONFIG_TEST: '/api/settings/ai-configs/test',
    AI_USAGE: '/api/settings/ai-usage',
    AI_USAGE_QUOTA: '/api/settings/ai-usage/quota',
  },

  ADMIN: {
    OVERVIEW: '/api/admin/overview',
  },

  AI: {
    MODELS: '/api/ai/models',
    CHAT: '/api/ai/chat',
    DOCUMENT_ANALYSIS: (fileId: string) => `/api/ai/documents/${fileId}/analysis`,
    ANALYZE_DOCUMENT: (fileId: string) => `/api/ai/documents/${fileId}/analyze`,
    TRANSLATE_DOCUMENT_SUMMARY: (fileId: string) =>
      `/api/ai/documents/${fileId}/translate-summary`,
    RAG_QUERY: '/api/ai/rag/query',
    RAG_STREAM: '/api/ai/rag/stream',
    CHATS: '/api/ai/chats',
    CHAT_MESSAGES: (sessionId: string) => `/api/ai/chats/${sessionId}/messages`,
    DELETE_CHAT: (sessionId: string) => `/api/ai/chats/${sessionId}`,
  },

  AGENT: {
    TOOLS: '/api/agent/tools',
    CHAT: '/api/agent/chat',
    CHAT_STREAM: '/api/agent/chat/stream',
  },

  HEALTH: {
    SERVICES: '/api/health/services',
  },
} as const

export default API_ENDPOINTS
