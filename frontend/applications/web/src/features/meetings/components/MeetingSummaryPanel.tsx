import { useRef, useState, type ChangeEvent, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileAudio,
  Globe,
  HelpCircle,
  ListChecks,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react'
import { MarkdownViewer, Spinner, ThemeButton, cn } from '@packages/library'
import { appRoutes } from '../../../utils/routes'
import type { MeetingSession } from '../types'

interface MeetingSummaryPanelProps {
  meeting: MeetingSession
  onUploadAudio: (params: {
    audioFile: File | Blob
    filename?: string
    outputLanguage?: string
  }) => Promise<unknown>
  isUploadingAudio: boolean
  onRegenerateSummary: (options?: { outputLanguage?: string }) => Promise<unknown>
  isRegenerating: boolean
}

const OUTPUT_LANGUAGES = [
  { value: '', label: 'Auto (Smart Multilingual)' },
  { value: 'English', label: 'English' },
  { value: 'Urdu', label: 'Urdu (اردو)' },
  { value: 'Hindi', label: 'Hindi (हिन्दी)' },
  { value: 'Arabic', label: 'Arabic (العربية)' },
  { value: 'Spanish', label: 'Spanish (Español)' },
  { value: 'French', label: 'French (Français)' },
  { value: 'German', label: 'German (Deutsch)' },
  { value: 'Chinese', label: 'Chinese (中文)' },
  { value: 'Turkish', label: 'Turkish (Türkçe)' },
]

export const MeetingSummaryPanel: FC<MeetingSummaryPanelProps> = ({
  meeting,
  onUploadAudio,
  isUploadingAudio,
  onRegenerateSummary,
  isRegenerating,
}) => {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [outputLanguage, setOutputLanguage] = useState('')
  const [showTranscript, setShowTranscript] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const canRecordOrUpload = meeting.currentUserIsWorkspaceMember !== false

  const isBusy =
    isUploadingAudio ||
    isRegenerating ||
    meeting.summaryStatus === 'processing'

  const handleAudioSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setErrorMessage(null)
    try {
      await onUploadAudio({
        audioFile: file,
        filename: file.name,
        outputLanguage: outputLanguage || undefined,
      })
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to transcribe and summarize audio.'
      )
    }
  }

  const handleRegenerate = async () => {
    setErrorMessage(null)
    try {
      await onRegenerateSummary({
        outputLanguage: outputLanguage || undefined,
      })
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to regenerate summary.'
      )
    }
  }

  const summary = meeting.summaryData

  return (
    <div className="rounded-2xl border border-border bg-card p-5 space-y-5 shadow-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,video/webm,.webm,.mp3,.wav,.m4a,.ogg"
        className="hidden"
        onChange={(e) => void handleAudioSelected(e)}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-foreground">
                AI Meeting Summary &amp; Action Items
              </h3>
              {meeting.detectedLanguage && (
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/25 px-2 py-0.5 text-[10px] font-semibold text-primary">
                  <Globe className="h-3 w-3" />
                  {meeting.detectedLanguage}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Supports meetings in any spoken language — auto-transcribed &amp; summarized by AI.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={outputLanguage}
            onChange={(e) => setOutputLanguage(e.target.value)}
            aria-label="Summary output language"
            className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
          >
            {OUTPUT_LANGUAGES.map((lang) => (
              <option key={lang.value || 'auto'} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>

          {meeting.savedRecording && (
            <ThemeButton
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              rightIcon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() =>
                navigate(
                  appRoutes.content(
                    meeting.savedRecording!.workspaceRef,
                    meeting.savedRecording!.folderRef,
                    meeting.savedRecording!.documentRef
                  )
                )
              }
            >
              Open in Only Me
            </ThemeButton>
          )}

          {canRecordOrUpload && (
            <ThemeButton
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              leftIcon={<Upload className="h-3.5 w-3.5" />}
              isLoading={isUploadingAudio}
              loadingText="Processing..."
              onClick={() => fileInputRef.current?.click()}
            >
              Upload Audio
            </ThemeButton>
          )}

          {meeting.transcript && (
            <ThemeButton
              variant="primary"
              size="sm"
              className="h-8 text-xs"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              isLoading={isRegenerating}
              loadingText="Updating..."
              onClick={() => void handleRegenerate()}
            >
              {outputLanguage ? `Translate (${outputLanguage})` : 'Regenerate'}
            </ThemeButton>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
          {errorMessage}
        </div>
      )}

      {isBusy ? (
        <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
          <Spinner size="md" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              Analyzing meeting audio &amp; generating summary...
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Detecting spoken language(s), transcribing speech, and extracting decisions &amp; action items.
            </p>
          </div>
        </div>
      ) : summary || meeting.summaryMarkdown ? (
        <div className="space-y-4">
          {summary ? (
            <>
              {/* Executive Summary */}
              <div className="rounded-xl border border-border/70 bg-muted/30 p-4 space-y-1.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                  Executive Summary
                </h4>
                <p className="text-xs sm:text-sm text-foreground/95 leading-relaxed">
                  {summary.executiveSummary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Key Topics */}
                {summary.keyTopics.length > 0 && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 space-y-2">
                    <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <ListChecks className="h-3.5 w-3.5 text-primary" />
                      Key Topics Discussed
                    </h4>
                    <ul className="space-y-1.5 text-xs text-foreground/90 list-disc pl-4">
                      {summary.keyTopics.map((topic, idx) => (
                        <li key={idx}>{topic}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Decisions */}
                {summary.decisions.length > 0 && (
                  <div className="rounded-xl border border-border/70 bg-card p-4 space-y-2">
                    <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5 text-primary" />
                      Decisions Made
                    </h4>
                    <ul className="space-y-1.5 text-xs text-foreground/90 list-disc pl-4">
                      {summary.decisions.map((decision, idx) => (
                        <li key={idx}>{decision}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {/* Action Items */}
              {summary.actionItems.length > 0 && (
                <div className="rounded-xl border border-border/70 bg-card p-4 space-y-2.5">
                  <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5 text-primary" />
                    Action Items ({summary.actionItems.length})
                  </h4>
                  <div className="space-y-2">
                    {summary.actionItems.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs"
                      >
                        <span className="text-foreground font-medium">
                          {item.task}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.owner && (
                            <span className="text-[11px] text-muted-foreground">
                              Owner: <strong className="text-foreground">{item.owner}</strong>
                            </span>
                          )}
                          {item.priority && (
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border',
                                item.priority === 'high'
                                  ? 'border-destructive/40 bg-destructive/10 text-destructive'
                                  : item.priority === 'medium'
                                    ? 'border-primary/40 bg-primary/10 text-primary'
                                    : 'border-border bg-muted text-muted-foreground'
                              )}
                            >
                              {item.priority}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Open Questions */}
              {summary.openQuestions.length > 0 && (
                <div className="rounded-xl border border-border/70 bg-card p-4 space-y-2">
                  <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5 text-primary" />
                    Open Questions &amp; Follow-ups
                  </h4>
                  <ul className="space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
                    {summary.openQuestions.map((q, idx) => (
                      <li key={idx}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            meeting.summaryMarkdown && (
              <MarkdownViewer content={meeting.summaryMarkdown} />
            )
          )}

          {/* Collapsible Original Transcript */}
          {meeting.transcript && (
            <div className="rounded-xl border border-border/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTranscript((prev) => !prev)}
                className="w-full px-4 py-2.5 bg-muted/40 hover:bg-muted/70 flex items-center justify-between text-xs font-semibold text-foreground transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <FileAudio className="h-3.5 w-3.5 text-primary" />
                  Original Transcript
                </span>
                {showTranscript ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
              {showTranscript && (
                <div className="p-4 bg-background/60 text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto custom-scrollbar">
                  {meeting.transcript}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center space-y-2.5">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <FileAudio className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-bold text-foreground">
            No AI summary generated yet
          </h4>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Click <strong>Record AI Summary</strong> during the live meeting or upload a meeting audio file above. Spoken audio in any language (English, Urdu, Hindi, Arabic, Spanish, etc.) will be transcribed and summarized automatically.
          </p>
        </div>
      )}
    </div>
  )
}
