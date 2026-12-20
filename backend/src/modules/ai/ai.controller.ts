import { randomUUID } from 'node:crypto'
import type { Request, Response } from 'express'
import { requireUserId } from '../../shared/auth/accessControl.js'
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
      requireUserId(req.user?.id)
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

  translateDocumentSummary: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId || '')
    const body = (req.body || {}) as { language?: string; aiConfigId?: string }
    const result = await AiAnalysisService.translateDocumentSummary(
      fileId,
      body.language || '',
      req.user?.id,
      body.aiConfigId
    )
    res.json(result)
  }),

  ragQuery: asyncHandler(async (req: Request, res: Response) => {
    const result = await RagService.query(
      req.body as RagQueryInput,
      requireUserId(req.user?.id)
    )
    res.json(result)
  }),

  ragQueryStream: async (req: Request, res: Response) => {
    const rawBody = (req.body || {}) as Record<string, unknown>
    const forwarded = (
      rawBody.forwardedProps && typeof rawBody.forwardedProps === 'object'
        ? rawBody.forwardedProps
        : {}
    ) as Record<string, unknown>
    const nestedData = (
      rawBody.data && typeof rawBody.data === 'object'
        ? rawBody.data
        : forwarded.data && typeof forwarded.data === 'object'
          ? forwarded.data
          : {}
    ) as Record<string, unknown>

    const extractTextFromMsg = (msg: Record<string, unknown>): string => {
      if (typeof msg.content === 'string') return msg.content
      if (Array.isArray(msg.parts)) {
        return msg.parts
          .map((p) => {
            if (p && typeof p === 'object') {
              const part = p as { type?: string; content?: string; text?: string }
              if (part.type === 'text') return part.content || part.text || ''
            }
            return ''
          })
          .join('')
      }
      return ''
    }

    const rawMessages = Array.isArray(rawBody.messages)
      ? (rawBody.messages as Array<Record<string, unknown>>)
      : []

    let question =
      typeof rawBody.question === 'string' && rawBody.question.trim()
        ? rawBody.question.trim()
        : ''

    if (!question && rawMessages.length > 0) {
      for (let i = rawMessages.length - 1; i >= 0; i--) {
        if (rawMessages[i]?.role === 'user') {
          question = extractTextFromMsg(rawMessages[i]).trim()
          break
        }
      }
    }

    const historyFromMessages =
      rawMessages.length > 1
        ? rawMessages
            .slice(0, -1)
            .filter((m) => m.role === 'user' || m.role === 'assistant')
            .map((m) => ({
              role: (m.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
              content: extractTextFromMsg(m),
            }))
            .filter((m) => m.content.trim().length > 0)
            .slice(-10)
        : undefined

    const pickString = (...vals: unknown[]) =>
      vals.find((v): v is string => typeof v === 'string' && v.trim().length > 0)
    const pickStringArray = (...vals: unknown[]) => {
      const found = vals.find((v) => Array.isArray(v)) as unknown[] | undefined
      return found?.filter((x): x is string => typeof x === 'string' && x.length > 0)
    }

    const input: RagQueryInput = {
      question,
      sessionId: pickString(nestedData.sessionId, forwarded.sessionId, rawBody.sessionId),
      folderId: pickString(nestedData.folderId, forwarded.folderId, rawBody.folderId),
      workspaceId: pickString(nestedData.workspaceId, forwarded.workspaceId, rawBody.workspaceId),
      documentId: pickString(nestedData.documentId, forwarded.documentId, rawBody.documentId),
      documentIds: pickStringArray(nestedData.documentIds, forwarded.documentIds, rawBody.documentIds),
      userIds: pickStringArray(nestedData.userIds, forwarded.userIds, rawBody.userIds),
      provider: pickString(
        nestedData.provider,
        forwarded.provider,
        rawBody.provider
      ) as RagQueryInput['provider'],
      aiConfigId: pickString(
        nestedData.aiConfigId,
        forwarded.aiConfigId,
        rawBody.aiConfigId
      ),
      persist:
        typeof nestedData.persist === 'boolean'
          ? nestedData.persist
          : typeof forwarded.persist === 'boolean'
            ? forwarded.persist
            : typeof rawBody.persist === 'boolean'
              ? rawBody.persist
              : true,
      topK:
        typeof nestedData.topK === 'number'
          ? nestedData.topK
          : typeof forwarded.topK === 'number'
            ? forwarded.topK
            : typeof rawBody.topK === 'number'
              ? rawBody.topK
              : undefined,
      history: Array.isArray(rawBody.history)
        ? (rawBody.history as RagQueryInput['history'])
        : historyFromMessages,
    }

    if (!input.question) {
      res.status(400).json({ error: 'Question is required for streaming RAG query.' })
      return
    }

    const threadId = pickString(rawBody.threadId, input.sessionId) || `thread-${Date.now()}`
    const runId = pickString(rawBody.runId) || `run-${randomUUID()}`
    const messageId = `asst-${Date.now()}-${randomUUID().slice(0, 8)}`

    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders()

    const writeEvent = (evt: Record<string, unknown>) => {
      if (res.writableEnded || res.destroyed) return
      res.write(`data: ${JSON.stringify(evt)}\n\n`)
    }

    const abortController = new AbortController()
    res.on('close', () => {
      if (!res.writableEnded) {
        abortController.abort()
      }
    })

    writeEvent({ type: 'RUN_STARTED', threadId, runId, timestamp: Date.now() })
    writeEvent({
      type: 'TEXT_MESSAGE_START',
      messageId,
      role: 'assistant',
      timestamp: Date.now(),
    })

    try {
      await RagService.queryStream(input, requireUserId(req.user?.id), {
        signal: abortController.signal,
        onDelta: (delta) => {
          writeEvent({
            type: 'TEXT_MESSAGE_CONTENT',
            messageId,
            delta,
            timestamp: Date.now(),
          })
        },
        onMeta: (meta) => {
          writeEvent({
            type: 'CUSTOM',
            name: 'rag_metadata',
            value: { ...meta, clientMessageId: messageId },
            timestamp: Date.now(),
          })
        },
      })

      writeEvent({ type: 'TEXT_MESSAGE_END', messageId, timestamp: Date.now() })
      writeEvent({
        type: 'RUN_FINISHED',
        threadId,
        runId,
        finishReason: 'stop',
        timestamp: Date.now(),
      })
    } catch (err) {
      if (!abortController.signal.aborted) {
        const message =
          err instanceof Error ? err.message : 'Unable to stream RAG response right now.'
        writeEvent({ type: 'RUN_ERROR', message, timestamp: Date.now() })
      }
    } finally {
      if (!res.writableEnded) {
        res.end()
      }
    }
  },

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
