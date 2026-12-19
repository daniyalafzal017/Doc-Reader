import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { AgentController } from './agent.controller.js'
import { agentChatBodySchema } from './agent.validation.js'

export const agentRouter = Router()

agentRouter.use(requireAuth)
agentRouter.get('/tools', AgentController.listTools)
agentRouter.post('/chat', validate({ body: agentChatBodySchema }), AgentController.chat)
agentRouter.post(
  '/chat/stream',
  validate({ body: agentChatBodySchema }),
  AgentController.chatStream
)
