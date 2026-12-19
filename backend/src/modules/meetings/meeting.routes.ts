import express, { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { uploadSingleFile } from '../../middlewares/upload.middleware.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { MeetingController } from './meeting.controller.js'
import {
  createMeetingBodySchema,
  generateSummaryBodySchema,
  inviteParticipantsBodySchema,
  muteParticipantBodySchema,
} from './meeting.validation.js'

export const meetingsRouter = Router()

// Public LiveKit server webhook (verified via LiveKit JWT signature)
meetingsRouter.post(
  '/livekit/webhook',
  express.text({ type: ['application/webhook+json', 'application/json'], limit: '2mb' }),
  MeetingController.livekitWebhook
)

meetingsRouter.use(requireAuth)
meetingsRouter.get('/', MeetingController.list)
meetingsRouter.get('/:meetingId', MeetingController.getById)
meetingsRouter.post(
  '/',
  validate({ body: createMeetingBodySchema }),
  MeetingController.create
)
meetingsRouter.post('/:meetingId/token', MeetingController.issueToken)
meetingsRouter.get('/:meetingId/participants', MeetingController.listParticipants)
meetingsRouter.post(
  '/:meetingId/participants',
  validate({ body: inviteParticipantsBodySchema }),
  MeetingController.inviteParticipants
)
meetingsRouter.post(
  '/:meetingId/participants/:userId/add-to-workspace',
  MeetingController.addParticipantToWorkspace
)
meetingsRouter.post(
  '/:meetingId/participants/:identity/mute',
  validate({ body: muteParticipantBodySchema }),
  MeetingController.muteParticipant
)
meetingsRouter.delete(
  '/:meetingId/participants/:identity',
  MeetingController.removeParticipant
)
meetingsRouter.post(
  '/:meetingId/audio-summary',
  uploadSingleFile,
  MeetingController.uploadAudioAndSummarize
)
meetingsRouter.post(
  '/:meetingId/summary',
  validate({ body: generateSummaryBodySchema }),
  MeetingController.regenerateSummary
)
meetingsRouter.post('/:meetingId/leave', MeetingController.leave)
meetingsRouter.post('/:meetingId/end', MeetingController.end)
