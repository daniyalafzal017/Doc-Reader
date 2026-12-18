import { randomUUID } from 'node:crypto'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import {
  chatCompletion,
  embedTexts,
  type AiProviderId,
} from '../../config/ai.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { hasFolderPermission } from '../../shared/constants/roles.js'
import { FileModel } from '../files/file.model.js'
import { FolderModel } from '../folders/folder.model.js'
import { AiAnalysisModel } from './ai.analysis.model.js'
import { AiChatModel } from './ai.chat.model.js'
import { AiChatService } from './ai.chat.service.js'
import { AiModel } from './ai.model.js'
import type {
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
  let resolvedWorkspaceId = input.workspaceId || 'ws-1'
  const effectiveDocIds = Array.from(
    new Set([
      ...(input.documentIds || []),
      ...(input.documentId ? [input.documentId] : []),
    ].filter(Boolean))
  )
  const effectiveUserIds = Array.from(new Set((input.userIds || []).filter(Boolean)))

  const boundFiles: Array<{ id: string; name: string }> = []

  for (const docId of effectiveDocIds) {
    const file = await FileModel.findById(docId)
    if (!file || file.deleted_at) {
      throw new HttpError(404, `File not found: ${docId}`)
    }
    resolvedWorkspaceId = file.workspace_id
    const folder = await FolderModel.findRawById(file.folder_id)
    if (folder && folder.creator_id !== userId) {
      const role = await FolderModel.resolveUserRole(file.folder_id, userId)
      if (!hasFolderPermission(role, 'canViewFiles')) {
        throw new HttpError(403, `You do not have permission to query file "${file.name}".`)
      }
    }
    boundFiles.push({ id: file.id, name: file.name })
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

export const RagService = {
  async indexDocument(params: {
    documentId: string
    workspaceId: string
    folderId: string
    fileName: string
    result: PipelineExtractionResult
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
      const batchVectors = await embedTexts(slice)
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

  async query(input: RagQueryInput, userId: string): Promise<RagQueryResponse> {
    const { workspaceId, effectiveDocIds, effectiveUserIds, scope } =
      await assertAndResolveScope(userId, input)
    const start = Date.now()
    const shouldPersist = input.persist !== false && Boolean(input.sessionId || input.folderId)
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

    const topK = input.topK ?? (scope.mode === 'folder' ? 8 : 6)

    // Strip visual @mentions syntax clutter while keeping terms searchable,
    // and augment short follow-up questions with the last user turn for better recall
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

    // If user bound specific files/users via @mention and no OCR chunks are ready yet
    if (hits.length === 0 && scope.mode === 'files') {
      const boundNames = scope.boundFiles.map((f) => `"${f.name}"`).join(', ')
      return {
        answer: `The mentioned file(s) (${boundNames}) do not have finished OCR/AI text indexed yet. If they were just uploaded, wait a few seconds for live OCR to finish and ask again.`,
        citations: [],
        provider: input.provider || 'system',
        model: 'rag-retriever',
        latencyMs: Date.now() - start,
        retrievalMode: mode,
        scope,
      }
    }

    if (hits.length === 0 && !folderContext) {
      return {
        answer:
          'No analyzed content is indexed yet for this scope. Upload or analyze files so Intelli Docs can extract and index their contents for RAG Q&A.',
        citations: [],
        provider: input.provider || 'system',
        model: 'rag-retriever',
        latencyMs: Date.now() - start,
        retrievalMode: mode,
        scope,
      }
    }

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
                  `- "${f.name}" [${f.fileCategory}, status=${f.status}${f.authorName ? `, uploader=${f.authorName}` : ''}]${f.summary ? `: ${f.summary}` : ' (OCR/analysis still in progress or pending)'}`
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
        : '[No document chunks indexed yet — rely only on the Folder Overview above and note any pending OCR files.]'

    const scopeInstruction =
      scope.mode === 'files'
        ? `SCOPE: Strictly bound to the user-mentioned file(s): ${scope.boundFiles.map((f) => `"${f.name}"`).join(', ')}. Answer ONLY using excerpts from these file(s).`
        : scope.mode === 'users'
          ? `SCOPE: Scoped to files authored by: ${scope.boundUsers.map((u) => u.name).join(', ')}.`
          : 'SCOPE: Overall folder data (all accessible files, summaries, OCR text, and collaborator context in this folder).'

    const systemMessage = [
      'You are Intelli Docs AI, a precision LangChain RAG assistant.',
      scopeInstruction,
      'Answer strictly using the grounded context provided below.',
      'Cite supporting excerpts inline using plain ASCII brackets like [1] or [2].',
      'If the provided context lacks the requested detail, clearly explain what is missing instead of inventing facts.',
      ...(folderDirectoryLines.length > 0 ? ['', ...folderDirectoryLines] : []),
      '',
      'Retrieved Document Chunks:',
      contextBlock,
    ].join('\n')

    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: systemMessage },
      ...dbHistory.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      })),
      { role: 'user', content: input.question },
    ]

    const completion = await chatCompletion({
      provider: input.provider as AiProviderId | undefined,
      messages,
      temperature: 0.2,
    })

    const latencyMs = Date.now() - start
    const trimmedAnswer = completion.content.trim()

    await AiModel.logUsage({
      userId,
      workspaceId,
      provider: completion.provider,
      model: completion.model,
      promptTokens: completion.usage?.promptTokens,
      completionTokens: completion.usage?.completionTokens,
      latencyMs,
      status: 'ok',
    }).catch(() => {})

    let userMessageId: string | undefined
    let assistantMessageId: string | undefined
    let sessionTitle = session?.title

    if (session) {
      userMessageId = `msg-${Date.now()}-${randomUUID().slice(0, 6)}`
      await AiChatModel.insertMessage({
        id: userMessageId,
        sessionId: session.id,
        role: 'user',
        content: input.question,
        attachedFiles: scope.boundFiles,
        attachedUsers: scope.boundUsers,
      })
      assistantMessageId = `msg-${Date.now() + 1}-${randomUUID().slice(0, 6)}`
      await AiChatModel.insertMessage({
        id: assistantMessageId,
        sessionId: session.id,
        role: 'assistant',
        content: trimmedAnswer,
        provider: completion.provider,
        model: completion.model,
        latencyMs,
      })
      const firstTitle =
        input.question.replace(/\s+/g, ' ').trim().slice(0, 64) || 'New chat'
      await AiChatModel.touchSession(session.id, firstTitle)
      if (!sessionTitle || sessionTitle === 'New chat') {
        sessionTitle = firstTitle
      }
    }

    const citations: RagCitation[] = hits.map((h) => ({
      chunkId: h.chunkId,
      documentId: h.documentId,
      documentName: h.documentName,
      folderId: h.folderId,
      workspaceId: h.workspaceId,
      chunkIndex: h.chunkIndex,
      excerpt: h.content.slice(0, 220),
      score: Number(h.score.toFixed(4)),
    }))

    return {
      answer: trimmedAnswer,
      citations,
      provider: completion.provider,
      model: completion.model,
      latencyMs,
      retrievalMode: mode,
      scope,
      ...(session ? { sessionId: session.id, sessionTitle } : {}),
      ...(userMessageId ? { userMessageId } : {}),
      ...(assistantMessageId ? { assistantMessageId } : {}),
      usage: completion.usage,
    }
  },
}
