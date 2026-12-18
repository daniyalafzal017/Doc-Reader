import { Router } from 'express'
import { AiController } from './ai.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { chatBodySchema } from './ai.validation.js'

export const aiRouter = Router()

aiRouter.get('/models', AiController.models)
aiRouter.post('/chat', validate({ body: chatBodySchema }), AiController.chat)
