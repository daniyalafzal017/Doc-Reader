import { useRef, useState, type ChangeEvent, type FC, type FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Camera,
  Folder,
  Image as ImageIcon,
  Plus,
  Search,
  Layers,
  FileText,
  Clock,
  ArrowRight,
  ShieldCheck,
  HardDrive,
  Lock,
  AlertTriangle,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import {
  ThemeButton,
  ThemeInput,
  DataTable,
  ViewToggle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Switch,
  Spinner,
  LoadMorePagination,
  ImageCropperModal,
  type ViewMode,
  type TableColumn,
} from '@packages/library'
import { queryKeys } from '../../../config/queryKeys'
import { useAuthStore } from '../../../store/useAuthStore'
import { folderService } from '../../folders/services/folderService'
import { WorkspaceEmblem } from '../components/WorkspaceEmblem'
import { useInfiniteWorkspaceFolders, useWorkspace } from '../hooks/useWorkspace'
import { formatBytes, type WorkspaceFolder } from '../../../types/models'

export const WorkspacePage: FC = () => {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const {
    workspace,
    totalFiles,
    isLoading,
    createFolder,
    isCreatingFolder,
    uploadWorkspaceAvatar,
    isUploadingAvatar,
    removeWorkspaceAvatar,
    isRemovingAvatar,
    uploadWorkspaceCover,
    isUploadingCover,
    removeWorkspaceCover,
    isRemovingCover,
  } = useWorkspace(workspaceId)

  const wsAvatarInputRef = useRef<HTMLInputElement | null>(null)
  const wsCoverInputRef = useRef<HTMLInputElement | null>(null)
  const newFolderImgInputRef = useRef<HTMLInputElement | null>(null)

  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [filterQuery, setFilterQuery] = useState('')
  const [showNewFolderModal, setShowNewFolderModal] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [folderDescription, setFolderDescription] = useState('')
  const [folderPrivate, setFolderPrivate] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  const [cropTarget, setCropTarget] = useState<{
    mode: 'workspace-avatar' | 'workspace-cover' | 'new-folder-avatar'
    file: File
  } | null>(null)
  const [croppedFolderFile, setCroppedFolderFile] = useState<File | null>(null)
  const [croppedFolderPreviewUrl, setCroppedFolderPreviewUrl] = useState<string | null>(null)

  const clearPendingFolderImage = () => {
    if (croppedFolderPreviewUrl) URL.revokeObjectURL(croppedFolderPreviewUrl)
    setCroppedFolderFile(null)
    setCroppedFolderPreviewUrl(null)
  }

  const {
    folders,
    totalCount: foldersTotalCount,
    hasNextPage: hasMoreFolders,
    isLoading: isFoldersLoading,
    isFetchingNextPage: isFetchingMoreFolders,
    fetchNextPage: fetchMoreFolders,
  } = useInfiniteWorkspaceFolders(workspaceId, {
    limit: 9,
    search: filterQuery.trim() || undefined,
  })

  if (isLoading && !workspace) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!workspace) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card space-y-4">
        <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
        <h2 className="text-base font-bold text-foreground">Workspace not found</h2>
        <p className="text-xs text-muted-foreground">
          This workspace does not exist or you do not have access to it.
        </p>
        <ThemeButton
          variant="outline"
          size="sm"
          onClick={() => navigate('/manage-workspaces')}
        >
          Go to Manage Workspaces
        </ThemeButton>
      </div>
    )
  }

  const canEditWorkspaceImages =
    workspace.ownerId === user?.id ||
    workspace.currentUserRole === 'creator' ||
    workspace.currentUserRole === 'admin'

  const handleImagePicked =
    (mode: 'workspace-avatar' | 'workspace-cover' | 'new-folder-avatar') =>
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (file) setCropTarget({ mode, file })
    }

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault()
    setModalError(null)
    if (!folderName.trim()) {
      setModalError('Folder name is required.')
      return
    }
    try {
      const created = await createFolder({
        name: folderName.trim(),
        description: folderDescription.trim(),
        isPrivate: folderPrivate,
      })
      if (croppedFolderFile) {
        await folderService.uploadFolderAvatar(created.id, croppedFolderFile)
        await queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
      }
      setShowNewFolderModal(false)
      setFolderName('')
      setFolderDescription('')
      setFolderPrivate(false)
      clearPendingFolderImage()
      navigate(`/workspaces/${workspace.id}/folders/${created.id}`)
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Failed to create folder.')
    }
  }

  const folderColumns: TableColumn<WorkspaceFolder>[] = [
    {
      id: 'name',
      header: 'Folder Name',
      cell: (folder) => (
        <div className="flex items-center gap-2.5 font-medium">
          <div className="h-8 w-8 rounded-lg overflow-hidden bg-muted/60 border border-border/60 text-muted-foreground flex items-center justify-center shrink-0">
            {folder.avatar ? (
              <img
                src={folder.avatar}
                alt={folder.name}
                className="h-full w-full object-cover"
              />
            ) : folder.isPrivate ? (
              <Lock className="h-4 w-4" />
            ) : (
              <Folder className="h-4 w-4 text-primary" />
            )}
          </div>
          <div>
            <span className="font-bold text-foreground hover:text-primary transition-colors block text-xs">
              {folder.name}
            </span>
            {folder.description && (
              <span className="text-[11px] text-muted-foreground truncate max-w-xs block leading-tight">
                {folder.description}
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      id: 'privacy',
      header: 'Access',
      cell: (folder) =>
        folder.isPrivate ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted-foreground bg-muted border border-border/80 px-2 py-0.5 rounded-full">
            <Lock className="h-2.5 w-2.5" />
            Private
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
            Shared
          </span>
        ),
    },
    {
      id: 'files',
      header: 'Documents',
      cell: (folder) => (
        <span className="text-muted-foreground font-medium text-xs">
          {folder.filesCount} file{folder.filesCount === 1 ? '' : 's'}
        </span>
      ),
    },
    {
      id: 'members',
      header: 'Collaborators',
      cell: (folder) => (
        <span className="inline-flex items-center gap-1 text-muted-foreground text-xs font-medium">
          <Users className="h-3.5 w-3.5" />
          {folder.membersCount} member{folder.membersCount === 1 ? '' : 's'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: 'Action',
      align: 'right',
      cell: () => (
        <span className="inline-flex items-center gap-1 font-semibold text-primary text-xs hover:underline">
          Open <ArrowRight className="h-3 w-3" />
        </span>
      ),
    },
  ]

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      <input
        ref={wsAvatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImagePicked('workspace-avatar')}
      />
      <input
        ref={wsCoverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImagePicked('workspace-cover')}
      />

      {(workspace.coverImage || canEditWorkspaceImages) && (
        <div className="relative h-32 sm:h-44 w-full rounded-2xl overflow-hidden border border-border/60 bg-muted shadow-xs">
          {workspace.coverImage ? (
            <img
              src={workspace.coverImage}
              alt={`${workspace.name} cover`}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="h-full w-full bg-primary/10 flex flex-col items-center justify-center text-muted-foreground gap-1">
              <ImageIcon className="h-6 w-6 opacity-40" />
              <span className="text-xs font-medium">No workspace banner set</span>
            </div>
          )}

          {canEditWorkspaceImages && (
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                className="bg-background/90 backdrop-blur-sm h-8 text-xs"
                isLoading={isUploadingCover}
                loadingText="Uploading..."
                leftIcon={<Camera className="h-3.5 w-3.5" />}
                onClick={() => wsCoverInputRef.current?.click()}
              >
                {workspace.coverImage ? 'Change Banner' : 'Upload Banner'}
              </ThemeButton>
              {workspace.coverImage && (
                <ThemeButton
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="h-8 text-xs"
                  isLoading={isRemovingCover}
                  leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => void removeWorkspaceCover()}
                >
                  Remove
                </ThemeButton>
              )}
            </div>
          )}
        </div>
      )}

      {/* Workspace Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
            <Layers className="h-3.5 w-3.5" />
            <span>Workspace Overview</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-3">
            <div className="relative shrink-0">
              <WorkspaceEmblem
                name={workspace.name}
                avatar={workspace.avatar}
                iconName={workspace.iconName}
                size="md"
              />
              {canEditWorkspaceImages && (
                <button
                  type="button"
                  onClick={() => wsAvatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  title="Upload & crop workspace image"
                  aria-label="Upload & crop workspace image"
                  className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground border border-card flex items-center justify-center shadow-xs hover:opacity-90"
                >
                  <Camera className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
            <span>{workspace.name}</span>
          </h1>
          <div className="flex flex-wrap items-center gap-3 mt-1.5">
            <p className="text-xs text-muted-foreground">
              Plan: <span className="text-primary font-medium">{workspace.plan}</span> •{' '}
              {workspace.foldersCount} active folders • {totalFiles} total files •{' '}
              {workspace.membersCount} member{workspace.membersCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canEditWorkspaceImages && workspace.avatar && (
            <ThemeButton
              type="button"
              variant="ghost"
              size="sm"
              isLoading={isRemovingAvatar}
              onClick={() => void removeWorkspaceAvatar()}
              className="text-muted-foreground hover:text-destructive"
            >
              Remove Image
            </ThemeButton>
          )}
          <ThemeButton
            variant="outline"
            size="sm"
            onClick={() => navigate(`/manage-workspaces/${workspace.id}`)}
          >
            Manage Space
          </ThemeButton>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowNewFolderModal(true)}
          >
            New Folder
          </ThemeButton>
        </div>
      </div>

      {/* Quick Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Folders</span>
            <Folder className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
            {workspace.foldersCount}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">All accessible</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Files</span>
            <FileText className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
            {totalFiles}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Stored in Neon</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Storage Used</span>
            <HardDrive className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
            {formatBytes(workspace.storageUsedBytes)}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            Of {formatBytes(workspace.storageQuotaBytes)} Quota
          </div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Your Role</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground capitalize">
            {workspace.currentUserRole || 'member'}
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {workspace.membersCount} team member{workspace.membersCount === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {/* Folders in this Workspace */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">Folders in {workspace.name}</h2>
            <p className="text-xs text-muted-foreground">
              Click any folder below to manage its files and collaborator roles
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search folders..."
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <ViewToggle view={viewMode} onChange={setViewMode} />
          </div>
        </div>

        {isFoldersLoading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="md" />
          </div>
        ) : folders.length === 0 ? (
          <div className="p-12 text-center rounded-xl border border-dashed border-border bg-card">
            <Folder className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
            <h3 className="text-sm font-semibold text-foreground">No folders found</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Adjust your search or create a new folder in this workspace.
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="overflow-x-auto">
            <DataTable
              columns={folderColumns}
              data={folders}
              keyExtractor={(f) => f.id}
              onRowClick={(folder) =>
                navigate(`/workspaces/${workspace.id}/folders/${folder.id}`)
              }
            />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {folders.map((folder) => (
              <div
                key={folder.id}
                onClick={() =>
                  navigate(`/workspaces/${workspace.id}/folders/${folder.id}`)
                }
                className="group p-5 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-muted/40 transition-all cursor-pointer flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="h-9 w-9 rounded-lg overflow-hidden bg-muted/60 border border-border/60 text-muted-foreground flex items-center justify-center group-hover:scale-105 transition-transform group-hover:text-foreground">
                      {folder.avatar ? (
                        <img
                          src={folder.avatar}
                          alt={folder.name}
                          className="h-full w-full object-cover"
                        />
                      ) : folder.isPrivate ? (
                        <Lock className="h-4 w-4" />
                      ) : (
                        <Folder className="h-4 w-4" />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {folder.isPrivate && (
                        <span className="text-[10px] font-medium text-muted-foreground bg-muted border border-border/60 px-2 py-0.5 rounded-full">
                          Private
                        </span>
                      )}
                      <span className="text-[11px] font-medium text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full">
                        {folder.filesCount} files
                      </span>
                    </div>
                  </div>

                  <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                    {folder.name}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1.5 line-clamp-2">
                    {folder.description || 'Knowledge repository files and collaborator permissions.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <Users className="h-3 w-3" /> {folder.membersCount}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <Clock className="h-3 w-3" />{' '}
                      {new Date(folder.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-medium text-foreground group-hover:translate-x-0.5 transition-transform">
                    Open <ArrowRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <LoadMorePagination
          loadedCount={folders.length}
          totalCount={foldersTotalCount}
          hasNextPage={hasMoreFolders}
          isLoadingMore={isFetchingMoreFolders}
          onLoadMore={() => void fetchMoreFolders()}
          itemLabel="folders"
        />
      </div>

      {/* New Folder Dialog */}
      <Dialog.Root open={showNewFolderModal} onOpenChange={setShowNewFolderModal}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Folder</DialogTitle>
              <DialogDescription>
                Add a new folder inside {workspace.name} to organize files and team roles.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              {modalError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {modalError}
                </div>
              )}
              <ThemeInput
                label="Folder Name"
                placeholder="e.g. Product Specs"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                required
              />
              <ThemeInput
                label="Description"
                placeholder="What files belong in this folder?"
                value={folderDescription}
                onChange={(e) => setFolderDescription(e.target.value)}
              />
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl border border-border bg-card overflow-hidden flex items-center justify-center shrink-0">
                    {croppedFolderPreviewUrl ? (
                      <img
                        src={croppedFolderPreviewUrl}
                        alt="Folder preview"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Folder className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground">
                      Folder Image (Optional)
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      Cropped to 512×512 before upload
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={newFolderImgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImagePicked('new-folder-avatar')}
                  />
                  {croppedFolderPreviewUrl && (
                    <button
                      type="button"
                      onClick={clearPendingFolderImage}
                      aria-label="Clear folder image"
                      className="h-8 w-8 rounded-lg border border-border text-muted-foreground hover:text-destructive flex items-center justify-center"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <ThemeButton
                    type="button"
                    variant="outline"
                    size="sm"
                    leftIcon={<Camera className="h-3.5 w-3.5" />}
                    onClick={() => newFolderImgInputRef.current?.click()}
                  >
                    {croppedFolderPreviewUrl ? 'Change' : 'Choose'}
                  </ThemeButton>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
                <div>
                  <div className="text-xs font-semibold text-foreground">Private Folder</div>
                  <div className="text-[11px] text-muted-foreground">
                    Restrict access to invited folder members only
                  </div>
                </div>
                <Switch checked={folderPrivate} onCheckedChange={setFolderPrivate} />
              </div>
              <DialogFooter className="pt-2">
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNewFolderModal(false)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isCreatingFolder}
                  loadingText="Creating..."
                >
                  Create Folder
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>

      <ImageCropperModal
        open={Boolean(cropTarget)}
        imageFile={cropTarget?.file || null}
        title={
          cropTarget?.mode === 'workspace-avatar'
            ? 'Crop Workspace Image'
            : cropTarget?.mode === 'workspace-cover'
              ? 'Crop Workspace Banner'
              : 'Crop Folder Image'
        }
        description={
          cropTarget?.mode === 'workspace-cover'
            ? 'Frame your 1200×400 widescreen workspace banner. Only the cropped dimensions will be stored.'
            : 'Frame your 512×512 square image. Only the cropped dimensions will be stored.'
        }
        aspect={cropTarget?.mode === 'workspace-cover' ? 3 : 1}
        cropShape="rect"
        outputWidth={cropTarget?.mode === 'workspace-cover' ? 1200 : 512}
        outputHeight={cropTarget?.mode === 'workspace-cover' ? 400 : 512}
        isSubmitting={
          cropTarget?.mode === 'workspace-avatar'
            ? isUploadingAvatar
            : cropTarget?.mode === 'workspace-cover'
              ? isUploadingCover
              : false
        }
        onCancel={() => setCropTarget(null)}
        onCropComplete={async (croppedFile) => {
          if (!cropTarget) return
          if (cropTarget.mode === 'workspace-avatar') {
            await uploadWorkspaceAvatar(croppedFile)
            setCropTarget(null)
          } else if (cropTarget.mode === 'workspace-cover') {
            await uploadWorkspaceCover(croppedFile)
            setCropTarget(null)
          } else {
            clearPendingFolderImage()
            setCroppedFolderFile(croppedFile)
            setCroppedFolderPreviewUrl(URL.createObjectURL(croppedFile))
            setCropTarget(null)
          }
        }}
      />
    </div>
  )
}
