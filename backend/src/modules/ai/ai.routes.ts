import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { AiController } from './ai.controller.js'
import {
  analyzeDocumentBodySchema,
  chatBodySchema,
  createChatSessionBodySchema,
  listChatSessionsQuerySchema,
  ragQueryBodySchema,
  translateDocumentSummaryBodySchema,
} from './ai.validation.js'

export const aiRouter = Router()

aiRouter.use(requireAuth)
aiRouter.get('/models', AiController.models)
aiRouter.post('/chat', validate({ body: chatBodySchema }), AiController.chat)

aiRouter.get(
  '/documents/:fileId/analysis',
  requireAuth,
  AiController.getDocumentAnalysis
)
aiRouter.post(
  '/documents/:fileId/analyze',
  requireAuth,
  validate({ body: analyzeDocumentBodySchema }),
  AiController.analyzeDocument
)
aiRouter.post(
  '/documents/:fileId/translate-summary',
  requireAuth,
  validate({ body: translateDocumentSummaryBodySchema }),
  AiController.translateDocumentSummary
)
aiRouter.post(
  '/rag/query',
  requireAuth,
  validate({ body: ragQueryBodySchema }),
  AiController.ragQuery
)
aiRouter.post('/rag/stream', requireAuth, AiController.ragQueryStream)

aiRouter.get(
  '/chats',
  requireAuth,
  validate({ query: listChatSessionsQuerySchema }),
  AiController.listChatSessions
)
aiRouter.post(
  '/chats',
  requireAuth,
  validate({ body: createChatSessionBodySchema }),
  AiController.createChatSession
)
aiRouter.get(
  '/chats/:sessionId/messages',
  requireAuth,
  AiController.getChatMessages
)
aiRouter.delete(
  '/chats/:sessionId',
  requireAuth,
  AiController.deleteChatSession
)
