import { useState, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Video,
  Calendar,
  Users,
  Mic,
  MicOff,
  VideoOff,
} from 'lucide-react'
import {
  ThemeButton,
  ThemeAvatarGroup,
  LeaveConfirmationDialog,
  Spinner,
} from '@packages/library'
import { useMeetings } from '../hooks/useMeetings'
import { useWorkspaceMembers, useWorkspaces } from '../../workspace/hooks/useWorkspace'
import { PaginationControls } from '../../../components/common/PaginationControls'
import { appRoutes } from '../../../utils/routes'
import type { MeetingSession } from '../types'

export const MeetingsPage: FC = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const { workspaces } = useWorkspaces({ page: 1, limit: 10 })
  const workspace = workspaces[0]
  const { meetings, pagination, isLoading, isFetching, startLiveMeeting, isStarting, endMeeting } =
    useMeetings(workspace?.id, { page, limit: 12 })

  const [activeMeeting, setActiveMeeting] = useState<MeetingSession | null>(null)
  const { members: workspaceMembers } = useWorkspaceMembers(
    workspace?.id,
    { page: 1, limit: 10 },
    Boolean(activeMeeting)
  )
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false)
  const [micActive, setMicActive] = useState(true)
  const [camActive, setCamActive] = useState(true)

  const handleStartRoom = async () => {
    const started = await startLiveMeeting('Live Workspace Huddle')
    setActiveMeeting(started)
  }

  const handleLeaveConfirm = async () => {
    if (activeMeeting) {
      await endMeeting(activeMeeting.id)
    }
    setShowLeaveConfirm(false)
    setActiveMeeting(null)
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Video className="h-3.5 w-3.5" />
            <span>Real-time Collaboration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Meetings & Huddles
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live audio, video, and AI-assisted document review for{' '}
            <span className="text-foreground font-medium">
              {workspace?.name || 'your workspace'}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Video className="h-4 w-4" />}
            isLoading={isStarting}
            loadingText="Starting..."
            disabled={!workspace}
            onClick={() => void handleStartRoom()}
          >
            New Meeting
          </ThemeButton>
        </div>
      </div>

      {/* Active Meeting Room */}
      {activeMeeting && (
        <div className="p-6 rounded-2xl border border-primary/40 bg-card space-y-4 shadow-xl animate-in zoom-in-95">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse" />
              <h3 className="text-sm font-bold text-foreground">
                {activeMeeting.title}
              </h3>
              <span className="text-[10px] text-primary bg-primary/10 px-2 py-0.5 rounded font-mono font-semibold">
                {activeMeeting.roomUri}
              </span>
            </div>

            <button
              onClick={() => setShowLeaveConfirm(true)}
              className="text-xs text-destructive hover:bg-destructive/10 px-2.5 py-1 rounded-lg transition-colors font-medium"
            >
              End & Leave Room
            </button>
          </div>

          <div className="aspect-video max-h-72 w-full rounded-xl bg-muted/60 border border-border/50 flex flex-col items-center justify-center relative overflow-hidden">
            {workspaceMembers.length > 0 && (
              <div className="absolute top-4 right-4 flex items-center gap-2 bg-background/90 px-2.5 py-1 rounded-full border border-border shadow-sm">
                <span className="text-[11px] text-muted-foreground font-semibold">
                  Workspace:
                </span>
                <ThemeAvatarGroup
                  items={workspaceMembers.map((m) => ({
                    id: m.userId,
                    src: m.avatar,
                    name: m.name,
                    role: m.workspaceRole,
                  }))}
                  max={3}
                  size="xs"
                />
              </div>
            )}

            <div className="text-center p-6">
              <div className="h-14 w-14 rounded-full bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto mb-3">
                <Users className="h-7 w-7" />
              </div>
              <p className="text-sm font-bold text-foreground">
                You are in the meeting room
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Session persisted in Lakebase Postgres.
              </p>
            </div>

            <div className="absolute bottom-4 inset-x-0 flex items-center justify-center gap-2">
              <button
                onClick={() => setMicActive(!micActive)}
                className={`p-2 rounded-full border transition-colors ${
                  micActive
                    ? 'bg-card text-foreground border-border'
                    : 'bg-destructive text-destructive-foreground border-destructive'
                }`}
                title={micActive ? 'Mute' : 'Unmute'}
              >
                {micActive ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              </button>
              <button
                onClick={() => setCamActive(!camActive)}
                className={`p-2 rounded-full border transition-colors ${
                  camActive
                    ? 'bg-card text-foreground border-border'
                    : 'bg-destructive text-destructive-foreground border-destructive'
                }`}
                title={camActive ? 'Turn off Camera' : 'Turn on Camera'}
              >
                {camActive ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Meetings List */}
      <div className="space-y-4">
        <h2 className="text-base font-bold text-foreground">Workspace Sessions</h2>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="md" />
          </div>
        ) : meetings.length === 0 ? (
          <div className="rounded-xl border border-border bg-card overflow-hidden p-12 text-center">
            <div className="h-12 w-12 rounded-xl bg-muted/60 text-muted-foreground flex items-center justify-center mx-auto mb-3">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-foreground">
              No meeting sessions yet
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Start an instant huddle with your workspace team members.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <ThemeButton
                variant="primary"
                size="sm"
                leftIcon={<Video className="h-3.5 w-3.5" />}
                isLoading={isStarting}
                disabled={!workspace}
                onClick={() => void handleStartRoom()}
              >
                Start Instant Huddle
              </ThemeButton>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {meetings.map((m) => (
              <div
                key={m.id}
                onClick={() => navigate(appRoutes.meeting(m))}
                className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-muted/30 transition-all cursor-pointer flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-foreground truncate">
                      {m.title}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        m.isLive
                          ? 'bg-primary/15 text-primary'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {m.isLive ? 'Live' : 'Ended'}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 font-mono truncate">
                    {m.roomUri}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {m.isLive && (
                    <ThemeButton
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveMeeting(m)
                      }}
                    >
                      Join
                    </ThemeButton>
                  )}
                  <ThemeButton
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate(appRoutes.meeting(m))
                    }}
                  >
                    Details
                  </ThemeButton>
                </div>
              </div>
            ))}
          </div>
        )}

        <PaginationControls
          pagination={pagination}
          onPageChange={setPage}
          itemLabel="sessions"
          isFetching={isFetching}
        />
      </div>

      {/* Leave Room Confirmation Dialog */}
      <LeaveConfirmationDialog
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        onConfirm={() => void handleLeaveConfirm()}
        itemName={`Live Huddle (${workspace?.name || 'Workspace'})`}
        itemType="huddle room"
        confirmText="End & Leave"
        cancelText="Stay in Room"
      />
    </div>
  )
}
