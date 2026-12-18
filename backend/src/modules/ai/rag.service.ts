import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters'
import {
  chatCompletion,
  embedTexts,
  generateAiImage,
  type AiProviderId,
} from '../../config/ai.js'
import { query } from '../../config/database.js'
import { env } from '../../config/environment.js'
import {
  getObjectBuffer,
  getPresignedDownloadUrl,
  uploadObject,
} from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { hasFolderPermission } from '../../shared/constants/roles.js'
import { FileModel } from '../files/file.model.js'
import { FolderModel } from '../folders/folder.model.js'
import { AiAnalysisModel } from './ai.analysis.model.js'
import { AiChatModel } from './ai.chat.model.js'
import { AiChatService } from './ai.chat.service.js'
import { AiModel } from './ai.model.js'
import { parseLlmJson } from './pipelines/jsonUtils.js'
import { extractVideoFrameAtTimestamp } from './pipelines/video.pipeline.js'
import type {
  AiChatImageItem,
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

const IMAGE_GEN_INTENT_REGEX =
  /(?:generate|create|draw|design|illustrate|make|render|visualize|sketch|paint)\b[\s\S]{0,60}\b(?:image|images|picture|pictures|photo|photos|poster|banner|logo|diagram|infographic|illustration|artwork|visual|icon|thumbnail|cover|mockup)/i

const STORAGE_IMAGE_INTENT_REGEX =
  /(?:show|display|find|get|return|give|view|preview|send|open)\b[\s\S]{0,50}\b(?:image|images|photo|photos|picture|pictures|screenshot|screenshots|visual|visuals|thumbnail)/i

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'who', 'what', 'when', 'where', 'why', 'how', 'which', 'whom', 'whose',
  'please', 'tell', 'me', 'about', 'describe', 'explain', 'show', 'give',
  'find', 'get', 'view', 'see', 'return', 'detail', 'details', 'info',
  'information', 'file', 'files', 'folder', 'document', 'documents',
  'image', 'images', 'photo', 'photos', 'picture', 'pictures', 'video',
  'videos', 'this', 'that', 'these', 'those', 'with', 'from', 'for', 'and',
  'or', 'in', 'on', 'at', 'to', 'of', 'by', 'as', 'it', 'its', 'his', 'her',
])

function extractKeywords(text: string): string[] {
  return Array.from(
    new Set(
      (text || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 2 && !STOP_WORDS.has(w))
    )
  )
}

function keywordScore(text: string, keywords: string[]): number {
  if (!text || keywords.length === 0) return 0
  const lower = text.toLowerCase()
  let score = 0
  for (const kw of keywords) {
    if (lower.includes(kw)) score += 1
  }
  return score
}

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

function buildPublicVideoFrameUrl(
  originBaseUrl: string,
  storageKey: string
): string | null {
  const cleanOrigin = originBaseUrl.replace(/\/+$/, '')
  const parts = storageKey.split('/')
  if (parts.length !== 5 || parts[0] !== 'ai-frames') return null
  return `${cleanOrigin}/api/ai/video-frames/${parts[1]}/${parts[2]}/${parts[3]}/${parts[4]}`
}

async function resolveVideoKeyframeVisual(params: {
  file: {
    id: string
    name: string
    workspace_id: string
    folder_id: string
    storage_key: string
    storage_bucket: string
  }
  keywords: string[]
  originBaseUrl: string
}): Promise<AiChatImageItem | null> {
  const analysis = await AiAnalysisModel.findByDocumentId(params.file.id).catch(() => null)
  const frames = analysis?.frameInsights || []

  let chosenFrame = frames[0]
  if (frames.length > 1 && params.keywords.length > 0) {
    let bestScore = -1
    for (const f of frames) {
      const text = `${f.description || ''} ${f.detectedText || ''}`
      const score = keywordScore(text, params.keywords)
      if (score > bestScore) {
        bestScore = score
        chosenFrame = f
      }
    }
  }

  const timestampSec = Math.max(0, Math.round(chosenFrame?.timestampSec ?? 0))
  let frameUrl = chosenFrame?.frameStorageKey
    ? buildPublicVideoFrameUrl(params.originBaseUrl, chosenFrame.frameStorageKey)
    : null

  // Fallback for already-uploaded videos without stored keyframes: extract live with FFmpeg & cache to Neon Object Storage
  if (!frameUrl) {
    const safeWs = params.file.workspace_id.replace(/[^a-zA-Z0-9._-]/g, '_')
    const safeFolder = params.file.folder_id.replace(/[^a-zA-Z0-9._-]/g, '_')
    const safeDoc = params.file.id.replace(/[^a-zA-Z0-9._-]/g, '_')
    const frameFileName = `frame-ts-${timestampSec}.jpg`
    const targetKey = `ai-frames/${safeWs}/${safeFolder}/${safeDoc}/${frameFileName}`

    try {
      const { buffer } = await getObjectBuffer(
        params.file.storage_key,
        params.file.storage_bucket
      )
      const jpgBuffer = await extractVideoFrameAtTimestamp({
        buffer,
        fileName: params.file.name,
        timestampSec,
      })
      if (jpgBuffer && jpgBuffer.byteLength > 200) {
        await uploadObject({
          key: targetKey,
          body: jpgBuffer,
          contentType: 'image/jpeg',
        })
        frameUrl = buildPublicVideoFrameUrl(params.originBaseUrl, targetKey)
      }
    } catch {
      // Non-fatal: continue if FFmpeg extraction fails on unsupported codec
    }
  }

  if (!frameUrl) return null
  return {
    id: `vframe-${params.file.id}-${timestampSec}`,
    url: frameUrl,
    caption: `${params.file.name} (@${timestampSec}s)`,
    prompt: chosenFrame?.description,
    kind: 'video_frame',
    provider: 'ffmpeg-video-frame',
    model: 'keyframe',
    documentId: params.file.id,
    timestampSec,
  }
}

async function resolveQueryVisuals(params: {
  question: string
  originBaseUrl: string
  boundFiles: Array<{ id: string; name: string }>
  hits: Array<{ documentId: string; documentName: string; content: string; score: number }>
  folderContext: Awaited<ReturnType<typeof AiAnalysisModel.getFolderRagContext>>
  explicitStorageRequest: boolean
}): Promise<AiChatImageItem[]> {
  const keywords = extractKeywords(params.question)
  const hitDocIds = Array.from(new Set(params.hits.map((h) => h.documentId)))

  const candidateDocScores = new Map<string, number>()
  const addCandidateScore = (docId: string, delta: number) => {
    candidateDocScores.set(docId, Math.max(candidateDocScores.get(docId) ?? 0, delta))
  }

  params.boundFiles.forEach((f, idx) => addCandidateScore(f.id, 100 - idx))
  hitDocIds.forEach((id, idx) => {
    const hitSnippet = params.hits.find((h) => h.documentId === id)?.content || ''
    const kwHits = keywordScore(hitSnippet, keywords)
    addCandidateScore(id, 40 - idx + kwHits * 20)
  })

  for (const ff of params.folderContext?.files || []) {
    const kwHits = keywordScore(`${ff.name} ${ff.summary}`, keywords)
    if (kwHits > 0) {
      addCandidateScore(ff.id, 30 + kwHits * 25)
    } else if (params.explicitStorageRequest && isImageFileCandidate(ff.name, ff.fileCategory)) {
      addCandidateScore(ff.id, 10)
    }
  }

  const orderedDocIds = Array.from(candidateDocScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)

  const visuals: AiChatImageItem[] = []
  const seenUrls = new Set<string>()
  const pushVisual = (item: AiChatImageItem | null) => {
    if (!item || !item.url || seenUrls.has(item.url) || visuals.length >= 4) return
    seenUrls.add(item.url)
    visuals.push(item)
  }

  // 1. Visuals from matching folder image files and video keyframes
  for (const docId of orderedDocIds) {
    if (visuals.length >= 3) break
    const file = await FileModel.findById(docId).catch(() => null)
    if (!file || file.deleted_at) continue

    if (isImageFileCandidate(file.name, file.file_category)) {
      const isDirectOrKwMatch =
        params.explicitStorageRequest ||
        params.boundFiles.some((b) => b.id === file.id) ||
        hitDocIds.includes(file.id) ||
        keywordScore(`${file.name} ${file.summary}`, keywords) > 0
      if (!isDirectOrKwMatch) continue

      const url = await getPresignedDownloadUrl(file.storage_key, 3600).catch(() => null)
      if (url) {
        pushVisual({
          id: `storage-${file.id}`,
          url,
          caption: file.name,
          kind: 'storage',
          documentId: file.id,
          provider: 'neon-object-storage',
          model: 'stored-image',
        })
      }
    } else if (isVideoFileCandidate(file.name, file.file_category)) {
      const isDirectOrKwMatch =
        params.boundFiles.some((b) => b.id === file.id) ||
        hitDocIds.includes(file.id) ||
        keywordScore(`${file.name} ${file.summary}`, keywords) > 0
      if (!isDirectOrKwMatch) continue

      const vVisual = await resolveVideoKeyframeVisual({
        file,
        keywords,
        originBaseUrl: params.originBaseUrl,
      })
      pushVisual(vVisual)
    }
  }

  // 2. Fallback: matching user profile avatars (e.g. asking "who is Daniyal?")
  if (keywords.length > 0 && visuals.length < 4) {
    try {
      const patternTerms = keywords.slice(0, 4).map((kw) => `%${kw}%`)
      const usersRes = await query<{
        id: string
        name: string
        email: string
        avatar: string | null
      }>(
        `SELECT id, name, email, avatar
         FROM user_profiles
         WHERE avatar IS NOT NULL AND avatar <> ''
           AND (LOWER(name) LIKE ANY($1::text[]) OR LOWER(email) LIKE ANY($1::text[]))
         LIMIT 3`,
        [patternTerms]
      )
      for (const u of usersRes.rows) {
        if (u.avatar) {
          pushVisual({
            id: `user-${u.id}`,
            url: u.avatar,
            caption: u.name || u.email,
            kind: 'user',
            provider: 'user-profile',
            model: 'avatar',
          })
        }
      }
    } catch {
      // Non-fatal if user lookup fails
    }
  }

  return visuals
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

  async query(
    input: RagQueryInput,
    userId: string,
    originBaseUrl?: string
  ): Promise<RagQueryResponse> {
    const { workspaceId, effectiveDocIds, effectiveUserIds, scope } =
      await assertAndResolveScope(userId, input)
    const start = Date.now()
    const shouldGenerateImage =
      input.responseMode === 'image' ||
      input.provider === 'pollinations' ||
      (input.responseMode !== 'text' && IMAGE_GEN_INTENT_REGEX.test(input.question))
    const shouldReturnStorageImages =
      !shouldGenerateImage &&
      input.responseMode !== 'text' &&
      STORAGE_IMAGE_INTENT_REGEX.test(input.question)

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

    const resolvedOrigin = (
      originBaseUrl || `http://localhost:${env.port || 8000}`
    ).replace(/\/+$/, '')

    const resolvedVisuals = !shouldGenerateImage
      ? await resolveQueryVisuals({
          question: input.question,
          originBaseUrl: resolvedOrigin,
          boundFiles: scope.boundFiles,
          hits,
          folderContext,
          explicitStorageRequest: shouldReturnStorageImages,
        })
      : []

    // If user bound specific files via @mention and no chunks or image request is ready yet
    if (
      hits.length === 0 &&
      scope.mode === 'files' &&
      !shouldGenerateImage &&
      resolvedVisuals.length === 0
    ) {
      const boundNames = scope.boundFiles.map((f) => `"${f.name}"`).join(', ')
      return {
        answer: `The mentioned file(s) (${boundNames}) do not have finished OCR/AI text indexed yet. If they were just uploaded, wait a few seconds for live OCR to finish and ask again.`,
        images: [],
        citations: [],
        provider: input.provider || 'system',
        model: 'rag-retriever',
        latencyMs: Date.now() - start,
        retrievalMode: mode,
        scope,
      }
    }

    if (
      hits.length === 0 &&
      !folderContext &&
      !shouldGenerateImage &&
      resolvedVisuals.length === 0
    ) {
      return {
        answer:
          'No analyzed content is indexed yet for this scope. Upload or analyze files so Intelli Docs can extract and index their contents for RAG Q&A.',
        images: [],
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
        : '[No document chunks indexed yet — use the Folder Overview above or the user request.]'

    const scopeInstruction =
      scope.mode === 'files'
        ? `SCOPE: Strictly bound to the user-mentioned file(s): ${scope.boundFiles.map((f) => `"${f.name}"`).join(', ')}. Answer ONLY using excerpts from these file(s).`
        : scope.mode === 'users'
          ? `SCOPE: Scoped to files authored by: ${scope.boundUsers.map((u) => u.name).join(', ')}.`
          : 'SCOPE: Overall folder data (all accessible files, summaries, OCR text, and collaborator context in this folder).'

    const textProvider =
      input.provider === 'pollinations'
        ? undefined
        : (input.provider as AiProviderId | undefined)

    let trimmedAnswer = ''
    let usedProvider = 'system'
    let usedModel = 'rag-retriever'
    let usageMetrics:
      | { promptTokens: number; completionTokens: number; totalTokens: number }
      | undefined
    const returnedImages: AiChatImageItem[] = [...resolvedVisuals]

    if (shouldGenerateImage) {
      const imagePlanningSystem = [
        'You are Intelli Docs AI, a multimodal RAG + visual generation assistant.',
        scopeInstruction,
        'Using the grounded file/folder context below and the user prompt, respond strictly in JSON with two fields:',
        '{ "answer": "<concise Markdown summary explaining how the visual relates to the files>", "imagePrompt": "<detailed visual scene description for an AI image generator (max 450 chars, concrete visual style, composition, subjects, colors, no markdown)>" }',
        ...(folderDirectoryLines.length > 0 ? ['', ...folderDirectoryLines] : []),
        '',
        'Retrieved Document Chunks:',
        contextBlock,
      ].join('\n')

      let plannedPrompt = cleanQuestion
      try {
        const planCompletion = await chatCompletion({
          provider: textProvider,
          messages: [
            { role: 'system', content: imagePlanningSystem },
            ...dbHistory.slice(-4).map((m) => ({
              role: m.role,
              content: m.content,
            })),
            { role: 'user', content: cleanQuestion },
          ],
          temperature: 0.35,
        })
        usedProvider = planCompletion.provider
        usedModel = planCompletion.model
        usageMetrics = planCompletion.usage
        const parsed = parseLlmJson<{ answer?: string; imagePrompt?: string }>(
          planCompletion.content,
          {}
        )
        if (parsed.answer && parsed.answer.trim()) {
          trimmedAnswer = parsed.answer.trim()
        } else {
          trimmedAnswer = planCompletion.content.trim()
        }
        if (parsed.imagePrompt && parsed.imagePrompt.trim()) {
          plannedPrompt = parsed.imagePrompt.trim()
        }
      } catch {
        const topSnippet = hits[0]?.content?.slice(0, 180) || ''
        plannedPrompt = topSnippet
          ? `${cleanQuestion}. Visual inspiration from file context: ${topSnippet}`
          : cleanQuestion
      }

      const generated = await generateAiImage({
        prompt: plannedPrompt,
        width: 1024,
        height: 1024,
        preferGemini: input.provider === 'gemini',
      })

      const safeWs = (workspaceId || 'ws-1').replace(/[^a-zA-Z0-9._-]/g, '_')
      const safeFolder = (input.folderId || 'general').replace(/[^a-zA-Z0-9._-]/g, '_')
      const ext = generated.mimeType.includes('png')
        ? 'png'
        : generated.mimeType.includes('webp')
          ? 'webp'
          : 'jpg'
      const fileName = `ai-${Date.now()}-${randomUUID().slice(0, 6)}.${ext}`
      const storageKey = `ai-generated/${safeWs}/${safeFolder}/${fileName}`

      await uploadObject({
        key: storageKey,
        body: generated.buffer,
        contentType: generated.mimeType,
      })

      const imageUrl = `${resolvedOrigin}/api/ai/generated-images/${safeWs}/${safeFolder}/${fileName}`

      returnedImages.push({
        id: `img-${Date.now()}-${randomUUID().slice(0, 6)}`,
        url: imageUrl,
        caption: cleanQuestion.slice(0, 120) || 'Generated visual',
        prompt: generated.prompt,
        kind: 'generated',
        provider: generated.provider,
        model: generated.model,
        width: generated.width,
        height: generated.height,
      })

      if (!trimmedAnswer) {
        trimmedAnswer = `Generated an image for **"${cleanQuestion}"** using live **${generated.model.toUpperCase()}**.`
      }
      usedProvider = generated.provider
      usedModel = generated.model
    } else {
      const systemMessage = [
        'You are Intelli Docs AI, a precision LangChain RAG assistant.',
        scopeInstruction,
        'Answer strictly using the grounded context provided below.',
        'Cite supporting excerpts inline using plain ASCII brackets like [1] or [2] ONLY (never use unicode brackets like 【1†L1-L9】).',
        ...(returnedImages.length > 0
          ? [
              `NOTE: ${returnedImages.length} matching visual(s) (${returnedImages.map((v) => v.caption).join(', ')}) are displayed directly ABOVE your Markdown reply. Provide the detailed written explanation cleanly below.`,
            ]
          : []),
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

      const completion = await chatCompletion({
        provider: textProvider,
        messages,
        temperature: 0.2,
      })
      trimmedAnswer = completion.content.trim()
      usedProvider = completion.provider
      usedModel = completion.model
      usageMetrics = completion.usage
    }

    const latencyMs = Date.now() - start

    await AiModel.logUsage({
      userId,
      workspaceId,
      provider: usedProvider,
      model: usedModel,
      promptTokens: usageMetrics?.promptTokens,
      completionTokens: usageMetrics?.completionTokens,
      latencyMs,
      status: 'ok',
    }).catch(() => {})

    // Enrich citations with file metadata & thumbnail preview URLs
    const uniqueCitationDocIds = Array.from(new Set(hits.map((h) => h.documentId)))
    const docMetaMap = new Map<
      string,
      { extension: string; fileCategory: string; mimeType: string; previewUrl?: string }
    >()
    await Promise.all(
      uniqueCitationDocIds.map(async (docId) => {
        const file = await FileModel.findById(docId).catch(() => null)
        if (!file) return
        const ext = (file.extension || path.extname(file.name).replace(/^\./, '') || 'file').toLowerCase()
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

    const citations: RagCitation[] = hits.map((h) => {
      const meta = docMetaMap.get(h.documentId)
      return {
        chunkId: h.chunkId,
        documentId: h.documentId,
        documentName: h.documentName,
        folderId: h.folderId,
        workspaceId: h.workspaceId,
        chunkIndex: h.chunkIndex,
        excerpt: h.content.slice(0, 260),
        score: Number(h.score.toFixed(4)),
        ...(meta ? meta : {}),
      }
    })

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
        images: returnedImages,
        citations,
        provider: usedProvider,
        model: usedModel,
        latencyMs,
      })
      const firstTitle =
        input.question.replace(/\s+/g, ' ').trim().slice(0, 64) || 'New chat'
      await AiChatModel.touchSession(session.id, firstTitle)
      if (!sessionTitle || sessionTitle === 'New chat') {
        sessionTitle = firstTitle
      }
    }

    return {
      answer: trimmedAnswer,
      images: returnedImages,
      citations,
      provider: usedProvider,
      model: usedModel,
      latencyMs,
      retrievalMode: mode,
      scope,
      ...(session ? { sessionId: session.id, sessionTitle } : {}),
      ...(userMessageId ? { userMessageId } : {}),
      ...(assistantMessageId ? { assistantMessageId } : {}),
      usage: usageMetrics,
    }
  },
}
