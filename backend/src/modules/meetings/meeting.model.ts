import { query } from '../../config/database.js'
import { isLiveKitConfigured } from '../../config/livekit.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { generateSecureId, sealResourceId } from '../../utils/opaqueId.js'
import { FolderModel } from '../folders/folder.model.js'
import type {
  MeetingDto,
  MeetingParticipantDto,
  MeetingSavedRecordingRef,
  MeetingSummaryData,
  MeetingSummaryStatus,
} from './meeting.types.js'

interface MeetingRow {
  id: string
  workspace_id: string
  title: string
  room_uri: string
  livekit_room_name: string | null
  is_live: boolean
  participants_count: number
  created_at: string
  ended_at?: string | null
  host_id: string | null
  host_name?: string | null
  host_avatar?: string | null
  transcript?: string | null
  detected_language?: string | null
  summary_markdown?: string | null
  summary_data?: MeetingSummaryData | null
  summary_status?: string | null
  audio_storage_key?: string | null
  summary_updated_at?: string | null
}

function normalizeSummaryStatus(raw?: string | null): MeetingSummaryStatus {
  if (raw === 'processing' || raw === 'ready' || raw === 'failed') return raw
  return 'idle'
}

function rowToMeetingDto(r: MeetingRow, fallbackHostName = 'Member'): MeetingDto {
  const roomName =
    r.livekit_room_name ||
    r.room_uri.replace(/[^a-zA-Z0-9_-]/g, '-') ||
    `meet-${r.id}`
  return {
    id: r.id,
    ref: sealResourceId('meet', r.id),
    workspaceId: r.workspace_id,
    workspaceRef: sealResourceId('ws', r.workspace_id),
    title: r.title,
    roomUri: r.room_uri,
    livekitRoomName: roomName,
    isLive: r.is_live,
    participantsCount: Number(r.participants_count || 0),
    createdAt: r.created_at,
    endedAt: r.ended_at ?? null,
    host: {
      id: r.host_id || '',
      ref: r.host_id ? sealResourceId('usr', r.host_id) : undefined,
      name: r.host_name || fallbackHostName,
      avatar: r.host_avatar || '',
    },
    summaryStatus: normalizeSummaryStatus(r.summary_status),
    detectedLanguage: r.detected_language ?? null,
    summaryMarkdown: r.summary_markdown ?? null,
    summaryData: r.summary_data ?? null,
    transcript: r.transcript ?? null,
    summaryUpdatedAt: r.summary_updated_at ?? null,
    livekitConfigured: isLiveKitConfigured(),
  }
}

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
    const res = await query<MeetingRow>(
      `SELECT m.*, up.name AS host_name, up.avatar AS host_avatar
       FROM meetings m
       LEFT JOIN user_profiles up ON up.id = m.host_id
       ${whereClause}
       ORDER BY m.is_live DESC, m.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )
    return {
      items: res.rows.map((r) => rowToMeetingDto(r)),
      total,
    }
  },

  async create(input: {
    id: string
    workspaceId: string
    title: string
    roomUri: string
    livekitRoomName: string
    hostId: string
    hostName: string
  }): Promise<MeetingDto> {
    const res = await query<MeetingRow>(
      `INSERT INTO meetings (id, workspace_id, title, room_uri, livekit_room_name, is_live, host_id, participants_count, summary_status)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6, 1, 'idle')
       RETURNING *`,
      [
        input.id,
        input.workspaceId,
        input.title,
        input.roomUri,
        input.livekitRoomName,
        input.hostId,
      ]
    )
    await this.upsertParticipant({
      meetingId: input.id,
      userId: input.hostId,
      role: 'host',
      invitedBy: input.hostId,
      markJoined: true,
    })
    return rowToMeetingDto(res.rows[0], input.hostName)
  },

  async findById(meetingId: string): Promise<MeetingDto | null> {
    const res = await query<MeetingRow>(
      `SELECT m.*, up.name AS host_name, up.avatar AS host_avatar
       FROM meetings m
       LEFT JOIN user_profiles up ON up.id = m.host_id
       WHERE m.id = $1
       LIMIT 1`,
      [meetingId]
    )
    const r = res.rows[0]
    if (!r) return null
    return rowToMeetingDto(r)
  },

  async findByRoomName(roomName: string): Promise<MeetingDto | null> {
    const res = await query<MeetingRow>(
      `SELECT m.*, up.name AS host_name, up.avatar AS host_avatar
       FROM meetings m
       LEFT JOIN user_profiles up ON up.id = m.host_id
       WHERE m.livekit_room_name = $1 OR m.room_uri = $1
       LIMIT 1`,
      [roomName]
    )
    const r = res.rows[0]
    if (!r) return null
    return rowToMeetingDto(r)
  },

  async end(meetingId: string): Promise<void> {
    await query(
      `UPDATE meetings SET is_live = FALSE, participants_count = 0, ended_at = NOW() WHERE id = $1`,
      [meetingId]
    )
  },

  async updateParticipantsCount(meetingId: string, count: number): Promise<void> {
    await query(
      `UPDATE meetings SET participants_count = $2 WHERE id = $1`,
      [meetingId, Math.max(0, count)]
    )
  },

  async setSummaryStatus(
    meetingId: string,
    status: MeetingSummaryStatus
  ): Promise<void> {
    await query(
      `UPDATE meetings SET summary_status = $2, summary_updated_at = NOW() WHERE id = $1`,
      [meetingId, status]
    )
  },

  async saveSummary(
    meetingId: string,
    input: {
      transcript: string
      detectedLanguage: string
      summaryMarkdown: string
      summaryData: MeetingSummaryData
      audioStorageKey?: string | null
    }
  ): Promise<void> {
    await query(
      `UPDATE meetings
       SET transcript = $2,
           detected_language = $3,
           summary_markdown = $4,
           summary_data = $5::jsonb,
           summary_status = 'ready',
           audio_storage_key = COALESCE($6, audio_storage_key),
           summary_updated_at = NOW()
       WHERE id = $1`,
      [
        meetingId,
        input.transcript,
        input.detectedLanguage,
        input.summaryMarkdown,
        JSON.stringify(input.summaryData),
        input.audioStorageKey ?? null,
      ]
    )
  },

  async isInvitedParticipant(meetingId: string, userId: string): Promise<boolean> {
    const res = await query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM meeting_participants
         WHERE meeting_id = $1 AND user_id = $2
       ) AS exists`,
      [meetingId, userId]
    )
    return Boolean(res.rows[0]?.exists)
  },

  async isWorkspaceMember(workspaceId: string, userId: string): Promise<boolean> {
    const res = await query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM workspace_members
         WHERE workspace_id = $1 AND user_id = $2
         UNION
         SELECT 1 FROM workspaces
         WHERE id = $1 AND owner_id = $2
       ) AS exists`,
      [workspaceId, userId]
    )
    return Boolean(res.rows[0]?.exists)
  },

  async upsertParticipant(input: {
    meetingId: string
    userId: string
    role?: 'host' | 'participant'
    invitedBy?: string | null
    markJoined?: boolean
  }): Promise<void> {
    await query(
      `INSERT INTO meeting_participants (meeting_id, user_id, role, invited_by, joined_at)
       VALUES ($1, $2, $3, $4, CASE WHEN $5 THEN NOW() ELSE NULL END)
       ON CONFLICT (meeting_id, user_id)
       DO UPDATE SET
         role = CASE WHEN meeting_participants.role = 'host' THEN 'host' ELSE EXCLUDED.role END,
         joined_at = CASE WHEN $5 THEN COALESCE(meeting_participants.joined_at, NOW()) ELSE meeting_participants.joined_at END`,
      [
        input.meetingId,
        input.userId,
        input.role || 'participant',
        input.invitedBy ?? null,
        Boolean(input.markJoined),
      ]
    )
  },

  async listParticipants(
    meetingId: string,
    workspaceId: string
  ): Promise<MeetingParticipantDto[]> {
    const res = await query<{
      user_id: string
      role: string
      joined_at: string | null
      created_at: string
      name: string | null
      email: string | null
      avatar: string | null
      is_workspace_member: boolean
    }>(
      `SELECT mp.user_id, mp.role, mp.joined_at, mp.created_at,
              up.name, up.email, up.avatar,
              (
                EXISTS (
                  SELECT 1 FROM workspace_members wm
                  WHERE wm.workspace_id = $2 AND wm.user_id = mp.user_id
                )
                OR EXISTS (
                  SELECT 1 FROM workspaces w
                  WHERE w.id = $2 AND w.owner_id = mp.user_id
                )
              ) AS is_workspace_member
       FROM meeting_participants mp
       LEFT JOIN user_profiles up ON up.id = mp.user_id
       WHERE mp.meeting_id = $1
       ORDER BY (mp.role = 'host') DESC, mp.created_at ASC`,
      [meetingId, workspaceId]
    )
    return res.rows.map((r) => ({
      userId: r.user_id,
      userRef: sealResourceId('usr', r.user_id),
      name: r.name || 'Member',
      email: r.email || '',
      avatar: r.avatar || '',
      role: r.role === 'host' ? 'host' : 'participant',
      isWorkspaceMember: Boolean(r.is_workspace_member),
      isOnline: false,
      joinedAt: r.joined_at,
      invitedAt: r.created_at,
    }))
  },

  async findParticipantIds(meetingId: string): Promise<string[]> {
    const res = await query<{ user_id: string }>(
      `SELECT user_id FROM meeting_participants WHERE meeting_id = $1`,
      [meetingId]
    )
    return res.rows.map((r) => r.user_id)
  },

  /**
   * Returns only meeting participants who are members of the meeting's workspace
   * (outside/guest users are excluded from receiving saved audio recordings).
   */
  async listWorkspaceParticipantIds(
    meetingId: string,
    workspaceId: string
  ): Promise<string[]> {
    const res = await query<{ user_id: string }>(
      `SELECT DISTINCT mp.user_id
       FROM meeting_participants mp
       WHERE mp.meeting_id = $1
         AND (
           EXISTS (
             SELECT 1 FROM workspace_members wm
             WHERE wm.workspace_id = $2 AND wm.user_id = mp.user_id
           )
           OR EXISTS (
             SELECT 1 FROM workspaces w
             WHERE w.id = $2 AND w.owner_id = mp.user_id
           )
         )`,
      [meetingId, workspaceId]
    )
    return res.rows.map((r) => r.user_id)
  },

  /**
   * Finds or creates a private "Only Me" folder for a specific workspace member.
   */
  async findOrCreateOnlyMeFolder(
    workspaceId: string,
    userId: string
  ): Promise<string> {
    const existing = await query<{ id: string }>(
      `SELECT id
       FROM folders
       WHERE workspace_id = $1
         AND creator_id = $2
         AND LOWER(TRIM(name)) = 'only me'
       ORDER BY created_at ASC
       LIMIT 1`,
      [workspaceId, userId]
    )
    if (existing.rows[0]?.id) {
      return existing.rows[0].id
    }

    const folderId = generateSecureId('f')
    await FolderModel.create({
      id: folderId,
      workspaceId,
      name: 'Only Me',
      description: 'Private personal folder for your meeting recordings and summaries',
      isPrivate: true,
      creatorId: userId,
    })
    return folderId
  },

  /**
   * Generates a unique filename inside a folder: "Meeting Name.webm",
   * "Meeting Name (1).webm", "Meeting Name (2).webm", etc.
   */
  async resolveUniqueDocumentName(
    folderId: string,
    rawTitle: string,
    extension: string
  ): Promise<string> {
    const cleanBase =
      rawTitle
        .trim()
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .slice(0, 120) || 'Meeting Recording'
    const ext = extension.replace(/^\.+/, '').toLowerCase() || 'webm'

    const existingRes = await query<{ name: string }>(
      `SELECT name FROM documents WHERE folder_id = $1 AND deleted_at IS NULL`,
      [folderId]
    )
    const taken = new Set(existingRes.rows.map((r) => r.name.toLowerCase()))

    const primary = `${cleanBase}.${ext}`
    if (!taken.has(primary.toLowerCase())) {
      return primary
    }

    let counter = 1
    while (counter < 1000) {
      const candidate = `${cleanBase} (${counter}).${ext}`
      if (!taken.has(candidate.toLowerCase())) {
        return candidate
      }
      counter++
    }
    return `${cleanBase} (${Date.now()}).${ext}`
  },

  /**
   * Finds the most recent saved meeting recording document for a specific user (in their Only Me folder).
   */
  async findSavedRecordingForUser(
    meetingId: string,
    userId: string
  ): Promise<MeetingSavedRecordingRef | null> {
    const res = await query<{
      id: string
      folder_id: string
      workspace_id: string
      name: string
    }>(
      `SELECT d.id, d.folder_id, d.workspace_id, d.name
       FROM documents d
       INNER JOIN document_ai_analyses a ON a.document_id = d.id
       WHERE d.author_id = $2
         AND d.deleted_at IS NULL
         AND a.metadata->>'meetingId' = $1
       ORDER BY d.created_at DESC
       LIMIT 1`,
      [meetingId, userId]
    )
    const row = res.rows[0]
    if (!row) return null
    return {
      documentId: row.id,
      documentRef: sealResourceId('doc', row.id),
      folderId: row.folder_id,
      folderRef: sealResourceId('fld', row.folder_id),
      workspaceId: row.workspace_id,
      workspaceRef: sealResourceId('ws', row.workspace_id),
      fileName: row.name,
    }
  },
}
