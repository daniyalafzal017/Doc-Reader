import { useState, type FC, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Calendar,
  ExternalLink,
  Globe,
  Plus,
  Sparkles,
  UserPlus,
  Users,
  Video,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Spinner,
  ThemeAvatar,
  ThemeButton,
  ThemeInput,
  cn,
} from '@packages/library'
import { useMeetings } from '../hooks/useMeetings'
import { useWorkspaceMembers, useWorkspaces } from '../../workspace/hooks/useWorkspace'
import { PaginationControls } from '../../../components/common/PaginationControls'
import { appRoutes } from '../../../utils/routes'

export const MeetingsPage: FC = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const { workspaces } = useWorkspaces({ page: 1, limit: 25 })
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('')

  const workspace =
    workspaces.find((w) => w.id === selectedWorkspaceId) || workspaces[0]

  const {
    meetings,
    pagination,
    isLoading,
    isFetching,
    startLiveMeeting,
    isStarting,
  } = useMeetings(workspace?.id, { page, limit: 12 })

  const [showCreateDialog, setShowCreateDialog] = useState(false)
  const [meetingTitle, setMeetingTitle] = useState('')
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([])
  const [inviteEmailsRaw, setInviteEmailsRaw] = useState('')
  const [addInviteesToWorkspace, setAddInviteesToWorkspace] = useState(false)

  const { members: workspaceMembers } = useWorkspaceMembers(
    workspace?.id,
    { page: 1, limit: 30 },
    showCreateDialog && Boolean(workspace?.id)
  )

  const toggleInviteMember = (userId: string) => {
    setSelectedMemberIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    )
  }

  const handleCreateMeeting = async (e: FormEvent) => {
    e.preventDefault()
    if (!workspace) return
    const emails = inviteEmailsRaw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.includes('@'))

    const started = await startLiveMeeting({
      title: meetingTitle.trim() || 'Live Workspace Huddle',
      invitedUserIds: selectedMemberIds,
      invitedEmails: emails,
      addToWorkspace: addInviteesToWorkspace,
    })

    setShowCreateDialog(false)
    setMeetingTitle('')
    setSelectedMemberIds([])
    setInviteEmailsRaw('')
    setAddInviteesToWorkspace(false)
    navigate(`${appRoutes.meeting(started)}?join=1`)
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Video className="h-3.5 w-3.5 text-primary" />
            <span>LiveKit Real-Time Collaboration</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Meetings &amp; Huddles
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live audio, video, screen sharing, instant invites, and multilingual AI summaries for{' '}
            <span className="text-foreground font-medium">
              {workspace?.name || 'your workspace'}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {workspaces.length > 1 && (
            <select
              value={workspace?.id || ''}
              onChange={(e) => {
                setSelectedWorkspaceId(e.target.value)
                setPage(1)
              }}
              aria-label="Select workspace"
              className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          )}

          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            disabled={!workspace}
            onClick={() => setShowCreateDialog(true)}
          >
            New Meeting
          </ThemeButton>
        </div>
      </div>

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
              Start an instant LiveKit huddle, invite teammates with real-time notifications, and capture multilingual AI summaries.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <ThemeButton
                variant="primary"
                size="sm"
                leftIcon={<Video className="h-3.5 w-3.5" />}
                disabled={!workspace}
                onClick={() => setShowCreateDialog(true)}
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
                className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-muted/30 transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-foreground truncate">
                        {m.title}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-full font-semibold inline-flex items-center gap-1',
                          m.isLive
                            ? 'bg-primary/15 text-primary'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {m.isLive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                        )}
                        {m.isLive ? 'Live' : 'Ended'}
                      </span>
                      {m.summaryStatus === 'ready' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-accent/15 text-accent inline-flex items-center gap-1">
                          <Sparkles className="h-2.5 w-2.5" />
                          AI Summary
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" /> {m.participantsCount}
                      </span>
                      {m.detectedLanguage && (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-3 w-3" /> {m.detectedLanguage}
                        </span>
                      )}
                      <span className="font-mono truncate max-w-[160px]">
                        {m.roomUri}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {m.isLive && (
                      <ThemeButton
                        variant="primary"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(`${appRoutes.meeting(m)}?join=1`)
                        }}
                      >
                        Join Live
                      </ThemeButton>
                    )}
                    {m.savedRecording && (
                      <ThemeButton
                        variant="outline"
                        size="sm"
                        rightIcon={<ExternalLink className="h-3 w-3" />}
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(
                            appRoutes.content(
                              m.savedRecording!.workspaceRef,
                              m.savedRecording!.folderRef,
                              m.savedRecording!.documentRef
                            )
                          )
                        }}
                      >
                        Only Me
                      </ThemeButton>
                    )}
                    <ThemeButton
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        navigate(appRoutes.meeting(m))
                      }}
                    >
                      {m.summaryStatus === 'ready' ? 'Summary' : 'Details'}
                    </ThemeButton>
                  </div>
                </div>

                {/* Meeting Summary Preview right in the listing */}
                {m.summaryData?.executiveSummary && (
                  <p className="text-xs text-muted-foreground line-clamp-2 border-t border-border/50 pt-2.5 leading-relaxed">
                    {m.summaryData.executiveSummary}
                  </p>
                )}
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

      {/* Create & Invite Meeting Dialog */}
      <Dialog.Root open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Start LiveKit Meeting</DialogTitle>
              <DialogDescription>
                Create a live audio/video room in {workspace?.name || 'workspace'} and notify invited teammates immediately.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateMeeting} className="space-y-4">
              <ThemeInput
                label="Meeting Title"
                placeholder="e.g. Sprint Planning, Architecture Review"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                required
              />

              {workspaceMembers.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5 text-primary" />
                    Invite Workspace Members (optional)
                  </label>
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-border bg-muted/20 p-2 space-y-1 custom-scrollbar">
                    {workspaceMembers.map((m) => {
                      const selected = selectedMemberIds.includes(m.userId)
                      return (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() => toggleInviteMember(m.userId)}
                          className={cn(
                            'w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
                            selected
                              ? 'bg-primary/15 text-foreground border border-primary/40'
                              : 'hover:bg-muted/60 text-foreground/90 border border-transparent'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ThemeAvatar src={m.avatar} name={m.name} size="xs" />
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{m.name}</div>
                              <div className="text-[10px] text-muted-foreground truncate">
                                {m.email}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-semibold text-primary shrink-0">
                            {selected ? 'Selected' : 'Invite'}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <ThemeInput
                label="Additional Emails (comma-separated, works for outside users too)"
                placeholder="alice@company.com, bob@company.com"
                value={inviteEmailsRaw}
                onChange={(e) => setInviteEmailsRaw(e.target.value)}
              />

              {inviteEmailsRaw.trim() && (
                <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={addInviteesToWorkspace}
                    onChange={(e) => setAddInviteesToWorkspace(e.target.checked)}
                    className="rounded border-border accent-primary"
                  />
                  <span>Also add invited outside users to this workspace</span>
                </label>
              )}

              <DialogFooter>
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateDialog(false)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  leftIcon={<Video className="h-3.5 w-3.5" />}
                  isLoading={isStarting}
                  loadingText="Starting Room..."
                >
                  Start &amp; Join Room
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
