/**
 * Central API Endpoints definitions for Intelli Docs
 * All REST endpoint constants are grouped semantically by feature domain.
 */

export const API_ENDPOINTS = {
  // Authentication & Session
  AUTH: {
    LOGIN: '/api/auth/login',
    ADMIN_LOGIN: '/api/admin/auth/login',
    LOGOUT: '/api/auth/logout',
    REGISTER: '/api/auth/register',
    ME: '/api/auth/me',
    REFRESH: '/api/auth/refresh',
  },

  // Workspaces
  WORKSPACES: {
    LIST: '/api/workspaces',
    DETAIL: (id: string) => `/api/workspaces/${id}`,
    CREATE: '/api/workspaces',
    UPDATE: (id: string) => `/api/workspaces/${id}`,
    DELETE: (id: string) => `/api/workspaces/${id}`,
    MEMBERS: (workspaceId: string) => `/api/workspaces/${workspaceId}/members`,
    ADD_MEMBER: (workspaceId: string) => `/api/workspaces/${workspaceId}/members`,
    REMOVE_MEMBER: (workspaceId: string, userId: string) => `/api/workspaces/${workspaceId}/members/${userId}`,
  },

  // Folders
  FOLDERS: {
    BY_WORKSPACE: (workspaceId: string) => `/api/workspaces/${workspaceId}/folders`,
    DETAIL: (folderId: string) => `/api/folders/${folderId}`,
    CREATE: (workspaceId: string) => `/api/workspaces/${workspaceId}/folders`,
    UPDATE: (folderId: string) => `/api/folders/${folderId}`,
    DELETE: (folderId: string) => `/api/folders/${folderId}`,
    MEMBERS: (folderId: string) => `/api/folders/${folderId}/members`,
    ADD_MEMBER: (folderId: string) => `/api/folders/${folderId}/members`,
    UPDATE_MEMBER_ROLE: (folderId: string, userId: string) => `/api/folders/${folderId}/members/${userId}`,
    REMOVE_MEMBER: (folderId: string, userId: string) => `/api/folders/${folderId}/members/${userId}`,
    DOCUMENTS: (folderId: string) => `/api/folders/${folderId}/documents`,
  },

  // Documents & Ingestion
  DOCUMENTS: {
    BY_FOLDER: (folderId: string) => `/api/folders/${folderId}/documents`,
    DETAIL: (documentId: string) => `/api/documents/${documentId}`,
    UPLOAD: '/api/documents/upload',
    DELETE: (documentId: string) => `/api/documents/${documentId}`,
    SEARCH: '/api/documents/search',
    EMBEDDINGS: (documentId: string) => `/api/documents/${documentId}/embeddings`,
  },

  // Storage & Quotas
  STORAGE: {
    OVERVIEW: '/api/storage/overview',
    WORKSPACE_QUOTA: (workspaceId: string) => `/api/storage/workspaces/${workspaceId}`,
    BREAKDOWN: (workspaceId: string) => `/api/storage/workspaces/${workspaceId}/breakdown`,
    UPGRADE: '/api/storage/upgrade-plan',
  },

  // Collaboration Meetings
  MEETINGS: {
    LIST: (workspaceId: string) => `/api/meetings?workspaceId=${workspaceId}`,
    ACTIVE_HUDDLE: (workspaceId: string) => `/api/meetings/active/${workspaceId}`,
    CREATE: '/api/meetings',
    END: (meetingId: string) => `/api/meetings/${meetingId}/end`,
  },

  // Trash & Recovery
  TRASH: {
    LIST: (workspaceId: string) => `/api/trash?workspaceId=${workspaceId}`,
    RESTORE: (itemId: string) => `/api/trash/${itemId}/restore`,
    EMPTY: (workspaceId: string) => `/api/trash/empty?workspaceId=${workspaceId}`,
    PERMANENT_DELETE: (itemId: string) => `/api/trash/${itemId}`,
  },

  // Settings & Configuration
  SETTINGS: {
    WORKSPACE: (workspaceId: string) => `/api/settings/workspaces/${workspaceId}`,
    UPDATE_WORKSPACE: (workspaceId: string) => `/api/settings/workspaces/${workspaceId}`,
    AI_MODELS: '/api/settings/ai-models',
    USER_PREFERENCES: '/api/settings/user/preferences',
  },
} as const

export default API_ENDPOINTS
