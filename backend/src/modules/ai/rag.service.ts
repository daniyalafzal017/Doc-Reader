import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import {
  chatCompletion,
  chatCompletionStream,
  embedTexts,
  estimateTokens,
  type AiProviderId,
  type RuntimeAiConfig,
} from '../../config/ai.js'
import { env } from '../../config/environment.js'
import { getPresignedDownloadUrl } from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { assertWorkspaceMember } from '../../shared/auth/accessControl.js'
import { hasFolderPermission } from '../../shared/constants/roles.js'
import { formatBytes } from '../../utils/formatBytes.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import { FileModel } from '../files/file.model.js'
import { FolderModel } from '../folders/folder.model.js'
import { AiConfigService } from '../settings/aiConfig.service.js'
import { AiAnalysisModel } from './ai.analysis.model.js'
import { AiChatModel } from './ai.chat.model.js'
import { AiChatService } from './ai.chat.service.js'
import { AiModel } from './ai.model.js'
import type {
  AiAttachedFileDto,
  PipelineExtractionResult,
  RagCitation,
  RagQueryInput,
  RagQueryResponse,
  RagQueryScopeInfo,
} from './ai.types.js'

const textSplitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 180,
})

function isImageFileCandidate(name: string, fileCategory?: string): boolean {
  if ((fileCategory || '').toLowerCase() === 'image') return true
  const ext = name.split('.').pop()?.toLowerCase() || ''
  return ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'bmp', 'avif'].includes(ext)
}

function isVideoFileCandidate(name: string, fileCategory?: string): boolean {
  if ((fileCategory || '').toLowerCase() === 'video') return true
  const ext = name.split('.').pop()?.toLowerCase() || ''
  return ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi', 'wmv', 'ogv'].includes(ext)
}

function buildRagCorpus(
  fileName: string,
  result: PipelineExtractionResult
): string {
  const parts: string[] = [`File Name: ${fileName} (${result.pipelineType})`]

  if (result.summary) {
    parts.push(`Summary:\n${result.summary}`)
  }
  if (result.explanation) {
    parts.push(`What This File Is About:\n${result.explanation}`)
  }
  if (result.headings.length > 0) {
    parts.push(`Headings & Chapters:\n- ${result.headings.join('\n- ')}`)
  }
  if (result.keyPoints.length > 0) {
    parts.push(`Key Points:\n- ${result.keyPoints.join('\n- ')}`)
  }
  if (result.tables.length > 0) {
    const tableBlocks = result.tables.map((t) => {
      const headerLine = t.headers.join(' | ')
      const rowLines = t.rows.map((r) => r.join(' | ')).join('\n')
      return `Table "${t.title}":\n${headerLine}\n${rowLines}`
    })
    parts.push(`Tables:\n${tableBlocks.join('\n\n')}`)
  }
  if (result.ocrText) {
    parts.push(`OCR Extracted Text:\n${result.ocrText}`)
  }
  if (result.transcript) {
    parts.push(`Audio Speech Transcript:\n${result.transcript}`)
  }
  if (result.frameInsights.length > 0) {
    const framesText = result.frameInsights
      .map(
        (f, idx) =>
          `Frame ${idx + 1} (@${f.timestampSec}s): ${f.description}${f.detectedText ? ` (Text: ${f.detectedText})` : ''}`
      )
      .join('\n')
    parts.push(`Video Frame Analysis:\n${framesText}`)
  }
  if (
    result.extractedText &&
    result.extractedText !== result.ocrText &&
    result.pipelineType !== 'video' &&
    result.pipelineType !== 'audio'
  ) {
    parts.push(`Full Extracted Content:\n${result.extractedText}`)
  }

  return parts.join('\n\n').trim()
}

async function assertAndResolveScope(
  userId: string,
  input: RagQueryInput
): Promise<{
  workspaceId: string
  effectiveDocIds: string[]
  effectiveUserIds: string[]
  scope: RagQueryScopeInfo
}> {
  let resolvedWorkspaceId = input.workspaceId || ''
  if (!input.folderId && input.workspaceId && !(input.documentIds?.length || input.documentId)) {
    await assertWorkspaceMember(input.workspaceId, userId)
  }
  const effectiveDocIds = Array.from(
    new Set([
      ...(input.documentIds || []),
      ...(input.documentId ? [input.documentId] : []),
    ].filter(Boolean))
  )
  const effectiveUserIds = Array.from(new Set((input.userIds || []).filter(Boolean)))

  const boundFiles: AiAttachedFileDto[] = []

  for (const docId of effectiveDocIds) {
    const file = await FileModel.findById(docId)
    if (!file || file.deleted_at) {
      throw new HttpError(404, `File not found: ${docId}`)
    }
    resolvedWorkspaceId = file.workspace_id
    const folder = await FolderModel.findRawById(file.folder_id)
    if (!folder) {
      throw new HttpError(404, 'Folder not found')
    }
    if (folder.creator_id !== userId) {
      const role = await FolderModel.resolveUserRole(file.folder_id, userId)
      if (!hasFolderPermission(role, 'canViewFiles')) {
        throw new HttpError(403, `You do not have permission to query file "${file.name}".`)
      }
    }
    const ext = (
      file.extension ||
      path.extname(file.name).replace(/^\./, '') ||
      'file'
    ).toLowerCase()
    boundFiles.push({
      id: file.id,
      ref: sealResourceId('doc', file.id),
      name: file.name,
      extension: ext,
      fileCategory: file.file_category || 'other',
      sizeFormatted: formatBytes(Number(file.size_bytes || 0)),
    })
  }

  if (input.folderId) {
    const folder = await FolderModel.findRawById(input.folderId)
    if (!folder) {
      throw new HttpError(404, `Folder not found: ${input.folderId}`)
    }
    resolvedWorkspaceId = folder.workspace_id
    if (folder.creator_id !== userId) {
      const role = await FolderModel.resolveUserRole(input.folderId, userId)
      if (!hasFolderPermission(role, 'canViewFiles')) {
        throw new HttpError(403, 'You do not have permission to query this folder.')
      }
    }
  }

  const boundUsers = await AiAnalysisModel.getBoundUsersMeta(effectiveUserIds)

  const mode: RagQueryScopeInfo['mode'] =
    boundFiles.length > 0
      ? 'files'
      : boundUsers.length > 0
        ? 'users'
        : input.folderId
          ? 'folder'
          : 'workspace'

  return {
    workspaceId: resolvedWorkspaceId,
    effectiveDocIds,
    effectiveUserIds,
    scope: {
      mode,
      boundFiles,
      boundUsers,
    },
  }
}

async function enrichCitations(
  hits: Array<{
    chunkId: string
    documentId: string
    documentName: string
    folderId: string
    workspaceId: string
    chunkIndex: number
    content: string
    score: number
  }>
): Promise<RagCitation[]> {
  if (hits.length === 0) return []
  const uniqueCitationDocIds = Array.from(new Set(hits.map((h) => h.documentId)))
  const docMetaMap = new Map<
    string,
    { extension: string; fileCategory: string; mimeType: string; previewUrl?: string }
  >()
  await Promise.all(
    uniqueCitationDocIds.map(async (docId) => {
      const file = await FileModel.findById(docId).catch(() => null)
      if (!file) return
      const ext = (
        file.extension ||
        path.extname(file.name).replace(/^\./, '') ||
        'file'
      ).toLowerCase()
      const fileCat = file.file_category || 'other'
      const mime = file.mime_type || 'application/octet-stream'
      let previewUrl: string | undefined
      if (
        isImageFileCandidate(file.name, fileCat) ||
        ext === 'pdf' ||
        isVideoFileCandidate(file.name, fileCat)
      ) {
        previewUrl = await getPresignedDownloadUrl(file.storage_key, 3600).catch(
          () => undefined
        )
      }
      docMetaMap.set(docId, {
        extension: ext,
        fileCategory: fileCat,
        mimeType: mime,
        previewUrl,
      })
    })
  )

  return hits.map((h) => {
    const meta = docMetaMap.get(h.documentId)
    return {
      chunkId: h.chunkId,
      documentId: h.documentId,
      documentRef: sealResourceId('doc', h.documentId),
      documentName: h.documentName,
      folderId: h.folderId,
      folderRef: sealResourceId('fld', h.folderId),
      workspaceId: h.workspaceId,
      workspaceRef: sealResourceId('ws', h.workspaceId),
      chunkIndex: h.chunkIndex,
      excerpt: h.content.slice(0, 260),
      score: Number(h.score.toFixed(4)),
      ...(meta ? meta : {}),
    }
  })
}

async function prepareRagContext(input: RagQueryInput, userId: string) {
  const { workspaceId, effectiveDocIds, effectiveUserIds, scope } =
    await assertAndResolveScope(userId, input)
  const shouldPersist =
    input.persist !== false && Boolean(input.sessionId || input.folderId)
  const session = shouldPersist
    ? await AiChatService.ensureSessionForRag({
        sessionId: input.sessionId,
        folderId: input.folderId,
        workspaceId,
        userId,
        firstQuestion: input.question,
      })
    : null

  const dbHistory =
    session && (!input.history || input.history.length === 0)
      ? await AiChatModel.getRecentHistory(session.id, 8)
      : input.history || []

  const topK = input.topK ?? (scope.mode === 'folder' ? env.ragTopKFolder : env.ragTopKFile)

  const cleanQuestion = input.question.replace(/@([^\s]+)/g, '$1').trim()
  const prevUserTurn = dbHistory
    .slice()
    .reverse()
    .find((h) => h.role === 'user')?.content
  const searchQuery =
    cleanQuestion.split(/\s+/).length < 7 && prevUserTurn
      ? `${prevUserTurn.slice(0, 120)} ${cleanQuestion}`
      : cleanQuestion

  const queryVecBatch = await embedTexts([searchQuery])
  const queryEmbedding = queryVecBatch?.[0] || null

  const [{ hits, mode }, folderContext] = await Promise.all([
    AiAnalysisModel.searchHybridChunks({
      userId,
      queryText: searchQuery,
      queryEmbedding,
      documentIds: effectiveDocIds,
      userIds: effectiveUserIds,
      folderId: effectiveDocIds.length === 0 ? input.folderId : undefined,
      workspaceId:
        effectiveDocIds.length === 0 && !input.folderId ? input.workspaceId : undefined,
      topK,
    }),
    input.folderId ? AiAnalysisModel.getFolderRagContext(input.folderId) : Promise.resolve(null),
  ])

  const fallbackAnswer =
    hits.length === 0 && scope.mode === 'files'
      ? `The mentioned file(s) (${scope.boundFiles.map((f) => `"${f.name}"`).join(', ')}) do not have finished AI/RAG indexing yet. If they were just uploaded, wait a few seconds for live processing to finish and ask again.`
      : hits.length === 0 && !folderContext
        ? 'No analyzed content is indexed yet for this scope. Upload or analyze files so Intelli Docs can extract and index their contents for RAG Q&A.'
        : null

  const folderDirectoryLines: string[] = []
  if (folderContext && scope.mode !== 'files') {
    folderDirectoryLines.push(
      `Folder Overview: "${folderContext.folderName}"${folderContext.folderDescription ? ` — ${folderContext.folderDescription}` : ''}`
    )
    if (folderContext.members.length > 0) {
      folderDirectoryLines.push(
        `Folder Collaborators: ${folderContext.members
          .map((m) => `${m.name} (${m.role})`)
          .join(', ')}`
      )
    }
    if (folderContext.files.length > 0) {
      folderDirectoryLines.push(
        'Files in Folder:\n' +
          folderContext.files
            .map(
              (f) =>
                `- "${f.name}" [${f.fileCategory}, status=${f.status}${f.authorName ? `, uploader=${f.authorName}` : ''}]${f.summary ? `: ${f.summary}` : ' (AI/RAG indexing still in progress or pending)'}`
            )
            .join('\n')
      )
    }
  }

  const contextBlock =
    hits.length > 0
      ? hits
          .map(
            (hit, idx) =>
              `[${idx + 1}] Source: "${hit.documentName}" (Chunk #${hit.chunkIndex})\n${hit.content}`
          )
          .join('\n\n---\n\n')
      : '[No document chunks indexed yet — use the Folder Overview above or the user request.]'

  const scopeInstruction =
    scope.mode === 'files'
      ? `SCOPE: Strictly bound to the user-mentioned file(s): ${scope.boundFiles.map((f) => `"${f.name}"`).join(', ')}. Answer ONLY using excerpts from these file(s).`
      : scope.mode === 'users'
        ? `SCOPE: Scoped to files authored by: ${scope.boundUsers.map((u) => u.name).join(', ')}.`
        : 'SCOPE: Overall folder data (all accessible files, summaries, extracted/OCR/video-RAG content, and collaborator context in this folder).'

  const systemMessage = [
    'You are Intelli Docs AI, a precision LangChain RAG assistant.',
    scopeInstruction,
    'Answer strictly using the grounded context provided below.',
    'Respond with clear text/Markdown descriptions only — never return, embed, or link raw image or video URLs in the chat body. If asked about a person, image, or video, describe them thoroughly from the indexed text, visual analysis, and transcript excerpts.',
    'Cite supporting excerpts inline using plain ASCII brackets like [1] or [2] ONLY (never use unicode brackets like 【1†L1-L9】).',
    'If the provided context lacks the requested detail, clearly explain what is missing instead of inventing facts.',
    ...(folderDirectoryLines.length > 0 ? ['', ...folderDirectoryLines] : []),
    '',
    'Retrieved Document Chunks:',
    contextBlock,
  ].join('\n')

  const messages: Array<{
    role: 'system' | 'user' | 'assistant'
    content: string
  }> = [
    { role: 'system', content: systemMessage },
    ...dbHistory.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: 'user', content: input.question },
  ]

  return {
    workspaceId,
    scope,
    session,
    hits,
    mode,
    fallbackAnswer,
    messages,
  }
}

async function persistRagTurn(params: {
  session: { id: string; title: string } | null
  question: string
  answer: string
  citations: RagCitation[]
  scope: RagQueryScopeInfo
  provider: string
  model: string
  latencyMs: number
}) {
  if (!params.session) {
    return {
      sessionId: undefined,
      sessionTitle: undefined,
      userMessageId: undefined,
      assistantMessageId: undefined,
    }
  }
  const userMessageId = `msg-${Date.now()}-${randomUUID().slice(0, 6)}`
  await AiChatModel.insertMessage({
    id: userMessageId,
    sessionId: params.session.id,
    role: 'user',
    content: params.question,
    attachedFiles: params.scope.boundFiles,
    attachedUsers: params.scope.boundUsers,
  })
  const assistantMessageId = `msg-${Date.now() + 1}-${randomUUID().slice(0, 6)}`
  await AiChatModel.insertMessage({
    id: assistantMessageId,
    sessionId: params.session.id,
    role: 'assistant',
    content: params.answer,
    citations: params.citations,
    provider: params.provider,
    model: params.model,
    latencyMs: params.latencyMs,
  })
  const firstTitle =
    params.question.replace(/\s+/g, ' ').trim().slice(0, 64) || 'New chat'
  await AiChatModel.touchSession(params.session.id, firstTitle)
  const sessionTitle =
    !params.session.title || params.session.title === 'New chat'
      ? firstTitle
      : params.session.title

  return {
    sessionId: params.session.id,
    sessionTitle,
    userMessageId,
    assistantMessageId,
  }
}

export const RagService = {
  async indexDocument(params: {
    documentId: string
    workspaceId: string
    folderId: string
    fileName: string
    result: PipelineExtractionResult
    customConfig?: RuntimeAiConfig | null
  }): Promise<number> {
    const corpus = buildRagCorpus(params.fileName, params.result)
    if (!corpus) return 0

    const rawChunks = await textSplitter.splitText(corpus)
    const chunks = rawChunks.slice(0, 120)
    if (chunks.length === 0) return 0

    const embeddings: Array<number[] | null> = new Array(chunks.length).fill(null)
    const batchSize = 12
    for (let i = 0; i < chunks.length; i += batchSize) {
      const slice = chunks.slice(i, i + batchSize)
      const batchVectors = await embedTexts(slice, params.customConfig)
      if (!batchVectors) break
      batchVectors.forEach((vec, offset) => {
        embeddings[i + offset] = vec
      })
    }

    return AiAnalysisModel.replaceDocumentChunks(
      params.documentId,
      params.workspaceId,
      params.folderId,
      chunks.map((content, chunkIndex) => ({
        chunkIndex,
        content,
        embedding: embeddings[chunkIndex],
        metadata: {
          fileName: params.fileName,
          pipelineType: params.result.pipelineType,
        },
      }))
    )
  },

  async query(
    input: RagQueryInput,
    userId: string
  ): Promise<RagQueryResponse> {
    const start = Date.now()
    const ctx = await prepareRagContext(input, userId)

    if (ctx.fallbackAnswer) {
      return {
        answer: ctx.fallbackAnswer,
        citations: [],
        provider: input.provider || 'system',
        model: 'rag-retriever',
        latencyMs: Date.now() - start,
        retrievalMode: ctx.mode,
        scope: ctx.scope,
      }
    }

    const customConfig = await AiConfigService.resolveRuntimeConfig(
      userId,
      input.aiConfigId
    )
    AiConfigService.assertModelAvailable(customConfig)
    const completion = await chatCompletion({
      customConfig,
      provider: input.provider as AiProviderId | undefined,
      messages: ctx.messages,
      temperature: 0.2,
    })
    const trimmedAnswer = completion.content.trim()
    const usedProvider = completion.provider
    const usedModel = completion.model
    const usageMetrics = completion.usage
    const latencyMs = Date.now() - start

    await AiModel.logUsage({
      userId,
      workspaceId: ctx.workspaceId,
      provider: usedProvider,
      model: usedModel,
      promptTokens: usageMetrics?.promptTokens,
      completionTokens: usageMetrics?.completionTokens,
      configId: customConfig?.id || 'builtin',
      latencyMs,
      status: 'ok',
    }).catch(() => {})

    const citations = await enrichCitations(ctx.hits)
    const persisted = await persistRagTurn({
      session: ctx.session,
      question: input.question,
      answer: trimmedAnswer,
      citations,
      scope: ctx.scope,
      provider: usedProvider,
      model: usedModel,
      latencyMs,
    })

    return {
      answer: trimmedAnswer,
      citations,
      provider: usedProvider,
      model: usedModel,
      latencyMs,
      retrievalMode: ctx.mode,
      scope: ctx.scope,
      ...(persisted.sessionId
        ? { sessionId: persisted.sessionId, sessionTitle: persisted.sessionTitle }
        : {}),
      ...(persisted.userMessageId ? { userMessageId: persisted.userMessageId } : {}),
      ...(persisted.assistantMessageId
        ? { assistantMessageId: persisted.assistantMessageId }
        : {}),
      usage: usageMetrics,
    }
  },

  async queryStream(
    input: RagQueryInput,
    userId: string,
    callbacks: {
      onDelta: (delta: string) => void
      onMeta: (meta: Omit<RagQueryResponse, 'answer'> & { answerLength: number }) => void
      signal?: AbortSignal
    }
  ): Promise<void> {
    const start = Date.now()
    const ctx = await prepareRagContext(input, userId)

    if (ctx.fallbackAnswer) {
      callbacks.onDelta(ctx.fallbackAnswer)
      const latencyMs = Date.now() - start
      const persisted = await persistRagTurn({
        session: ctx.session,
        question: input.question,
        answer: ctx.fallbackAnswer,
        citations: [],
        scope: ctx.scope,
        provider: input.provider || 'system',
        model: 'rag-retriever',
        latencyMs,
      })
      callbacks.onMeta({
        citations: [],
        provider: input.provider || 'system',
        model: 'rag-retriever',
        latencyMs,
        retrievalMode: ctx.mode,
        scope: ctx.scope,
        answerLength: ctx.fallbackAnswer.length,
        ...(persisted.sessionId
          ? { sessionId: persisted.sessionId, sessionTitle: persisted.sessionTitle }
          : {}),
        ...(persisted.userMessageId ? { userMessageId: persisted.userMessageId } : {}),
        ...(persisted.assistantMessageId
          ? { assistantMessageId: persisted.assistantMessageId }
          : {}),
      })
      return
    }

    const customConfig = await AiConfigService.resolveRuntimeConfig(
      userId,
      input.aiConfigId
    )
    AiConfigService.assertModelAvailable(customConfig)

    // Start citation enrichment in parallel while tokens stream!
    const citationsPromise = enrichCitations(ctx.hits).catch(() => [] as RagCitation[])

    let fullAnswer = ''
    let usedProvider: string = customConfig?.provider || input.provider || 'auto'
    let usedModel = customConfig?.model || 'stream'

    for await (const evt of chatCompletionStream({
      customConfig,
      provider: input.provider as AiProviderId | undefined,
      messages: ctx.messages,
      temperature: 0.2,
      signal: callbacks.signal,
    })) {
      if (evt.type === 'delta') {
        usedProvider = evt.provider
        usedModel = evt.model
        fullAnswer += evt.delta
        callbacks.onDelta(evt.delta)
      } else if (evt.type === 'done') {
        usedProvider = evt.provider
        usedModel = evt.model
      }
    }

    const trimmedAnswer = fullAnswer.trim()
    const latencyMs = Date.now() - start
    const citations = await citationsPromise

    const estPromptTokens = estimateTokens(
      ctx.messages.map((m) => m.content).join('\n')
    )
    const estCompletionTokens = estimateTokens(trimmedAnswer)

    await AiModel.logUsage({
      userId,
      workspaceId: ctx.workspaceId,
      provider: usedProvider,
      model: usedModel,
      promptTokens: estPromptTokens,
      completionTokens: estCompletionTokens,
      estimated: true,
      configId: customConfig?.id || 'builtin',
      latencyMs,
      status: 'ok',
      ...(callbacks.signal?.aborted ? { errorMessage: 'Stream stopped by user' } : {}),
    }).catch(() => {})

    const persisted = trimmedAnswer
      ? await persistRagTurn({
          session: ctx.session,
          question: input.question,
          answer: trimmedAnswer,
          citations,
          scope: ctx.scope,
          provider: usedProvider,
          model: usedModel,
          latencyMs,
        })
      : {
          sessionId: ctx.session?.id,
          sessionTitle: ctx.session?.title,
          userMessageId: undefined,
          assistantMessageId: undefined,
        }

    callbacks.onMeta({
      citations,
      provider: usedProvider,
      model: usedModel,
      latencyMs,
      retrievalMode: ctx.mode,
      scope: ctx.scope,
      answerLength: trimmedAnswer.length,
      ...(persisted.sessionId
        ? { sessionId: persisted.sessionId, sessionTitle: persisted.sessionTitle }
        : {}),
      ...(persisted.userMessageId ? { userMessageId: persisted.userMessageId } : {}),
      ...(persisted.assistantMessageId
        ? { assistantMessageId: persisted.assistantMessageId }
        : {}),
    })
  },
}
