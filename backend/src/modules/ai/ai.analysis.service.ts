import { chatCompletion, estimateTokens, type AiProviderId } from '../../config/ai.js'
import { cache } from '../../config/redis.js'
import { getObjectBuffer } from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { hasFolderPermission } from '../../shared/constants/roles.js'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { FileModel } from '../files/file.model.js'
import { FolderModel } from '../folders/folder.model.js'
import { NotificationService } from '../notifications/notification.service.js'
import { AiConfigService } from '../settings/aiConfig.service.js'
import { AiAnalysisModel } from './ai.analysis.model.js'
import { AiModel } from './ai.model.js'
import type {
  AiPipelineType,
  AnalyzeDocumentInput,
  DocumentAiAnalysisDto,
  OcrProgressEvent,
  OcrProgressStage,
  PipelineExtractionResult,
  ProgressReporter,
} from './ai.types.js'
import { runDocumentPipeline } from './pipelines/document.pipeline.js'
import { runImagePipeline } from './pipelines/image.pipeline.js'
import { runPdfPipeline } from './pipelines/pdf.pipeline.js'
import { runVideoOrAudioPipeline } from './pipelines/video.pipeline.js'
import { RagService } from './rag.service.js'

const inFlightAnalyses = new Map<string, Promise<DocumentAiAnalysisDto>>()

function inferInitialPipelineType(
  extension: string,
  fileCategory: string,
  mimeType: string | null
): AiPipelineType {
  const ext = extension.toLowerCase().replace(/^\./, '')
  if (fileCategory === 'image' || mimeType?.startsWith('image/')) return 'image'
  if (ext === 'pdf' || mimeType === 'application/pdf') return 'normal_pdf'
  if (fileCategory === 'video' || mimeType?.startsWith('video/')) return 'video'
  if (fileCategory === 'audio' || mimeType?.startsWith('audio/')) return 'audio'
  if (fileCategory === 'spreadsheet' || ['xlsx', 'xls', 'csv', 'ods'].includes(ext)) {
    return 'spreadsheet'
  }
  if (fileCategory === 'code') return 'code'
  if (fileCategory === 'document') return 'document'
  return 'other'
}

function getPipelineProcessingLabel(pipelineType: AiPipelineType) {
  if (pipelineType === 'image' || pipelineType === 'scanned_pdf') {
    return {
      short: 'OCR',
      startMsg: (name: string) => `Upload complete — starting OCR & Vision analysis for "${name}"...`,
      indexingMsg: 'Indexing OCR text & vector embeddings for RAG...',
      completeMsg: 'OCR & AI analysis complete — summary ready!',
      notifyTitle: (name: string) => `OCR & AI ready for "${name}"`,
      failPrefix: 'OCR & AI analysis failed',
    }
  }
  if (pipelineType === 'video') {
    return {
      short: 'Video RAG',
      startMsg: (name: string) => `Upload complete — starting Video RAG analysis for "${name}"...`,
      indexingMsg: 'Video RAG: indexing transcript & frame chunks into vector store...',
      completeMsg: 'Video RAG indexing complete — summary ready!',
      notifyTitle: (name: string) => `Video RAG ready for "${name}"`,
      failPrefix: 'Video RAG analysis failed',
    }
  }
  if (pipelineType === 'audio') {
    return {
      short: 'Audio RAG',
      startMsg: (name: string) => `Upload complete — starting Audio RAG transcription for "${name}"...`,
      indexingMsg: 'Audio RAG: indexing transcript chunks into vector store...',
      completeMsg: 'Audio RAG indexing complete — summary ready!',
      notifyTitle: (name: string) => `Audio RAG ready for "${name}"`,
      failPrefix: 'Audio RAG analysis failed',
    }
  }
  return {
    short: 'RAG Indexing',
    startMsg: (name: string) => `Upload complete — starting RAG indexing for "${name}"...`,
    indexingMsg: 'Indexing LangChain RAG chunks & vector embeddings...',
    completeMsg: 'AI extraction & RAG indexing complete — summary ready!',
    notifyTitle: (name: string) => `AI & RAG ready for "${name}"`,
    failPrefix: 'RAG analysis failed',
  }
}

function emptyNotAnalyzedDto(documentId: string, pipelineType: AiPipelineType): DocumentAiAnalysisDto {
  return {
    documentId,
    pipelineType,
    status: 'not_analyzed',
    summary: '',
    explanation: '',
    extractedText: '',
    ocrText: '',
    transcript: '',
    frameInsights: [],
    headings: [],
    tables: [],
    keyPoints: [],
    entities: [],
    tags: [],
    metadata: {},
    chunksCount: 0,
    latencyMs: 0,
  }
}

async function emitProgress(
  target: {
    documentId: string
    folderId: string
    workspaceId: string
    fileName: string
    pipelineType: AiPipelineType
  },
  stage: OcrProgressStage,
  progress: number,
  message: string,
  actingUserId?: string
): Promise<void> {
  const payload: OcrProgressEvent = {
    documentId: target.documentId,
    folderId: target.folderId,
    workspaceId: target.workspaceId,
    fileName: target.fileName,
    pipelineType: target.pipelineType,
    stage,
    progress: Math.max(0, Math.min(100, Math.round(progress))),
    message,
    updatedAt: new Date().toISOString(),
  }
  await NotificationService.emitFolderLiveEvent(
    target.folderId,
    'ocr_progress',
    payload,
    actingUserId ? [actingUserId] : []
  ).catch(() => {})
}

async function verifyDocumentAccess(fileId: string, actingUserId?: string) {
  const uid = requireUserId(actingUserId)
  const file = await FileModel.findById(fileId)
  if (!file || file.deleted_at) {
    throw new HttpError(404, 'File not found')
  }

  const folder = await FolderModel.findRawById(file.folder_id)
  if (!folder) {
    throw new HttpError(404, 'Folder not found')
  }
  if (folder.creator_id !== uid) {
    const role = await FolderModel.resolveUserRole(file.folder_id, uid)
    if (!hasFolderPermission(role, 'canViewFiles')) {
      throw new HttpError(403, 'You do not have access to this file.')
    }
  }

  return file
}

export const AiAnalysisService = {
  async getDocumentAnalysis(
    fileId: string,
    actingUserId?: string
  ): Promise<DocumentAiAnalysisDto> {
    const file = await verifyDocumentAccess(fileId, actingUserId)
    const existing = await AiAnalysisModel.findByDocumentId(fileId)
    if (existing) return existing

    return emptyNotAnalyzedDto(
      fileId,
      inferInitialPipelineType(file.extension, file.file_category, file.mime_type)
    )
  },

  async analyzeDocument(
    fileId: string,
    actingUserId?: string,
    actingUserName?: string,
    options: AnalyzeDocumentInput = {}
  ): Promise<DocumentAiAnalysisDto> {
    const file = await verifyDocumentAccess(fileId, actingUserId)

    if (!options.force) {
      const existing = await AiAnalysisModel.findByDocumentId(fileId)
      if (existing && existing.status === 'completed') {
        return existing
      }
    }

    const activePromise = inFlightAnalyses.get(fileId)
    if (activePromise) {
      return activePromise
    }

    const runPromise = (async (): Promise<DocumentAiAnalysisDto> => {
      const start = Date.now()
      const initialPipeline = inferInitialPipelineType(
        file.extension,
        file.file_category,
        file.mime_type
      )
      const progressTarget = {
        documentId: fileId,
        folderId: file.folder_id,
        workspaceId: file.workspace_id,
        fileName: file.name,
        pipelineType: initialPipeline,
      }

      const reportProgress: ProgressReporter = (stage, progress, message) => {
        void emitProgress(progressTarget, stage, progress, message, actingUserId)
      }

      await FileModel.update(fileId, { status: 'processing' }).catch(() => {})
      await AiAnalysisModel.upsertStatus({
        documentId: fileId,
        workspaceId: file.workspace_id,
        folderId: file.folder_id,
        pipelineType: initialPipeline,
        status: 'processing',
        errorMessage: null,
      })

      await emitProgress(
        progressTarget,
        'downloading',
        15,
        `Fetching "${file.name}" from Neon Object Storage...`,
        actingUserId
      )

      try {
        const { buffer, contentType } = await getObjectBuffer(
          file.storage_key,
          file.storage_bucket
        )
        const effectiveMime = file.mime_type || contentType || 'application/octet-stream'
        const ext = (file.extension || '').toLowerCase().replace(/^\./, '')

        const customConfig = await AiConfigService.resolveRuntimeConfig(
          actingUserId || file.author_id,
          options.aiConfigId
        )

        let result: PipelineExtractionResult

        if (file.file_category === 'image' || effectiveMime.startsWith('image/')) {
          result = await runImagePipeline({
            buffer,
            fileName: file.name,
            mimeType: effectiveMime,
            preferredProvider: options.provider as AiProviderId | undefined,
            customConfig,
            onProgress: reportProgress,
          })
        } else if (ext === 'pdf' || effectiveMime === 'application/pdf') {
          result = await runPdfPipeline({
            buffer,
            fileName: file.name,
            preferredProvider: options.provider as AiProviderId | undefined,
            customConfig,
            onProgress: reportProgress,
          })
        } else if (
          file.file_category === 'video' ||
          effectiveMime.startsWith('video/') ||
          file.file_category === 'audio' ||
          effectiveMime.startsWith('audio/')
        ) {
          const isAudioOnly =
            file.file_category === 'audio' || effectiveMime.startsWith('audio/')
          result = await runVideoOrAudioPipeline({
            buffer,
            fileName: file.name,
            mimeType: effectiveMime,
            isAudioOnly,
            preferredProvider: options.provider as AiProviderId | undefined,
            customConfig,
            onProgress: reportProgress,
          })
        } else {
          result = await runDocumentPipeline({
            buffer,
            fileName: file.name,
            extension: ext,
            fileCategory: file.file_category,
            preferredProvider: options.provider as AiProviderId | undefined,
            customConfig,
            onProgress: reportProgress,
          })
        }

        progressTarget.pipelineType = result.pipelineType
        const doneLabels = getPipelineProcessingLabel(result.pipelineType)

        await emitProgress(
          progressTarget,
          'indexing',
          88,
          doneLabels.indexingMsg,
          actingUserId
        )

        const latencyMs = Date.now() - start

        const saved = await AiAnalysisModel.saveCompletedAnalysis({
          documentId: fileId,
          workspaceId: file.workspace_id,
          folderId: file.folder_id,
          latencyMs,
          result,
        })

        const chunksCount = await RagService.indexDocument({
          documentId: fileId,
          workspaceId: file.workspace_id,
          folderId: file.folder_id,
          fileName: file.name,
          result,
          customConfig,
        })

        const currentSummary = (file.summary || '').trim()
        const isDefaultSummary =
          !currentSummary ||
          currentSummary.startsWith('Uploaded ') ||
          currentSummary.includes('to Neon Object Storage')
        const existingTags = Array.isArray(file.tags)
          ? (file.tags as unknown[]).map((t) => String(t))
          : []
        const mergedTags = Array.from(new Set([...existingTags, ...result.tags])).slice(0, 12)

        await FileModel.update(fileId, {
          summary: isDefaultSummary ? result.summary : undefined,
          tags: mergedTags.length > 0 ? mergedTags : undefined,
          status: 'ready',
        }).catch(() => {})

        await AiModel.logUsage({
          userId: actingUserId || file.author_id || '',
          workspaceId: file.workspace_id,
          provider: result.provider,
          model: `${result.pipelineType}:${result.model}`,
          promptTokens: estimateTokens(
            result.extractedText || result.ocrText || result.transcript || ''
          ),
          completionTokens: estimateTokens(`${result.summary}\n${result.explanation}`),
          estimated: true,
          configId: customConfig?.id || 'builtin',
          latencyMs,
          status: 'ok',
        }).catch(() => {})

        await cache.delByPrefix('folders:')
        await cache.delByPrefix('workspaces:')

        await emitProgress(
          progressTarget,
          'completed',
          100,
          doneLabels.completeMsg,
          actingUserId
        )

        await NotificationService.notifyFolderUsers(file.folder_id, {
          actorUserId: actingUserId || file.author_id || null,
          actorName: actingUserName || 'Intelli Docs AI',
          workspaceId: file.workspace_id,
          folderId: file.folder_id,
          entityType: 'file',
          entityId: fileId,
          eventType: 'file.analyzed',
          title: doneLabels.notifyTitle(file.name),
          message: `Completed ${result.pipelineType.replace('_', ' ')} extraction (${chunksCount} RAG chunks indexed).`,
          metadata: {
            pipelineType: result.pipelineType,
            provider: result.provider,
            model: result.model,
            chunksCount,
          },
          includeActor: true,
        }).catch(() => {})

        return { ...saved, chunksCount }
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : 'Unexpected AI analysis error'

        await FileModel.update(fileId, { status: 'error' }).catch(() => {})
        await AiAnalysisModel.upsertStatus({
          documentId: fileId,
          workspaceId: file.workspace_id,
          folderId: file.folder_id,
          pipelineType: initialPipeline,
          status: 'failed',
          errorMessage,
        }).catch(() => {})

        const failLabels = getPipelineProcessingLabel(progressTarget.pipelineType)
        await emitProgress(
          progressTarget,
          'failed',
          0,
          `${failLabels.failPrefix}: ${errorMessage}`,
          actingUserId
        )

        await AiModel.logUsage({
          userId: actingUserId || file.author_id || '',
          workspaceId: file.workspace_id,
          provider: options.provider || 'auto',
          model: initialPipeline,
          latencyMs: Date.now() - start,
          status: 'error',
          errorMessage,
        }).catch(() => {})

        throw err
      } finally {
        inFlightAnalyses.delete(fileId)
      }
    })()

    inFlightAnalyses.set(fileId, runPromise)
    return runPromise
  },

  queueDocumentAnalysis(
    fileId: string,
    actingUserId?: string,
    actingUserName?: string,
    hint?: {
      workspaceId: string
      folderId: string
      fileName: string
      fileCategory: string
      extension: string
    }
  ): void {
    if (hint) {
      const pipelineType = inferInitialPipelineType(
        hint.extension,
        hint.fileCategory,
        null
      )
      const queueLabels = getPipelineProcessingLabel(pipelineType)
      void emitProgress(
        {
          documentId: fileId,
          folderId: hint.folderId,
          workspaceId: hint.workspaceId,
          fileName: hint.fileName,
          pipelineType,
        },
        'queued',
        5,
        queueLabels.startMsg(hint.fileName),
        actingUserId
      )
    }

    setImmediate(() => {
      void this.analyzeDocument(fileId, actingUserId, actingUserName, {
        force: true,
      }).catch((err) => {
        console.warn(
          `[AiAnalysis] Background analysis failed for ${fileId}:`,
          err instanceof Error ? err.message : err
        )
      })
    })
  },

  async translateDocumentSummary(
    fileId: string,
    targetLanguage: string,
    actingUserId?: string,
    aiConfigId?: string
  ): Promise<{
    documentId: string
    language: string
    dir: 'rtl' | 'ltr'
    summary: string
    explanation: string
    keyPoints: string[]
    provider: string
    model: string
    cached: boolean
  }> {
    const uid = requireUserId(actingUserId)
    const file = await FileModel.findById(fileId)
    if (!file) throw new HttpError(404, `File not found: ${fileId}`)

    const folder = await FolderModel.findRawById(file.folder_id)
    if (!folder) throw new HttpError(404, 'Folder not found')
    if (folder.creator_id !== uid) {
      const role = await FolderModel.resolveUserRole(file.folder_id, uid)
      if (!hasFolderPermission(role, 'canViewFiles')) {
        throw new HttpError(403, 'You do not have access to this file.')
      }
    }

    const analysis = await AiAnalysisModel.findByDocumentId(fileId)
    if (!analysis || analysis.status !== 'completed') {
      throw new HttpError(
        400,
        'AI analysis is not completed for this file yet. Please analyze the file first.'
      )
    }

    const cleanLang = targetLanguage.trim()
    if (!cleanLang) {
      throw new HttpError(400, 'Target language is required.')
    }

    const normalizedKey = cleanLang.toLowerCase().replace(/[^a-z0-9]+/g, '_')
    const rtlLanguages = new Set([
      'arabic',
      'urdu',
      'persian',
      'farsi',
      'hebrew',
      'pashto',
      'sindhi',
      'kurdish',
    ])
    const dir: 'rtl' | 'ltr' = rtlLanguages.has(normalizedKey) ? 'rtl' : 'ltr'
    const cacheKey = `ai:doc-translation:${fileId}:${analysis.updatedAt || 'v1'}:${normalizedKey}`

    const cachedValue = await cache.get<{
      documentId: string
      language: string
      dir: 'rtl' | 'ltr'
      summary: string
      explanation: string
      keyPoints: string[]
      provider: string
      model: string
    }>(cacheKey)

    if (cachedValue) {
      return { ...cachedValue, cached: true }
    }

    const customConfig = await AiConfigService.resolveRuntimeConfig(uid, aiConfigId)
    AiConfigService.assertModelAvailable(customConfig)

    const sourcePayload = {
      fileName: file.name,
      pipelineType: analysis.pipelineType,
      explanation: analysis.explanation || '',
      summary: analysis.summary || '',
      keyPoints: analysis.keyPoints || [],
    }

    const systemPrompt = [
      `You are an expert multilingual translator for Intelli Docs.`,
      `Translate the provided file AI insights (from a Video, Audio, PDF, Image, or Document) accurately and naturally into "${cleanLang}".`,
      'Preserve all Markdown formatting (headings, bold text, bullet lists, tables, code blocks) inside "explanation" and "summary".',
      'Do not omit important facts, numbers, decisions, or technical terms.',
      '',
      'Respond ONLY with a valid JSON object matching this exact schema:',
      '{',
      '  "explanation": "translated explanation markdown",',
      '  "summary": "translated executive summary markdown",',
      '  "keyPoints": ["translated key point 1", "translated key point 2"]',
      '}',
    ].join('\n')

    const userPrompt = JSON.stringify(sourcePayload, null, 2)

    const completion = await chatCompletion({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
      customConfig,
    })

    await AiModel.logUsage({
      userId: uid,
      workspaceId: file.workspace_id,
      provider: completion.provider,
      model: completion.model,
      promptTokens: completion.usage?.promptTokens ?? estimateTokens(userPrompt),
      completionTokens:
        completion.usage?.completionTokens ?? estimateTokens(completion.content),
      latencyMs: completion.latencyMs,
      status: 'ok',
      configId: customConfig?.id ?? null,
      estimated: !completion.usage,
    }).catch(() => {})

    const raw = completion.content.trim()
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
    const candidate = fenced ? fenced[1].trim() : raw
    let parsed: Record<string, unknown> | null = null
    const firstBrace = candidate.indexOf('{')
    const lastBrace = candidate.lastIndexOf('}')
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      try {
        parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<
          string,
          unknown
        >
      } catch {
        parsed = null
      }
    }

    const translated = {
      documentId: fileId,
      language: cleanLang,
      dir,
      explanation:
        typeof parsed?.explanation === 'string' && parsed.explanation.trim()
          ? parsed.explanation.trim()
          : analysis.explanation
            ? completion.content
            : '',
      summary:
        typeof parsed?.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : !analysis.explanation
            ? completion.content
            : analysis.summary || '',
      keyPoints: Array.isArray(parsed?.keyPoints)
        ? parsed.keyPoints.map(String).filter(Boolean)
        : analysis.keyPoints || [],
      provider: completion.provider,
      model: completion.model,
    }

    await cache.set(cacheKey, translated, 60 * 60 * 24) // cache for 24h
    return { ...translated, cached: false }
  },
}
