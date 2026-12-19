import { useMemo, useState, type FC, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Folder,
  HardDrive,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  Trash2,
  Users,
} from 'lucide-react'
import {
  ActionMenuPopover,
  Checkbox,
  DataTable,
  DeleteConfirmationDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  LeaveConfirmationDialog,
  LoadMorePagination,
  RoleBadge,
  SelectAllControl,
  SelectionActionBar,
  Spinner,
  ThemeButton,
  ThemeInput,
  ViewToggle,
  type TableColumn,
  type ViewMode,
} from '@packages/library'
import { queryKeys } from '../../../config/queryKeys'
import { appRoutes } from '../../../utils/routes'
import { formatBytes } from '../../../types/models'
import { WorkspaceEmblem } from '../../workspace/components/WorkspaceEmblem'
import { EntityMediaPicker } from '../../workspace/components/WorkspaceMediaPickerFields'
import { workspaceService } from '../../workspace/services/workspaceService'
import { useInfiniteManageWorkspaces } from '../hooks/useManageWorkspaces'
import { manageWorkspacesService } from '../services/manageWorkspacesService'
import type { WorkspaceWithUserMeta } from '../types'

const PLAN_OPTIONS: Array<{
  id: string
  label: string
  quota: string
  description: string
}> = [
  {
    id: 'Starter',
    label: 'Starter',
    quota: '10 GB',
    description: 'Small team docs',
  },
  {
    id: 'Pro Tenant',
    label: 'Pro Tenant',
    quota: '50 GB',
    description: 'Growing AI teams',
  },
  {
    id: 'Enterprise Tenant',
    label: 'Enterprise',
    quota: '250 GB',
    description: 'Full org scale',
  },
]

type RoleFilter = 'all' | 'creator' | 'admin' | 'member'

export const ManageWorkspacesPage: FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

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
    limit: 12,
    search: searchQuery.trim() || undefined,
  })

  const [deleteTarget, setDeleteTarget] = useState<WorkspaceWithUserMeta | null>(null)
  const [leaveTarget, setLeaveTarget] = useState<WorkspaceWithUserMeta | null>(null)
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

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
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const filteredWorkspaces = useMemo(() => {
    if (roleFilter === 'all') return workspaces
    return workspaces.filter(
      (w) => (w.currentUserRole || 'member').toLowerCase() === roleFilter
    )
  }, [workspaces, roleFilter])

  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds])
  const allVisibleSelected =
    filteredWorkspaces.length > 0 &&
    filteredWorkspaces.every((w) => selectedIds.has(w.id))

  const toggleOne = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const toggleAllVisible = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) {
        filteredWorkspaces.forEach((w) => next.add(w.id))
      } else {
        filteredWorkspaces.forEach((w) => next.delete(w.id))
      }
      return next
    })
  }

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
      setWsPlan('Pro Tenant')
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
        setSelectedIds((prev) => {
          const next = new Set(prev)
          next.delete(deleteTarget.id)
          return next
        })
        setStatusMessage({ type: 'success', text: res.message })
        setDeleteTarget(null)
      } else {
        setStatusMessage({ type: 'error', text: res.message })
      }
    } catch (err: unknown) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete workspace.',
      })
    }
  }

  const handleBulkDeleteConfirm = async () => {
    if (selectedArray.length === 0) return
    setIsBulkDeleting(true)
    try {
      const res = await manageWorkspacesService.bulkDeleteWorkspaces(selectedArray)
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
      setSelectedIds(new Set())
      setShowBulkDeleteDialog(false)
      setStatusMessage({
        type: res.deletedCount > 0 ? 'success' : 'error',
        text:
          res.skippedCount > 0
            ? `Deleted ${res.deletedCount} workspace${res.deletedCount === 1 ? '' : 's'} (${res.skippedCount} skipped — creator permission required).`
            : `Deleted ${res.deletedCount} workspace${res.deletedCount === 1 ? '' : 's'}.`,
      })
    } catch (err: unknown) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete selected workspaces.',
      })
    } finally {
      setIsBulkDeleting(false)
    }
  }

  const handleLeaveConfirm = async () => {
    if (!leaveTarget) return
    try {
      const res = await leaveWorkspace(leaveTarget.id)
      if (res.success) {
        setSelectedIds((prev) => {
          const next = new Set(prev)
          next.delete(leaveTarget.id)
          return next
        })
        setStatusMessage({ type: 'success', text: res.message })
        setLeaveTarget(null)
      } else {
        setStatusMessage({ type: 'error', text: res.message })
      }
    } catch (err: unknown) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to leave workspace.',
      })
    }
  }

  const getStoragePct = (ws: WorkspaceWithUserMeta) => {
    if (!ws.storageQuotaBytes) return 0
    return Math.min(100, Math.round((ws.storageUsedBytes / ws.storageQuotaBytes) * 100))
  }

  const buildWorkspaceActions = (ws: WorkspaceWithUserMeta) => {
    const isCreator = ws.currentUserRole === 'creator'
    return [
      {
        id: 'open-overview',
        label: 'Open Workspace',
        description: 'Browse folders & files',
        icon: <Eye className="h-3.5 w-3.5" />,
        onClick: () => navigate(appRoutes.workspaceOverview(ws)),
      },
      {
        id: 'manage-details',
        label: 'Manage & Settings',
        description: 'Members, banner & quota',
        icon: <Settings2 className="h-3.5 w-3.5" />,
        onClick: () => navigate(appRoutes.manageWorkspace(ws)),
      },
      {
        id: 'leave',
        label: 'Leave Workspace',
        icon: <LogOut className="h-3.5 w-3.5" />,
        separatorBefore: true,
        onClick: () => setLeaveTarget(ws),
      },
      {
        id: 'delete',
        label: 'Delete Workspace',
        description: 'Permanently remove all data',
        icon: <Trash2 className="h-3.5 w-3.5" />,
        destructive: true,
        hidden: !isCreator,
        onClick: () => setDeleteTarget(ws),
      },
    ]
  }

  const workspaceColumns: TableColumn<WorkspaceWithUserMeta>[] = [
    {
      id: 'name',
      header: 'Workspace',
      cell: (ws) => (
        <div className="flex items-center gap-3 min-w-0">
          <WorkspaceEmblem
            name={ws.name}
            avatar={ws.avatar}
            iconName={ws.iconName}
            size="sm"
          />
          <div className="min-w-0">
            <div className="font-bold text-xs text-foreground truncate">{ws.name}</div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="font-mono text-[10px] text-primary bg-primary/10 px-1.5 py-0.2 rounded">
                {ws.slug}
              </span>
              <span className="text-[10px] text-muted-foreground">{ws.plan}</span>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'role',
      header: 'Role',
      cell: (ws) => <RoleBadge role={ws.currentUserRole || 'member'} size="xs" />,
    },
    {
      id: 'folders',
      header: 'Folders',
      cell: (ws) => (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
          <Folder className="h-3.5 w-3.5 text-primary" />
          {ws.foldersCount}
        </span>
      ),
    },
    {
      id: 'members',
      header: 'Members',
      cell: (ws) => (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground">
          <Users className="h-3.5 w-3.5 text-primary" />
          {ws.membersCount}
        </span>
      ),
    },
    {
      id: 'storage',
      header: 'Storage',
      cell: (ws) => {
        const pct = getStoragePct(ws)
        return (
          <div className="min-w-[120px] space-y-1">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground">
              <span className="font-semibold text-foreground">
                {formatBytes(ws.storageUsedBytes)}
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.max(pct, ws.storageUsedBytes > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        )
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (ws) => (
        <div className="flex items-center justify-end gap-1.5">
          <ActionMenuPopover
            items={buildWorkspaceActions(ws)}
            size="sm"
            ariaLabel={`Actions for ${ws.name}`}
          />
        </div>
      ),
    },
  ]

  const roleCounts = useMemo(() => {
    const counts: Record<RoleFilter, number> = {
      all: workspaces.length,
      creator: 0,
      admin: 0,
      member: 0,
    }
    workspaces.forEach((w) => {
      const role = (w.currentUserRole || 'member').toLowerCase()
      if (role === 'creator') counts.creator++
      else if (role === 'admin') counts.admin++
      else counts.member++
    })
    return counts
  }, [workspaces])

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-300">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-border/50">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-[11px] font-semibold text-primary mb-2">
            <Briefcase className="h-3 w-3" />
            <span>Workspace Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Manage Workspaces
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-2xl">
            Organize your knowledge spaces, monitor storage quotas, manage collaborators, or perform bulk actions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />}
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
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium animate-in fade-in-0 ${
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

      {/* Filter, Search, Select-All & View Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'creator', 'admin', 'member'] as RoleFilter[]).map((r) => {
            const active = roleFilter === r
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition-all border ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground hover:bg-muted/60'
                }`}
              >
                {r === 'all' ? 'All Spaces' : r} ({roleCounts[r]})
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search workspaces..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <SelectAllControl
            totalCount={filteredWorkspaces.length}
            selectedCount={selectedArray.length}
            onToggleAll={toggleAllVisible}
          />

          <ViewToggle view={viewMode} onChange={setViewMode} />
        </div>
      </div>

      {/* Bulk Selection Action Bar */}
      <SelectionActionBar
        selectedCount={selectedArray.length}
        totalCount={filteredWorkspaces.length}
        itemLabel={selectedArray.length === 1 ? 'workspace' : 'workspaces'}
        allSelected={allVisibleSelected}
        onSelectAll={() => toggleAllVisible(true)}
        onClear={() => setSelectedIds(new Set())}
        onDelete={() => setShowBulkDeleteDialog(true)}
        deleteLabel="Delete Selected"
        isDeleting={isBulkDeleting}
      />

      {/* Workspaces List / Grid */}
      {isLoading && workspaces.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : filteredWorkspaces.length === 0 ? (
        <div className="p-14 text-center rounded-2xl border border-dashed border-border bg-card space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
            <Briefcase className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-foreground">No workspaces found</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {searchQuery || roleFilter !== 'all'
                ? 'No workspaces match your current filters.'
                : 'Create your first workspace to organize folders, upload files, and invite collaborators.'}
            </p>
          </div>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            Create Workspace
          </ThemeButton>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <DataTable
              columns={workspaceColumns}
              data={filteredWorkspaces}
              keyExtractor={(w) => w.id}
              selectable
              selectedRowIds={selectedArray}
              onToggleRow={(id, checked) => toggleOne(String(id), checked)}
              onToggleAll={toggleAllVisible}
              onRowClick={(ws) => navigate(appRoutes.manageWorkspace(ws))}
              hoverable
            />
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
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredWorkspaces.map((ws) => {
              const isSelected = selectedIds.has(ws.id)
              const storagePct = getStoragePct(ws)

              return (
                <div
                  key={ws.id}
                  onClick={() => navigate(appRoutes.manageWorkspace(ws))}
                  className={`group rounded-2xl border bg-card overflow-hidden flex flex-col cursor-pointer transition-all duration-200 shadow-xs hover:shadow-md ${
                    isSelected
                      ? 'border-primary ring-2 ring-primary/60'
                      : 'border-border hover:border-primary/45'
                  }`}
                >
                  {/* Visual Cover Banner */}
                  <div className="relative h-28 w-full overflow-hidden bg-gradient-to-br from-primary/20 via-accent/15 to-muted/60 border-b border-border/50">
                    {ws.coverImage ? (
                      <img
                        src={ws.coverImage}
                        alt={`${ws.name} cover`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-end pr-5 opacity-25">
                        <Layers className="h-16 w-16 text-primary" />
                      </div>
                    )}

                    {/* Top-Left Selection Checkbox */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-3 left-3 z-10 flex items-center justify-center rounded-lg bg-card/95 backdrop-blur-md border border-border/80 p-1 shadow-xs"
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) => toggleOne(ws.id, checked === true)}
                        aria-label={`Select ${ws.name}`}
                      />
                    </div>

                    {/* Top-Right Role Badge + Action Popover */}
                    <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
                      <RoleBadge role={ws.currentUserRole || 'member'} size="xs" />
                      <ActionMenuPopover
                        items={buildWorkspaceActions(ws)}
                        size="sm"
                        ariaLabel={`Actions for ${ws.name}`}
                        triggerClassName="bg-card/95 backdrop-blur-md"
                      />
                    </div>
                  </div>

                  {/* Overlapping Emblem + Body */}
                  <div className="px-5 pb-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <div className="-mt-8 flex items-end justify-between gap-2">
                        <div className="rounded-2xl ring-4 ring-card shadow-md shrink-0 overflow-hidden">
                          <WorkspaceEmblem
                            name={ws.name}
                            avatar={ws.avatar}
                            iconName={ws.iconName}
                            size="lg"
                          />
                        </div>
                        <span className="mb-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-muted-foreground border border-border/60">
                          {ws.plan}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold text-foreground group-hover:text-primary transition-colors truncate">
                          {ws.name}
                        </h2>
                        <span className="inline-block font-mono text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded mt-1">
                          {ws.slug}
                        </span>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-2 leading-relaxed min-h-[2.4em]">
                          {ws.description || 'Collaborative knowledge repository and AI workspace.'}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-3 pt-2">
                      {/* Storage Progress */}
                      <div className="p-3 rounded-xl bg-muted/35 border border-border/50 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                            <HardDrive className="h-3 w-3 text-primary" />
                            {formatBytes(ws.storageUsedBytes)}
                          </span>
                          <span className="text-muted-foreground">
                            of {formatBytes(ws.storageQuotaBytes)} ({storagePct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-primary transition-all"
                            style={{
                              width: `${Math.max(storagePct, ws.storageUsedBytes > 0 ? 4 : 0)}%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Footer Stats & Open CTA */}
                      <div className="pt-2 border-t border-border/40 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-3 text-muted-foreground text-[11px] font-medium">
                          <span className="inline-flex items-center gap-1">
                            <Folder className="h-3.5 w-3.5 text-primary" />
                            {ws.foldersCount}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5 text-primary" />
                            {ws.membersCount}
                          </span>
                          <span className="hidden sm:inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {new Date(ws.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1 font-bold text-primary text-xs group-hover:translate-x-0.5 transition-transform">
                          Open <ArrowRight className="h-3.5 w-3.5" />
                        </span>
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

      {/* Single Delete Workspace Dialog */}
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

      {/* Bulk Delete Workspaces Dialog */}
      <DeleteConfirmationDialog
        isOpen={showBulkDeleteDialog}
        onClose={() => setShowBulkDeleteDialog(false)}
        onConfirm={() => void handleBulkDeleteConfirm()}
        itemName={`${selectedArray.length} selected workspace${selectedArray.length === 1 ? '' : 's'}`}
        itemType="workspace"
        isLoading={isBulkDeleting}
        description="Only workspaces where you are the creator will be permanently deleted along with their folders, files, and RAG indexes."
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

      {/* Upgraded Create Workspace Dialog */}
      <Dialog.Root open={showCreateModal} onOpenChange={setShowCreateModal}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent className="max-w-xl p-0 overflow-hidden">
            {/* Modal Header Band */}
            <div className="bg-gradient-to-r from-primary/12 via-accent/10 to-transparent border-b border-border/60 px-6 py-5">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm shrink-0">
                    <Briefcase className="h-5 w-5" />
                  </div>
                  <div className="text-left">
                    <DialogTitle>Create New Workspace</DialogTitle>
                    <DialogDescription className="mb-0 mt-0.5">
                      Customize branding, choose a plan, and spin up an isolated AI knowledge space.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
            </div>

            <form onSubmit={handleCreateWorkspace} className="p-6 space-y-5">
              {createError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {createError}
                </div>
              )}

              {/* Live Cover Banner & Avatar Picker */}
              <EntityMediaPicker
                entityType="workspace"
                previewTitle={wsName}
                previewSubtitle={wsPlan}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <ThemeInput
                  label="Workspace Name"
                  placeholder="e.g. Engineering Hub"
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  required
                />
                <ThemeInput
                  label="Description"
                  placeholder="What lives in this workspace?"
                  value={wsDescription}
                  onChange={(e) => setWsDescription(e.target.value)}
                />
              </div>

              {/* Visual Plan Tier Selector */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-foreground block">
                  Workspace Tier
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {PLAN_OPTIONS.map((plan) => {
                    const selected = wsPlan === plan.id
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setWsPlan(plan.id)}
                        className={`relative p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                            : 'border-border bg-background hover:bg-muted/50 hover:border-primary/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-foreground">
                            {plan.label}
                          </span>
                          {selected && (
                            <span className="h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                              <Check className="h-2.5 w-2.5" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-primary mt-0.5">
                          {plan.quota}
                        </div>
                        <div className="text-[10px] text-muted-foreground mt-0.5">
                          {plan.description}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <DialogFooter className="pt-3 border-t border-border/60 gap-2">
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
                  leftIcon={<Plus className="h-4 w-4" />}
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
