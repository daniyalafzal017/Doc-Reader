import { HttpError } from '../../middlewares/error.middleware.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { NotificationService } from '../notifications/notification.service.js'
import { MeetingModel } from './meeting.model.js'
import type { CreateMeetingInput, MeetingDto } from './meeting.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

export const MeetingService = {
  async list(
    workspaceId = 'ws-1',
    params: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<MeetingDto>> {
    const { items, total } = await MeetingModel.findByWorkspace(workspaceId, params)
    return buildPaginatedResponse(items, total, params.page, params.limit)
  },

  async getById(meetingId: string): Promise<MeetingDto> {
    const meeting = await MeetingModel.findById(meetingId)
    if (!meeting) throw new HttpError(404, `Meeting not found: ${meetingId}`)
    return meeting
  },

  async create(
    input: CreateMeetingInput,
    hostId = 'usr-1',
    hostName = 'Alex River'
  ): Promise<MeetingDto> {
    const workspaceId = input.workspaceId || 'ws-1'
    const meeting = await MeetingModel.create({
      id: `meet-${Date.now()}`,
      workspaceId,
      title: input.title || 'Live Workspace Huddle',
      roomUri: `intelli-meet/${workspaceId}`,
      hostId,
      hostName,
    })

    await NotificationService.notifyWorkspaceUsers(workspaceId, {
      actorUserId: hostId,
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

  async end(meetingId: string): Promise<{ success: boolean }> {
    await MeetingModel.end(meetingId)
    return { success: true }
  },
}
