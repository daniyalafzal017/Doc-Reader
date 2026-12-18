import { query } from '../../config/database.js'
import type {
  AiChatImageItem,
  AiChatMessageDto,
  AiChatSessionDto,
  RagCitation,
} from './ai.types.js'

interface ChatSessionRow {
  id: string
  user_id: string
  workspace_id: string
  folder_id: string
  title: string
  created_at: string
  updated_at: string
  message_count?: number | string
  last_message_preview?: string | null
}

interface ChatMessageRow {
  id: string
  session_id: string
  role: string
  content: string
  attached_files: unknown
  attached_users: unknown
  generated_images?: unknown
  citations?: unknown
  provider: string | null
  model: string | null
  latency_ms: number
  created_at: string
}

function toSessionDto(row: ChatSessionRow): AiChatSessionDto {
  return {
    id: row.id,
    userId: row.user_id,
    workspaceId: row.workspace_id,
    folderId: row.folder_id,
    title: row.title || 'New chat',
    messageCount: Number(row.message_count || 0),
    lastMessagePreview: row.last_message_preview || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toMessageDto(row: ChatMessageRow): AiChatMessageDto {
  return {
    id: row.id,
    sessionId: row.session_id,
    role: row.role === 'assistant' ? 'assistant' : 'user',
    content: row.content,
    attachedFiles: Array.isArray(row.attached_files)
      ? (row.attached_files as Array<{ id: string; name: string }>)
      : [],
    attachedUsers: Array.isArray(row.attached_users)
      ? (row.attached_users as Array<{ id: string; name: string }>)
      : [],
    images: Array.isArray(row.generated_images)
      ? (row.generated_images as AiChatImageItem[])
      : [],
    citations: Array.isArray(row.citations)
      ? (row.citations as RagCitation[])
      : [],
    provider: row.provider,
    model: row.model,
    latencyMs: Number(row.latency_ms || 0),
    createdAt: row.created_at,
  }
}

export const AiChatModel = {
  async createSession(input: {
    id: string
    userId: string
    workspaceId: string
    folderId: string
    title: string
  }): Promise<AiChatSessionDto> {
    const res = await query<ChatSessionRow>(
      `INSERT INTO ai_chat_sessions (id, user_id, workspace_id, folder_id, title)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [input.id, input.userId, input.workspaceId, input.folderId, input.title]
    )
    return toSessionDto({ ...res.rows[0], message_count: 0, last_message_preview: '' })
  },

  async findSessionById(sessionId: string): Promise<AiChatSessionDto | null> {
    const res = await query<ChatSessionRow>(
      `SELECT s.*,
              (SELECT COUNT(*)::int FROM ai_chat_messages m WHERE m.session_id = s.id) AS message_count,
              (SELECT m.content FROM ai_chat_messages m WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1) AS last_message_preview
       FROM ai_chat_sessions s
       WHERE s.id = $1
       LIMIT 1`,
      [sessionId]
    )
    return res.rows[0] ? toSessionDto(res.rows[0]) : null
  },

  async listSessions(params: {
    userId: string
    folderId?: string
    workspaceId?: string
    limit: number
    offset: number
  }): Promise<{ items: AiChatSessionDto[]; total: number }> {
    const conditions: string[] = ['s.user_id = $1']
    const values: unknown[] = [params.userId]

    if (params.folderId) {
      values.push(params.folderId)
      conditions.push(`s.folder_id = $${values.length}`)
    }
    if (params.workspaceId) {
      values.push(params.workspaceId)
      conditions.push(`s.workspace_id = $${values.length}`)
    }

    const where = conditions.join(' AND ')
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM ai_chat_sessions s WHERE ${where}`,
      values
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) return { items: [], total: 0 }

    const limitIdx = values.push(params.limit)
    const offsetIdx = values.push(params.offset)

    const res = await query<ChatSessionRow>(
      `SELECT s.*,
              (SELECT COUNT(*)::int FROM ai_chat_messages m WHERE m.session_id = s.id) AS message_count,
              COALESCE(
                (SELECT LEFT(m.content, 120) FROM ai_chat_messages m WHERE m.session_id = s.id ORDER BY m.created_at DESC LIMIT 1),
                ''
              ) AS last_message_preview
       FROM ai_chat_sessions s
       WHERE ${where}
       ORDER BY s.updated_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      values
    )
    return { items: res.rows.map(toSessionDto), total }
  },

  async touchSession(sessionId: string, titleIfDefault?: string): Promise<void> {
    if (titleIfDefault) {
      await query(
        `UPDATE ai_chat_sessions
         SET title = CASE WHEN title = 'New chat' OR title = '' THEN $2 ELSE title END,
             updated_at = NOW()
         WHERE id = $1`,
        [sessionId, titleIfDefault]
      )
      return
    }
    await query(`UPDATE ai_chat_sessions SET updated_at = NOW() WHERE id = $1`, [sessionId])
  },

  async deleteSession(sessionId: string, userId: string): Promise<boolean> {
    const res = await query<{ id: string }>(
      `DELETE FROM ai_chat_sessions WHERE id = $1 AND user_id = $2 RETURNING id`,
      [sessionId, userId]
    )
    return Boolean(res.rows[0])
  },

  async insertMessage(input: {
    id: string
    sessionId: string
    role: 'user' | 'assistant'
    content: string
    attachedFiles?: Array<{ id: string; name: string }>
    attachedUsers?: Array<{ id: string; name: string }>
    images?: AiChatImageItem[]
    citations?: RagCitation[]
    provider?: string | null
    model?: string | null
    latencyMs?: number
  }): Promise<AiChatMessageDto> {
    const res = await query<ChatMessageRow>(
      `INSERT INTO ai_chat_messages (
         id, session_id, role, content, attached_files, attached_users, generated_images, citations, provider, model, latency_ms
       )
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7::jsonb, $8::jsonb, $9, $10, $11)
       RETURNING *`,
      [
        input.id,
        input.sessionId,
        input.role,
        input.content,
        JSON.stringify(input.attachedFiles || []),
        JSON.stringify(input.attachedUsers || []),
        JSON.stringify(input.images || []),
        JSON.stringify(input.citations || []),
        input.provider ?? null,
        input.model ?? null,
        Math.max(0, Math.round(input.latencyMs || 0)),
      ]
    )
    return toMessageDto(res.rows[0])
  },

  async listMessages(
    sessionId: string,
    limit = 100,
    offset = 0
  ): Promise<{ items: AiChatMessageDto[]; total: number }> {
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM ai_chat_messages WHERE session_id = $1`,
      [sessionId]
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) return { items: [], total: 0 }

    const res = await query<ChatMessageRow>(
      `SELECT * FROM ai_chat_messages
       WHERE session_id = $1
       ORDER BY created_at ASC
       LIMIT $2 OFFSET $3`,
      [sessionId, limit, offset]
    )
    return { items: res.rows.map(toMessageDto), total }
  },

  async getRecentHistory(
    sessionId: string,
    limit = 8
  ): Promise<Array<{ role: 'user' | 'assistant'; content: string }>> {
    const res = await query<{ role: string; content: string }>(
      `SELECT role, content
       FROM (
         SELECT role, content, created_at
         FROM ai_chat_messages
         WHERE session_id = $1
         ORDER BY created_at DESC
         LIMIT $2
       ) sub
       ORDER BY created_at ASC`,
      [sessionId, limit]
    )
    return res.rows.map((r) => ({
      role: r.role === 'assistant' ? 'assistant' : 'user',
      content: r.content,
    }))
  },
}
