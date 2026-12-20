import { useState, type FC, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Calendar,
  ChevronDown,
  Clock,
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
import { WorkspaceEmblem } from '../../workspace/components/WorkspaceEmblem'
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
  } = useMeetings(workspace?.id, { page, limit: 15 })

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

  const liveMeetings = meetings.filter((m) => m.isLive)
  const pastMeetings = meetings.filter((m) => !m.isLive)

  return (
    <div className="w-full space-y-6 animate-in fade-in-0 duration-300">
      {/* Header + Clear Workspace Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-border/50">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Video className="h-3.5 w-3.5" />
            <span>Workspace Meetings</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Meetings &amp; Huddles
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Live video rooms, automatic audio recording, and multilingual AI summaries.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {/* Clearly Labeled Workspace Switcher */}
          {workspace && (
            <div className="relative flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2 shadow-xs w-full sm:w-auto sm:min-w-[230px]">
              <WorkspaceEmblem
                name={workspace.name}
                avatar={workspace.avatar}
                iconName={workspace.iconName}
                size="sm"
                active
              />
              <div className="flex-1 min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground leading-none mb-0.5">
                  Workspace
                </div>
                {workspaces.length > 1 ? (
                  <div className="relative flex items-center">
                    <select
                      value={workspace.id}
                      onChange={(e) => {
                        setSelectedWorkspaceId(e.target.value)
                        setPage(1)
                      }}
                      aria-label="Switch workspace"
                      className="w-full appearance-none bg-transparent pr-5 text-xs sm:text-sm font-bold text-foreground focus:outline-none cursor-pointer truncate"
                    >
                      {workspaces.map((ws) => (
                        <option
                          key={ws.id}
                          value={ws.id}
                          className="bg-card text-foreground"
                        >
                          {ws.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                ) : (
                  <div className="text-xs sm:text-sm font-bold text-foreground truncate">
                    {workspace.name}
                  </div>
                )}
              </div>
            </div>
          )}

          <ThemeButton
            variant="primary"
            size="default"
            className="h-11 px-5 shrink-0"
            leftIcon={<Plus className="h-4 w-4" />}
            disabled={!workspace}
            onClick={() => setShowCreateDialog(true)}
          >
            New Meeting
          </ThemeButton>
        </div>
      </div>

      {/* Live Now Section (highlighted when active meetings exist) */}
      {liveMeetings.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
              Live Now ({liveMeetings.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {liveMeetings.map((m) => (
              <div
                key={m.id}
                onClick={() => navigate(appRoutes.meeting(m))}
                className="p-3.5 sm:p-4 rounded-2xl border border-primary/40 bg-gradient-to-r from-card via-card to-primary/10 hover:border-primary/70 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
                    <Video className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-foreground truncate">
                        {m.title}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-primary text-primary-foreground shrink-0">
                        LIVE
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <ThemeAvatar
                          src={m.host.avatar}
                          name={m.host.name}
                          size="xs"
                          className="h-4 w-4"
                        />
                        {m.host.name}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" /> {m.participantsCount} in call
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <ThemeButton
                    variant="primary"
                    size="sm"
                    className="w-full sm:w-auto"
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate(`${appRoutes.meeting(m)}?join=1`)
                    }}
                  >
                    Join Now
                  </ThemeButton>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Structured Meeting Log Table / List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-foreground">
            Meeting Log
          </h2>
          {pagination && (
            <span className="text-xs text-muted-foreground">
              {pagination.total} total session{pagination.total === 1 ? '' : 's'}
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-14 rounded-2xl border border-border bg-card">
            <Spinner size="md" />
          </div>
        ) : meetings.length === 0 ? (
          <div className="rounded-2xl border border-border bg-card overflow-hidden p-12 text-center">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-3">
              <Calendar className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-foreground">
              No meetings in {workspace?.name || 'this workspace'} yet
            </h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              Start an instant video meeting with your workspace team. Recordings and AI summaries will appear in this log automatically.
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
          <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-xs">
            {/* Desktop Table Header */}
            <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-3 border-b border-border bg-muted/40 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              <div className="col-span-5">Meeting &amp; AI Summary</div>
              <div className="col-span-2">Host</div>
              <div className="col-span-2">Status &amp; Media</div>
              <div className="col-span-2">Date &amp; Time</div>
              <div className="col-span-1 text-right">Action</div>
            </div>

            {/* Log Rows */}
            <div className="divide-y divide-border/60">
              {(pastMeetings.length > 0 ? meetings : liveMeetings).map((m) => (
                <div
                  key={m.id}
                  onClick={() => navigate(appRoutes.meeting(m))}
                  className="hover:bg-muted/30 transition-colors cursor-pointer"
                >
                  {/* Mobile Compact Card Row (< md) */}
                  <div className="md:hidden p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              'h-2 w-2 rounded-full shrink-0',
                              m.isLive ? 'bg-primary animate-pulse' : 'bg-muted-foreground/40'
                            )}
                          />
                          <span className="text-sm font-bold text-foreground truncate">
                            {m.title}
                          </span>
                        </div>
                        {m.summaryData?.executiveSummary && (
                          <p className="text-xs text-muted-foreground line-clamp-2 pl-4 leading-snug">
                            {m.summaryData.executiveSummary}
                          </p>
                        )}
                      </div>
                      <ThemeButton
                        variant={m.isLive ? 'primary' : 'outline'}
                        size="sm"
                        className="h-8 px-3 text-xs shrink-0"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(
                            m.isLive
                              ? `${appRoutes.meeting(m)}?join=1`
                              : appRoutes.meeting(m)
                          )
                        }}
                      >
                        {m.isLive
                          ? 'Join'
                          : m.summaryStatus === 'ready'
                            ? 'Summary'
                            : 'Open'}
                      </ThemeButton>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pl-4 pt-0.5 text-[11px] text-muted-foreground">
                      <div className="flex items-center gap-2 min-w-0">
                        <ThemeAvatar
                          src={m.host.avatar}
                          name={m.host.name}
                          size="xs"
                          className="h-4 w-4"
                        />
                        <span className="truncate max-w-[110px] font-medium text-foreground/85">
                          {m.host.name}
                        </span>
                        <span>•</span>
                        <span className="truncate">
                          {m.createdAt
                            ? new Date(m.createdAt).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                              })
                            : '—'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {(m.recordingsCount || 0) > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-primary/10 text-primary inline-flex items-center gap-0.5">
                            <FileAudio className="h-2.5 w-2.5" />
                            {m.recordingsCount}
                          </span>
                        )}
                        {m.summaryStatus === 'ready' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold bg-accent/15 text-accent inline-flex items-center gap-0.5">
                            <Sparkles className="h-2.5 w-2.5" />
                            AI
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Desktop Structured Table Row (md+) */}
                  <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-4 items-center">
                    <div className="col-span-5 min-w-0 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            'h-2 w-2 rounded-full shrink-0',
                            m.isLive ? 'bg-primary animate-pulse' : 'bg-muted-foreground/40'
                          )}
                        />
                        <span className="text-sm font-bold text-foreground truncate">
                          {m.title}
                        </span>
                      </div>
                      {m.summaryData?.executiveSummary ? (
                        <p className="text-xs text-muted-foreground line-clamp-1 pl-4">
                          {m.summaryData.executiveSummary}
                        </p>
                      ) : (
                        <p className="text-[11px] text-muted-foreground/70 pl-4">
                          {m.isLive
                            ? 'Session currently active'
                            : 'No AI summary recorded'}
                        </p>
                      )}
                    </div>

                    <div className="col-span-2 flex items-center gap-2 min-w-0">
                      <ThemeAvatar
                        src={m.host.avatar}
                        name={m.host.name}
                        size="xs"
                      />
                      <span className="text-xs font-medium text-foreground truncate">
                        {m.host.name}
                      </span>
                    </div>

                    <div className="col-span-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded-full font-semibold',
                          m.isLive
                            ? 'bg-primary/15 text-primary'
                            : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {m.isLive ? 'Live' : 'Ended'}
                      </span>
                      {(m.recordingsCount || 0) > 0 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-primary/10 text-primary inline-flex items-center gap-1">
                          <FileAudio className="h-2.5 w-2.5" />
                          {m.recordingsCount}
                        </span>
                      )}
                      {m.summaryStatus === 'ready' && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-accent/15 text-accent inline-flex items-center gap-1">
                          <Sparkles className="h-2.5 w-2.5" />
                          AI
                        </span>
                      )}
                      {m.detectedLanguage && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground inline-flex items-center gap-1">
                          <Globe className="h-2.5 w-2.5" />
                          {m.detectedLanguage}
                        </span>
                      )}
                    </div>

                    <div className="col-span-2 text-xs text-muted-foreground flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">
                        {m.createdAt
                          ? new Date(m.createdAt).toLocaleString([], {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </span>
                    </div>

                    <div className="col-span-1 flex items-center justify-end gap-2">
                      {m.isLive ? (
                        <ThemeButton
                          variant="primary"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`${appRoutes.meeting(m)}?join=1`)
                          }}
                        >
                          Join
                        </ThemeButton>
                      ) : (
                        <ThemeButton
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(appRoutes.meeting(m))
                          }}
                        >
                          {m.summaryStatus === 'ready' ? 'Summary' : 'Open'}
                        </ThemeButton>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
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
