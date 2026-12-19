import type { Request, Response } from 'express'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import { MeetingService } from './meeting.service.js'
import { MeetingSummaryService } from './meeting.summary.service.js'
import type {
  CreateMeetingInput,
  GenerateMeetingSummaryInput,
  InviteMeetingParticipantsInput,
} from './meeting.types.js'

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

  issueToken: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    const tokenPayload = await MeetingService.issueJoinToken(meetingId, {
      id: req.user?.id,
      name: req.user?.name,
    })
    res.json(tokenPayload)
  }),

  listParticipants: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    res.json(await MeetingService.listParticipants(meetingId, req.user?.id))
  }),

  inviteParticipants: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    const result = await MeetingService.inviteParticipants(
      meetingId,
      req.body as InviteMeetingParticipantsInput,
      req.user?.id,
      req.user?.name || 'Teammate'
    )
    res.json(result)
  }),

  addParticipantToWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    const targetUserId = String(req.params.userId)
    res.json(
      await MeetingService.addParticipantToWorkspace(
        meetingId,
        targetUserId,
        req.user?.id,
        req.user?.name || 'Workspace Admin'
      )
    )
  }),

  leave: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    res.json(await MeetingService.leave(meetingId, req.user?.id))
  }),

  muteParticipant: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    const identity = String(req.params.identity)
    const muted = (req.body as { muted?: boolean })?.muted ?? true
    res.json(
      await MeetingService.muteParticipant(meetingId, identity, muted, req.user?.id)
    )
  }),

  removeParticipant: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    const identity = String(req.params.identity)
    res.json(
      await MeetingService.removeParticipant(meetingId, identity, req.user?.id)
    )
  }),

  uploadAudioAndSummarize: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    const body = (req.body || {}) as GenerateMeetingSummaryInput
    const file = req.file
      ? {
          buffer: req.file.buffer,
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
        }
      : undefined
    const updated = await MeetingSummaryService.processAudioAndSummarize({
      meetingId,
      file,
      outputLanguage: body.outputLanguage,
      configId: body.configId,
      actingUserId: req.user?.id,
      actingUserName: req.user?.name,
    })
    res.json(updated)
  }),

  regenerateSummary: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    const updated = await MeetingSummaryService.regenerateFromTranscript(
      meetingId,
      (req.body || {}) as GenerateMeetingSummaryInput,
      req.user?.id
    )
    res.json(updated)
  }),

  end: asyncHandler(async (req: Request, res: Response) => {
    const meetingId = String(req.params.meetingId)
    res.json(await MeetingService.end(meetingId, req.user?.id))
  }),

  livekitWebhook: asyncHandler(async (req: Request, res: Response) => {
    const rawBody =
      typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {})
    await MeetingService.handleLiveKitWebhook(rawBody, req.headers.authorization)
    res.json({ received: true })
  }),
}
