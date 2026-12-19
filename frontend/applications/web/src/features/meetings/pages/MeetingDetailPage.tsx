import { useState, type FC } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Layers,
  Mic,
  MicOff,
  Users,
  Video,
  VideoOff,
} from 'lucide-react'
import {
  LeaveConfirmationDialog,
  Spinner,
  ThemeAvatar,
  ThemeButton,
} from '@packages/library'
import { useWorkspace } from '../../workspace/hooks/useWorkspace'
import { useMeetingDetail } from '../hooks/useMeetings'
import { appRoutes } from '../../../utils/routes'

export const MeetingDetailPage: FC = () => {
  const { meetingId } = useParams<{ meetingId: string }>()
  const navigate = useNavigate()

  const { meeting, isLoading, isError, error, endMeeting, isEnding } =
    useMeetingDetail(meetingId)
  const { workspace } = useWorkspace(meeting?.workspaceId)

  const [micActive, setMicActive] = useState(true)
  const [camActive, setCamActive] = useState(true)
  const [copiedUri, setCopiedUri] = useState(false)
  const [showEndConfirm, setShowEndConfirm] = useState(false)

  const handleCopyUri = async () => {
    if (!meeting?.roomUri) return
    try {
      await navigator.clipboard.writeText(meeting.roomUri)
      setCopiedUri(true)
      setTimeout(() => setCopiedUri(false), 2000)
    } catch {
      // ignore clipboard access error
    }
  }

  const handleConfirmEnd = async () => {
    await endMeeting()
    setShowEndConfirm(false)
  }

  if (isLoading && !meeting) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !meeting) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card space-y-4">
        <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
        <h2 className="text-base font-bold text-foreground">Meeting not found</h2>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          {error instanceof Error
            ? error.message
            : 'The requested meeting session does not exist.'}
        </p>
        <ThemeButton
          variant="outline"
          size="sm"
          leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
          onClick={() => navigate('/meetings')}
        >
          Back to Meetings
        </ThemeButton>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-300 max-w-5xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/50">
        <div className="space-y-2 min-w-0">
          <ThemeButton
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={() => navigate('/meetings')}
            className="px-2 h-7 text-xs text-muted-foreground hover:text-foreground"
          >
            Back to Meetings
          </ThemeButton>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
              {meeting.title}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 ${
                meeting.isLive
                  ? 'bg-primary/15 text-primary border border-primary/25'
                  : 'bg-muted text-muted-foreground border border-border'
              }`}
            >
              {meeting.isLive && (
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              )}
              {meeting.isLive ? 'Live Session' : 'Ended'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="font-mono bg-muted px-2 py-0.5 rounded border border-border/60">
              {meeting.roomUri}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyUri()}
              className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
            >
              {copiedUri ? (
                <>
                  <Check className="h-3 w-3" /> Copied URI
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy URI
                </>
              )}
            </button>
          </div>
        </div>

        {meeting.isLive && (
          <ThemeButton
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => setShowEndConfirm(true)}
          >
            End Meeting Session
          </ThemeButton>
        )}
      </div>

      {/* Room Stage + Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 rounded-2xl border border-border bg-card p-5 space-y-4 shadow-xs">
          <div className="aspect-video w-full rounded-xl bg-muted/60 border border-border/60 flex flex-col items-center justify-center relative overflow-hidden p-6 text-center">
            <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3 border border-primary/20">
              <Video className="h-7 w-7" />
            </div>
            <h2 className="text-sm sm:text-base font-bold text-foreground">
              {meeting.isLive
                ? 'Huddle Room Ready'
                : 'This meeting session has ended'}
            </h2>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
              {meeting.isLive
                ? 'Audio and video controls are ready for real-time workspace collaboration.'
                : 'Session metadata and host records are preserved in Lakebase Postgres.'}
            </p>

            {meeting.isLive && (
              <div className="flex items-center justify-center gap-2.5 mt-5">
                <button
                  type="button"
                  onClick={() => setMicActive(!micActive)}
                  className={`p-2.5 rounded-full border transition-colors ${
                    micActive
                      ? 'bg-card text-foreground border-border'
                      : 'bg-destructive text-destructive-foreground border-destructive'
                  }`}
                  title={micActive ? 'Mute' : 'Unmute'}
                >
                  {micActive ? (
                    <Mic className="h-4 w-4" />
                  ) : (
                    <MicOff className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setCamActive(!camActive)}
                  className={`p-2.5 rounded-full border transition-colors ${
                    camActive
                      ? 'bg-card text-foreground border-border'
                      : 'bg-destructive text-destructive-foreground border-destructive'
                  }`}
                  title={camActive ? 'Turn off Camera' : 'Turn on Camera'}
                >
                  {camActive ? (
                    <Video className="h-4 w-4" />
                  ) : (
                    <VideoOff className="h-4 w-4" />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div
            onClick={() => navigate(appRoutes.user(meeting.host.ref || meeting.host.id))}
            className="p-5 rounded-2xl border border-border bg-card space-y-3 cursor-pointer hover:border-primary/40 transition-colors"
          >
            <h3 className="text-xs sm:text-sm font-bold text-foreground">Host</h3>
            <div className="flex items-center gap-3">
              <ThemeAvatar
                src={meeting.host.avatar}
                name={meeting.host.name}
                size="lg"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-foreground truncate hover:text-primary">
                  {meeting.host.name}
                </div>
                <div className="text-[11px] text-primary">View user profile</div>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-border bg-card space-y-3 text-xs">
            <h3 className="text-xs sm:text-sm font-bold text-foreground">
              Session Details
            </h3>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5" /> Workspace
                </span>
                <button
                  type="button"
                  onClick={() =>
                    navigate(appRoutes.workspaceOverview(meeting.workspaceRef || meeting.workspaceId))
                  }
                  className="font-semibold text-primary hover:underline truncate max-w-[180px]"
                >
                  {workspace?.name || meeting.workspaceId}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Participants
                </span>
                <span className="font-semibold text-foreground">
                  {meeting.participantsCount}
                </span>
              </div>
              {meeting.createdAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" /> Started
                  </span>
                  <span className="text-foreground">
                    {new Date(meeting.createdAt).toLocaleString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <LeaveConfirmationDialog
        isOpen={showEndConfirm}
        onClose={() => setShowEndConfirm(false)}
        onConfirm={() => void handleConfirmEnd()}
        isLoading={isEnding}
        itemName={meeting.title}
        itemType="meeting"
        confirmText="End Session"
      />
    </div>
  )
}
