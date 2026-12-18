import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { AiController } from './ai.controller.js'
import {
  analyzeDocumentBodySchema,
  chatBodySchema,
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
