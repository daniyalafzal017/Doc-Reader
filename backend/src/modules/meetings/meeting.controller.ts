import type { Request, Response } from 'express'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import { MeetingRecordingService } from './meeting.recording.service.js'
import { MeetingService } from './meeting.service.js'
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
    res.json(await MeetingService.getById(String(req.params.meetingId), req.user?.id))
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
    res.json(
      await MeetingService.issueJoinToken(String(req.params.meetingId), {
        id: req.user?.id,
        name: req.user?.name,
      })
    )
  }),

  leave: asyncHandler(async (req: Request, res: Response) => {
    res.json(await MeetingService.leave(String(req.params.meetingId), req.user?.id))
  }),

  listParticipants: asyncHandler(async (req: Request, res: Response) => {
    res.json(
      await MeetingService.listParticipants(String(req.params.meetingId), req.user?.id)
    )
  }),

  inviteParticipants: asyncHandler(async (req: Request, res: Response) => {
    res.json(
      await MeetingService.inviteParticipants(
        String(req.params.meetingId),
        req.body as InviteMeetingParticipantsInput,
        req.user?.id,
        req.user?.name || 'Teammate'
      )
    )
  }),

  muteParticipant: asyncHandler(async (req: Request, res: Response) => {
    const muted = (req.body as { muted?: boolean })?.muted ?? true
    res.json(
      await MeetingService.muteParticipant(
        String(req.params.meetingId),
        String(req.params.identity),
        muted,
        req.user?.id
      )
    )
  }),

  removeParticipant: asyncHandler(async (req: Request, res: Response) => {
    res.json(
      await MeetingService.removeParticipant(
        String(req.params.meetingId),
        String(req.params.identity),
        req.user?.id
      )
    )
  }),

  listRecordings: asyncHandler(async (req: Request, res: Response) => {
    res.json({
      recordings: await MeetingRecordingService.list(
        String(req.params.meetingId),
        req.user?.id
      ),
    })
  }),

  uploadRecording: asyncHandler(async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      durationSeconds?: string
      outputLanguage?: string
      configId?: string
    }
    const file = req.file
      ? {
          buffer: req.file.buffer,
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
        }
      : undefined
    const recording = await MeetingRecordingService.upload({
      meetingId: String(req.params.meetingId),
      file,
      durationSeconds: Number(body.durationSeconds) || 0,
      outputLanguage: body.outputLanguage,
      configId: body.configId,
      actingUserId: req.user?.id,
      actingUserName: req.user?.name,
    })
    res.status(202).json(recording)
  }),

  regenerateRecordingSummary: asyncHandler(async (req: Request, res: Response) => {
    res.json(
      await MeetingRecordingService.regenerateSummary(
        String(req.params.meetingId),
        String(req.params.recordingId),
        (req.body || {}) as GenerateMeetingSummaryInput,
        req.user?.id
      )
    )
  }),

  deleteRecording: asyncHandler(async (req: Request, res: Response) => {
    res.json(
      await MeetingRecordingService.deleteRecording(
        String(req.params.meetingId),
        String(req.params.recordingId),
        req.user?.id
      )
    )
  }),

  end: asyncHandler(async (req: Request, res: Response) => {
    res.json(await MeetingService.end(String(req.params.meetingId), req.user?.id))
  }),

  livekitWebhook: asyncHandler(async (req: Request, res: Response) => {
    const rawBody =
      typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {})
    await MeetingService.handleLiveKitWebhook(rawBody, req.headers.authorization)
    res.json({ received: true })
  }),
}
