import { useState, type FC, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Calendar,
  FileAudio,
  Globe,
  Plus,
  ShieldAlert,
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
import { getNotInWorkspaceUsers, type NotInWorkspaceUser } from '../types'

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
  const [outsiders, setOutsiders] = useState<NotInWorkspaceUser[] | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)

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

  const resetDialog = () => {
    setShowCreateDialog(false)
    setMeetingTitle('')
    setSelectedMemberIds([])
    setInviteEmailsRaw('')
    setOutsiders(null)
    setCreateError(null)
  }

  const submitCreate = async (addToWorkspace: boolean) => {
    if (!workspace) return
    setCreateError(null)
    const emails = inviteEmailsRaw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.includes('@'))

    try {
      const started = await startLiveMeeting({
        title: meetingTitle.trim() || 'Live Workspace Huddle',
        invitedUserIds: selectedMemberIds,
        invitedEmails: emails,
        ...(addToWorkspace ? { addToWorkspace: true } : {}),
      })
      resetDialog()
      navigate(`${appRoutes.meeting(started)}?join=1`)
    } catch (err) {
      const missing = getNotInWorkspaceUsers(err)
      if (missing && missing.length > 0 && !addToWorkspace) {
        setOutsiders(missing)
      } else {
        setOutsiders(null)
        setCreateError(
          err instanceof Error ? err.message : 'Unable to start meeting.'
        )
      }
    }
  }

  const handleCreateMeeting = (e: FormEvent) => {
    e.preventDefault()
    void submitCreate(false)
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Video className="h-3.5 w-3.5 text-primary" />
            <span>Workspace Meetings</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Meetings &amp; Huddles
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Full-screen LiveKit rooms, automatic audio recording, and multilingual AI summaries for{' '}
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
          <div className="rounded-2xl border border-border bg-card overflow-hidden p-12 text-center">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-foreground">
              No meetings yet
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Start an instant video meeting with your workspace team. Audio recordings and AI summaries are saved privately for attendees.
            </p>
            <div className="mt-5 flex items-center justify-center">
              <ThemeButton
                variant="primary"
                size="sm"
                leftIcon={<Video className="h-3.5 w-3.5" />}
                disabled={!workspace}
                onClick={() => setShowCreateDialog(true)}
              >
                Start Instant Meeting
              </ThemeButton>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {meetings.map((m) => (
              <div
                key={m.id}
                onClick={() => navigate(appRoutes.meeting(m))}
                className="p-4 rounded-2xl border border-border bg-card hover:border-primary/40 hover:bg-muted/25 transition-all cursor-pointer flex flex-col justify-between gap-3"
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
                      {(m.recordingsCount || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 text-foreground/80">
                          <FileAudio className="h-3 w-3 text-primary" />
                          {m.recordingsCount}{' '}
                          {m.recordingsCount === 1 ? 'recording' : 'recordings'}
                        </span>
                      )}
                      {m.detectedLanguage && (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="h-3 w-3" /> {m.detectedLanguage}
                        </span>
                      )}
                      {m.createdAt && (
                        <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                      )}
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
                        Join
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
                      {m.summaryStatus === 'ready' ? 'Summary' : 'Open'}
                    </ThemeButton>
                  </div>
                </div>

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
          itemLabel="meetings"
          isFetching={isFetching}
        />
      </div>

      {/* Create Meeting Dialog */}
      <Dialog.Root
        open={showCreateDialog}
        onOpenChange={(open) => {
          if (!open) resetDialog()
          else setShowCreateDialog(true)
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New Meeting</DialogTitle>
              <DialogDescription>
                Start a live meeting in {workspace?.name || 'your workspace'}. Everyone invited must be a workspace member.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateMeeting} className="space-y-4">
              <ThemeInput
                label="Meeting Title"
                placeholder="e.g. Sprint Planning, Product Sync"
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
                label="Invite by Email (comma-separated, optional)"
                placeholder="alice@company.com, bob@company.com"
                value={inviteEmailsRaw}
                onChange={(e) => {
                  setInviteEmailsRaw(e.target.value)
                  setOutsiders(null)
                }}
              />

              {outsiders && (
                <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2.5">
                  <div className="flex items-start gap-2 text-xs text-foreground">
                    <ShieldAlert className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong>
                        {outsiders.map((u) => u.name || u.email).join(', ')}
                      </strong>{' '}
                      {outsiders.length === 1 ? 'is' : 'are'} not in this workspace yet.
                      External users must be added to the workspace first before joining.
                    </p>
                  </div>
                  <ThemeButton
                    type="button"
                    variant="primary"
                    size="sm"
                    className="w-full text-xs"
                    isLoading={isStarting}
                    loadingText="Adding & starting..."
                    onClick={() => void submitCreate(true)}
                  >
                    Add to Workspace &amp; Start Meeting
                  </ThemeButton>
                </div>
              )}

              {createError && (
                <p className="text-xs text-destructive">{createError}</p>
              )}

              <DialogFooter>
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetDialog}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  leftIcon={<Video className="h-3.5 w-3.5" />}
                  isLoading={isStarting}
                  loadingText="Starting..."
                >
                  Start &amp; Join
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
