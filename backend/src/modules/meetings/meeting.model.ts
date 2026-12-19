import { query } from '../../config/database.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import type { MeetingDto } from './meeting.types.js'

export const MeetingModel = {
  async findByWorkspace(
    workspaceId: string,
    params: PaginationParams = { page: 1, limit: 20, offset: 0 }
  ): Promise<{ items: MeetingDto[]; total: number }> {
    const values: unknown[] = [workspaceId]
    const conditions: string[] = ['m.workspace_id = $1']

    if (params.search) {
      values.push(`%${params.search}%`)
      conditions.push(`m.title ILIKE $${values.length}`)
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM meetings m ${whereClause}`,
      values
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const res = await query<{
      id: string
      workspace_id: string
      title: string
      room_uri: string
      is_live: boolean
      participants_count: number
      created_at: string
      host_id: string | null
      host_name: string | null
      host_avatar: string | null
    }>(
      `SELECT m.*, up.name AS host_name, up.avatar AS host_avatar
       FROM meetings m
       LEFT JOIN user_profiles up ON up.id = m.host_id
       ${whereClause}
       ORDER BY m.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )
    return {
      items: res.rows.map((r) => ({
        id: r.id,
        ref: sealResourceId('meet', r.id),
        workspaceId: r.workspace_id,
        workspaceRef: sealResourceId('ws', r.workspace_id),
        title: r.title,
        roomUri: r.room_uri,
        isLive: r.is_live,
        participantsCount: r.participants_count,
        createdAt: r.created_at,
        host: {
          id: r.host_id || '',
          name: r.host_name || 'Member',
          avatar: r.host_avatar || '',
        },
      })),
      total,
    }
  },

  async create(input: {
    id: string
    workspaceId: string
    title: string
    roomUri: string
    hostId: string
    hostName: string
  }): Promise<MeetingDto> {
    const res = await query<{
      id: string
      workspace_id: string
      title: string
      room_uri: string
      is_live: boolean
      participants_count: number
      created_at: string
    }>(
      `INSERT INTO meetings (id, workspace_id, title, room_uri, is_live, host_id, participants_count)
       VALUES ($1, $2, $3, $4, TRUE, $5, 1)
       RETURNING *`,
      [input.id, input.workspaceId, input.title, input.roomUri, input.hostId]
    )
    const r = res.rows[0]
    return {
      id: r.id,
      ref: sealResourceId('meet', r.id),
      workspaceId: r.workspace_id,
      workspaceRef: sealResourceId('ws', r.workspace_id),
      title: r.title,
      roomUri: r.room_uri,
      isLive: r.is_live,
      participantsCount: r.participants_count,
      createdAt: r.created_at,
      host: {
        id: input.hostId,
        name: input.hostName,
        avatar: '',
      },
    }
  },

  async findById(meetingId: string): Promise<MeetingDto | null> {
    const res = await query<{
      id: string
      workspace_id: string
      title: string
      room_uri: string
      is_live: boolean
      participants_count: number
      created_at: string
      host_id: string | null
      host_name: string | null
      host_avatar: string | null
    }>(
      `SELECT m.*, up.name AS host_name, up.avatar AS host_avatar
       FROM meetings m
       LEFT JOIN user_profiles up ON up.id = m.host_id
       WHERE m.id = $1
       LIMIT 1`,
      [meetingId]
    )
    const r = res.rows[0]
    if (!r) return null
    return {
      id: r.id,
      ref: sealResourceId('meet', r.id),
      workspaceId: r.workspace_id,
      workspaceRef: sealResourceId('ws', r.workspace_id),
      title: r.title,
      roomUri: r.room_uri,
      isLive: r.is_live,
      participantsCount: r.participants_count,
      createdAt: r.created_at,
      host: {
        id: r.host_id || '',
        name: r.host_name || 'Member',
        avatar: r.host_avatar || '',
      },
    }
  },

  async end(meetingId: string): Promise<void> {
    await query(
      `UPDATE meetings SET is_live = FALSE, ended_at = NOW() WHERE id = $1`,
      [meetingId]
    )
  },
}
