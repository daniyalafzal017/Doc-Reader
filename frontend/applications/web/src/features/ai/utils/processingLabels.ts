import type { AiPipelineType } from '../types'

export interface MediaProcessingLabels {
  pipelineType: AiPipelineType
  shortBadge: string
  heading: string
  progressLabel: string
  defaultMessage: string
}

export function resolveEffectivePipelineType(params: {
  pipelineType?: AiPipelineType | null
  fileCategory?: string | null
  extension?: string | null
  mimeType?: string | null
}): AiPipelineType {
  if (params.pipelineType) return params.pipelineType

  const cat = (params.fileCategory || '').toLowerCase()
  const mime = (params.mimeType || '').toLowerCase()
  const ext = (params.extension || '').toLowerCase().replace(/^\./, '')

  if (cat === 'image' || mime.startsWith('image/')) return 'image'
  if (cat === 'video' || mime.startsWith('video/')) return 'video'
  if (cat === 'audio' || mime.startsWith('audio/')) return 'audio'
  if (ext === 'pdf' || mime === 'application/pdf') return 'normal_pdf'
  if (cat === 'spreadsheet' || ['xlsx', 'xls', 'csv', 'ods'].includes(ext)) {
    return 'spreadsheet'
  }
  if (cat === 'code') return 'code'
  if (cat === 'document') return 'document'
  return 'other'
}

export function getMediaProcessingLabels(params: {
  pipelineType?: AiPipelineType | null
  fileCategory?: string | null
  extension?: string | null
  mimeType?: string | null
}): MediaProcessingLabels {
  const effective = resolveEffectivePipelineType(params)

  if (effective === 'image' || effective === 'scanned_pdf') {
    return {
      pipelineType: effective,
      shortBadge: 'OCR',
      heading: 'Live OCR & Vision Analysis',
      progressLabel: 'OCR Processing...',
      defaultMessage:
        'Running OCR & visual analysis — summary will appear automatically once complete.',
    }
  }

  if (effective === 'video') {
    return {
      pipelineType: effective,
      shortBadge: 'Video RAG',
      heading: 'Video RAG & Frame Analysis',
      progressLabel: 'Video RAG Indexing...',
      defaultMessage:
        'Extracting audio, transcribing speech & analyzing video frames for RAG — summary will appear automatically once complete.',
    }
  }

  if (effective === 'audio') {
    return {
      pipelineType: effective,
      shortBadge: 'Audio RAG',
      heading: 'Audio Transcription & RAG',
      progressLabel: 'Audio RAG Indexing...',
      defaultMessage:
        'Transcribing audio & indexing for RAG — summary will appear automatically once complete.',
    }
  }

  return {
    pipelineType: effective,
    shortBadge: 'RAG Indexing',
    heading: 'Document Extraction & RAG Indexing',
    progressLabel: 'RAG Indexing...',
    defaultMessage:
      'Extracting text & indexing chunks for RAG — summary will appear automatically once complete.',
  }
}
