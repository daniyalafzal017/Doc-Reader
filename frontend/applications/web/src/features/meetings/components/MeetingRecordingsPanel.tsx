import { useRef, useState, type ChangeEvent, type FC } from 'react'
import {
  AlertTriangle,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileAudio,
  Globe,
  HelpCircle,
  ListChecks,
  Lock,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react'
import { Spinner, ThemeButton, cn } from '@packages/library'
import type { MeetingRecording } from '../types'

const OUTPUT_LANGUAGES = [
  { value: '', label: 'Auto (original / English)' },
  { value: 'English', label: 'English' },
  { value: 'Urdu', label: 'Urdu (اردو)' },
  { value: 'Hindi', label: 'Hindi (हिन्दी)' },
  { value: 'Arabic', label: 'Arabic (العربية)' },
  { value: 'German', label: 'German (Deutsch)' },
  { value: 'French', label: 'French (Français)' },
  { value: 'Chinese', label: 'Chinese (中文)' },
  { value: 'Spanish', label: 'Spanish (Español)' },
  { value: 'Turkish', label: 'Turkish (Türkçe)' },
]
const RTL_LANGUAGES = new Set(['Urdu', 'Arabic'])

function formatDuration(seconds: number): string {
  if (!seconds) return '—'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}m ${String(s).padStart(2, '0')}s`
}

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const RecordingCard: FC<{
  recording: MeetingRecording
  index: number
  total: number
  onRegenerate: (params: { recordingId: string; outputLanguage?: string }) => Promise<unknown>
  isRegenerating: boolean
}> = ({ recording, index, total, onRegenerate, isRegenerating }) => {
  const [language, setLanguage] = useState('')
  const [showTranscript, setShowTranscript] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const summary = recording.summaryData
  const dir = RTL_LANGUAGES.has(summary?.outputLanguage || '') ? 'rtl' : 'ltr'

  const regenerate = async () => {
    setError(null)
    try {
      await onRegenerate({
        recordingId: recording.id,
        outputLanguage: language || undefined,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update the summary.')
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border/60 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/25 text-primary flex items-center justify-center shrink-0">
            <FileAudio className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">
              Recording {total - index} of {total}
            </h3>
            <p className="text-[11px] text-muted-foreground">
              {new Date(recording.createdAt).toLocaleString()} • by{' '}
              {recording.recordedByName} • {formatDuration(recording.durationSeconds)} •{' '}
              {formatSize(recording.sizeBytes)}
            </p>
          </div>
        </div>
        {recording.detectedLanguage && recording.status === 'ready' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/25 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Globe className="h-3 w-3" />
            {recording.detectedLanguage}
          </span>
        )}
      </div>

      <div className="p-5 space-y-5">
        {recording.downloadUrl ? (
          <audio
            controls
            preload="metadata"
            src={recording.downloadUrl}
            className="w-full h-10"
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            The audio file is not available for playback.
          </p>
        )}

        {recording.status === 'processing' && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-6 flex flex-col items-center gap-3 text-center">
            <Spinner size="md" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Transcribing audio &amp; writing the summary...
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                This page updates automatically. You can leave and come back later.
              </p>
            </div>
          </div>
        )}

        {recording.status === 'failed' && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">AI summary could not be created</p>
              <p className="break-words">
                {recording.errorMessage || 'Please try again in a moment.'}
              </p>
              {recording.transcript && (
                <button
                  type="button"
                  onClick={() => void regenerate()}
                  className="underline font-semibold"
                >
                  Retry summary
                </button>
              )}
            </div>
          </div>
        )}

        {recording.status === 'ready' && summary && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-primary inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> AI Summary
              </h4>
              <div className="flex items-center gap-2">
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  aria-label="Summary language"
                  className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  {OUTPUT_LANGUAGES.map((l) => (
                    <option key={l.value || 'auto'} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <ThemeButton
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  isLoading={isRegenerating}
                  loadingText="Working..."
                  disabled={!language}
                  onClick={() => void regenerate()}
                >
                  Translate
                </ThemeButton>
              </div>
            </div>

            {error && <p className="text-xs text-destructive">{error}</p>}

            <div dir={dir} className="space-y-4">
              <div className="rounded-xl border border-border/70 bg-muted/30 p-4">
                <p className="text-sm text-foreground/95 leading-relaxed">
                  {summary.executiveSummary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {summary.keyTopics.length > 0 && (
                  <div className="rounded-xl border border-border/70 p-4 space-y-2">
                    <h5 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <ListChecks className="h-3.5 w-3.5 text-primary" /> Key topics
                    </h5>
                    <ul className="space-y-1.5 text-xs text-foreground/90 list-disc pl-4">
                      {summary.keyTopics.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {summary.decisions.length > 0 && (
                  <div className="rounded-xl border border-border/70 p-4 space-y-2">
                    <h5 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5 text-primary" /> Decisions
                    </h5>
                    <ul className="space-y-1.5 text-xs text-foreground/90 list-disc pl-4">
                      {summary.decisions.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {summary.actionItems.length > 0 && (
                <div className="rounded-xl border border-border/70 p-4 space-y-2.5">
                  <h5 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5 text-primary" /> Action items (
                    {summary.actionItems.length})
                  </h5>
                  <div className="space-y-2">
                    {summary.actionItems.map((item, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-muted/25 px-3 py-2 text-xs"
                      >
                        <span className="text-foreground font-medium">{item.task}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.owner && (
                            <span className="text-[11px] text-muted-foreground">
                              {item.owner}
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

              {summary.openQuestions.length > 0 && (
                <div className="rounded-xl border border-border/70 p-4 space-y-2">
                  <h5 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5 text-primary" /> Open questions
                  </h5>
                  <ul className="space-y-1.5 text-xs text-muted-foreground list-disc pl-4">
                    {summary.openQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {recording.transcript && (
              <div className="rounded-xl border border-border/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  className="w-full px-4 py-2.5 bg-muted/40 hover:bg-muted/70 flex items-center justify-between text-xs font-semibold text-foreground transition-colors"
                >
                  <span>Full transcript</span>
                  {showTranscript ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>
                {showTranscript && (
                  <div className="p-4 text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto custom-scrollbar">
                    {recording.transcript}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

interface MeetingRecordingsPanelProps {
  recordings: MeetingRecording[]
  canAccess: boolean
  isLive: boolean
  onUpload: (params: { audio: File; filename: string }) => Promise<unknown>
  isUploading: boolean
  onRegenerate: (params: { recordingId: string; outputLanguage?: string }) => Promise<unknown>
  isRegenerating: boolean
}

export const MeetingRecordingsPanel: FC<MeetingRecordingsPanelProps> = ({
  recordings,
  canAccess,
  isLive,
  onUpload,
  isUploading,
  onRegenerate,
  isRegenerating,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadError(null)
    try {
      await onUpload({ audio: file, filename: file.name })
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.')
    }
  }

  if (!canAccess) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
        <div className="h-11 w-11 rounded-xl bg-muted text-muted-foreground flex items-center justify-center mx-auto">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-bold text-foreground">Recording is private</h3>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          Only people who attended this meeting can listen to the recording and read the
          AI summary.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,video/webm,.webm,.mp3,.wav,.m4a,.ogg"
        className="hidden"
        onChange={(e) => void handleFile(e)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Recordings &amp; AI summary
          </h2>
          <p className="text-xs text-muted-foreground">
            Audio is saved with the meeting and summarized in any language.
          </p>
        </div>
        <ThemeButton
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          leftIcon={<Upload className="h-3.5 w-3.5" />}
          isLoading={isUploading}
          loadingText="Uploading..."
          onClick={() => fileInputRef.current?.click()}
        >
          Upload audio
        </ThemeButton>
      </div>

      {uploadError && <p className="text-xs text-destructive">{uploadError}</p>}

      {recordings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <FileAudio className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-bold text-foreground">No recording yet</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {isLive
              ? 'The host’s audio recording is saved here when they leave the meeting.'
              : 'This meeting has no saved recording. You can upload an audio file to get an AI summary.'}
          </p>
        </div>
      ) : (
        recordings.map((rec, i) => (
          <RecordingCard
            key={rec.id}
            recording={rec}
            index={i}
            total={recordings.length}
            onRegenerate={onRegenerate}
            isRegenerating={isRegenerating}
          />
        ))
      )}
    </div>
  )
}
