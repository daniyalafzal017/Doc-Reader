export type AiProviderId =
  | 'neon'
  | 'groq'
  | 'gemini'
  | 'openrouter'
  | 'pollinations'

export interface AiChatImageItem {
  id: string
  url: string
  caption: string
  prompt?: string
  kind: 'generated' | 'storage' | 'video_frame' | 'user'
  provider?: string
  model?: string
  documentId?: string
  timestampSec?: number
  width?: number
  height?: number
}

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

export interface DocumentAiAnalysis {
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

export interface RagCitation {
  chunkId: string
  documentId: string
  documentName: string
  folderId: string
  workspaceId: string
  chunkIndex: number
  excerpt: string
  score: number
  extension?: string
  fileCategory?: string
  mimeType?: string
  previewUrl?: string
}

export interface RagQueryPayload {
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
  responseMode?: 'auto' | 'text' | 'image'
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
}

export interface AiChatSession {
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

export interface AiChatMessage {
  id: string
  sessionId: string
  role: 'user' | 'assistant'
  content: string
  attachedFiles: Array<{ id: string; name: string }>
  attachedUsers: Array<{ id: string; name: string }>
  images?: AiChatImageItem[]
  citations?: RagCitation[]
  provider?: string | null
  model?: string | null
  latencyMs: number
  createdAt: string
}

export interface RagQueryScopeInfo {
  mode: 'files' | 'users' | 'folder' | 'workspace'
  boundFiles: Array<{ id: string; name: string }>
  boundUsers: Array<{ id: string; name: string }>
}

export interface RagQueryResponse {
  answer: string
  images?: AiChatImageItem[]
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
