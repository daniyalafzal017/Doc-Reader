import { useState, type FC } from 'react'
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
  Trash2,
} from 'lucide-react'
import { DeleteConfirmationDialog, Spinner, ThemeButton, cn } from '@packages/library'
import { MeetingRecordingPlayer } from './MeetingRecordingPlayer'
import type { MeetingParticipant, MeetingRecording } from '../types'

const SUMMARY_LANGUAGES = [
  { value: 'English', label: 'English (Default)' },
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
const RTL_LANGUAGES = new Set(['Urdu', 'Arabic', 'Persian', 'Hebrew'])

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
  meetingTitle: string
  recording: MeetingRecording
  participants: MeetingParticipant[]
  index: number
  total: number
  onRegenerate: (params: {
    recordingId: string
    outputLanguage?: string
  }) => Promise<unknown>
  isRegenerating: boolean
  onDelete: (recordingId: string) => Promise<unknown>
  isDeleting: boolean
}> = ({
  meetingTitle,
  recording,
  participants,
  index,
  total,
  onRegenerate,
  isRegenerating,
  onDelete,
  isDeleting,
}) => {
  const summary = recording.summaryData
  const [language, setLanguage] = useState(summary?.outputLanguage || 'English')
  const [showTranscript, setShowTranscript] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dir = RTL_LANGUAGES.has(summary?.outputLanguage || '') ? 'rtl' : 'ltr'

  const handleLanguageTranslate = async (nextLang: string) => {
    setLanguage(nextLang)
    setError(null)
    try {
      await onRegenerate({
        recordingId: recording.id,
        outputLanguage: nextLang,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to translate summary.')
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
      {/* Header */}
      <div className="px-3.5 py-3 sm:px-5 sm:py-4 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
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
        <div className="flex items-center gap-2 shrink-0">
          {recording.detectedLanguage && recording.status === 'ready' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 border border-primary/25 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Globe className="h-3 w-3" />
              Spoken: {recording.detectedLanguage}
            </span>
          )}
          <ThemeButton
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => setShowDeleteConfirm(true)}
            aria-label="Delete recording"
          >
            <span className="hidden sm:inline text-xs">Delete</span>
          </ThemeButton>
        </div>
      </div>

      <div className="p-3.5 sm:p-5 space-y-4 sm:space-y-5">
        {/* Video-style Meeting Recording Stage */}
        <MeetingRecordingPlayer
          meetingTitle={meetingTitle}
          recording={recording}
          participants={participants}
        />

        {recording.status === 'processing' && (
          <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-6 flex flex-col items-center gap-3 text-center">
            <Spinner size="md" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Transcribing audio &amp; generating English AI summary...
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                This page updates automatically once ready.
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
                  onClick={() => void handleLanguageTranslate(language || 'English')}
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" /> AI Summary
                </h4>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {summary.outputLanguage || 'English'}
                </span>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background px-2 h-8 flex-1 sm:flex-initial">
                  <Globe className="h-3.5 w-3.5 text-primary shrink-0" />
                  <select
                    value={language}
                    onChange={(e) => void handleLanguageTranslate(e.target.value)}
                    disabled={isRegenerating}
                    aria-label="Summary language"
                    className="w-full bg-transparent text-xs font-medium text-foreground focus:outline-none cursor-pointer pr-1"
                  >
                    {SUMMARY_LANGUAGES.map((l) => (
                      <option
                        key={l.value}
                        value={l.value}
                        className="bg-card text-foreground"
                      >
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
                {isRegenerating && (
                  <ThemeButton
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    isLoading
                    loadingText="Translating..."
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Translating
                  </ThemeButton>
                )}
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
                  <span>Original transcript</span>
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

      <DeleteConfirmationDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={async () => {
          await onDelete(recording.id)
          setShowDeleteConfirm(false)
        }}
        isLoading={isDeleting}
        itemName={`Recording ${total - index} (${meetingTitle})`}
        itemType="meeting recording"
      />
    </div>
  )
}

interface MeetingRecordingsPanelProps {
  meetingTitle: string
  recordings: MeetingRecording[]
  participants: MeetingParticipant[]
  canAccess: boolean
  isLive: boolean
  onRegenerate: (params: {
    recordingId: string
    outputLanguage?: string
  }) => Promise<unknown>
  isRegenerating: boolean
  onDelete: (recordingId: string) => Promise<unknown>
  isDeleting: boolean
}

export const MeetingRecordingsPanel: FC<MeetingRecordingsPanelProps> = ({
  meetingTitle,
  recordings,
  participants,
  canAccess,
  isLive,
  onRegenerate,
  isRegenerating,
  onDelete,
  isDeleting,
}) => {
  if (!canAccess) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
        <div className="h-11 w-11 rounded-xl bg-muted text-muted-foreground flex items-center justify-center mx-auto">
          <Lock className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-bold text-foreground">Recording is private</h3>
        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
          Only people who attended this meeting can watch the recording and read the AI
          summary.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-foreground">
          Meeting Recordings &amp; AI Summary
        </h2>
        <p className="text-xs text-muted-foreground">
          Recorded live from the meeting. Summarized in English by default — switch to any
          language anytime.
        </p>
      </div>

      {recordings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-8 text-center space-y-2">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <FileAudio className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-bold text-foreground">No recording yet</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {isLive
              ? 'Live meeting audio is being recorded and will appear here automatically once saved.'
              : 'No recording was saved for this meeting.'}
          </p>
        </div>
      ) : (
        recordings.map((rec, i) => (
          <RecordingCard
            key={rec.id}
            meetingTitle={meetingTitle}
            recording={rec}
            participants={participants}
            index={i}
            total={recordings.length}
            onRegenerate={onRegenerate}
            isRegenerating={isRegenerating}
            onDelete={onDelete}
            isDeleting={isDeleting}
          />
        ))
      )}
    </div>
  )
}
