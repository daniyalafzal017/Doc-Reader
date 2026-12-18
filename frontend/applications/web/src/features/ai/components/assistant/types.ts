import type { DocumentItem } from '../../../../types/models'
import type {
  AiChatImageItem,
  AiChatMessage,
  AiProviderId,
  RagCitation,
} from '../../types'

export interface AssistantChatTurn {
  id: string
  role: 'user' | 'assistant'
  content: string
  attachedFiles?: Array<{ id: string; name: string }>
  images?: AiChatImageItem[]
  citations?: RagCitation[]
}

export type AssistantCategoryFilter =
  | 'all'
  | 'image'
  | 'video'
  | 'pdf'
  | 'document'
  | 'spreadsheet'

export type AssistantModelChoice = 'auto' | Exclude<AiProviderId, 'neon'>

export interface AssistantBoundFile {
  id: string
  name: string
  extension: string
  sizeFormatted: string
  fileCategory?: string
}

export interface AssistantBoundUser {
  id: string
  name: string
  avatar?: string
}

export type AssistantMentionOption =
  | {
      kind: 'file'
      id: string
      label: string
      extension: string
      sizeFormatted: string
      fileCategory?: string
    }
  | {
      kind: 'user'
      id: string
      label: string
      subLabel: string
      avatar?: string
    }

export const CATEGORY_TABS: Array<{ id: AssistantCategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Image' },
  { id: 'video', label: 'Video' },
  { id: 'pdf', label: 'PDF' },
  { id: 'document', label: 'Documents' },
  { id: 'spreadsheet', label: 'Analytics' },
]

export const TOOL_PROMPTS = [
  'Summarize all key insights across this folder',
  'Extract key figures, dates, and action items',
  'Compare the main points across the selected files',
  'Generate a visual illustration based on the files in this folder',
]

export function matchesCategoryFilter(
  file: DocumentItem,
  filter: AssistantCategoryFilter
): boolean {
  if (filter === 'all') return true
  const ext = (file.extension || '').toLowerCase()
  const cat = (file.fileCategory || '').toLowerCase()
  if (filter === 'image') {
    return cat === 'image' || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)
  }
  if (filter === 'video') {
    return cat === 'video' || ['mp4', 'webm', 'mov', 'mkv'].includes(ext)
  }
  if (filter === 'pdf') return ext === 'pdf'
  if (filter === 'spreadsheet') {
    return cat === 'spreadsheet' || ['xlsx', 'xls', 'csv', 'ods'].includes(ext)
  }
  if (filter === 'document') return cat === 'document' && ext !== 'pdf'
  return true
}

export function getSessionStorageKey(folderId: string): string {
  return `intellidocs_ai_session_${folderId}`
}

export function mapDbMessagesToTurns(
  messages?: AiChatMessage[]
): AssistantChatTurn[] {
  if (!messages || messages.length === 0) return []
  return messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    attachedFiles: m.attachedFiles,
    images: m.images,
    citations: m.citations,
  }))
}
