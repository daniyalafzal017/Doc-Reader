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
import { MeetingModel } from './meeting.model.js'
import type { CreateMeetingInput, MeetingDto } from './meeting.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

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
    return buildPaginatedResponse(items, total, params.page, params.limit)
  },

  async getById(meetingId: string, actingUserId?: string): Promise<MeetingDto> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    await assertWorkspaceMember(meeting.workspaceId, uid)
    return meeting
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
    const meeting = await MeetingModel.create({
      id: generateSecureId('meet'),
      workspaceId,
      title: input.title || 'Live Workspace Huddle',
      roomUri: `intelli-meet/${generateSecureId('rm')}`,
      hostId: uid,
      hostName,
    })

    await NotificationService.notifyWorkspaceUsers(workspaceId, {
      actorUserId: uid,
      actorName: hostName,
      workspaceId,
      entityType: 'meeting',
      entityId: meeting.id,
      eventType: 'meeting.started',
      title: `Live meeting: ${meeting.title}`,
      message: `${hostName} started "${meeting.title}".`,
      metadata: { roomUri: meeting.roomUri },
    }).catch(() => {})

    return meeting
  },

  async end(meetingId: string, actingUserId?: string): Promise<{ success: boolean }> {
    const uid = requireUserId(actingUserId)
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, 'Meeting not found')
    if (meeting.host.id !== uid) {
      await assertWorkspaceAdmin(meeting.workspaceId, uid)
    }
    await MeetingModel.end(meetingId)
    return { success: true }
  },
}
