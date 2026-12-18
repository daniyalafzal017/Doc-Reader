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
} from './ai.validation.js'

export const aiRouter = Router()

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
  '/rag/query',
  requireAuth,
  validate({ body: ragQueryBodySchema }),
  AiController.ragQuery
)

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
aiRouter.get(
  '/generated-images/:workspaceId/:folderId/:fileName',
  AiController.getGeneratedImage
)
aiRouter.get(
  '/video-frames/:workspaceId/:folderId/:documentId/:fileName',
  AiController.getVideoFrame
)
