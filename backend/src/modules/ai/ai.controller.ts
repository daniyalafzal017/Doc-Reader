import type { Request, Response } from 'express'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { AiAnalysisService } from './ai.analysis.service.js'
import { AiService } from './ai.service.js'
import type {
  AnalyzeDocumentInput,
  ChatRequestInput,
  RagQueryInput,
} from './ai.types.js'
import { RagService } from './rag.service.js'

export const AiController = {
  models: asyncHandler(async (_req: Request, res: Response) => {
    const models = await AiService.getModels()
    res.json(models)
  }),

  chat: asyncHandler(async (req: Request, res: Response) => {
    const outcome = await AiService.chat(
      req.body as ChatRequestInput,
      req.user?.id || 'usr-1'
    )
    if (!outcome.ok) {
      res.status(502).json(outcome.error)
      return
    }
    res.json(outcome.data)
  }),

  getDocumentAnalysis: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '')
    const analysis = await AiAnalysisService.getDocumentAnalysis(
      fileId,
      req.user?.id
    )
    res.json(analysis)
  }),

  analyzeDocument: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '')
    const body = (req.body || {}) as AnalyzeDocumentInput
    const isAsync = String(req.query.async || '').toLowerCase() === 'true'

    if (isAsync) {
      AiAnalysisService.queueDocumentAnalysis(fileId, req.user?.id, req.user?.name)
      res.status(202).json({
        documentId: fileId,
        status: 'processing',
        message: 'AI analysis queued in background.',
      })
      return
    }

    const analysis = await AiAnalysisService.analyzeDocument(
      fileId,
      req.user?.id,
      req.user?.name,
      body
    )
    res.json(analysis)
  }),

  ragQuery: asyncHandler(async (req: Request, res: Response) => {
    const result = await RagService.query(
      req.body as RagQueryInput,
      req.user?.id || 'usr-1'
    )
    res.json(result)
  }),
}
