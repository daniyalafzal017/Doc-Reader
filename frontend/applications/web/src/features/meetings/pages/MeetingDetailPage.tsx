import { useState, type FC } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Layers,
  Users,
  Video,
} from 'lucide-react'
import { Spinner, ThemeAvatar, ThemeButton, cn } from '@packages/library'
import { useAuthStore } from '../../../store/useAuthStore'
import { useWorkspace } from '../../workspace/hooks/useWorkspace'
import { useMeetingDetail } from '../hooks/useMeetings'
import { appRoutes } from '../../../utils/routes'
import { NotFoundPage } from '../../not-found/pages/NotFoundPage'
import { InviteParticipantForm } from '../components/InviteParticipantForm'
import { LiveKitMeetingRoom } from '../components/LiveKitMeetingRoom'
import { MeetingLobby } from '../components/MeetingLobby'
import { MeetingRecordingsPanel } from '../components/MeetingRecordingsPanel'

type Stage = 'detail' | 'lobby' | 'room'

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
    leaveMeeting,
    muteParticipant,
    removeParticipant,
    uploadRecording,
    isUploadingRecording,
    regenerateSummary,
    isRegeneratingSummary,
  } = useMeetingDetail(meetingId)
  const { workspace } = useWorkspace(meeting?.workspaceId)

  const [stage, setStage] = useState<Stage>(() =>
    searchParams.get('join') === '1' ? 'lobby' : 'detail'
  )
  const [devices, setDevices] = useState({ mic: true, cam: false })
  const [copied, setCopied] = useState(false)

  const isHostOrAdmin = Boolean(
    user &&
      meeting &&
      (meeting.host.id === user.id ||
        user.role === 'admin' ||
        user.role === 'superadmin')
  )

  const goToLobby = () => {
    setStage('lobby')
    setSearchParams({ join: '1' })
  }

  const backToDetail = () => {
    setStage('detail')
    setSearchParams({})
  }

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${window.location.pathname}?join=1`
      )
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard access error
    }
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

  const onlineParticipants = participants.filter((p) => p.isOnline)

  // Meeting ended while the user was in the lobby/room
  if (!meeting.isLive && stage !== 'detail') {
    queueMicrotask(backToDetail)
  }

  if (meeting.isLive && stage === 'lobby') {
    return (
      <MeetingLobby
        meeting={meeting}
        userName={user?.name || 'You'}
        userAvatar={user?.avatar}
        onlineParticipants={onlineParticipants}
        onBack={backToDetail}
        onJoin={(opts) => {
          setDevices(opts)
          setStage('room')
        }}
      />
    )
  }

  if (meeting.isLive && stage === 'room' && user) {
    return (
      <LiveKitMeetingRoom
        meeting={meeting}
        roster={participants}
        currentUserId={user.id}
        isHostOrAdmin={isHostOrAdmin}
        initialMic={devices.mic}
        initialCam={devices.cam}
        onInvite={inviteParticipants}
        isInviting={isInviting}
        onMuteParticipant={muteParticipant}
        onRemoveParticipant={removeParticipant}
        onUploadRecording={uploadRecording}
        onLeave={async () => {
          await leaveMeeting().catch(() => {})
          backToDetail()
        }}
      />
    )
  }

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-300 max-w-6xl">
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
              className={cn(
                'px-2.5 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border',
                meeting.isLive
                  ? 'bg-primary/15 text-primary border-primary/25'
                  : 'bg-muted text-muted-foreground border-border'
              )}
            >
              {meeting.isLive && (
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              )}
              {meeting.isLive ? 'Live now' : 'Ended'}
            </span>
          </div>

          <p className="text-xs text-muted-foreground">
            {meeting.createdAt && new Date(meeting.createdAt).toLocaleString()}
            {meeting.endedAt
              ? ` – ${new Date(meeting.endedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={
              copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />
            }
            onClick={() => void handleCopyLink()}
          >
            {copied ? 'Link copied' : 'Copy meeting link'}
          </ThemeButton>
          {meeting.isLive && (
            <ThemeButton
              variant="primary"
              size="sm"
              leftIcon={<Video className="h-4 w-4" />}
              onClick={goToLobby}
            >
              Join meeting
            </ThemeButton>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8">
          <MeetingRecordingsPanel
            recordings={meeting.recordings || []}
            canAccess={Boolean(meeting.canAccessRecordings)}
            isLive={meeting.isLive}
            onUpload={uploadRecording}
            isUploading={isUploadingRecording}
            onRegenerate={regenerateSummary}
            isRegenerating={isRegeneratingSummary}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          {/* Host */}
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
                <div className="text-xs font-bold text-foreground truncate">
                  {meeting.host.name}
                </div>
                <div className="text-[11px] text-primary">View profile</div>
              </div>
            </div>
          </div>

          {/* Invite */}
          {meeting.isLive && (
            <div className="p-5 rounded-2xl border border-border bg-card space-y-3">
              <h3 className="text-xs sm:text-sm font-bold text-foreground">
                Invite people
              </h3>
              <InviteParticipantForm
                onInvite={inviteParticipants}
                isInviting={isInviting}
              />
              <p className="text-[11px] text-muted-foreground">
                People must be members of this workspace to join.
              </p>
            </div>
          )}

          {/* Participants */}
          {participants.length > 0 && (
            <div className="p-5 rounded-2xl border border-border bg-card space-y-3">
              <h3 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-1.5">
                <Users className="h-4 w-4 text-primary" />
                Participants ({participants.length})
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                {participants.map((p) => (
                  <div key={p.userId} className="flex items-center gap-2.5 text-xs">
                    <ThemeAvatar src={p.avatar} name={p.name} size="xs" />
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">
                        {p.name}
                        {p.role === 'host' && (
                          <span className="ml-1.5 text-[9px] font-bold text-primary">
                            HOST
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-muted-foreground">
                        {p.isOnline
                          ? 'In the call'
                          : p.joinedAt
                            ? 'Attended'
                            : 'Invited'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Details */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-3 text-xs">
            <h3 className="text-xs sm:text-sm font-bold text-foreground">Details</h3>
            <div className="space-y-2.5">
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
                  {workspace?.name || 'Open workspace'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> In the call
                </span>
                <span className="font-semibold text-foreground">{onlineCount}</span>
              </div>
              {meeting.createdAt && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" /> Started
                  </span>
                  <span className="text-foreground">
                    {new Date(meeting.createdAt).toLocaleDateString()}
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
