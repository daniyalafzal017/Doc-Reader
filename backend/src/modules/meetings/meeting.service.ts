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
import type {
  CreateMeetingInput,
  InviteMeetingParticipantsInput,
  MeetingDto,
  MeetingJoinTokenDto,
  MeetingParticipantDto,
} from './meeting.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }
const AUTO_END_DELAY_MS = 60_000 // Auto-end meeting after 1 minute when <= 1 user remains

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

        const liveParticipants = await LiveKitAdmin.listParticipants(livekitRoomName)
        const activeCount =
          liveParticipants.length > 0
            ? liveParticipants.length
            : latest.participantsCount

        if (activeCount <= 1) {
          await LiveKitAdmin.deleteRoom(livekitRoomName).catch(() => {})
          await MeetingModel.end(meetingId)
        }
      } catch {
        // ignore background timer errors
      }
    })()
  }, AUTO_END_DELAY_MS)

  if (typeof timer.unref === 'function') {
    timer.unref()
  }
  autoEndTimers.set(meetingId, timer)
}

async function resolveTargetUserIds(
  input: InviteMeetingParticipantsInput
): Promise<string[]> {
  const ids = new Set<string>(
    (input.userIds || []).map((id) => id.trim()).filter(Boolean)
  )
  for (const email of input.emails || []) {
    const trimmed = email.trim()
    if (!trimmed) continue
    const user = await UserModel.findByEmail(trimmed)
    if (user?.id) {
      ids.add(user.id)
    }
  }
  return Array.from(ids)
}

/**
 * Allows access to a meeting if the user is either a member of its workspace
 * OR was explicitly invited as a meeting participant (outside user).
 */
export async function assertMeetingAccess(
  meeting: MeetingDto,
  userId: string
): Promise<{ isWorkspaceMember: boolean }> {
  const isWsMember = await MeetingModel.isWorkspaceMember(
    meeting.workspaceId,
    userId
  )
  if (isWsMember) {
    return { isWorkspaceMember: true }
  }
  const isInvited = await MeetingModel.isInvitedParticipant(meeting.id, userId)
  if (isInvited) {
    return { isWorkspaceMember: false }
  }
  throw new HttpError(403, 'You do not have access to this meeting.')
}

export const MeetingService = {
  async list(
    workspaceId: string,
    params: PaginationParams = DEFAULT_PAGINATION,
    actingUserId?: string
  ): Promise<PaginatedResponse<MeetingDto>> {
    const uid = requireUserId(actingUserId)
    if (!workspaceId) {
      throw new HttpError(400, 'workspaceId is required')
    }
    await assertWorkspaceMember(workspaceId, uid)
    const { items, total } = await MeetingModel.findByWorkspace(workspaceId, params)

    const enriched = await Promise.all(
      items.map(async (m) => {
        const savedRecording =
          m.summaryStatus === 'ready'
            ? await MeetingModel.findSavedRecordingForUser(m.id, uid).catch(() => null)
            : null
        return {
          ...m,
          currentUserIsWorkspaceMember: true,
          savedRecording,
        }
      })
    )

    return buildPaginatedResponse(enriched, total, params.page, params.limit)
  },

  async getById(meetingId: string, actingUserId?: string): Promise<MeetingDto> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    const { isWorkspaceMember } = await assertMeetingAccess(meeting, uid)
    const savedRecording = isWorkspaceMember
      ? await MeetingModel.findSavedRecordingForUser(meeting.id, uid).catch(() => null)
      : null
    return {
      ...meeting,
      currentUserIsWorkspaceMember: isWorkspaceMember,
      savedRecording,
    }
  },

  async create(
    input: CreateMeetingInput,
    hostId: string,
    hostName = 'Member'
  ): Promise<MeetingDto> {
    const uid = requireUserId(hostId)
    const workspaceId = input.workspaceId?.trim()
    if (!workspaceId) {
      throw new HttpError(400, 'workspaceId is required')
    }
    await assertWorkspaceMember(workspaceId, uid)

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

    const invitedIds = await resolveTargetUserIds({
      userIds: input.invitedUserIds,
      emails: input.invitedEmails,
    })
    const invitees = invitedIds.filter((id) => id !== uid)

    for (const targetId of invitees) {
      await MeetingModel.upsertParticipant({
        meetingId: meeting.id,
        userId: targetId,
        role: 'participant',
        invitedBy: uid,
        markJoined: false,
      })
      if (input.addToWorkspace) {
        await WorkspaceModel.upsertMember(workspaceId, targetId, 'member').catch(
          () => {}
        )
      }
    }

    if (input.addToWorkspace && invitees.length > 0) {
      await cache.delByPrefix('workspaces:')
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
        metadata: {
          meetingId: meeting.id,
          meetingRef: meeting.ref,
          roomUri: meeting.roomUri,
        },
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
      metadata: {
        meetingId: meeting.id,
        meetingRef: meeting.ref,
        roomUri: meeting.roomUri,
      },
    }).catch(() => {})

    return {
      ...meeting,
      currentUserIsWorkspaceMember: true,
    }
  },

  async issueJoinToken(
    meetingId: string,
    actingUser: { id?: string; name?: string; avatar?: string }
  ): Promise<MeetingJoinTokenDto> {
    const uid = requireUserId(actingUser.id)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    const { isWorkspaceMember } = await assertMeetingAccess(meeting, uid)

    if (!meeting.isLive) {
      throw new HttpError(400, 'This meeting has already ended.')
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

    const liveParticipants = await LiveKitAdmin.listParticipants(meeting.livekitRoomName)
    const nextCount = Math.max(liveParticipants.length + 1, 1)
    await MeetingModel.updateParticipantsCount(meeting.id, nextCount).catch(() => {})

    if (nextCount > 1) {
      cancelAutoEndTimer(meeting.id)
    }

    return {
      token: signed.token,
      serverUrl: signed.serverUrl,
      roomName: signed.roomName,
      participantIdentity: signed.identity,
      participantName: displayName,
      isHost,
      isWorkspaceMember,
      canRecord: isWorkspaceMember,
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
    await assertMeetingAccess(meeting, uid)

    if (!meeting.isLive) {
      return { success: true, autoEndScheduled: false, remainingCount: 0 }
    }

    const liveParticipants = await LiveKitAdmin.listParticipants(meeting.livekitRoomName)
    const remaining = liveParticipants.filter((p) => p.identity !== uid).length
    await MeetingModel.updateParticipantsCount(meeting.id, remaining).catch(() => {})

    if (remaining <= 1) {
      scheduleAutoEndIfLowParticipants(
        meeting.id,
        meeting.livekitRoomName,
        remaining
      )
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
    await assertMeetingAccess(meeting, uid)

    const [dbParticipants, liveParticipants] = await Promise.all([
      MeetingModel.listParticipants(meeting.id, meeting.workspaceId),
      meeting.isLive
        ? LiveKitAdmin.listParticipants(meeting.livekitRoomName)
        : Promise.resolve([]),
    ])

    const liveByIdentity = new Map(
      liveParticipants.map((p) => [p.identity, p])
    )

    const merged: MeetingParticipantDto[] = dbParticipants.map((p) => {
      const live = liveByIdentity.get(p.userId)
      const audioTrack = live?.tracks?.find((t) => t.type === 0)
      return {
        ...p,
        isOnline: Boolean(live),
        isMuted: audioTrack ? Boolean(audioTrack.muted) : undefined,
      }
    })

    const existingIds = new Set(merged.map((p) => p.userId))
    for (const lp of liveParticipants) {
      if (!existingIds.has(lp.identity)) {
        const isWs = await MeetingModel.isWorkspaceMember(
          meeting.workspaceId,
          lp.identity
        )
        merged.push({
          userId: lp.identity,
          name: lp.name || 'Guest',
          email: '',
          avatar: '',
          role: lp.identity === meeting.host.id ? 'host' : 'participant',
          isWorkspaceMember: isWs,
          isOnline: true,
        })
      }
    }

    return {
      participants: merged,
      onlineCount: liveParticipants.length,
    }
  },

  async inviteParticipants(
    meetingId: string,
    input: InviteMeetingParticipantsInput,
    actingUserId?: string,
    actingUserName = 'Teammate'
  ): Promise<{
    invitedCount: number
    addedToWorkspaceCount: number
    participants: MeetingParticipantDto[]
  }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertMeetingAccess(meeting, uid)

    const targetIds = (await resolveTargetUserIds(input)).filter((id) => id !== uid)
    if (targetIds.length === 0) {
      throw new HttpError(400, 'No valid users found to invite.')
    }

    let addedToWorkspaceCount = 0
    for (const targetId of targetIds) {
      await MeetingModel.upsertParticipant({
        meetingId: meeting.id,
        userId: targetId,
        role: 'participant',
        invitedBy: uid,
        markJoined: false,
      })

      if (input.addToWorkspace) {
        const alreadyMember = await MeetingModel.isWorkspaceMember(
          meeting.workspaceId,
          targetId
        )
        if (!alreadyMember) {
          await WorkspaceModel.upsertMember(meeting.workspaceId, targetId, 'member')
          addedToWorkspaceCount++
        }
      }
    }

    if (addedToWorkspaceCount > 0) {
      await cache.delByPrefix('workspaces:')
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
      message: `${actingUserName} added you to "${meeting.title}". Click to join now.`,
      metadata: {
        meetingId: meeting.id,
        meetingRef: meeting.ref,
        roomUri: meeting.roomUri,
      },
    }).catch(() => {})

    const { participants } = await this.listParticipants(meeting.id, uid)
    return {
      invitedCount: targetIds.length,
      addedToWorkspaceCount,
      participants,
    }
  },

  async addParticipantToWorkspace(
    meetingId: string,
    targetUserId: string,
    actingUserId?: string,
    actingUserName = 'Workspace Admin'
  ): Promise<{ success: boolean; participants: MeetingParticipantDto[] }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')

    // Host or workspace member/admin can add an invited meeting participant to the workspace
    if (meeting.host.id !== uid) {
      await assertWorkspaceMember(meeting.workspaceId, uid)
    }

    await WorkspaceModel.upsertMember(meeting.workspaceId, targetUserId, 'member')
    await cache.delByPrefix('workspaces:')

    const ws = await WorkspaceModel.findById(meeting.workspaceId, uid).catch(
      () => null
    )
    await NotificationService.notifyUsers({
      recipientUserIds: [targetUserId],
      actorUserId: uid,
      actorName: actingUserName,
      workspaceId: meeting.workspaceId,
      entityType: 'workspace',
      entityId: meeting.workspaceId,
      eventType: 'workspace.member_added',
      title: `Added to "${ws?.name || 'workspace'}"`,
      message: `${actingUserName} added you to "${ws?.name || 'the workspace'}" from meeting "${meeting.title}".`,
      metadata: { workspaceRole: 'member', meetingId: meeting.id },
    }).catch(() => {})

    const { participants } = await this.listParticipants(meeting.id, uid)
    return { success: true, participants }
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
    if (meeting.host.id !== uid) {
      await assertWorkspaceAdmin(meeting.workspaceId, uid)
    }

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
  ): Promise<{ success: boolean }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    if (meeting.host.id !== uid) {
      await assertWorkspaceAdmin(meeting.workspaceId, uid)
    }
    if (identity === meeting.host.id) {
      throw new HttpError(400, 'Cannot remove the meeting host.')
    }

    await LiveKitAdmin.removeParticipant(meeting.livekitRoomName, identity)
    return { success: true }
  },

  async end(meetingId: string, actingUserId?: string): Promise<{ success: boolean }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    if (meeting.host.id !== uid) {
      await assertWorkspaceAdmin(meeting.workspaceId, uid)
    }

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
        if (count > 1) {
          cancelAutoEndTimer(meeting.id)
        }
      } else if (event.event === 'participant_left' && count <= 1) {
        scheduleAutoEndIfLowParticipants(meeting.id, roomName, count)
      }
    } else if (event.event === 'room_finished') {
      cancelAutoEndTimer(meeting.id)
      await MeetingModel.end(meeting.id)
    }
  },
}
