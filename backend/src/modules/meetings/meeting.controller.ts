import type { Request, Response } from 'express'
import { MeetingService } from './meeting.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import type { CreateMeetingInput } from './meeting.types.js'

export const MeetingController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId =
      typeof req.query.workspaceId === 'string' ? req.query.workspaceId : 'ws-1'
    res.json(await MeetingService.list(workspaceId))
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const meeting = await MeetingService.create(
      req.body as CreateMeetingInput,
      req.user?.id || 'usr-1',
      req.user?.name || 'Alex River'
    )
    res.status(201).json(meeting)
  }),

  end: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    res.json(await MeetingService.end(meetingId))
  }),
}
