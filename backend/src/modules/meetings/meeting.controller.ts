import type { Request, Response } from 'express'
import { MeetingService } from './meeting.service.js'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import type { CreateMeetingInput } from './meeting.types.js'

export const MeetingController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId =
      typeof req.query.workspaceId === 'string' ? req.query.workspaceId : ''
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    res.json(await MeetingService.list(workspaceId, pagination, req.user?.id))
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    res.json(await MeetingService.getById(meetingId, req.user?.id))
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const hostId = requireUserId(req.user?.id)
    const meeting = await MeetingService.create(
      req.body as CreateMeetingInput,
      hostId,
      req.user?.name || 'Member'
    )
    res.status(201).json(meeting)
  }),

  end: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    res.json(await MeetingService.end(meetingId, req.user?.id))
  }),
}
