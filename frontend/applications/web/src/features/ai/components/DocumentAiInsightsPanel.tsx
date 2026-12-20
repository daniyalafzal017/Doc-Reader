import { useMemo, useState, type FC } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  FileSearch,
  FileText,
  Film,
  Globe,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Loader2,
  RefreshCw,
  ScanText,
  Sparkles,
  Table2,
  Tag,
} from 'lucide-react'
import { MarkdownViewer, Spinner, ThemeButton } from '@packages/library'
import { useOcrProgressStore } from '../../../store/useOcrProgressStore'
import {
  useAnalyzeDocument,
  useDocumentAiAnalysis,
  useTranslatedDocumentSummary,
} from '../hooks/useDocumentAi'
import type { AiPipelineType, DocumentAiAnalysis } from '../types'
import { getMediaProcessingLabels } from '../utils/processingLabels'

interface DocumentAiInsightsPanelProps {
  fileId: string
  folderId?: string
  fileCategory?: string
  extension?: string
  mimeType?: string
  canAnalyze?: boolean
}

type InsightsTab = 'overview' | 'extracted' | 'structure' | 'media'

const SUMMARY_LANGUAGES = [
  { value: '', label: 'Original Language' },
  { value: 'English', label: 'English' },
  { value: 'Arabic', label: 'Arabic (العربية)' },
  { value: 'Urdu', label: 'Urdu (اردو)' },
  { value: 'Hindi', label: 'Hindi (हिन्दी)' },
  { value: 'German', label: 'German (Deutsch)' },
  { value: 'French', label: 'French (Français)' },
  { value: 'Chinese', label: 'Chinese (中文)' },
  { value: 'Spanish', label: 'Spanish (Español)' },
  { value: 'Turkish', label: 'Turkish (Türkçe)' },
  { value: 'Japanese', label: 'Japanese (日本語)' },
  { value: 'Portuguese', label: 'Portuguese (Português)' },
  { value: 'Russian', label: 'Russian (Русский)' },
  { value: 'Korean', label: 'Korean (한국어)' },
]

const PIPELINE_LABEL: Record<AiPipelineType, string> = {
  image: 'Image Vision + OCR',
  scanned_pdf: 'Scanned PDF OCR',
  normal_pdf: 'PDF Parser & Structure',
  video: 'Video RAG (Audio + Keyframes)',
  audio: 'Audio RAG (Whisper Transcription)',
  document: 'Document Explainer',
  spreadsheet: 'Spreadsheet Analyzer',
  code: 'Code Analyzer',
  other: 'File Analyzer',
}

function getPipelineIcon(pipelineType?: AiPipelineType) {
  switch (pipelineType) {
    case 'image':
      return <ImageIcon className="h-3.5 w-3.5" />
    case 'scanned_pdf':
      return <ScanText className="h-3.5 w-3.5" />
    case 'video':
    case 'audio':
      return <Film className="h-3.5 w-3.5" />
    case 'normal_pdf':
    case 'spreadsheet':
      return <FileSearch className="h-3.5 w-3.5" />
    default:
      return <FileText className="h-3.5 w-3.5" />
  }
}

function formatTimestamp(sec: number): string {
  const safe = Math.max(0, Math.floor(sec))
  const mins = Math.floor(safe / 60)
  const rem = safe % 60
  return `${mins}:${String(rem).padStart(2, '0')}`
}

export const DocumentAiInsightsPanel: FC<DocumentAiInsightsPanelProps> = ({
  fileId,
  folderId,
  fileCategory,
  extension,
  mimeType,
  canAnalyze = true,
}) => {
  const { data: analysis, isLoading, isFetching } = useDocumentAiAnalysis(fileId)
  const analyzeMutation = useAnalyzeDocument(fileId, folderId)
  const liveProgress = useOcrProgressStore((s) => s.progressByDocId[fileId])

  const [activeTab, setActiveTab] = useState<InsightsTab>('overview')
  const [selectedLanguage, setSelectedLanguage] = useState('')
  const [copiedExtracted, setCopiedExtracted] = useState(false)

  const translationQuery = useTranslatedDocumentSummary(
    fileId,
    selectedLanguage,
    analysis?.status === 'completed'
  )

  const displayedExplanation =
    selectedLanguage && translationQuery.data?.explanation
      ? translationQuery.data.explanation
      : analysis?.explanation || ''
  const displayedSummary =
    selectedLanguage && translationQuery.data?.summary
      ? translationQuery.data.summary
      : analysis?.summary || ''
  const displayedKeyPoints =
    selectedLanguage && translationQuery.data?.keyPoints
      ? translationQuery.data.keyPoints
      : analysis?.keyPoints || []
  const textDir: 'rtl' | 'ltr' =
    selectedLanguage && translationQuery.data?.dir === 'rtl' ? 'rtl' : 'ltr'

  const handleTriggerAnalyze = async (force = false) => {
    try {
      await analyzeMutation.mutateAsync({ force })
    } catch {
      // handled via mutation error state
    }
  }

  const combinedExtractedText = useMemo(() => {
    if (!analysis) return ''
    if (analysis.ocrText && analysis.extractedText) {
      if (analysis.ocrText.trim() === analysis.extractedText.trim()) {
        return analysis.ocrText
      }
      return `=== OCR Text ===\n${analysis.ocrText}\n\n=== Extracted Text ===\n${analysis.extractedText}`
    }
    return analysis.ocrText || analysis.extractedText || ''
  }, [analysis])

  const hasStructure = Boolean(
    analysis && ((analysis.headings?.length || 0) > 0 || (analysis.tables?.length || 0) > 0)
  )

  const hasMediaDetails = Boolean(
    analysis &&
      (Boolean(analysis.transcript) ||
        (analysis.frameInsights?.length || 0) > 0 ||
        analysis.pipelineType === 'video' ||
        analysis.pipelineType === 'audio')
  )

  const handleCopyText = async () => {
    if (!combinedExtractedText) return
    try {
      await navigator.clipboard.writeText(combinedExtractedText)
      setCopiedExtracted(true)
      setTimeout(() => setCopiedExtracted(false), 2000)
    } catch {
      // ignore clipboard restriction
    }
  }

  const renderStatusState = (a: DocumentAiAnalysis | undefined) => {
    if (isLoading && !a) {
      return (
        <div className="flex items-center justify-center gap-3 py-10 text-xs text-muted-foreground">
          <Spinner size="md" />
          <span>Loading AI insights...</span>
        </div>
      )
    }

    const isLiveRunning = Boolean(
      liveProgress &&
        liveProgress.stage !== 'completed' &&
        liveProgress.stage !== 'failed'
    )

    if (
      isLiveRunning ||
      analyzeMutation.isPending ||
      a?.status === 'processing' ||
      a?.status === 'pending'
    ) {
      const procLabels = getMediaProcessingLabels({
        fileCategory,
        extension,
        mimeType,
        pipelineType: liveProgress?.pipelineType || a?.pipelineType,
      })
      const pct = liveProgress?.progress ?? (analyzeMutation.isPending ? 25 : 15)
      const stageMsg = liveProgress?.message || procLabels.defaultMessage
      return (
        <div className="p-6 rounded-xl border border-primary/25 bg-primary/5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Spinner size="md" />
              <div className="space-y-0.5">
                <div className="text-xs sm:text-sm font-bold text-foreground">
                  {procLabels.heading} ({pct}%)
                </div>
                <p className="text-xs text-muted-foreground">{stageMsg}</p>
              </div>
            </div>
            {isFetching && (
              <span className="text-[11px] font-medium text-primary shrink-0">
                Live SSE Stream
              </span>
            )}
          </div>
          <div className="h-2 w-full rounded-full bg-muted overflow-hidden border border-border/50">
            <div
              className="h-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${Math.max(5, Math.min(100, pct))}%` }}
            />
          </div>
        </div>
      )
    }

    if (a?.status === 'failed' || analyzeMutation.isError) {
      const errText =
        analyzeMutation.error instanceof Error
          ? analyzeMutation.error.message
          : a?.errorMessage || 'AI analysis could not be completed.'
      return (
        <div className="p-5 rounded-xl border border-destructive/30 bg-destructive/10 space-y-3">
          <div className="flex items-start gap-2.5 text-destructive">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1 min-w-0">
              <div className="text-xs sm:text-sm font-bold">AI Analysis Failed</div>
              <p className="text-xs break-words">{errText}</p>
            </div>
          </div>
          {canAnalyze && (
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void handleTriggerAnalyze(true)}
            >
              Retry AI Analysis
            </ThemeButton>
          )}
        </div>
      )
    }

    if (!a || a.status === 'not_analyzed') {
      return (
        <div className="p-6 rounded-xl border border-dashed border-border bg-muted/30 text-center space-y-3">
          <Sparkles className="h-8 w-8 text-primary mx-auto opacity-80" />
          <div className="space-y-1">
            <h3 className="text-xs sm:text-sm font-bold text-foreground">
              Not analyzed yet
            </h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Run AI extraction to explain this file, extract OCR text, headings, tables, or video transcript & frames, and enable RAG Q&A.
            </p>
          </div>
          {canAnalyze && (
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => void handleTriggerAnalyze(true)}
            >
              Analyze with AI
            </ThemeButton>
          )}
        </div>
      )
    }

    return null
  }

  const pendingOrEmpty = renderStatusState(analysis)
  const resolvedTab: InsightsTab =
    activeTab === 'structure' && !hasStructure
      ? 'overview'
      : activeTab === 'media' && !hasMediaDetails
        ? 'overview'
        : activeTab

  return (
    <div className="p-3.5 sm:p-6 rounded-2xl border border-border bg-card space-y-4">
      {/* Panel Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-extrabold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary shrink-0" />
              AI Intelligence & Extraction
            </h2>
            {analysis && analysis.status === 'completed' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
                {getPipelineIcon(analysis.pipelineType)}
                {PIPELINE_LABEL[analysis.pipelineType] || analysis.pipelineType}
              </span>
            )}
          </div>
          {analysis && analysis.status === 'completed' && (
            <p className="text-[11px] text-muted-foreground">
              {analysis.provider ? `Provider: ${analysis.provider}` : 'Live AI'}
              {analysis.model ? ` (${analysis.model})` : ''}
              {typeof analysis.chunksCount === 'number'
                ? ` • ${analysis.chunksCount} RAG chunks indexed`
                : ''}
              {analysis.latencyMs ? ` • ${(analysis.latencyMs / 1000).toFixed(1)}s` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {analysis && analysis.status === 'completed' && (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2 h-8">
              <Globe className="h-3.5 w-3.5 text-primary shrink-0" />
              <select
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
                aria-label="Summary language"
                className="bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer pr-1"
              >
                {SUMMARY_LANGUAGES.map((lang) => (
                  <option
                    key={lang.value || 'original'}
                    value={lang.value}
                    className="bg-card text-foreground"
                  >
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {canAnalyze && analysis && analysis.status !== 'not_analyzed' && (
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              isLoading={analyzeMutation.isPending}
              loadingText="Analyzing..."
              onClick={() => void handleTriggerAnalyze(true)}
              className="shrink-0"
            >
              Re-analyze
            </ThemeButton>
          )}
        </div>
      </div>

      {pendingOrEmpty ? (
        pendingOrEmpty
      ) : analysis && analysis.status === 'completed' ? (
        <div className="space-y-4">
          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 border-b border-border/50 pb-2.5 overflow-x-auto flex-nowrap sm:flex-wrap custom-scrollbar">
            <ThemeButton
              type="button"
              size="sm"
              variant={resolvedTab === 'overview' ? 'primary' : 'ghost'}
              leftIcon={<Layers className="h-3 w-3" />}
              onClick={() => setActiveTab('overview')}
            >
              Overview
            </ThemeButton>

            {combinedExtractedText && (
              <ThemeButton
                type="button"
                size="sm"
                variant={resolvedTab === 'extracted' ? 'primary' : 'ghost'}
                leftIcon={<ScanText className="h-3 w-3" />}
                onClick={() => setActiveTab('extracted')}
              >
                {analysis.ocrText ? 'OCR & Extracted Text' : 'Extracted Text'}
              </ThemeButton>
            )}

            {hasStructure && (
              <ThemeButton
                type="button"
                size="sm"
                variant={resolvedTab === 'structure' ? 'primary' : 'ghost'}
                leftIcon={<Table2 className="h-3 w-3" />}
                onClick={() => setActiveTab('structure')}
              >
                Headings & Tables
              </ThemeButton>
            )}

            {hasMediaDetails && (
              <ThemeButton
                type="button"
                size="sm"
                variant={resolvedTab === 'media' ? 'primary' : 'ghost'}
                leftIcon={<Film className="h-3 w-3" />}
                onClick={() => setActiveTab('media')}
              >
                Transcript & Frames
              </ThemeButton>
            )}
          </div>

          {/* Overview Tab */}
          {resolvedTab === 'overview' && (
            <div className="space-y-4">
              {selectedLanguage && translationQuery.isFetching && (
                <div className="rounded-xl border border-primary/25 bg-primary/5 px-3.5 py-2.5 flex items-center gap-2 text-xs text-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
                  <span>
                    Translating summary to <strong>{selectedLanguage}</strong>...
                  </span>
                </div>
              )}

              {selectedLanguage && translationQuery.isError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-destructive">
                  <span>
                    {translationQuery.error instanceof Error
                      ? translationQuery.error.message
                      : `Failed to translate summary to ${selectedLanguage}.`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedLanguage('')}
                    className="underline font-semibold shrink-0"
                  >
                    Show Original
                  </button>
                </div>
              )}

              {selectedLanguage &&
                translationQuery.data &&
                !translationQuery.isFetching && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-1.5 text-[11px] text-primary">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Globe className="h-3.5 w-3.5" />
                      Viewing summary in <strong>{translationQuery.data.language}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedLanguage('')}
                      className="font-semibold hover:underline"
                    >
                      Show Original
                    </button>
                  </div>
                )}

              <div dir={textDir} className="space-y-4">
                {displayedExplanation && (
                  <div className="p-4 rounded-xl bg-muted/40 border border-border/70 space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                      What This File Is About
                    </h3>
                    <MarkdownViewer content={displayedExplanation} compact />
                  </div>
                )}

                {displayedSummary && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Executive Summary
                    </h3>
                    <MarkdownViewer
                      content={displayedSummary}
                      compact
                      className="text-muted-foreground"
                    />
                  </div>
                )}

                {displayedKeyPoints.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <ListChecks className="h-3.5 w-3.5 text-primary" />
                      Key Information
                    </h3>
                    <ul className="space-y-1.5">
                      {displayedKeyPoints.map((pt, i) => (
                        <li
                          key={`${i}-${pt.slice(0, 20)}`}
                          className="flex items-start gap-2 text-xs sm:text-sm text-foreground bg-muted/25 px-3 py-2 rounded-lg border border-border/40"
                        >
                          <span className="text-primary font-bold shrink-0">•</span>
                          <span className="leading-relaxed">{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {(analysis.entities?.length > 0 || analysis.tags?.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  {analysis.entities?.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Detected Entities
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.entities.map((ent) => (
                          <span
                            key={ent}
                            className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-secondary text-secondary-foreground border border-border/60"
                          >
                            {ent}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {analysis.tags?.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        AI Tags
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-primary/10 text-primary border border-primary/20"
                          >
                            <Tag className="h-2.5 w-2.5" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Extracted Text / OCR Tab */}
          {resolvedTab === 'extracted' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {combinedExtractedText.length.toLocaleString()} characters extracted
                </span>
                <ThemeButton
                  type="button"
                  size="sm"
                  variant="outline"
                  leftIcon={
                    copiedExtracted ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )
                  }
                  onClick={() => void handleCopyText()}
                >
                  {copiedExtracted ? 'Copied' : 'Copy Text'}
                </ThemeButton>
              </div>
              <pre className="p-4 rounded-xl bg-muted/40 border border-border text-xs text-foreground font-mono whitespace-pre-wrap break-words max-h-96 overflow-y-auto custom-scrollbar">
                {combinedExtractedText}
              </pre>
            </div>
          )}

          {/* Headings & Tables Tab */}
          {resolvedTab === 'structure' && (
            <div className="space-y-5">
              {analysis.headings?.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Document Headings & Sections
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.headings.map((h, i) => (
                      <span
                        key={`${i}-${h}`}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-muted/50 text-foreground border border-border"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {analysis.tables?.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Extracted Tables ({analysis.tables.length})
                  </h3>
                  {analysis.tables.map((table, idx) => (
                    <div
                      key={`${idx}-${table.title}`}
                      className="rounded-xl border border-border overflow-hidden"
                    >
                      <div className="px-3.5 py-2 bg-muted/50 border-b border-border text-xs font-bold text-foreground">
                        {table.title || `Table ${idx + 1}`}
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          {table.headers?.length > 0 && (
                            <thead>
                              <tr className="bg-muted/30 border-b border-border">
                                {table.headers.map((header, hi) => (
                                  <th
                                    key={hi}
                                    className="px-3 py-2 font-semibold text-foreground whitespace-nowrap"
                                  >
                                    {header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                          )}
                          <tbody>
                            {(table.rows || []).map((row, ri) => (
                              <tr
                                key={ri}
                                className="border-b border-border/50 last:border-b-0 hover:bg-muted/20"
                              >
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className="px-3 py-2 text-muted-foreground whitespace-nowrap"
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Video / Audio Transcript & Keyframes Tab */}
          {resolvedTab === 'media' && (
            <div className="space-y-5">
              {analysis.transcript ? (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Audio Speech Transcript
                  </h3>
                  <div className="p-4 rounded-xl bg-muted/40 border border-border text-xs sm:text-sm text-foreground leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto custom-scrollbar">
                    {analysis.transcript}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No spoken audio track detected in this media file.
                </p>
              )}

              {analysis.frameInsights?.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Analyzed Video Frames ({analysis.frameInsights.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {analysis.frameInsights.map((frame, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl bg-muted/35 border border-border/70 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                            @ {formatTimestamp(frame.timestampSec)}
                          </span>
                        </div>
                        <p className="text-xs text-foreground leading-relaxed">
                          {frame.description}
                        </p>
                        {frame.detectedText && (
                          <p className="text-[11px] font-mono text-muted-foreground bg-background/60 px-2 py-1 rounded border border-border/50">
                            On-screen text: {frame.detectedText}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
}
