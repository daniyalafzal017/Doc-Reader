import { useState, type FC, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Briefcase,
  Folder,
  ArrowRight,
  LogOut,
  Trash2,
  CheckCircle2,
  Plus,
  Users,
  Search,
} from 'lucide-react'
import {
  ThemeButton,
  ThemeInput,
  RoleBadge,
  DeleteConfirmationDialog,
  LeaveConfirmationDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Spinner,
  LoadMorePagination,
} from '@packages/library'
import { queryKeys } from '../../../config/queryKeys'
import { WorkspaceEmblem } from '../../workspace/components/WorkspaceEmblem'
import { WorkspaceMediaPickerFields } from '../../workspace/components/WorkspaceMediaPickerFields'
import { workspaceService } from '../../workspace/services/workspaceService'
import { useInfiniteManageWorkspaces } from '../hooks/useManageWorkspaces'
import type { WorkspaceWithUserMeta } from '../types'

export const ManageWorkspacesPage: FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')

  const {
    workspaces,
    totalCount,
    hasNextPage,
    isLoading,
    isFetching,
    isFetchingNextPage,
    fetchNextPage,
    createWorkspace,
    isCreating,
    deleteWorkspace,
    isDeleting,
    leaveWorkspace,
    isLeaving,
    refetch,
  } = useInfiniteManageWorkspaces({
    limit: 10,
    search: searchQuery.trim() || undefined,
  })

  const [deleteTarget, setDeleteTarget] = useState<WorkspaceWithUserMeta | null>(null)
  const [leaveTarget, setLeaveTarget] = useState<WorkspaceWithUserMeta | null>(null)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [wsName, setWsName] = useState('')
  const [wsDescription, setWsDescription] = useState('')
  const [wsPlan, setWsPlan] = useState('Pro Tenant')
  const [croppedWsFile, setCroppedWsFile] = useState<File | null>(null)
  const [croppedWsPreviewUrl, setCroppedWsPreviewUrl] = useState<string | null>(null)
  const [croppedWsBannerFile, setCroppedWsBannerFile] = useState<File | null>(null)
  const [croppedWsBannerPreviewUrl, setCroppedWsBannerPreviewUrl] = useState<string | null>(null)
  const [isUploadingWsMedia, setIsUploadingWsMedia] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const clearPendingWsMedia = () => {
    if (croppedWsPreviewUrl) URL.revokeObjectURL(croppedWsPreviewUrl)
    if (croppedWsBannerPreviewUrl) URL.revokeObjectURL(croppedWsBannerPreviewUrl)
    setCroppedWsFile(null)
    setCroppedWsPreviewUrl(null)
    setCroppedWsBannerFile(null)
    setCroppedWsBannerPreviewUrl(null)
  }

  const handleCreateWorkspace = async (e: FormEvent) => {
    e.preventDefault()
    setCreateError(null)
    if (!wsName.trim()) {
      setCreateError('Workspace name is required.')
      return
    }
    try {
      setIsUploadingWsMedia(true)
      const created = await createWorkspace({
        name: wsName.trim(),
        description: wsDescription.trim(),
        plan: wsPlan,
      })
      if (croppedWsFile || croppedWsBannerFile) {
        await Promise.all([
          croppedWsFile
            ? workspaceService.uploadWorkspaceAvatar(created.id, croppedWsFile)
            : Promise.resolve(),
          croppedWsBannerFile
            ? workspaceService.uploadWorkspaceCover(created.id, croppedWsBannerFile)
            : Promise.resolve(),
        ])
        await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      }
      setShowCreateModal(false)
      setWsName('')
      setWsDescription('')
      clearPendingWsMedia()
      setStatusMessage({ type: 'success', text: `Created workspace "${created.name}".` })
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create workspace.')
    } finally {
      setIsUploadingWsMedia(false)
    }
  }

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return
    try {
      const res = await deleteWorkspace(deleteTarget.id)
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message })
        setDeleteTarget(null)
      } else {
        setStatusMessage({ type: 'error', text: res.message })
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to delete workspace.' })
    }
  }

  const handleLeaveConfirm = async () => {
    if (!leaveTarget) return
    try {
      const res = await leaveWorkspace(leaveTarget.id)
      if (res.success) {
        setStatusMessage({ type: 'success', text: res.message })
        setLeaveTarget(null)
      } else {
        setStatusMessage({ type: 'error', text: res.message })
      }
    } catch (err: any) {
      setStatusMessage({ type: 'error', text: err?.message || 'Failed to leave workspace.' })
    }
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
            <Briefcase className="h-3.5 w-3.5" />
            <span>Workspace Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Manage Workspaces
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            View and manage all workspaces you are a member of, inspect your privileges, or manage folders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-56">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search workspaces..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <ThemeButton
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || isFetching}
          >
            Refresh
          </ThemeButton>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            New Workspace
          </ThemeButton>
        </div>
      </div>

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium animate-in fade-in-0 ${
            statusMessage.type === 'success'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-destructive/10 text-destructive border-destructive/30'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="hover:underline font-bold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Workspaces List Grid */}
      {isLoading && workspaces.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : workspaces.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card space-y-4">
          <Briefcase className="h-12 w-12 text-muted-foreground mx-auto opacity-30" />
          <h3 className="text-base font-bold text-foreground">No workspaces found</h3>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {searchQuery
              ? 'No workspaces matched your search filter.'
              : 'Create your first workspace to organize folders, upload files, and invite collaborators.'}
          </p>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            Create Workspace
          </ThemeButton>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {workspaces.map((ws) => {
              const isCreator = ws.currentUserRole === 'creator'

              return (
                <div
                  key={ws.id}
                  className="rounded-2xl border border-border bg-card overflow-hidden flex flex-col justify-between hover:border-primary/40 transition-all shadow-xs"
                >
                  {ws.coverImage && (
                    <div className="h-24 w-full bg-muted overflow-hidden border-b border-border/60">
                      <img
                        src={ws.coverImage}
                        alt={`${ws.name} cover`}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}

                  <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  {/* Card Top: Icon, Title, Role Badge */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <WorkspaceEmblem
                          name={ws.name}
                          avatar={ws.avatar}
                          iconName={ws.iconName}
                          size="md"
                        />
                        <div className="min-w-0">
                          <h2 className="text-base font-bold text-foreground truncate">
                            {ws.name}
                          </h2>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                            <span className="font-mono text-[11px] text-primary bg-primary/10 px-1.5 py-0.5 rounded">
                              {ws.slug}
                            </span>
                            <span>•</span>
                            <span>{ws.plan}</span>
                          </div>
                        </div>
                      </div>

                      <RoleBadge role={ws.currentUserRole || 'member'} size="sm" />
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {ws.description}
                    </p>
                  </div>

                  {/* Card Middle: Stats */}
                  <div className="grid grid-cols-2 gap-3 py-3 px-3.5 rounded-xl bg-muted/30 border border-border/50 text-xs">
                    <div>
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Accessible Folders
                      </span>
                      <span className="text-sm font-extrabold text-foreground flex items-center gap-1.5 mt-0.5">
                        <Folder className="h-3.5 w-3.5 text-primary" />
                        {ws.foldersCount} folder{ws.foldersCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block">
                        Team Members
                      </span>
                      <span className="text-sm font-extrabold text-foreground flex items-center gap-1.5 mt-0.5">
                        <Users className="h-3.5 w-3.5 text-primary" />
                        {ws.membersCount} member{ws.membersCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>

                  {/* Card Bottom: Actions */}
                  <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <ThemeButton
                        variant="primary"
                        size="sm"
                        onClick={() => navigate(`/manage-workspaces/${ws.id}`)}
                        rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                      >
                        Manage & Details
                      </ThemeButton>
                    </div>

                    <div className="flex items-center gap-2">
                      <ThemeButton
                        variant="ghost"
                        size="sm"
                        className="text-xs text-muted-foreground hover:text-foreground"
                        leftIcon={<LogOut className="h-3.5 w-3.5" />}
                        onClick={() => setLeaveTarget(ws)}
                      >
                        Leave
                      </ThemeButton>

                      {isCreator && (
                        <ThemeButton
                          variant="destructive"
                          size="sm"
                          className="text-xs"
                          leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                          onClick={() => setDeleteTarget(ws)}
                        >
                          Delete
                        </ThemeButton>
                      )}
                    </div>
                  </div>
                  </div>
                </div>
              )
            })}
          </div>

          <LoadMorePagination
            loadedCount={workspaces.length}
            totalCount={totalCount}
            hasNextPage={hasNextPage}
            isLoadingMore={isFetchingNextPage}
            onLoadMore={() => void fetchNextPage()}
            itemLabel="workspaces"
          />
        </div>
      )}

      {/* Delete Workspace Dialog (Creator Only) */}
      <DeleteConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        itemName={deleteTarget?.name}
        itemType="workspace"
        isLoading={isDeleting}
        description={
          deleteTarget ? (
            <>
              Are you sure you want to permanently delete{' '}
              <strong className="text-foreground font-semibold">"{deleteTarget.name}"</strong>? This
              action is irreversible. All folders, documents, and vector embeddings in this workspace
              will be permanently removed.
            </>
          ) : undefined
        }
      />

      {/* Leave Workspace Dialog */}
      <LeaveConfirmationDialog
        isOpen={Boolean(leaveTarget)}
        onClose={() => setLeaveTarget(null)}
        onConfirm={handleLeaveConfirm}
        itemName={leaveTarget?.name}
        itemType="workspace"
        isLoading={isLeaving}
      />

      {/* Create Workspace Dialog */}
      <Dialog.Root open={showCreateModal} onOpenChange={setShowCreateModal}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Workspace</DialogTitle>
              <DialogDescription>
                Spin up an isolated workspace with its own folders, files, and collaborators.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateWorkspace} className="space-y-4">
              {createError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {createError}
                </div>
              )}
              <ThemeInput
                label="Workspace Name"
                placeholder="e.g. Engineering Hub"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                required
              />
              <ThemeInput
                label="Description"
                placeholder="Purpose of this workspace"
                value={wsDescription}
                onChange={(e) => setWsDescription(e.target.value)}
              />
              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Plan</label>
                <select
                  value={wsPlan}
                  onChange={(e) => setWsPlan(e.target.value)}
                  className="w-full h-10 px-3 text-xs rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="Pro Tenant">Pro Tenant</option>
                  <option value="Enterprise Tenant">Enterprise Tenant</option>
                  <option value="Starter">Starter</option>
                </select>
              </div>
              <WorkspaceMediaPickerFields
                avatarPreviewUrl={croppedWsPreviewUrl}
                bannerPreviewUrl={croppedWsBannerPreviewUrl}
                onChangeAvatar={(file, preview) => {
                  setCroppedWsFile(file)
                  setCroppedWsPreviewUrl(preview)
                }}
                onChangeBanner={(file, preview) => {
                  setCroppedWsBannerFile(file)
                  setCroppedWsBannerPreviewUrl(preview)
                }}
              />
              <DialogFooter className="pt-2">
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isCreating || isUploadingWsMedia}
                  loadingText="Creating..."
                >
                  Create Workspace
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
