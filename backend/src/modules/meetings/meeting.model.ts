import { query } from '../../config/database.js'
import { isLiveKitConfigured } from '../../config/livekit.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import type {
  MeetingDto,
  MeetingParticipantDto,
  MeetingRecordingDto,
  MeetingRecordingStatus,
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
  detected_language?: string | null
  summary_markdown?: string | null
  summary_data?: MeetingSummaryData | null
  summary_status?: string | null
  summary_updated_at?: string | null
  recordings_count?: number | null
}

interface RecordingRow {
  id: string
  meeting_id: string
  workspace_id: string
  recorded_by: string | null
  recorded_by_name?: string | null
  storage_bucket: string | null
  storage_key: string | null
  mime_type: string
  size_bytes: string | number
  duration_seconds: number
  transcript: string | null
  detected_language: string | null
  summary_markdown: string | null
  summary_data: MeetingSummaryData | null
  status: string
  error_message: string | null
  created_at: string
}

export interface MeetingRecordingRecord extends MeetingRecordingDto {
  storageBucket: string | null
  storageKey: string | null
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
    summaryUpdatedAt: r.summary_updated_at ?? null,
    livekitConfigured: isLiveKitConfigured(),
    recordingsCount: Number(r.recordings_count || 0),
  }
}

function rowToRecording(r: RecordingRow): MeetingRecordingRecord {
  return {
    id: r.id,
    meetingId: r.meeting_id,
    recordedById: r.recorded_by,
    recordedByName: r.recorded_by_name || 'Member',
    status: (r.status as MeetingRecordingStatus) || 'processing',
    mimeType: r.mime_type,
    sizeBytes: Number(r.size_bytes || 0),
    durationSeconds: Number(r.duration_seconds || 0),
    detectedLanguage: r.detected_language,
    summaryMarkdown: r.summary_markdown,
    summaryData: r.summary_data,
    transcript: r.transcript,
    errorMessage: r.error_message,
    createdAt: r.created_at,
    storageBucket: r.storage_bucket,
    storageKey: r.storage_key,
  }
}

const MEETING_SELECT = `SELECT m.*, up.name AS host_name, up.avatar AS host_avatar,
  (SELECT COUNT(*)::int FROM meeting_recordings r WHERE r.meeting_id = m.id) AS recordings_count
  FROM meetings m
  LEFT JOIN user_profiles up ON up.id = m.host_id`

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
      `${MEETING_SELECT}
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
      `${MEETING_SELECT} WHERE m.id = $1 LIMIT 1`,
      [meetingId]
    )
    const r = res.rows[0]
    return r ? rowToMeetingDto(r) : null
  },

  async findByRoomName(roomName: string): Promise<MeetingDto | null> {
    const res = await query<MeetingRow>(
      `${MEETING_SELECT} WHERE m.livekit_room_name = $1 OR m.room_uri = $1 LIMIT 1`,
      [roomName]
    )
    const r = res.rows[0]
    return r ? rowToMeetingDto(r) : null
  },

  async end(meetingId: string): Promise<void> {
    await query(
      `UPDATE meetings SET is_live = FALSE, participants_count = 0, ended_at = NOW() WHERE id = $1`,
      [meetingId]
    )
  },

  async updateParticipantsCount(meetingId: string, count: number): Promise<void> {
    await query(`UPDATE meetings SET participants_count = $2 WHERE id = $1`, [
      meetingId,
      Math.max(0, count),
    ])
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

  /** Mirrors the latest ready recording summary onto the meeting row (used for list previews). */
  async saveLatestSummary(
    meetingId: string,
    input: {
      detectedLanguage: string
      summaryMarkdown: string
      summaryData: MeetingSummaryData
    }
  ): Promise<void> {
    await query(
      `UPDATE meetings
       SET detected_language = $2,
           summary_markdown = $3,
           summary_data = $4::jsonb,
           summary_status = 'ready',
           summary_updated_at = NOW()
       WHERE id = $1`,
      [
        meetingId,
        input.detectedLanguage,
        input.summaryMarkdown,
        JSON.stringify(input.summaryData),
      ]
    )
  },

  async isWorkspaceMember(workspaceId: string, userId: string): Promise<boolean> {
    const res = await query<{ exists: boolean }>(
      `SELECT (
         EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = $1 AND user_id = $2)
         OR EXISTS (SELECT 1 FROM workspaces WHERE id = $1 AND owner_id = $2)
       ) AS exists`,
      [workspaceId, userId]
    )
    return Boolean(res.rows[0]?.exists)
  },

  /** True when the user actually joined (or hosted) the meeting. */
  async isAttendee(meetingId: string, userId: string): Promise<boolean> {
    const res = await query<{ exists: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM meeting_participants
         WHERE meeting_id = $1 AND user_id = $2
           AND (joined_at IS NOT NULL OR role = 'host')
       ) AS exists`,
      [meetingId, userId]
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

  async listParticipants(meetingId: string): Promise<MeetingParticipantDto[]> {
    const res = await query<{
      user_id: string
      role: string
      joined_at: string | null
      created_at: string
      name: string | null
      email: string | null
      avatar: string | null
    }>(
      `SELECT mp.user_id, mp.role, mp.joined_at, mp.created_at,
              up.name, up.email, up.avatar
       FROM meeting_participants mp
       LEFT JOIN user_profiles up ON up.id = mp.user_id
       WHERE mp.meeting_id = $1
       ORDER BY (mp.role = 'host') DESC, mp.created_at ASC`,
      [meetingId]
    )
    return res.rows.map((r) => ({
      userId: r.user_id,
      userRef: sealResourceId('usr', r.user_id),
      name: r.name || 'Member',
      email: r.email || '',
      avatar: r.avatar || '',
      role: r.role === 'host' ? 'host' : 'participant',
      isOnline: false,
      joinedAt: r.joined_at,
      invitedAt: r.created_at,
    }))
  },

  async findAttendeeIds(meetingId: string): Promise<string[]> {
    const res = await query<{ user_id: string }>(
      `SELECT user_id FROM meeting_participants
       WHERE meeting_id = $1 AND (joined_at IS NOT NULL OR role = 'host')`,
      [meetingId]
    )
    return res.rows.map((r) => r.user_id)
  },

  async setKickBan(
    meetingId: string,
    userId: string,
    minutes = 5
  ): Promise<string> {
    const res = await query<{ kicked_until: string }>(
      `INSERT INTO meeting_participants (meeting_id, user_id, role, kicked_until)
       VALUES ($1, $2, 'participant', NOW() + make_interval(mins => $3))
       ON CONFLICT (meeting_id, user_id)
       DO UPDATE SET kicked_until = NOW() + make_interval(mins => $3)
       RETURNING kicked_until`,
      [meetingId, userId, minutes]
    )
    return res.rows[0].kicked_until
  },

  async getActiveKickBan(
    meetingId: string,
    userId: string
  ): Promise<{ kickedUntil: string; remainingSeconds: number } | null> {
    const res = await query<{ kicked_until: string; remaining_sec: number }>(
      `SELECT kicked_until,
              GREATEST(0, CEIL(EXTRACT(EPOCH FROM (kicked_until - NOW()))))::int AS remaining_sec
       FROM meeting_participants
       WHERE meeting_id = $1
         AND user_id = $2
         AND kicked_until IS NOT NULL
         AND kicked_until > NOW()
       LIMIT 1`,
      [meetingId, userId]
    )
    const row = res.rows[0]
    if (!row || row.remaining_sec <= 0) return null
    return {
      kickedUntil: row.kicked_until,
      remainingSeconds: row.remaining_sec,
    }
  },

  // ---------------------------------------------------------------------------
  // Recordings (separate meeting_recordings table)
  // ---------------------------------------------------------------------------

  async createRecording(input: {
    id: string
    meetingId: string
    workspaceId: string
    recordedBy: string
    storageBucket: string | null
    storageKey: string | null
    mimeType: string
    sizeBytes: number
    durationSeconds: number
  }): Promise<MeetingRecordingRecord> {
    const res = await query<RecordingRow>(
      `INSERT INTO meeting_recordings (
         id, meeting_id, workspace_id, recorded_by, storage_bucket, storage_key,
         mime_type, size_bytes, duration_seconds, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'processing')
       RETURNING *`,
      [
        input.id,
        input.meetingId,
        input.workspaceId,
        input.recordedBy,
        input.storageBucket,
        input.storageKey,
        input.mimeType,
        input.sizeBytes,
        input.durationSeconds,
      ]
    )
    return rowToRecording(res.rows[0])
  },

  async listRecordings(meetingId: string): Promise<MeetingRecordingRecord[]> {
    const res = await query<RecordingRow>(
      `SELECT r.*, up.name AS recorded_by_name
       FROM meeting_recordings r
       LEFT JOIN user_profiles up ON up.id = r.recorded_by
       WHERE r.meeting_id = $1
       ORDER BY r.created_at DESC`,
      [meetingId]
    )
    return res.rows.map(rowToRecording)
  },

  async findRecording(recordingId: string): Promise<MeetingRecordingRecord | null> {
    const res = await query<RecordingRow>(
      `SELECT r.*, up.name AS recorded_by_name
       FROM meeting_recordings r
       LEFT JOIN user_profiles up ON up.id = r.recorded_by
       WHERE r.id = $1 LIMIT 1`,
      [recordingId]
    )
    return res.rows[0] ? rowToRecording(res.rows[0]) : null
  },

  async setRecordingStatus(
    recordingId: string,
    status: MeetingRecordingStatus,
    errorMessage?: string | null
  ): Promise<void> {
    await query(
      `UPDATE meeting_recordings
       SET status = $2, error_message = $3, updated_at = NOW()
       WHERE id = $1`,
      [recordingId, status, errorMessage ?? null]
    )
  },

  async saveRecordingResult(
    recordingId: string,
    input: {
      transcript: string
      detectedLanguage: string
      summaryMarkdown: string
      summaryData: MeetingSummaryData
    }
  ): Promise<void> {
    await query(
      `UPDATE meeting_recordings
       SET transcript = $2,
           detected_language = $3,
           summary_markdown = $4,
           summary_data = $5::jsonb,
           status = 'ready',
           error_message = NULL,
           updated_at = NOW()
       WHERE id = $1`,
      [
        recordingId,
        input.transcript,
        input.detectedLanguage,
        input.summaryMarkdown,
        JSON.stringify(input.summaryData),
      ]
    )
  },

  async deleteRecording(recordingId: string): Promise<MeetingRecordingRecord | null> {
    const res = await query<RecordingRow>(
      `DELETE FROM meeting_recordings WHERE id = $1 RETURNING *`,
      [recordingId]
    )
    const deleted = res.rows[0]
    if (!deleted) return null

    // Refresh meeting's cached summary preview from the next latest ready recording (if any)
    const nextReady = await query<{
      detected_language: string | null
      summary_markdown: string | null
      summary_data: MeetingSummaryData | null
    }>(
      `SELECT detected_language, summary_markdown, summary_data
       FROM meeting_recordings
       WHERE meeting_id = $1 AND status = 'ready'
       ORDER BY created_at DESC
       LIMIT 1`,
      [deleted.meeting_id]
    )
    if (nextReady.rows[0]) {
      const r = nextReady.rows[0]
      await query(
        `UPDATE meetings
         SET detected_language = $2,
             summary_markdown = $3,
             summary_data = $4::jsonb,
             summary_status = 'ready',
             summary_updated_at = NOW()
         WHERE id = $1`,
        [
          deleted.meeting_id,
          r.detected_language,
          r.summary_markdown,
          r.summary_data ? JSON.stringify(r.summary_data) : null,
        ]
      )
    } else {
      await query(
        `UPDATE meetings
         SET detected_language = NULL,
             summary_markdown = NULL,
             summary_data = NULL,
             summary_status = 'idle',
             summary_updated_at = NOW()
         WHERE id = $1`,
        [deleted.meeting_id]
      )
    }

    return rowToRecording(deleted)
  },
}
