import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FC, type FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Camera,
  Folder,
  FileText,
  Image as ImageIcon,
  UploadCloud,
  Plus,
  Search,
  ArrowLeft,
  CheckCircle2,
  Trash2,
  Download,
  Filter,
  Lock,
  UserPlus,
  Eye,
  Pencil,
  Sparkles,
  Users,
} from 'lucide-react'
import {
  ActionMenuPopover,
  ThemeButton,
  ThemeInput,
  ThemeAvatar,
  ThemeAvatarGroup,
  RoleBadge,
  DeleteConfirmationDialog,
  DataTable,
  ContentCard,
  ViewToggle,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Switch,
  Spinner,
  FileViewerModal,
  LoadMorePagination,
  SelectAllControl,
  SelectionActionBar,
  Thumbnail,
  ImageCropperModal,
  type FileViewerFile,
  type ViewMode,
  type TableColumn,
} from '@packages/library'
import { queryKeys } from '../../../config/queryKeys'
import { BulkMoveModal } from '../../../components/common/BulkMoveModal'
import { EntityMediaPicker } from '../../workspace/components/WorkspaceMediaPickerFields'
import {
  useFolderDetail,
  useInfiniteFolderDocuments,
} from '../hooks/useFolderDetail'
import { folderService } from '../services/folderService'
import { useWorkspace } from '../../workspace/hooks/useWorkspace'
import { useAuthStore } from '../../../store/useAuthStore'
import { PaginationControls } from '../../../components/common/PaginationControls'
import { useOcrProgressStore } from '../../../store/useOcrProgressStore'
import { FolderAiAssistant } from '../../ai/components/FolderAiAssistant'
import { getMediaProcessingLabels } from '../../ai/utils/processingLabels'
import { PaginatedUserSelect } from '../../users/components/PaginatedUserSelect'
import { appRoutes } from '../../../utils/routes'
import type { FolderMemberRole } from '../types'

interface DisplayDocRow {
  id: string
  ref?: string
  name: string
  size: string
  updatedAt: string
  type: string
  mimeType: string
  extension: string
  fileCategory?: string
  mediaUrl: string
  status: string
  author: {
    id?: string
    ref?: string
    name: string
    avatar?: string
    email?: string
  }
  summary: string
  tags: string[]
}

export const FolderDetailPage: FC = () => {
  const { workspaceId, folderId } = useParams<{
    workspaceId: string
    folderId: string
  }>()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const folderAvatarInputRef = useRef<HTMLInputElement | null>(null)
  const folderCoverInputRef = useRef<HTMLInputElement | null>(null)
  const { user } = useAuthStore()
  const queryClient = useQueryClient()
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set())
  const [showBulkMoveModal, setShowBulkMoveModal] = useState(false)
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false)
  const [isBulkMoving, setIsBulkMoving] = useState(false)
  const [isBulkDeleting, setIsBulkDeleting] = useState(false)

  useEffect(() => {
    setSelectedDocIds(new Set())
  }, [folderId])

  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [searchDoc, setSearchDoc] = useState('')
  const [membersPage, setMembersPage] = useState(1)
  const [deleteDocTarget, setDeleteDocTarget] = useState<{ id: string; name: string } | null>(
    null
  )
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // File Viewer Modal state
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [viewerUrl, setViewerUrl] = useState<string | undefined>(undefined)
  const [isViewerLoading, setIsViewerLoading] = useState(false)
  const [viewerError, setViewerError] = useState<string | null>(null)

  // Manage Members & Folder Roles Modal state
  const [showMembersModal, setShowMembersModal] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [inviteRole, setInviteRole] = useState<FolderMemberRole>('contributor')
  const [memberError, setMemberError] = useState<string | null>(null)

  // Edit / Delete Folder state (Folder Creator full permissions)
  const [showEditFolderModal, setShowEditFolderModal] = useState(false)
  const [editFolderName, setEditFolderName] = useState('')
  const [editFolderDesc, setEditFolderDesc] = useState('')
  const [editFolderPrivate, setEditFolderPrivate] = useState(false)
  const [editFolderError, setEditFolderError] = useState<string | null>(null)
  const [showDeleteFolderDialog, setShowDeleteFolderDialog] = useState(false)
  const [cropTarget, setCropTarget] = useState<{
    kind: 'avatar' | 'cover'
    file: File
  } | null>(null)
  const [activeTab, setActiveTab] = useState<'files' | 'ai'>('files')
  const progressByDocId = useOcrProgressStore((s) => s.progressByDocId)

  useEffect(() => {
    if (activeTab === 'ai') {
      const mainEl = document.querySelector('main')
      if (mainEl) {
        mainEl.scrollTop = 0
      }
    }
  }, [activeTab])

  const { workspace } = useWorkspace(workspaceId)
  const {
    folder,
    members,
    membersPagination,
    isLoading: isFolderDetailLoading,
    isError,
    error,
    isMembersFetching,
    isUploading,
    isDeletingDocument,
    uploadFile,
    deleteDocument,
    addMember,
    isAddingMember,
    updateMemberRole,
    removeMember,
    updateFolder,
    isUpdatingFolder,
    deleteFolder,
    isDeletingFolder,
    uploadFolderAvatar,
    isUploadingFolderAvatar,
    removeFolderAvatar,
    isRemovingFolderAvatar,
    uploadFolderCover,
    isUploadingFolderCover,
    removeFolderCover,
    isRemovingFolderCover,
  } = useFolderDetail(folderId, {
    docsParams: {
      page: 1,
      limit: 1,
    },
    membersParams: {
      page: membersPage,
      limit: 10,
    },
  })

  const {
    documents,
    totalCount: docsTotalCount,
    hasNextPage: hasMoreDocs,
    isLoading: isDocsLoading,
    isFetchingNextPage: isFetchingMoreDocs,
    fetchNextPage: fetchMoreDocs,
  } = useInfiniteFolderDocuments(folderId, {
    limit: 12,
    search: searchDoc.trim() || undefined,
  })

  const isLoading = isFolderDetailLoading || isDocsLoading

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

  const handleFolderImagePicked =
    (kind: 'avatar' | 'cover') => (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ''
      if (!file) return
      setCropTarget({ kind, file })
    }

  const handleConfirmCroppedFolderImage = async (croppedFile: File) => {
    if (!cropTarget) return
    const currentKind = cropTarget.kind
    setActionBanner(null)
    try {
      if (currentKind === 'avatar') {
        await uploadFolderAvatar(croppedFile)
        setActionBanner({
          type: 'success',
          text: 'Cropped folder image saved to Neon Object Storage.',
        })
      } else {
        await uploadFolderCover(croppedFile)
        setActionBanner({
          type: 'success',
          text: 'Cropped folder cover saved to Neon Object Storage.',
        })
      }
      setCropTarget(null)
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : `Failed to upload folder ${currentKind}.`,
      })
    }
  }

  const handleRemoveFolderImage = async (kind: 'avatar' | 'cover') => {
    setActionBanner(null)
    try {
      if (kind === 'avatar') {
        await removeFolderAvatar()
        setActionBanner({ type: 'success', text: 'Folder image removed.' })
      } else {
        await removeFolderCover()
        setActionBanner({ type: 'success', text: 'Folder cover removed.' })
      }
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : `Failed to remove folder ${kind}.`,
      })
    }
  }

  const handleTriggerFilePicker = () => {
    fileInputRef.current?.click()
  }

  const handleFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setActionBanner(null)
    try {
      await uploadFile({
        workspaceId,
        file,
      })
      setActionBanner({
        type: 'success',
        text: `Uploaded "${file.name}" to Neon Object Storage.`,
      })
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload file.',
      })
    }
  }

  const handleOpenPresignedUrl = async (docId: string, download = false) => {
    try {
      const { url, name } = await folderService.getDownloadUrl(docId)
      if (download) {
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
        document.body.appendChild(a)
        a.click()
        a.remove()
      } else {
        window.open(url, '_blank', 'noopener,noreferrer')
      }
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to get file download link.',
      })
    }
  }

  const openFilePreviewAtIndex = async (index: number, list: DisplayDocRow[]) => {
    const target = list[index]
    if (!target) return
    setViewerIndex(index)
    setViewerUrl(undefined)
    setViewerError(null)
    setIsViewerLoading(true)
    try {
      const { url } = await folderService.getDownloadUrl(target.id)
      setViewerUrl(url)
    } catch (err: unknown) {
      setViewerError(
        err instanceof Error ? err.message : 'Unable to resolve preview stream URL.'
      )
    } finally {
      setIsViewerLoading(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteDocTarget) return
    try {
      await deleteDocument(deleteDocTarget.id)
      setActionBanner({
        type: 'success',
        text: `Moved "${deleteDocTarget.name}" to Trash.`,
      })
      setDeleteDocTarget(null)
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete file.',
      })
    }
  }

  const handleOpenEditFolder = () => {
    if (!folder) return
    setEditFolderName(folder.name)
    setEditFolderDesc(folder.description)
    setEditFolderPrivate(folder.isPrivate)
    setEditFolderError(null)
    setShowEditFolderModal(true)
  }

  const handleSaveEditFolder = async (e: FormEvent) => {
    e.preventDefault()
    setEditFolderError(null)
    if (!editFolderName.trim()) {
      setEditFolderError('Folder name is required.')
      return
    }
    try {
      await updateFolder({
        name: editFolderName.trim(),
        description: editFolderDesc.trim(),
        isPrivate: editFolderPrivate,
      })
      setShowEditFolderModal(false)
      setActionBanner({
        type: 'success',
        text: `Updated folder "${editFolderName.trim()}".`,
      })
    } catch (err: unknown) {
      setEditFolderError(
        err instanceof Error ? err.message : 'Failed to update folder.'
      )
    }
  }

  const handleConfirmDeleteFolder = async () => {
    if (!folder) return
    try {
      await deleteFolder()
      setShowDeleteFolderDialog(false)
      navigate(
        appRoutes.workspaceOverview(workspace || folder.workspaceRef || folder.workspaceId),
        { replace: true }
      )
    } catch (err: unknown) {
      setShowDeleteFolderDialog(false)
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete folder.',
      })
    }
  }

  const handleInviteMember = async (e: FormEvent) => {
    e.preventDefault()
    setMemberError(null)
    if (!selectedUserId && !inviteEmail.trim()) {
      setMemberError('Select a user or enter an email address.')
      return
    }
    try {
      await addMember({
        ...(selectedUserId ? { userId: selectedUserId } : { email: inviteEmail.trim() }),
        role: inviteRole,
      })
      setSelectedUserId('')
      setInviteEmail('')
    } catch (err: unknown) {
      setMemberError(err instanceof Error ? err.message : 'Failed to add member.')
    }
  }

  const docsList: Array<
    DisplayDocRow & {
      isOcrProcessing?: boolean
      ocrPct?: number
      ocrMessage?: string
      processingBadge?: string
    }
  > = documents.map((d) => {
    const live = progressByDocId[d.id]
    const isOcrProcessing = Boolean(
      (live && live.stage !== 'completed' && live.stage !== 'failed') ||
        d.status === 'processing'
    )
    const procLabels = getMediaProcessingLabels({
      fileCategory: d.fileCategory,
      extension: d.extension,
      mimeType: d.type,
      pipelineType: live?.pipelineType,
    })
    const ocrPct = live?.progress ?? 15
    const ocrMessage = live?.message || procLabels.defaultMessage
    return {
      id: d.id,
      ref: d.ref,
      name: d.name,
      size: d.sizeFormatted,
      updatedAt: new Date(d.updatedAt).toLocaleDateString(),
      type: d.extension.toUpperCase(),
      mimeType: d.type,
      extension: d.extension,
      fileCategory: d.fileCategory,
      mediaUrl: d.downloadUrl || '',
      status: isOcrProcessing
        ? 'processing'
        : d.status === 'ready' || d.status === 'indexed'
          ? 'Indexed'
          : d.status,
      author: {
        id: d.author?.id,
        ref: d.author?.ref,
        name: d.author?.name || 'Workspace Member',
        avatar: d.author?.avatar,
        email: d.author?.email,
      },
      summary: isOcrProcessing
        ? `${procLabels.shortBadge} in progress (${ocrPct}%) — ${ocrMessage}`
        : d.summary,
      tags: d.tags || [],
      isOcrProcessing,
      ocrPct,
      ocrMessage,
      processingBadge: procLabels.shortBadge,
    }
  })

  const filteredDocs = docsList

  const selectedDocsArray = useMemo(() => Array.from(selectedDocIds), [selectedDocIds])
  const allVisibleDocsSelected =
    filteredDocs.length > 0 && filteredDocs.every((d) => selectedDocIds.has(d.id))

  const toggleDocSelect = (docId: string, checked: boolean) => {
    setSelectedDocIds((prev) => {
      const next = new Set(prev)
      if (checked) next.add(docId)
      else next.delete(docId)
      return next
    })
  }

  const toggleSelectAllDocs = (checked: boolean) => {
    setSelectedDocIds((prev) => {
      const next = new Set(prev)
      if (checked) {
        filteredDocs.forEach((d) => next.add(d.id))
      } else {
        filteredDocs.forEach((d) => next.delete(d.id))
      }
      return next
    })
  }

  const handleBulkMoveDocs = async (target: {
    targetWorkspaceId: string
    targetFolderId?: string
  }) => {
    if (!target.targetFolderId || selectedDocsArray.length === 0) return
    setIsBulkMoving(true)
    try {
      const res = await folderService.bulkMoveFiles(
        selectedDocsArray,
        target.targetFolderId
      )
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
      setSelectedDocIds(new Set())
      setActionBanner({
        type: res.movedCount > 0 ? 'success' : 'error',
        text:
          res.skippedCount > 0
            ? `Moved ${res.movedCount} file${res.movedCount === 1 ? '' : 's'} (${res.skippedCount} skipped).`
            : `Moved ${res.movedCount} file${res.movedCount === 1 ? '' : 's'} successfully.`,
      })
    } finally {
      setIsBulkMoving(false)
    }
  }

  const handleBulkDeleteDocs = async () => {
    if (selectedDocsArray.length === 0) return
    setIsBulkDeleting(true)
    try {
      const res = await folderService.bulkDeleteFiles(selectedDocsArray, false)
      await queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
      setSelectedDocIds(new Set())
      setShowBulkDeleteDialog(false)
      setActionBanner({
        type: res.deletedCount > 0 ? 'success' : 'error',
        text:
          res.skippedCount > 0
            ? `Deleted ${res.deletedCount} file${res.deletedCount === 1 ? '' : 's'} (${res.skippedCount} skipped).`
            : `Moved ${res.deletedCount} file${res.deletedCount === 1 ? '' : 's'} to trash.`,
      })
    } catch (err: unknown) {
      setActionBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete selected files.',
      })
    } finally {
      setIsBulkDeleting(false)
    }
  }

  const docColumns: TableColumn<
    DisplayDocRow & {
      isOcrProcessing?: boolean
      ocrPct?: number
      processingBadge?: string
    }
  >[] = [
    {
      id: 'name',
      header: 'File Name',
      cell: (doc) => (
        <div className="flex items-center gap-2.5 font-medium">
          <div className="h-8 w-8 rounded-lg overflow-hidden border border-border/60 shrink-0">
            <Thumbnail
              url={doc.mediaUrl}
              fileExtension={doc.extension}
              mimeType={doc.mimeType}
              title={doc.name}
              showBadge={false}
              playVideoOnHover={false}
            />
          </div>
          <span className="truncate max-w-xs sm:max-w-md text-foreground font-semibold">
            {doc.name}
          </span>
        </div>
      ),
    },
    {
      id: 'size',
      header: 'Size',
      accessorKey: 'size',
      className: 'text-muted-foreground font-medium',
    },
    {
      id: 'format',
      header: 'Format',
      cell: (doc) => (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground uppercase border border-border/60">
          {doc.type}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: (doc) =>
        doc.isOcrProcessing ? (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary border border-primary/25">
            <Spinner size="sm" />
            {doc.processingBadge || 'RAG Indexing'} {doc.ocrPct ?? 15}%
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
            <CheckCircle2 className="h-3 w-3" />
            {doc.status}
          </span>
        ),
    },
    {
      id: 'author',
      header: 'Uploaded By',
      cell: (doc) => (
        <button
          type="button"
          onClick={(e) => {
            if (!doc.author.id) return
            e.stopPropagation()
            navigate(appRoutes.user(doc.author.ref || doc.author.id))
          }}
          className="flex items-center gap-2 text-left hover:text-primary transition-colors"
        >
          <ThemeAvatar src={doc.author.avatar} name={doc.author.name} size="xs" />
          <span className="text-muted-foreground hover:text-primary text-[11px] truncate">
            {doc.author.name}
          </span>
        </button>
      ),
    },
    {
      id: 'updatedAt',
      header: 'Modified',
      accessorKey: 'updatedAt',
      className: 'text-muted-foreground',
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (doc) => {
        const idx = filteredDocs.findIndex((d) => d.id === doc.id)
        return (
          <div className="flex items-center justify-end gap-1.5">
            <button
              onClick={(e) => {
                e.stopPropagation()
                void openFilePreviewAtIndex(idx, filteredDocs)
              }}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
              title="Preview file"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                void handleOpenPresignedUrl(doc.id, true)
              }}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              title="Download"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            {permissions.canDeleteFiles && (
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  setDeleteDocTarget({ id: doc.id, name: doc.name })
                }}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                title="Delete"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )
      },
    },
  ]

  if (isLoading && !folder) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (isError || !folder) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card animate-in fade-in-0 space-y-4">
        <Folder className="h-12 w-12 text-muted-foreground mx-auto opacity-40" />
        <h2 className="text-base font-bold text-foreground">
          {isError ? 'Folder access unavailable' : 'Folder not found'}
        </h2>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">
          {error instanceof Error
            ? error.message
            : 'Select a folder from the workspace sidebar or go back to the workspace overview.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {workspace && (
            <ThemeButton
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              onClick={() => navigate(appRoutes.workspaceOverview(workspace))}
            >
              Back to {workspace.name}
            </ThemeButton>
          )}
          <ThemeButton variant="primary" size="sm" onClick={() => navigate('/')}>
            Go Home
          </ThemeButton>
        </div>
      </div>
    )
  }

  const activePreviewRow =
    viewerIndex !== null && filteredDocs[viewerIndex] ? filteredDocs[viewerIndex] : null

  const activeViewerFile: FileViewerFile | null = activePreviewRow
    ? {
        id: activePreviewRow.id,
        name: activePreviewRow.name,
        url: viewerUrl || activePreviewRow.mediaUrl,
        extension: activePreviewRow.extension,
        mimeType: activePreviewRow.mimeType,
        sizeFormatted: activePreviewRow.size,
        fileCategory: activePreviewRow.fileCategory,
        summary: activePreviewRow.summary,
        tags: activePreviewRow.tags,
        updatedAt: activePreviewRow.updatedAt,
        authorName: activePreviewRow.author.name,
      }
    : null

  if (activeTab === 'ai') {
    return (
      <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card/60 shadow-xs animate-in fade-in-0 duration-200">
        <FolderAiAssistant
          workspaceId={workspace?.id || folder.workspaceId}
          folderId={folder.id}
          folderName={folder.name}
          files={documents}
          members={members}
          filesCount={docsTotalCount}
          onBackToFiles={() => setActiveTab('files')}
        />
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-300">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => void handleFileSelected(e)}
      />
      <input
        ref={folderAvatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFolderImagePicked('avatar')}
      />
      <input
        ref={folderCoverInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFolderImagePicked('cover')}
      />

      {actionBanner && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs font-medium ${
            actionBanner.type === 'success'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-destructive/10 text-destructive border-destructive/30'
          }`}
        >
          <span>{actionBanner.text}</span>
          <button
            onClick={() => setActionBanner(null)}
            className="hover:underline font-bold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Optional Folder Cover Banner */}
      {folder.coverImage && (
        <div className="relative h-28 sm:h-36 w-full rounded-2xl overflow-hidden border border-border/60 bg-muted shadow-xs">
          <img
            src={folder.coverImage}
            alt={`${folder.name} cover`}
            className="h-full w-full object-cover"
          />
          {permissions.canManageFolder && (
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                className="bg-background/90 backdrop-blur-sm h-7 text-xs"
                isLoading={isUploadingFolderCover}
                leftIcon={<Camera className="h-3 w-3" />}
                onClick={() => folderCoverInputRef.current?.click()}
              >
                Change Cover
              </ThemeButton>
              <ThemeButton
                type="button"
                variant="destructive"
                size="sm"
                className="h-7 text-xs"
                isLoading={isRemovingFolderCover}
                leftIcon={<Trash2 className="h-3 w-3" />}
                onClick={() => void handleRemoveFolderImage('cover')}
              >
                Remove
              </ThemeButton>
            </div>
          )}
        </div>
      )}

      {/* Folder Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="flex items-start gap-3">
            <div className="relative shrink-0">
              <div className="h-12 w-12 rounded-xl overflow-hidden bg-muted/60 text-muted-foreground flex items-center justify-center border border-border/60">
                {folder.avatar ? (
                  <img
                    src={folder.avatar}
                    alt={folder.name}
                    className="h-full w-full object-cover"
                  />
                ) : folder.isPrivate ? (
                  <Lock className="h-5 w-5" />
                ) : (
                  <Folder className="h-5 w-5" />
                )}
              </div>
              {permissions.canManageFolder && (
                <button
                  type="button"
                  onClick={() => folderAvatarInputRef.current?.click()}
                  disabled={isUploadingFolderAvatar}
                  title="Upload & crop folder image"
                  aria-label="Upload & crop folder image"
                  className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground border border-card flex items-center justify-center shadow-xs hover:opacity-90"
                >
                  <Camera className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
                  {folder.name}
                </h1>
                {folder.isPrivate && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground bg-muted border border-border/60 px-2 py-0.5 rounded-full">
                    <Lock className="h-3 w-3" />
                    Private
                  </span>
                )}
                {(isFolderCreator || folder.currentUserRole) && (
                  <RoleBadge
                    role={isFolderCreator ? 'creator' : (folder.currentUserRole || 'viewer')}
                    size="xs"
                    type="folder"
                  />
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Workspace:{' '}
                <span className="text-foreground font-medium">
                  {workspace?.name || folder.workspaceId}
                </span>{' '}
                • {docsTotalCount} file{docsTotalCount === 1 ? '' : 's'}
              </p>
              {folder.description && (
                <p className="text-xs text-muted-foreground mt-1 max-w-xl leading-relaxed">
                  {folder.description}
                </p>
              )}
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1.5">
                <span>
                  Created by{' '}
                  {folder.creator?.id ? (
                    <button
                      type="button"
                      onClick={() =>
                        navigate(appRoutes.user(folder.creator!.ref || folder.creator!.id))
                      }
                      className="font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {folder.creator.name || 'Workspace Owner'}
                    </button>
                  ) : (
                    <strong className="text-foreground">
                      {folder.creator?.name || 'Workspace Owner'}
                    </strong>
                  )}
                </span>
                <span>•</span>
                <span>Updated {new Date(folder.updatedAt).toLocaleDateString()}</span>
              </div>
              {members.length > 0 && (
                <div
                  onClick={() => setShowMembersModal(true)}
                  className="flex items-center gap-2 mt-2 cursor-pointer group w-fit"
                  title="Manage folder collaborators and roles"
                >
                  <span className="text-[11px] font-semibold text-muted-foreground group-hover:text-foreground">
                    Collaborators ({membersPagination?.total ?? folder.membersCount}):
                  </span>
                  <ThemeAvatarGroup
                    items={members.map((m) => ({
                      id: m.userId,
                      src: m.avatar,
                      name: m.name,
                      role: m.role,
                    }))}
                    max={4}
                    size="sm"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {permissions.canUploadFiles && (
            <ThemeButton
              variant="primary"
              size="sm"
              leftIcon={<UploadCloud className="h-4 w-4" />}
              isLoading={isUploading}
              loadingText="Uploading..."
              onClick={handleTriggerFilePicker}
            >
              Upload File
            </ThemeButton>
          )}
          <ActionMenuPopover
            ariaLabel="Folder actions"
            items={[
              {
                id: 'members',
                label: permissions.canManageMembers ? 'Members & Roles' : 'View Members',
                description: `${membersPagination?.total ?? folder.membersCount} collaborator${(membersPagination?.total ?? folder.membersCount) === 1 ? '' : 's'}`,
                icon: <Users className="h-3.5 w-3.5" />,
                onClick: () => setShowMembersModal(true),
              },
              {
                id: 'edit-folder',
                label: 'Edit Folder',
                description: 'Name, description & privacy',
                icon: <Pencil className="h-3.5 w-3.5" />,
                hidden: !permissions.canManageFolder,
                onClick: handleOpenEditFolder,
              },
              {
                id: 'folder-avatar',
                label: folder.avatar ? 'Change Folder Image' : 'Upload Folder Image',
                description: 'Cropped 512×512 icon',
                icon: <Camera className="h-3.5 w-3.5" />,
                hidden: !permissions.canManageFolder,
                onClick: () => folderAvatarInputRef.current?.click(),
              },
              {
                id: 'folder-cover',
                label: folder.coverImage ? 'Change Cover Banner' : 'Upload Cover Banner',
                description: 'Cropped 1200×400 banner',
                icon: <ImageIcon className="h-3.5 w-3.5" />,
                hidden: !permissions.canManageFolder,
                onClick: () => folderCoverInputRef.current?.click(),
              },
              {
                id: 'delete-folder',
                label: 'Delete Folder',
                description: 'Remove folder and its files',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                destructive: true,
                separatorBefore: true,
                hidden: !permissions.canManageFolder,
                onClick: () => setShowDeleteFolderDialog(true),
              },
            ]}
          />
        </div>
      </div>

      {/* Folder Tabs: Files vs AI Assistant */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/50 pb-3">
        <ThemeButton
          type="button"
          size="sm"
          variant="primary"
          leftIcon={<FileText className="h-3.5 w-3.5" />}
          onClick={() => setActiveTab('files')}
        >
          Files ({docsTotalCount})
        </ThemeButton>
        <ThemeButton
          type="button"
          size="sm"
          variant="ghost"
          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => setActiveTab('ai')}
        >
          AI Assistant (RAG)
        </ThemeButton>
      </div>

      {
        <>
          {/* Search & Actions Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search files in folder..."
                value={searchDoc}
                onChange={(e) => setSearchDoc(e.target.value)}
                className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
                <Filter className="h-3.5 w-3.5" />
                <span>
                  Showing {filteredDocs.length} of {docsTotalCount} files
                </span>
              </div>
              <SelectAllControl
                totalCount={filteredDocs.length}
                selectedCount={selectedDocsArray.length}
                onToggleAll={toggleSelectAllDocs}
              />
              <ViewToggle view={viewMode} onChange={setViewMode} />
            </div>
          </div>

          <SelectionActionBar
            selectedCount={selectedDocsArray.length}
            totalCount={filteredDocs.length}
            itemLabel={selectedDocsArray.length === 1 ? 'file' : 'files'}
            allSelected={allVisibleDocsSelected}
            onSelectAll={() => toggleSelectAllDocs(true)}
            onClear={() => setSelectedDocIds(new Set())}
            onMove={permissions.canEditFiles ? () => setShowBulkMoveModal(true) : undefined}
            moveLabel="Move to Folder"
            isMoving={isBulkMoving}
            onDelete={
              permissions.canDeleteFiles ? () => setShowBulkDeleteDialog(true) : undefined
            }
            deleteLabel="Delete Selected"
            isDeleting={isBulkDeleting}
          />

          {/* Documents View */}
          {filteredDocs.length === 0 ? (
            <div className="p-12 text-center rounded-xl border border-dashed border-border bg-card">
              <FileText className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
              <h3 className="text-sm font-semibold text-foreground">
                No files in this folder yet
              </h3>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                Upload any file type (PDF, DOCX, images, audio, video, ZIP, code, spreadsheets) directly to Neon Object Storage.
              </p>
              {permissions.canUploadFiles && (
                <div className="mt-4">
                  <ThemeButton
                    variant="primary"
                    size="sm"
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    isLoading={isUploading}
                    loadingText="Uploading..."
                    onClick={handleTriggerFilePicker}
                  >
                    Upload First File
                  </ThemeButton>
                </div>
              )}
            </div>
          ) : viewMode === 'list' ? (
            <div className="space-y-4">
              <div className="overflow-x-auto">
                <DataTable
                  columns={docColumns}
                  data={filteredDocs}
                  keyExtractor={(d) => d.id}
                  selectable
                  selectedRowIds={selectedDocsArray}
                  onToggleRow={(id, checked) => toggleDocSelect(String(id), checked)}
                  onToggleAll={toggleSelectAllDocs}
                  onRowClick={(doc) =>
                    navigate(
                      appRoutes.content(
                        workspace || folder.workspaceRef || folder.workspaceId,
                        folder,
                        doc
                      )
                    )
                  }
                  hoverable
                />
              </div>
              <LoadMorePagination
                loadedCount={filteredDocs.length}
                totalCount={docsTotalCount}
                hasNextPage={hasMoreDocs}
                isLoadingMore={isFetchingMoreDocs}
                onLoadMore={() => void fetchMoreDocs()}
                itemLabel="files"
              />
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredDocs.map((doc, idx) => (
                  <ContentCard
                    key={doc.id}
                    title={doc.name}
                    description={doc.summary}
                    size={doc.size}
                    format={doc.type}
                    extension={doc.extension}
                    mediaUrl={doc.mediaUrl}
                    status={doc.status}
                    author={doc.author}
                    updatedAt={doc.updatedAt}
                    tags={doc.tags}
                    selectable
                    isSelected={selectedDocIds.has(doc.id)}
                    onSelect={(checked) => toggleDocSelect(doc.id, checked)}
                    onClick={() =>
                      navigate(
                        appRoutes.content(
                          workspace || folder.workspaceRef || folder.workspaceId,
                          folder,
                          doc
                        )
                      )
                    }
                    onPreview={() => void openFilePreviewAtIndex(idx, filteredDocs)}
                    onDownload={() => void handleOpenPresignedUrl(doc.id, true)}
                    onDelete={
                      permissions.canDeleteFiles
                        ? () => setDeleteDocTarget({ id: doc.id, name: doc.name })
                        : undefined
                    }
                  />
                ))}
              </div>
              <LoadMorePagination
                loadedCount={filteredDocs.length}
                totalCount={docsTotalCount}
                hasNextPage={hasMoreDocs}
                isLoadingMore={isFetchingMoreDocs}
                onLoadMore={() => void fetchMoreDocs()}
                itemLabel="files"
              />
            </div>
          )}
        </>
      }

      {/* Reusable Universal File Viewer Modal */}
      {activeViewerFile && (
        <FileViewerModal
          isOpen={viewerIndex !== null}
          onClose={() => {
            setViewerIndex(null)
            setViewerUrl(undefined)
            setViewerError(null)
          }}
          file={activeViewerFile}
          isLoading={isViewerLoading}
          error={viewerError}
          loadTextContent={
            activePreviewRow
              ? () => folderService.getFileTextContent(activePreviewRow.id)
              : undefined
          }
          onDownload={
            activePreviewRow
              ? () => void handleOpenPresignedUrl(activePreviewRow.id, true)
              : undefined
          }
          onOpenExternal={
            activePreviewRow
              ? () => void handleOpenPresignedUrl(activePreviewRow.id, false)
              : undefined
          }
          hasPrev={viewerIndex !== null && viewerIndex > 0}
          hasNext={viewerIndex !== null && viewerIndex < filteredDocs.length - 1}
          onPrev={() => {
            if (viewerIndex !== null && viewerIndex > 0) {
              void openFilePreviewAtIndex(viewerIndex - 1, filteredDocs)
            }
          }}
          onNext={() => {
            if (viewerIndex !== null && viewerIndex < filteredDocs.length - 1) {
              void openFilePreviewAtIndex(viewerIndex + 1, filteredDocs)
            }
          }}
        />
      )}

      {/* Delete File Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={Boolean(deleteDocTarget)}
        onClose={() => setDeleteDocTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        isLoading={isDeletingDocument}
        itemName={deleteDocTarget?.name}
        itemType="file"
      />

      {/* Bulk Move Files Modal */}
      <BulkMoveModal
        open={showBulkMoveModal}
        onClose={() => setShowBulkMoveModal(false)}
        mode="files"
        itemCount={selectedDocsArray.length}
        currentWorkspaceId={workspace?.id || folder.workspaceId}
        currentFolderId={folder.id}
        isSubmitting={isBulkMoving}
        onConfirm={handleBulkMoveDocs}
      />

      {/* Bulk Delete Files Confirmation Dialog */}
      <DeleteConfirmationDialog
        isOpen={showBulkDeleteDialog}
        onClose={() => setShowBulkDeleteDialog(false)}
        onConfirm={() => void handleBulkDeleteDocs()}
        isLoading={isBulkDeleting}
        itemName={`${selectedDocsArray.length} selected file${selectedDocsArray.length === 1 ? '' : 's'}`}
        itemType="file"
      />

      {/* Delete Folder Confirmation Dialog (Creator only) */}
      <DeleteConfirmationDialog
        isOpen={showDeleteFolderDialog}
        onClose={() => setShowDeleteFolderDialog(false)}
        onConfirm={() => void handleConfirmDeleteFolder()}
        isLoading={isDeletingFolder}
        itemName={folder.name}
        itemType="folder"
      />

      {/* Upgraded Edit Folder Dialog (Creator only) */}
      <Dialog.Root open={showEditFolderModal} onOpenChange={setShowEditFolderModal}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent className="max-w-xl p-0 overflow-hidden">
            <div className="bg-gradient-to-r from-primary/12 via-accent/10 to-transparent border-b border-border/60 px-6 py-5">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm shrink-0">
                    <Folder className="h-5 w-5" />
                  </div>
                  <div className="text-left">
                    <DialogTitle>Edit Folder Settings</DialogTitle>
                    <DialogDescription className="mb-0 mt-0.5">
                      Update folder branding, cover banner, description, or visibility.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
            </div>
            <form onSubmit={handleSaveEditFolder} className="p-6 space-y-4">
              {editFolderError && (
                <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  {editFolderError}
                </div>
              )}

              <EntityMediaPicker
                entityType="folder"
                previewTitle={editFolderName}
                previewSubtitle={editFolderPrivate ? 'Private' : 'Shared'}
                avatarPreviewUrl={folder.avatar || null}
                bannerPreviewUrl={folder.coverImage || null}
                onChangeAvatar={() => {}}
                onChangeBanner={() => {}}
                onImmediateAvatarUpload={async (croppedFile) => {
                  await uploadFolderAvatar(croppedFile)
                }}
                onImmediateBannerUpload={async (croppedFile) => {
                  await uploadFolderCover(croppedFile)
                }}
                onImmediateAvatarRemove={async () => {
                  await handleRemoveFolderImage('avatar')
                }}
                onImmediateBannerRemove={async () => {
                  await handleRemoveFolderImage('cover')
                }}
                isBusyAvatar={isUploadingFolderAvatar || isRemovingFolderAvatar}
                isBusyBanner={isUploadingFolderCover || isRemovingFolderCover}
              />

              <ThemeInput
                label="Folder Name"
                value={editFolderName}
                onChange={(e) => setEditFolderName(e.target.value)}
                required
              />
              <ThemeInput
                label="Description"
                value={editFolderDesc}
                onChange={(e) => setEditFolderDesc(e.target.value)}
              />
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    Private Folder
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Restrict access to invited folder members only
                  </div>
                </div>
                <Switch
                  checked={editFolderPrivate}
                  onCheckedChange={setEditFolderPrivate}
                />
              </div>

              <DialogFooter className="pt-3 border-t border-border/60 gap-2">
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowEditFolderModal(false)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isUpdatingFolder}
                  loadingText="Saving..."
                >
                  Save Changes
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Folder Members & Roles Management Dialog */}
      <Dialog.Root open={showMembersModal} onOpenChange={setShowMembersModal}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Folder Members & Roles</DialogTitle>
              <DialogDescription>
                {permissions.canManageMembers
                  ? `Assign users and folder permissions for ${folder.name}.`
                  : `Collaborators enrolled in ${folder.name}. Only the folder creator can modify roles.`}
              </DialogDescription>
            </DialogHeader>

            {permissions.canManageMembers && (
              <form
                onSubmit={handleInviteMember}
                className="space-y-3 pb-4 border-b border-border/60"
              >
                {memberError && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
                    {memberError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <PaginatedUserSelect
                    label="Select User"
                    placeholder="Choose user..."
                    value={selectedUserId}
                    excludeUserIds={members.map((m) => m.userId)}
                    onChange={(uid) => {
                      setSelectedUserId(uid)
                      if (uid) setInviteEmail('')
                    }}
                  />

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Folder Role
                    </label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as FolderMemberRole)}
                      className="w-full h-9 px-2.5 text-xs rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      <option value="contributor">Contributor (upload/edit/delete)</option>
                      <option value="editor">Editor (edit metadata)</option>
                      <option value="viewer">Viewer (read-only)</option>
                      <option value="creator">Creator (full rights)</option>
                    </select>
                  </div>
                </div>

                <ThemeInput
                  label="Or Invite by Email"
                  type="email"
                  placeholder="collaborator@company.com"
                  value={inviteEmail}
                  onChange={(e) => {
                    setInviteEmail(e.target.value)
                    if (e.target.value) setSelectedUserId('')
                  }}
                />

                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                  isLoading={isAddingMember}
                  loadingText="Adding..."
                  className="w-full"
                >
                  Add / Update Collaborator
                </ThemeButton>
              </form>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto pt-3 custom-scrollbar">
              {members.map((member) => {
                const isRowCreator =
                  member.userId === folder.creator?.id || member.role === 'creator'
                return (
                  <div
                    key={member.userId}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border bg-background text-xs"
                  >
                    <div
                      onClick={() => {
                        setShowMembersModal(false)
                        navigate(appRoutes.user(member.userRef || member.userId))
                      }}
                      className="flex items-center gap-2.5 min-w-0 cursor-pointer group"
                      title="View user profile"
                    >
                      <ThemeAvatar src={member.avatar} name={member.name} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground group-hover:text-primary truncate transition-colors">
                          {member.name}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">
                          {member.email || member.userId}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {permissions.canManageMembers && !isRowCreator ? (
                        <select
                          value={member.role}
                          onChange={(e) =>
                            void updateMemberRole({
                              userId: member.userId,
                              role: e.target.value as FolderMemberRole,
                            })
                          }
                          className="h-7 px-2 text-[11px] rounded-md border border-border bg-card text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        >
                          <option value="creator">creator</option>
                          <option value="contributor">contributor</option>
                          <option value="editor">editor</option>
                          <option value="viewer">viewer</option>
                        </select>
                      ) : (
                        <RoleBadge role={member.role} size="xs" type="folder" />
                      )}

                      {permissions.canManageMembers && !isRowCreator && (
                        <button
                          type="button"
                          onClick={() => void removeMember(member.userId)}
                          className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          title="Remove from folder"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <PaginationControls
              pagination={membersPagination}
              onPageChange={setMembersPage}
              itemLabel="members"
              isFetching={isMembersFetching}
            />

            <DialogFooter className="pt-4">
              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowMembersModal(false)}
              >
                Done
              </ThemeButton>
            </DialogFooter>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Reusable Image Cropper Modal (stores ONLY cropped dimensions) */}
      <ImageCropperModal
        open={Boolean(cropTarget)}
        imageFile={cropTarget?.file || null}
        title={
          cropTarget?.kind === 'avatar'
            ? 'Crop Folder Image'
            : 'Crop Folder Cover'
        }
        description={
          cropTarget?.kind === 'avatar'
            ? 'Frame your 512×512 folder icon. Only the cropped dimensions will be stored.'
            : 'Frame your 1200×400 folder cover banner. Only the cropped dimensions will be stored.'
        }
        aspect={cropTarget?.kind === 'cover' ? 3 : 1}
        cropShape="rect"
        outputWidth={cropTarget?.kind === 'cover' ? 1200 : 512}
        outputHeight={cropTarget?.kind === 'cover' ? 400 : 512}
        isSubmitting={isUploadingFolderAvatar || isUploadingFolderCover}
        onCancel={() => setCropTarget(null)}
        onCropComplete={handleConfirmCroppedFolderImage}
      />
    </div>
  )
}
