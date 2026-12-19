import type { AiProviderId } from '../../config/ai.js'

export type AiPipelineType =
  | 'image'
  | 'scanned_pdf'
  | 'normal_pdf'
  | 'video'
  | 'audio'
  | 'document'
  | 'spreadsheet'
  | 'code'
  | 'other'

export type AiAnalysisStatus =
  | 'not_analyzed'
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'

export type OcrProgressStage =
  | 'queued'
  | 'downloading'
  | 'extracting'
  | 'ocr'
  | 'analyzing'
  | 'indexing'
  | 'completed'
  | 'failed'

export interface OcrProgressEvent {
  documentId: string
  folderId: string
  workspaceId: string
  fileName: string
  pipelineType: AiPipelineType
  stage: OcrProgressStage
  progress: number
  message: string
  updatedAt: string
}

export type ProgressReporter = (
  stage: OcrProgressStage,
  progress: number,
  message: string
) => void

export interface FrameInsight {
  timestampSec: number
  description: string
  detectedText?: string
}

export interface ExtractedTable {
  title: string
  headers: string[]
  rows: string[][]
}

export interface ChatRequestInput {
  prompt?: string
  messages?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  provider?: AiProviderId
  model?: string
  workspaceId?: string
  aiConfigId?: string
}

export interface AnalyzeDocumentInput {
  force?: boolean
  provider?: AiProviderId
  aiConfigId?: string
}

export interface DocumentAiAnalysisRow {
  document_id: string
  workspace_id: string
  folder_id: string
  pipeline_type: string
  status: string
  provider: string | null
  model: string | null
  summary: string
  explanation: string
  extracted_text: string
  ocr_text: string
  transcript: string
  frame_insights: unknown
  headings: unknown
  tables: unknown
  key_points: unknown
  entities: unknown
  tags: unknown
  metadata: unknown
  error_message: string | null
  latency_ms: number
  analyzed_at: string | null
  created_at: string
  updated_at: string
  chunks_count?: number
}

export interface DocumentAiAnalysisDto {
  documentId: string
  workspaceId?: string
  folderId?: string
  pipelineType: AiPipelineType
  status: AiAnalysisStatus
  provider?: string | null
  model?: string | null
  summary: string
  explanation: string
  extractedText: string
  ocrText: string
  transcript: string
  frameInsights: FrameInsight[]
  headings: string[]
  tables: ExtractedTable[]
  keyPoints: string[]
  entities: string[]
  tags: string[]
  metadata: Record<string, unknown>
  chunksCount?: number
  errorMessage?: string | null
  latencyMs: number
  analyzedAt?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface PipelineExtractionResult {
  pipelineType: AiPipelineType
  provider: string
  model: string
  summary: string
  explanation: string
  extractedText: string
  ocrText: string
  transcript: string
  frameInsights: FrameInsight[]
  headings: string[]
  tables: ExtractedTable[]
  keyPoints: string[]
  entities: string[]
  tags: string[]
  metadata: Record<string, unknown>
}

export interface RagQueryInput {
  question: string
  sessionId?: string
  persist?: boolean
  documentId?: string
  documentIds?: string[]
  userIds?: string[]
  folderId?: string
  workspaceId?: string
  topK?: number
  provider?: AiProviderId
  aiConfigId?: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
}

export interface AiChatSessionDto {
  id: string
  userId: string
  workspaceId: string
  folderId: string
  title: string
  messageCount: number
  lastMessagePreview: string
  createdAt: string
  updatedAt: string
}

export interface AiAttachedFileDto {
  id: string
  ref?: string
  name: string
  extension?: string
  fileCategory?: string
  sizeFormatted?: string
}

export interface AiAttachedUserDto {
  id: string
  name: string
  avatar?: string
}

export interface AiChatMessageDto {
  id: string
  sessionId: string
  role: 'user' | 'assistant'
  content: string
  attachedFiles: AiAttachedFileDto[]
  attachedUsers: AiAttachedUserDto[]
  citations?: RagCitation[]
  provider?: string | null
  model?: string | null
  latencyMs: number
  createdAt: string
}

export interface RagCitation {
  chunkId: string
  documentId: string
  documentRef?: string
  documentName: string
  folderId: string
  folderRef?: string
  workspaceId: string
  workspaceRef?: string
  chunkIndex: number
  excerpt: string
  score: number
  extension?: string
  fileCategory?: string
  mimeType?: string
  previewUrl?: string
}

export interface RagQueryScopeInfo {
  mode: 'files' | 'users' | 'folder' | 'workspace'
  boundFiles: AiAttachedFileDto[]
  boundUsers: AiAttachedUserDto[]
}

export interface RagQueryResponse {
  answer: string
  citations: RagCitation[]
  provider: string
  model: string
  latencyMs: number
  retrievalMode: 'hybrid' | 'fulltext' | 'fallback'
  scope?: RagQueryScopeInfo
  sessionId?: string
  sessionTitle?: string
  userMessageId?: string
  assistantMessageId?: string
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}
