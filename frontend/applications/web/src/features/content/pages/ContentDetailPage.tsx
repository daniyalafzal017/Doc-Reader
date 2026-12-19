import { useState, type FC, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Folder,
  HardDrive,
  Maximize2,
  Pencil,
  ShieldCheck,
  Tag,
  Trash2,
} from 'lucide-react'
import {
  DeleteConfirmationDialog,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  FileViewer,
  FileViewerModal,
  RoleBadge,
  Spinner,
  ThemeAvatar,
  ThemeButton,
  ThemeInput,
  type FileViewerFile,
} from '@packages/library'
import { useAuthStore } from '../../../store/useAuthStore'
import { useOcrProgressStore } from '../../../store/useOcrProgressStore'
import { useWorkspace } from '../../workspace/hooks/useWorkspace'
import { useContentDetail } from '../hooks/useContentDetail'
import { contentService } from '../services/contentService'
import { DocumentAiInsightsPanel } from '../../ai/components/DocumentAiInsightsPanel'
import { useDocumentAiAnalysis } from '../../ai/hooks/useDocumentAi'
import { getMediaProcessingLabels } from '../../ai/utils/processingLabels'
import { appRoutes } from '../../../utils/routes'

export const ContentDetailPage: FC = () => {
  const { workspaceId, folderId, fileId } = useParams<{
    workspaceId: string
    folderId: string
    fileId: string
  }>()
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const { workspace } = useWorkspace(workspaceId)
  const {
    file,
    folder,
    isLoading,
    isError,
    error,
    updateFile,
    isUpdatingFile,
    deleteFile,
    isDeletingFile,
  } = useContentDetail(folderId, fileId)
  const { data: aiAnalysis } = useDocumentAiAnalysis(fileId)
  const liveProgress = useOcrProgressStore((s) =>
    fileId ? s.progressByDocId[fileId] : undefined
  )

  const [showFullscreenModal, setShowFullscreenModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [editName, setEditName] = useState('')
  const [editSummary, setEditSummary] = useState('')
  const [editTags, setEditTags] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState(false)
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const isFolderCreator = Boolean(
    folder &&
      (folder.creator?.id === user?.id || folder.currentUserRole === 'creator')
  )

  const permissions = isFolderCreator
    ? {
        canManageFolder: true,
        canManageMembers: true,
        canUploadFiles: true,
        canEditFiles: true,
        canDeleteFiles: true,
        canViewFiles: true,
      }
    : folder?.permissions || {
        canManageFolder: false,
        canManageMembers: false,
        canUploadFiles: false,
        canEditFiles: false,
        canDeleteFiles: false,
        canViewFiles: true,
      }

  const folderPath =
    (workspace || file?.workspaceRef || workspaceId) && (file?.folderRef || folderId)
      ? appRoutes.folder(
          workspace || file?.workspaceRef || workspaceId || '',
          file?.folderRef || folderId || ''
        )
      : '/'

  const handleOpenExternal = async () => {
    if (!file) return
    try {
      const targetUrl =
        file.downloadUrl || (await contentService.getDownloadUrl(file.id)).url
      window.open(targetUrl, '_blank', 'noopener,noreferrer')
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to open file link.',
      })
    }
  }

  const handleDownload = async () => {
    if (!file) return
    try {
      const targetUrl =
        file.downloadUrl || (await contentService.getDownloadUrl(file.id)).url
      const a = document.createElement('a')
      a.href = targetUrl
      a.download = file.name
      a.target = '_blank'
      a.rel = 'noopener,noreferrer'
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch (err: unknown) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to download file.',
      })
    }
  }

  const handleOpenEdit = () => {
    if (!file) return
    setEditName(file.name)
    setEditSummary(file.summary || '')
    setEditTags((file.tags || []).join(', '))
    setEditError(null)
    setShowEditModal(true)
  }

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault()
    setEditError(null)
    if (!editName.trim()) {
      setEditError('File name is required.')
      return
    }
    try {
      const parsedTags = editTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)

      await updateFile({
        name: editName.trim(),
        summary: editSummary.trim(),
        tags: parsedTags,
      })
      setShowEditModal(false)
      setStatusBanner({
        type: 'success',
        text: 'Content details updated successfully.',
      })
    } catch (err: unknown) {
      setEditError(
        err instanceof Error ? err.message : 'Failed to update content details.'
      )
    }
  }

  const handleConfirmDelete = async () => {
    try {
      await deleteFile()
      setShowDeleteDialog(false)
      navigate(folderPath, { replace: true })
    } catch (err: unknown) {
      setShowDeleteDialog(false)
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete file.',
      })
    }
  }

  const handleCopyStorageKey = async () => {
    if (!file?.storageKey) return
    try {
      await navigator.clipboard.writeText(file.storageKey)
      setCopiedKey(true)
      setTimeout(() => setCopiedKey(false), 2000)
    } catch {
      // ignore clipboard restriction
    }
  }

  if (isLoading && !file) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !file) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card space-y-4">
        <AlertTriangle className="h-10 w-10 text-destructive mx-auto" />
        <h2 className="text-base font-bold text-foreground">
          Content not accessible
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
          {error instanceof Error
            ? error.message
            : 'This file was removed or you do not have folder access.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {workspaceId && (
            <ThemeButton
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={() =>
                navigate(
                  appRoutes.workspaceOverview(
                    workspace || file?.workspaceRef || workspaceId || ''
                  )
                )
              }
            >
              Back to Workspace
            </ThemeButton>
          )}
          <ThemeButton
            variant="primary"
            size="sm"
            onClick={() => navigate('/')}
          >
            Go Home
          </ThemeButton>
        </div>
      </div>
    )
  }

  const viewerFile: FileViewerFile = {
    id: file.id,
    name: file.name,
    url: file.downloadUrl,
    extension: file.extension,
    mimeType: file.type,
    sizeFormatted: file.sizeFormatted,
    fileCategory: file.fileCategory,
    summary: file.summary,
    tags: file.tags,
    updatedAt: new Date(file.updatedAt).toLocaleDateString(),
    authorName: file.author?.name,
  }

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-300">
      {statusBanner && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs font-medium ${
            statusBanner.type === 'success'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-destructive/10 text-destructive border-destructive/30'
          }`}
        >
          <span>{statusBanner.text}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="hover:underline font-bold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-border/50">
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-2">
            <ThemeButton
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={() => navigate(folderPath)}
              className="px-2 h-7 text-xs text-muted-foreground hover:text-foreground"
            >
              Back to {folder?.name || 'Folder'}
            </ThemeButton>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground break-all">
              {file.name}
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground uppercase border border-border/60">
              {file.extension || 'FILE'}
            </span>
            {file.fileCategory && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20 capitalize">
                {file.fileCategory}
              </span>
            )}
          </div>

          <p className="text-xs text-muted-foreground">
            {file.sizeFormatted} • {file.type} • Updated{' '}
            {new Date(file.updatedAt).toLocaleString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
            onClick={() => setShowFullscreenModal(true)}
          >
            Fullscreen
          </ThemeButton>
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<ExternalLink className="h-3.5 w-3.5" />}
            onClick={() => void handleOpenExternal()}
          >
            Open
          </ThemeButton>
          <ThemeButton
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={() => void handleDownload()}
          >
            Download
          </ThemeButton>
          {permissions.canEditFiles && (
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Pencil className="h-3.5 w-3.5" />}
              onClick={handleOpenEdit}
            >
              Edit
            </ThemeButton>
          )}
          {permissions.canDeleteFiles && (
            <ThemeButton
              type="button"
              variant="destructive"
              size="sm"
              leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => setShowDeleteDialog(true)}
            >
              Delete
            </ThemeButton>
          )}
        </div>
      </div>

      {/* Main Content + Metadata Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Inline File Preview */}
        <div className="xl:col-span-8 rounded-2xl border border-border bg-card overflow-hidden shadow-xs min-h-[460px] h-[68vh] flex flex-col">
          <FileViewer
            file={viewerFile}
            loadTextContent={() => contentService.getFileTextContent(file.id)}
            onDownload={() => void handleDownload()}
            onOpenExternal={() => void handleOpenExternal()}
            className="flex-1 min-h-0"
          />
        </div>

        {/* Right Details Column */}
        <div className="xl:col-span-4 space-y-4">
          {/* Summary & Tags (gated until live processing completes) */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
                <FileText className="h-4 w-4 text-primary" />
                Summary & Tags
              </h2>
              {permissions.canEditFiles && file.status !== 'processing' && (
                <button
                  type="button"
                  onClick={handleOpenEdit}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
            {(() => {
              const isOcrRunning = Boolean(
                (liveProgress &&
                  liveProgress.stage !== 'completed' &&
                  liveProgress.stage !== 'failed') ||
                  file.status === 'processing' ||
                  aiAnalysis?.status === 'processing' ||
                  aiAnalysis?.status === 'pending'
              )
              if (isOcrRunning) {
                const procLabels = getMediaProcessingLabels({
                  fileCategory: file.fileCategory,
                  extension: file.extension,
                  mimeType: file.type,
                  pipelineType: liveProgress?.pipelineType || aiAnalysis?.pipelineType,
                })
                const pct = liveProgress?.progress ?? 15
                const msg = liveProgress?.message || procLabels.defaultMessage
                return (
                  <div className="p-3.5 rounded-xl border border-primary/25 bg-primary/5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground">
                      <span className="flex items-center gap-2">
                        <Spinner size="sm" />
                        {procLabels.progressLabel}
                      </span>
                      <span className="text-primary">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary transition-all duration-500 ease-out"
                        style={{ width: `${Math.max(5, Math.min(100, pct))}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {msg}
                    </p>
                  </div>
                )
              }

              const resolvedSummary =
                aiAnalysis?.status === 'completed' && aiAnalysis.summary
                  ? aiAnalysis.summary
                  : file.summary
              return (
                <>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {resolvedSummary || 'No summary generated for this file yet.'}
                  </p>
                  {file.tags && file.tags.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {file.tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-muted text-foreground border border-border/60"
                        >
                          <Tag className="h-2.5 w-2.5 text-primary" />
                          {t}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-muted-foreground">
                      No tags assigned.
                    </p>
                  )}
                </>
              )
            })()}
          </div>

          {/* Ownership & Permissions */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-4">
            <h2 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Location & Ownership
            </h2>

            {file.author && (
              <div
                onClick={() => navigate(appRoutes.user(file.author!.ref || file.author!.id))}
                className="flex items-center gap-3 p-3 rounded-xl bg-muted/40 border border-border/60 cursor-pointer hover:border-primary/40 hover:bg-muted/60 transition-colors"
                title="View uploader profile"
              >
                <ThemeAvatar
                  src={file.author.avatar}
                  name={file.author.name}
                  size="md"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground truncate hover:text-primary">
                    {file.author.name}
                  </div>
                  <div className="text-[11px] text-muted-foreground truncate">
                    {file.author.email || 'Uploaded file owner'}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Workspace</span>
                <button
                  type="button"
                  onClick={() =>
                    (workspace || file?.workspaceRef || workspaceId) &&
                    navigate(
                      appRoutes.workspaceOverview(
                        workspace || file?.workspaceRef || workspaceId || ''
                      )
                    )
                  }
                  className="font-semibold text-primary hover:underline truncate max-w-[200px]"
                >
                  {workspace?.name || file.workspaceId}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Folder</span>
                <button
                  type="button"
                  onClick={() => navigate(folderPath)}
                  className="inline-flex items-center gap-1 font-semibold text-primary hover:underline truncate max-w-[200px]"
                >
                  <Folder className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{folder?.name || file.folderId}</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Your Folder Role</span>
                <RoleBadge
                  role={
                    isFolderCreator
                      ? 'creator'
                      : folder?.currentUserRole || 'viewer'
                  }
                  size="xs"
                  type="folder"
                />
              </div>
            </div>
          </div>

          {/* Technical Metadata */}
          <div className="p-5 rounded-2xl border border-border bg-card space-y-3 text-xs">
            <h2 className="text-xs sm:text-sm font-bold text-foreground flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-primary" />
              Storage Metadata
            </h2>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Size</span>
                <span className="font-semibold text-foreground">
                  {file.sizeFormatted}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">MIME Type</span>
                <span className="font-mono text-[11px] text-foreground truncate max-w-[200px]">
                  {file.type}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Created
                </span>
                <span className="text-foreground">
                  {new Date(file.createdAt).toLocaleDateString()}
                </span>
              </div>
              {file.storageBucket && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Bucket</span>
                  <span className="font-mono text-[11px] text-foreground">
                    {file.storageBucket}
                  </span>
                </div>
              )}
              {file.storageKey && (
                <div className="pt-1 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Object Key</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyStorageKey()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      {copiedKey ? (
                        <>
                          <Check className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                  <div className="p-2 rounded-lg bg-muted/50 border border-border/60 font-mono text-[10px] text-muted-foreground break-all">
                    {file.storageKey}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* AI Extraction & Insights (no AI chat on file detail page) */}
      <DocumentAiInsightsPanel
        fileId={file.id}
        folderId={folderId}
        fileCategory={file.fileCategory}
        extension={file.extension}
        mimeType={file.type}
        canAnalyze={permissions.canEditFiles || permissions.canUploadFiles || permissions.canViewFiles}
      />

      {/* Fullscreen Viewer Modal */}
      <FileViewerModal
        isOpen={showFullscreenModal}
        onClose={() => setShowFullscreenModal(false)}
        file={viewerFile}
        loadTextContent={() => contentService.getFileTextContent(file.id)}
        onDownload={() => void handleDownload()}
        onOpenExternal={() => void handleOpenExternal()}
      />

      {/* Edit Metadata Dialog */}
      <Dialog.Root open={showEditModal} onOpenChange={setShowEditModal}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Content Details</DialogTitle>
              <DialogDescription>
                Update the file title, summary, or tags stored in Lakebase Postgres.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              {editError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {editError}
                </div>
              )}
              <ThemeInput
                label="File Name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
              <ThemeInput
                label="Summary"
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                placeholder="Brief summary of file contents"
              />
              <ThemeInput
                label="Tags (comma-separated)"
                value={editTags}
                onChange={(e) => setEditTags(e.target.value)}
                placeholder="architecture, spec, q4"
              />
              <DialogFooter className="pt-2">
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isUpdatingFile}
                  loadingText="Saving..."
                >
                  Save Changes
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete File Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={isDeletingFile}
        itemName={file.name}
        itemType="file"
      />
    </div>
  )
}
