import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { MeetingController } from './meeting.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { createMeetingBodySchema } from './meeting.validation.js'

export const meetingsRouter = Router()

meetingsRouter.use(requireAuth)
meetingsRouter.get('/', MeetingController.list)
meetingsRouter.get('/:meetingId', MeetingController.getById)
meetingsRouter.post(
  '/',
  validate({ body: createMeetingBodySchema }),
  MeetingController.create
)
meetingsRouter.post('/:meetingId/end', MeetingController.end)
