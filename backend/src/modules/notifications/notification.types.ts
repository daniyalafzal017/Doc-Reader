export type NotificationEventType =
  | 'file.uploaded'
  | 'file.updated'
  | 'file.deleted'
  | 'file.analyzed'
  | 'folder.created'
  | 'folder.updated'
  | 'folder.deleted'
  | 'folder.member_added'
  | 'folder.member_role_updated'
  | 'folder.member_removed'
  | 'workspace.member_added'
  | 'workspace.member_role_updated'
  | 'workspace.member_removed'
  | 'meeting.started'
  | 'meeting.invited'
  | 'meeting.summary_ready'
  | 'system.info'

export interface NotificationRow {
  id: string
  recipient_user_id: string
  actor_user_id: string | null
  actor_name: string | null
  workspace_id: string | null
  folder_id: string | null
  entity_type: string
  entity_id: string | null
  event_type: string
  title: string
  message: string
  metadata: Record<string, unknown> | null
  is_read: boolean
  created_at: string
}

export interface NotificationDto {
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
  eventType: NotificationEventType | string
  title: string
  message: string
  metadata: Record<string, unknown>
  isRead: boolean
  createdAt: string
}

export interface CreateNotificationInput {
  recipientUserIds: string[]
  actorUserId?: string | null
  actorName?: string | null
  workspaceId?: string | null
  folderId?: string | null
  entityType: string
  entityId?: string | null
  eventType: NotificationEventType
  title: string
  message: string
  metadata?: Record<string, unknown>
  includeActor?: boolean
}
