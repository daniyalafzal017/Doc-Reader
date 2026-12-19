import type { Request, Response } from 'express'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import { AiAnalysisService } from './ai.analysis.service.js'
import { AiChatService } from './ai.chat.service.js'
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

  listChatSessions: asyncHandler(async (req: Request, res: Response) => {
    const pagination = parsePagination(req.query as Record<string, unknown>, 30, 100)
    const folderId =
      typeof req.query.folderId === 'string' ? req.query.folderId : undefined
    const workspaceId =
      typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined
    const result = await AiChatService.listSessions(
      req.user!.id,
      { folderId, workspaceId },
      pagination
    )
    res.json(result)
  }),

  createChatSession: asyncHandler(async (req: Request, res: Response) => {
    const session = await AiChatService.createSession(
      req.user!.id,
      req.body as { folderId: string; workspaceId?: string; title?: string }
    )
    res.status(201).json(session)
  }),

  getChatMessages: asyncHandler(async (req: Request, res: Response) => {
    const sessionId = String(req.params.sessionId || '')
    const pagination = parsePagination(req.query as Record<string, unknown>, 100, 200)
    const result = await AiChatService.getMessages(
      sessionId,
      req.user!.id,
      pagination
    )
    res.json(result)
  }),

  deleteChatSession: asyncHandler(async (req: Request, res: Response) => {
    const sessionId = String(req.params.sessionId || '')
    const result = await AiChatService.deleteSession(sessionId, req.user!.id)
    res.json(result)
  }),
}
