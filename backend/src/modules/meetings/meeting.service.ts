import {
  createLiveKitJoinToken,
  isLiveKitConfigured,
  LiveKitAdmin,
} from '../../config/livekit.js'
import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import {
  assertWorkspaceAdmin,
  assertWorkspaceMember,
  requireUserId,
} from '../../shared/auth/accessControl.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { generateSecureId } from '../../utils/opaqueId.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { NotificationService } from '../notifications/notification.service.js'
import { UserModel } from '../users/user.model.js'
import { WorkspaceModel } from '../workspaces/workspace.model.js'
import { MeetingModel } from './meeting.model.js'
import { MeetingRecordingService } from './meeting.recording.service.js'
import type {
  CreateMeetingInput,
  InviteMeetingParticipantsInput,
  MeetingDto,
  MeetingJoinTokenDto,
  MeetingParticipantDto,
} from './meeting.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }
const AUTO_END_DELAY_MS = 60_000 // end the meeting 1 minute after it has 0 or 1 people

const autoEndTimers = new Map<string, NodeJS.Timeout>()

function cancelAutoEndTimer(meetingId: string) {
  const existing = autoEndTimers.get(meetingId)
  if (existing) {
    clearTimeout(existing)
    autoEndTimers.delete(meetingId)
  }
}

function scheduleAutoEndIfLowParticipants(
  meetingId: string,
  livekitRoomName: string,
  currentCount: number
) {
  if (currentCount > 1) {
    cancelAutoEndTimer(meetingId)
    return
  }
  if (autoEndTimers.has(meetingId)) return

  const timer = setTimeout(() => {
    autoEndTimers.delete(meetingId)
    void (async () => {
      try {
        const latest = await MeetingModel.findById(meetingId)
        if (!latest || !latest.isLive) return
        const live = await LiveKitAdmin.listParticipants(livekitRoomName)
        if (live.length <= 1) {
          await LiveKitAdmin.deleteRoom(livekitRoomName).catch(() => {})
          await MeetingModel.end(meetingId)
        }
      } catch {
        // ignore background timer errors
      }
    })()
  }, AUTO_END_DELAY_MS)

  if (typeof timer.unref === 'function') timer.unref()
  autoEndTimers.set(meetingId, timer)
}

/**
 * Resolves invitees and enforces the workspace rule:
 * everyone in a meeting must already belong to the meeting's workspace.
 * Users outside the workspace are only added first when `addToWorkspace` is true
 * (and the acting user is a workspace admin); otherwise a 409 lists who is missing.
 */
async function prepareInvitees(params: {
  workspaceId: string
  actingUserId: string
  actingUserName: string
  input: InviteMeetingParticipantsInput
}): Promise<string[]> {
  const { workspaceId, actingUserId, actingUserName, input } = params
  const ids = new Set<string>(
    (input.userIds || []).map((id) => id.trim()).filter(Boolean)
  )

  const missingEmails: string[] = []
  for (const email of input.emails || []) {
    const trimmed = email.trim()
    if (!trimmed) continue
    const user = await UserModel.findByEmail(trimmed)
    if (user?.id) ids.add(user.id)
    else missingEmails.push(trimmed)
  }
  if (missingEmails.length > 0) {
    throw new HttpError(
      404,
      `No Intelli Docs account found for: ${missingEmails.join(', ')}`
    )
  }

  ids.delete(actingUserId)
  const targetIds = Array.from(ids)

  const outsiders: string[] = []
  for (const id of targetIds) {
    if (!(await MeetingModel.isWorkspaceMember(workspaceId, id))) outsiders.push(id)
  }

  if (outsiders.length > 0) {
    const rows = await Promise.all(outsiders.map((id) => UserModel.findById(id)))
    const users = rows
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .map((r) => ({ userId: r.id, name: r.name, email: r.email }))

    if (!input.addToWorkspace) {
      throw new HttpError(
        409,
        `${users.map((u) => u.name || u.email).join(', ')} ${users.length === 1 ? 'is' : 'are'} not in this workspace yet. Add them to the workspace first.`,
        { code: 'NOT_IN_WORKSPACE', users }
      )
    }

    await assertWorkspaceAdmin(workspaceId, actingUserId)
    const ws = await WorkspaceModel.findById(workspaceId, actingUserId).catch(
      () => null
    )
    for (const id of outsiders) {
      await WorkspaceModel.upsertMember(workspaceId, id, 'member')
    }
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    await NotificationService.notifyUsers({
      recipientUserIds: outsiders,
      actorUserId: actingUserId,
      actorName: actingUserName,
      workspaceId,
      entityType: 'workspace',
      entityId: workspaceId,
      eventType: 'workspace.member_added',
      title: `Added to "${ws?.name || 'workspace'}"`,
      message: `${actingUserName} added you to "${ws?.name || 'the workspace'}" so you can join a meeting.`,
      metadata: { workspaceRole: 'member' },
    }).catch(() => {})
  }

  return targetIds
}

export const MeetingService = {
  async list(
    workspaceId: string,
    params: PaginationParams = DEFAULT_PAGINATION,
    actingUserId?: string
  ): Promise<PaginatedResponse<MeetingDto>> {
    const uid = requireUserId(actingUserId)
    if (!workspaceId) throw new HttpError(400, 'workspaceId is required')
    await assertWorkspaceMember(workspaceId, uid)
    const { items, total } = await MeetingModel.findByWorkspace(workspaceId, params)
    return buildPaginatedResponse(items, total, params.page, params.limit)
  },

  async getById(meetingId: string, actingUserId?: string): Promise<MeetingDto> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertWorkspaceMember(meeting.workspaceId, uid)
    const { canAccess, recordings } = await MeetingRecordingService.listForAttendee(
      meeting,
      uid
    )
    return { ...meeting, canAccessRecordings: canAccess, recordings }
  },

  async create(
    input: CreateMeetingInput,
    hostId: string,
    hostName = 'Member'
  ): Promise<MeetingDto> {
    const uid = requireUserId(hostId)
    const workspaceId = input.workspaceId?.trim()
    if (!workspaceId) throw new HttpError(400, 'workspaceId is required')
    await assertWorkspaceMember(workspaceId, uid)

    // Validate invitees (and add outsiders to the workspace) BEFORE creating the room
    const invitees = await prepareInvitees({
      workspaceId,
      actingUserId: uid,
      actingUserName: hostName,
      input: {
        userIds: input.invitedUserIds,
        emails: input.invitedEmails,
        addToWorkspace: input.addToWorkspace,
      },
    })

    const meetingId = generateSecureId('meet')
    const roomSuffix = generateSecureId('rm')
    const roomUri = `intelli-meet/${roomSuffix}`
    const livekitRoomName = `intelli-${roomSuffix}`
    const title = input.title?.trim() || 'Live Workspace Huddle'

    await LiveKitAdmin.ensureRoom(livekitRoomName, {
      meetingId,
      workspaceId,
      title,
      hostId: uid,
    })

    const meeting = await MeetingModel.create({
      id: meetingId,
      workspaceId,
      title,
      roomUri,
      livekitRoomName,
      hostId: uid,
      hostName,
    })

    for (const targetId of invitees) {
      await MeetingModel.upsertParticipant({
        meetingId: meeting.id,
        userId: targetId,
        role: 'participant',
        invitedBy: uid,
        markJoined: false,
      })
    }

    if (invitees.length > 0) {
      await NotificationService.notifyUsers({
        recipientUserIds: invitees,
        actorUserId: uid,
        actorName: hostName,
        workspaceId,
        entityType: 'meeting',
        entityId: meeting.id,
        eventType: 'meeting.invited',
        title: `Meeting invite: ${meeting.title}`,
        message: `${hostName} invited you to join "${meeting.title}".`,
        metadata: { meetingId: meeting.id, meetingRef: meeting.ref },
      }).catch(() => {})
    }

    await NotificationService.notifyWorkspaceUsers(workspaceId, {
      actorUserId: uid,
      actorName: hostName,
      workspaceId,
      entityType: 'meeting',
      entityId: meeting.id,
      eventType: 'meeting.started',
      title: `Live meeting: ${meeting.title}`,
      message: `${hostName} started "${meeting.title}".`,
      metadata: { meetingId: meeting.id, meetingRef: meeting.ref },
    }).catch(() => {})

    return meeting
  },

  async issueJoinToken(
    meetingId: string,
    actingUser: { id?: string; name?: string; avatar?: string }
  ): Promise<MeetingJoinTokenDto> {
    const uid = requireUserId(actingUser.id)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    // Workspace membership is mandatory to join
    await assertWorkspaceMember(meeting.workspaceId, uid)

    if (!meeting.isLive) {
      throw new HttpError(400, 'This meeting has already ended.')
    }

    // Block recently removed participants for 5 minutes
    const activeBan = await MeetingModel.getActiveKickBan(meeting.id, uid)
    if (activeBan) {
      const mins = Math.floor(activeBan.remainingSeconds / 60)
      const secs = activeBan.remainingSeconds % 60
      const waitLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`
      throw new HttpError(
        403,
        `You were removed from this meeting by the host. You can rejoin in ${waitLabel}.`,
        {
          code: 'MEETING_KICK_BAN',
          kickedUntil: activeBan.kickedUntil,
          remainingSeconds: activeBan.remainingSeconds,
        }
      )
    }
    if (!isLiveKitConfigured()) {
      throw new HttpError(
        503,
        'LiveKit server is not configured on the backend. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET.'
      )
    }

    const userRow = await UserModel.findById(uid).catch(() => null)
    const displayName = actingUser.name || userRow?.name || 'Member'
    const avatar = actingUser.avatar || userRow?.avatar || ''
    const isHost = meeting.host.id === uid

    await LiveKitAdmin.ensureRoom(meeting.livekitRoomName, {
      meetingId: meeting.id,
      workspaceId: meeting.workspaceId,
      title: meeting.title,
      hostId: meeting.host.id,
    })

    await MeetingModel.upsertParticipant({
      meetingId: meeting.id,
      userId: uid,
      role: isHost ? 'host' : 'participant',
      markJoined: true,
    })

    const signed = await createLiveKitJoinToken({
      roomName: meeting.livekitRoomName,
      identity: uid,
      name: displayName,
      avatar,
      isHost,
    })

    const live = await LiveKitAdmin.listParticipants(meeting.livekitRoomName)
    const nextCount = Math.max(live.length + 1, 1)
    await MeetingModel.updateParticipantsCount(meeting.id, nextCount).catch(() => {})
    if (nextCount > 1) cancelAutoEndTimer(meeting.id)

    return {
      token: signed.token,
      serverUrl: signed.serverUrl,
      roomName: signed.roomName,
      participantIdentity: signed.identity,
      participantName: displayName,
      isHost,
      livekitConfigured: true,
    }
  },

  async leave(
    meetingId: string,
    actingUserId?: string
  ): Promise<{ success: boolean; autoEndScheduled: boolean; remainingCount: number }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertWorkspaceMember(meeting.workspaceId, uid)

    if (!meeting.isLive) {
      return { success: true, autoEndScheduled: false, remainingCount: 0 }
    }

    const live = await LiveKitAdmin.listParticipants(meeting.livekitRoomName)
    const remaining = live.filter((p) => p.identity !== uid).length
    await MeetingModel.updateParticipantsCount(meeting.id, remaining).catch(() => {})

    if (remaining <= 1) {
      scheduleAutoEndIfLowParticipants(meeting.id, meeting.livekitRoomName, remaining)
      return { success: true, autoEndScheduled: true, remainingCount: remaining }
    }
    return { success: true, autoEndScheduled: false, remainingCount: remaining }
  },

  async listParticipants(
    meetingId: string,
    actingUserId?: string
  ): Promise<{ participants: MeetingParticipantDto[]; onlineCount: number }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertWorkspaceMember(meeting.workspaceId, uid)

    const [dbParticipants, live] = await Promise.all([
      MeetingModel.listParticipants(meeting.id),
      meeting.isLive
        ? LiveKitAdmin.listParticipants(meeting.livekitRoomName)
        : Promise.resolve([]),
    ])
    const liveByIdentity = new Map(live.map((p) => [p.identity, p]))

    const merged: MeetingParticipantDto[] = dbParticipants.map((p) => {
      const lp = liveByIdentity.get(p.userId)
      const audioTrack = lp?.tracks?.find((t) => t.type === 0)
      return {
        ...p,
        isOnline: Boolean(lp),
        isMuted: audioTrack ? Boolean(audioTrack.muted) : undefined,
      }
    })

    const known = new Set(merged.map((p) => p.userId))
    for (const lp of live) {
      if (known.has(lp.identity)) continue
      merged.push({
        userId: lp.identity,
        name: lp.name || 'Member',
        email: '',
        avatar: '',
        role: lp.identity === meeting.host.id ? 'host' : 'participant',
        isOnline: true,
      })
    }

    return { participants: merged, onlineCount: live.length }
  },

  async inviteParticipants(
    meetingId: string,
    input: InviteMeetingParticipantsInput,
    actingUserId?: string,
    actingUserName = 'Teammate'
  ): Promise<{ invitedCount: number; participants: MeetingParticipantDto[] }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    if (!meeting.isLive) throw new HttpError(400, 'This meeting has already ended.')
    await assertWorkspaceMember(meeting.workspaceId, uid)

    const targetIds = await prepareInvitees({
      workspaceId: meeting.workspaceId,
      actingUserId: uid,
      actingUserName,
      input,
    })
    if (targetIds.length === 0) {
      throw new HttpError(400, 'No valid users found to invite.')
    }

    for (const targetId of targetIds) {
      await MeetingModel.upsertParticipant({
        meetingId: meeting.id,
        userId: targetId,
        role: 'participant',
        invitedBy: uid,
        markJoined: false,
      })
    }

    await NotificationService.notifyUsers({
      recipientUserIds: targetIds,
      actorUserId: uid,
      actorName: actingUserName,
      workspaceId: meeting.workspaceId,
      entityType: 'meeting',
      entityId: meeting.id,
      eventType: 'meeting.invited',
      title: `Invited to meeting: ${meeting.title}`,
      message: `${actingUserName} invited you to "${meeting.title}". Click to join now.`,
      metadata: { meetingId: meeting.id, meetingRef: meeting.ref },
    }).catch(() => {})

    const { participants } = await this.listParticipants(meeting.id, uid)
    return { invitedCount: targetIds.length, participants }
  },

  async muteParticipant(
    meetingId: string,
    identity: string,
    muted = true,
    actingUserId?: string
  ): Promise<{ success: boolean; mutedTracks: number }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    if (meeting.host.id !== uid) await assertWorkspaceAdmin(meeting.workspaceId, uid)

    const mutedTracks = await LiveKitAdmin.muteAllAudioTracks(
      meeting.livekitRoomName,
      identity,
      muted
    )
    return { success: true, mutedTracks }
  },

  async removeParticipant(
    meetingId: string,
    identity: string,
    actingUserId?: string
  ): Promise<{ success: boolean; bannedUntil: string }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    // Only the meeting creator can remove participants
    if (meeting.host.id !== uid) {
      throw new HttpError(
        403,
        'Only the creator of this meeting can remove participants.'
      )
    }
    if (identity === meeting.host.id) {
      throw new HttpError(400, 'Cannot remove the meeting creator.')
    }

    await LiveKitAdmin.removeParticipant(meeting.livekitRoomName, identity).catch(
      () => {}
    )
    const bannedUntil = await MeetingModel.setKickBan(meeting.id, identity, 5)
    return { success: true, bannedUntil }
  },

  async end(meetingId: string, actingUserId?: string): Promise<{ success: boolean }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    if (meeting.host.id !== uid) await assertWorkspaceAdmin(meeting.workspaceId, uid)

    cancelAutoEndTimer(meetingId)
    await LiveKitAdmin.deleteRoom(meeting.livekitRoomName)
    await MeetingModel.end(meetingId)
    return { success: true }
  },

  async handleLiveKitWebhook(rawBody: string, authHeader?: string): Promise<void> {
    const event = await LiveKitAdmin.verifyWebhook(rawBody, authHeader)
    const roomName = event.room?.name
    if (!roomName) return

    const meeting = await MeetingModel.findByRoomName(roomName)
    if (!meeting) return

    if (event.event === 'participant_joined' || event.event === 'participant_left') {
      const count =
        typeof event.room?.numParticipants === 'number'
          ? event.room.numParticipants
          : (await LiveKitAdmin.listParticipants(roomName)).length
      await MeetingModel.updateParticipantsCount(meeting.id, count)

      if (event.event === 'participant_joined') {
        if (event.participant?.identity) {
          await MeetingModel.upsertParticipant({
            meetingId: meeting.id,
            userId: event.participant.identity,
            markJoined: true,
          }).catch(() => {})
        }
        if (count > 1) cancelAutoEndTimer(meeting.id)
      } else if (count <= 1) {
        scheduleAutoEndIfLowParticipants(meeting.id, roomName, count)
      }
    } else if (event.event === 'room_finished') {
      cancelAutoEndTimer(meeting.id)
      await MeetingModel.end(meeting.id)
    }
  },
}
