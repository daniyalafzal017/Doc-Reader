import { randomUUID } from 'node:crypto'
import { query } from '../../config/database.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { sealResourceId, type ResourceIdKind } from '../../utils/opaqueId.js'
import type {
  NotificationDto,
  NotificationRow,
} from './notification.types.js'

function entityTypeToKind(entityType: string): ResourceIdKind | null {
  switch (entityType) {
    case 'file':
    case 'document':
      return 'doc'
    case 'folder':
      return 'fld'
    case 'workspace':
      return 'ws'
    case 'meeting':
      return 'meet'
    case 'user':
      return 'usr'
    default:
      return null
  }
}

function toNotificationDto(row: NotificationRow): NotificationDto {
  const kind = entityTypeToKind(row.entity_type)
  return {
    id: row.id,
    recipientUserId: row.recipient_user_id,
    actorUserId: row.actor_user_id,
    actorName: row.actor_name,
    workspaceId: row.workspace_id,
    workspaceRef: row.workspace_id ? sealResourceId('ws', row.workspace_id) : null,
    folderId: row.folder_id,
    folderRef: row.folder_id ? sealResourceId('fld', row.folder_id) : null,
    entityType: row.entity_type,
    entityId: row.entity_id,
    entityRef: row.entity_id && kind ? sealResourceId(kind, row.entity_id) : null,
    eventType: row.event_type,
    title: row.title,
    message: row.message,
    metadata: row.metadata || {},
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  }
}

export const NotificationModel = {
  async createMany(
    rows: Array<{
      recipientUserId: string
      actorUserId?: string | null
      actorName?: string | null
      workspaceId?: string | null
      folderId?: string | null
      entityType: string
      entityId?: string | null
      eventType: string
      title: string
      message: string
      metadata?: Record<string, unknown>
    }>
  ): Promise<NotificationDto[]> {
    if (rows.length === 0) return []

    const ids: string[] = []
    const recipientIds: string[] = []
    const actorIds: Array<string | null> = []
    const actorNames: Array<string | null> = []
    const workspaceIds: Array<string | null> = []
    const folderIds: Array<string | null> = []
    const entityTypes: string[] = []
    const entityIds: Array<string | null> = []
    const eventTypes: string[] = []
    const titles: string[] = []
    const messages: string[] = []
    const metadataJsons: string[] = []

    for (const r of rows) {
      ids.push(`notif-${randomUUID()}`)
      recipientIds.push(r.recipientUserId)
      actorIds.push(r.actorUserId ?? null)
      actorNames.push(r.actorName ?? null)
      workspaceIds.push(r.workspaceId ?? null)
      folderIds.push(r.folderId ?? null)
      entityTypes.push(r.entityType)
      entityIds.push(r.entityId ?? null)
      eventTypes.push(r.eventType)
      titles.push(r.title)
      messages.push(r.message)
      metadataJsons.push(JSON.stringify(r.metadata || {}))
    }

    const res = await query<NotificationRow>(
      `INSERT INTO notifications (
         id, recipient_user_id, actor_user_id, actor_name, workspace_id, folder_id,
         entity_type, entity_id, event_type, title, message, metadata
       )
       SELECT
         t.id,
         t.recipient_user_id,
         t.actor_user_id,
         t.actor_name,
         t.workspace_id,
         t.folder_id,
         t.entity_type,
         t.entity_id,
         t.event_type,
         t.title,
         t.message,
         t.metadata::jsonb
       FROM UNNEST(
         $1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[],
         $7::text[], $8::text[], $9::text[], $10::text[], $11::text[], $12::text[]
       ) AS t(
         id, recipient_user_id, actor_user_id, actor_name, workspace_id, folder_id,
         entity_type, entity_id, event_type, title, message, metadata
       )
       RETURNING *`,
      [
        ids,
        recipientIds,
        actorIds,
        actorNames,
        workspaceIds,
        folderIds,
        entityTypes,
        entityIds,
        eventTypes,
        titles,
        messages,
        metadataJsons,
      ]
    )

    return res.rows.map(toNotificationDto)
  },

  async findByRecipient(
    userId: string,
    params: PaginationParams = { page: 1, limit: 20, offset: 0 },
    unreadOnly = false
  ): Promise<{ items: NotificationDto[]; total: number }> {
    const values: unknown[] = [userId]
    const conditions: string[] = ['recipient_user_id = $1']

    if (unreadOnly) {
      conditions.push('is_read = FALSE')
    }

    if (params.search) {
      values.push(`%${params.search}%`)
      const s = `$${values.length}`
      conditions.push(`(title ILIKE ${s} OR message ILIKE ${s} OR event_type ILIKE ${s})`)
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM notifications ${whereClause}`,
      values
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const rowsRes = await query<NotificationRow>(
      `SELECT * FROM notifications
       ${whereClause}
       ORDER BY created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )
    return {
      items: rowsRes.rows.map(toNotificationDto),
      total,
    }
  },

  async countUnread(userId: string): Promise<number> {
    const res = await query<{ unread: number }>(
      `SELECT COUNT(*)::int AS unread
       FROM notifications
       WHERE recipient_user_id = $1 AND is_read = FALSE`,
      [userId]
    )
    return Number(res.rows[0]?.unread || 0)
  },

  async markRead(notificationId: string, userId: string): Promise<NotificationDto | null> {
    const res = await query<NotificationRow>(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE id = $1 AND recipient_user_id = $2
       RETURNING *`,
      [notificationId, userId]
    )
    return res.rows[0] ? toNotificationDto(res.rows[0]) : null
  },

  async markAllRead(userId: string): Promise<number> {
    const res = await query<{ id: string }>(
      `UPDATE notifications
       SET is_read = TRUE
       WHERE recipient_user_id = $1 AND is_read = FALSE
       RETURNING id`,
      [userId]
    )
    return res.rows.length
  },

  async getWorkspaceRecipientIds(workspaceId: string): Promise<string[]> {
    const res = await query<{ user_id: string }>(
      `SELECT wm.user_id
       FROM workspace_members wm
       WHERE wm.workspace_id = $1
       UNION
       SELECT w.owner_id AS user_id
       FROM workspaces w
       WHERE w.id = $1 AND w.owner_id IS NOT NULL`,
      [workspaceId]
    )
    return res.rows.map((r) => r.user_id).filter(Boolean)
  },

  async getFolderRecipientIds(folderId: string): Promise<string[]> {
    const res = await query<{ user_id: string }>(
      `SELECT fm.user_id
       FROM folder_members fm
       WHERE fm.folder_id = $1
       UNION
       SELECT f.creator_id AS user_id
       FROM folders f
       WHERE f.id = $1 AND f.creator_id IS NOT NULL`,
      [folderId]
    )
    return res.rows.map((r) => r.user_id).filter(Boolean)
  },
}
