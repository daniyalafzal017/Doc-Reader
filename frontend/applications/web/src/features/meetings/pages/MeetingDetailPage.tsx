import { useState, type FC, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Layers,
  UserPlus,
  Users,
  Video,
} from 'lucide-react'
import {
  Spinner,
  ThemeAvatar,
  ThemeButton,
  ThemeInput,
} from '@packages/library'
import { useAuthStore } from '../../../store/useAuthStore'
import { useWorkspace } from '../../workspace/hooks/useWorkspace'
import { useMeetingDetail } from '../hooks/useMeetings'
import { appRoutes } from '../../../utils/routes'
import { NotFoundPage } from '../../not-found/pages/NotFoundPage'
import { LiveKitMeetingRoom } from '../components/LiveKitMeetingRoom'
import { MeetingSummaryPanel } from '../components/MeetingSummaryPanel'

export const MeetingDetailPage: FC = () => {
  const { meetingId } = useParams<{ meetingId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const {
    meeting,
    isLoading,
    isError,
    error,
    participants,
    onlineCount,
    inviteParticipants,
    isInviting,
    addParticipantToWorkspace,
    isAddingToWorkspace,
    leaveMeeting,
    muteParticipant,
    removeParticipant,
    uploadAudioSummary,
    isSummarizingAudio,
    regenerateSummary,
    isRegeneratingSummary,
  } = useMeetingDetail(meetingId)
  const { workspace } = useWorkspace(meeting?.workspaceId)

  const [inLiveRoom, setInLiveRoom] = useState(
    () => searchParams.get('join') === '1'
  )
  const [copiedUri, setCopiedUri] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteAddToWorkspace, setInviteAddToWorkspace] = useState(false)
  const [inviteNotice, setInviteNotice] = useState<string | null>(null)

  const isHostOrAdmin = Boolean(
    user &&
      meeting &&
      (meeting.host.id === user.id ||
        user.role === 'admin' ||
        user.role === 'superadmin')
  )

  const handleCopyUri = async () => {
    if (!meeting?.roomUri) return
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiedUri(true)
      setTimeout(() => setCopiedUri(false), 2000)
    } catch {
      // ignore clipboard access error
    }
  }

  const handleQuickInvite = async (e: FormEvent) => {
    e.preventDefault()
    const email = inviteEmail.trim()
    if (!email) return
    setInviteNotice(null)
    try {
      await inviteParticipants({
        emails: [email],
        addToWorkspace: inviteAddToWorkspace,
      })
      setInviteEmail('')
      setInviteNotice(
        inviteAddToWorkspace
          ? `Invited ${email} and added to workspace.`
          : `Invitation notification sent to ${email} (guest access).`
      )
    } catch (err) {
      setInviteNotice(
        err instanceof Error ? err.message : 'Unable to send invite.'
      )
    }
  }

  const handleLeaveLiveRoom = async () => {
    await leaveMeeting().catch(() => {})
    setInLiveRoom(false)
    setSearchParams({})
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
      <NotFoundPage
        resource="meeting"
        description={
          error instanceof Error
            ? error.message
            : 'The requested meeting session does not exist.'
        }
        backTo="/meetings"
        backLabel="Back to Meetings"
      />
    )
  }

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-300 max-w-6xl">
      {/* Full-Screen LiveKit Room when joined */}
      {meeting.isLive && inLiveRoom && (
        <LiveKitMeetingRoom
          meeting={meeting}
          participants={participants}
          isHostOrAdmin={isHostOrAdmin}
          onInvite={inviteParticipants}
          isInviting={isInviting}
          onAddParticipantToWorkspace={addParticipantToWorkspace}
          isAddingToWorkspace={isAddingToWorkspace}
          onMuteParticipant={muteParticipant}
          onRemoveParticipant={removeParticipant}
          onUploadRecordedAudio={uploadAudioSummary}
          isSummarizingAudio={isSummarizingAudio}
          onLeaveRoom={handleLeaveLiveRoom}
        />
      )}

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
                  <Check className="h-3 w-3" /> Copied Invite Link
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" /> Copy Invite Link
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {meeting.isLive && !inLiveRoom && (
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Video className="h-4 w-4" />}
              onClick={() => {
                setInLiveRoom(true)
                setSearchParams({ join: '1' })
              }}
            >
              Join Full-Screen Room
            </ThemeButton>
          )}
        </div>
      </div>

      {/* Room Preview + Metadata + AI Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 text-center space-y-4 shadow-xs">
            <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto border border-primary/20">
              <Video className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm sm:text-base font-bold text-foreground">
                {meeting.isLive
                  ? 'LiveKit Meeting Room Ready'
                  : 'This meeting session has ended'}
              </h2>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                {meeting.isLive
                  ? 'Join full-screen for live audio, video, screen sharing, chat, and AI recording. Rooms automatically end 1 minute after 1 or fewer users remain.'
                  : 'Session metadata, recordings saved to your Only Me folder, and AI summaries are preserved below.'}
              </p>
            </div>
            {meeting.isLive && (
              <div>
                <ThemeButton
                  variant="primary"
                  size="sm"
                  leftIcon={<Video className="h-4 w-4" />}
                  onClick={() => {
                    setInLiveRoom(true)
                    setSearchParams({ join: '1' })
                  }}
                >
                  Join Full-Screen Room
                </ThemeButton>
              </div>
            )}
          </div>

          {/* Multilingual AI Meeting Summary & Transcript */}
          <MeetingSummaryPanel
            meeting={meeting}
            onUploadAudio={uploadAudioSummary}
            isUploadingAudio={isSummarizingAudio}
            onRegenerateSummary={regenerateSummary}
            isRegenerating={isRegeneratingSummary}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          {/* Host Card */}
          <div
            onClick={() =>
              navigate(appRoutes.user(meeting.host.ref || meeting.host.id))
            }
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

          {/* Invite Participant Card (works for workspace & outside users) */}
          {meeting.isLive && (
            <div className="p-5 rounded-2xl border border-border bg-card space-y-3">
              <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
                <UserPlus className="h-4 w-4 text-primary" />
                Add &amp; Notify Participant
              </h3>
              <form onSubmit={handleQuickInvite} className="space-y-2.5">
                <ThemeInput
                  type="email"
                  placeholder="user@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="text-xs"
                />
                <label className="flex items-center gap-2 text-[11px] text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={inviteAddToWorkspace}
                    onChange={(e) => setInviteAddToWorkspace(e.target.checked)}
                    className="rounded border-border accent-primary"
                  />
                  <span>Also add user to this workspace</span>
                </label>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  className="w-full text-xs"
                  isLoading={isInviting}
                  disabled={!inviteEmail.trim()}
                >
                  Send Meeting Notification
                </ThemeButton>
                {inviteNotice && (
                  <p className="text-[11px] text-primary">{inviteNotice}</p>
                )}
              </form>
            </div>
          )}

          {/* Participants Roster with + Workspace option for outside guests */}
          {participants.length > 0 && (
            <div className="p-5 rounded-2xl border border-border bg-card space-y-3">
              <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
                <Users className="h-4 w-4 text-primary" />
                Participants ({participants.length})
              </h3>
              <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                {participants.map((p) => (
                  <div
                    key={p.userId}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ThemeAvatar src={p.avatar} name={p.name} size="xs" />
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground truncate flex items-center gap-1.5">
                          <span className="truncate">{p.name}</span>
                          {!p.isWorkspaceMember && (
                            <span className="text-[9px] px-1.5 rounded bg-muted text-muted-foreground border border-border">
                              Guest
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {p.isOnline ? 'Online' : 'Invited'}
                        </div>
                      </div>
                    </div>
                    {!p.isWorkspaceMember &&
                      meeting.currentUserIsWorkspaceMember !== false && (
                        <ThemeButton
                          variant="outline"
                          size="sm"
                          className="h-6 px-2 text-[10px] shrink-0"
                          disabled={isAddingToWorkspace}
                          onClick={() => void addParticipantToWorkspace(p.userId)}
                        >
                          + Workspace
                        </ThemeButton>
                      )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Session Details Card */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-3 text-xs">
            <h3 className="text-xs sm:text-sm font-bold text-foreground">
              Session Details
            </h3>

            <div className="space-y-2.5">
              {meeting.currentUserIsWorkspaceMember !== false && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5" /> Workspace
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        appRoutes.workspaceOverview(
                          meeting.workspaceRef || meeting.workspaceId
                        )
                      )
                    }
                    className="font-semibold text-primary hover:underline truncate max-w-[180px]"
                  >
                    {workspace?.name || meeting.workspaceId}
                  </button>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Participants
                </span>
                <span className="font-semibold text-foreground">
                  {onlineCount > 0
                    ? `${onlineCount} online / ${participants.length} total`
                    : `${Math.max(participants.length, meeting.participantsCount)}`}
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
    </div>
  )
}
