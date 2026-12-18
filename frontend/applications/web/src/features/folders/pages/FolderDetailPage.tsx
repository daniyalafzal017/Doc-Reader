import { useRef, useState, type ChangeEvent, type FC, type FormEvent } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Folder,
  FileText,
  UploadCloud,
  Plus,
  Search,
  ArrowLeft,
  FileCheck,
  CheckCircle2,
  Share2,
  Trash2,
  Download,
  Filter,
  Lock,
  UserPlus,
} from 'lucide-react'
import {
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
  Spinner,
  type ViewMode,
  type TableColumn,
} from '@packages/library'
import { useFolderDetail, useUsers } from '../hooks/useFolderDetail'
import { folderService } from '../services/folderService'
import { useWorkspace } from '../../workspace/hooks/useWorkspace'
import { PaginationControls } from '../../../components/common/PaginationControls'
import type { FolderMemberRole } from '../types'

interface DisplayDocRow {
  id: string
  name: string
  size: string
  updatedAt: string
  type: string
  extension: string
  mediaUrl: string
  status: string
  author: {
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

  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [searchDoc, setSearchDoc] = useState('')
  const [docsPage, setDocsPage] = useState(1)
  const [membersPage, setMembersPage] = useState(1)
  const [deleteDocTarget, setDeleteDocTarget] = useState<{ id: string; name: string } | null>(
    null
  )
  const [actionBanner, setActionBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // Manage Members & Folder Roles Modal state
  const [showMembersModal, setShowMembersModal] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [selectedUserId, setSelectedUserId] = useState('')
  const [inviteRole, setInviteRole] = useState<FolderMemberRole>('contributor')
  const [memberError, setMemberError] = useState<string | null>(null)

  const { workspace } = useWorkspace(workspaceId)
  const {
    folder,
    documents,
    docsPagination,
    members,
    membersPagination,
    isLoading,
    isDocsFetching,
    isMembersFetching,
    isUploading,
    isDeletingDocument,
    uploadFile,
    deleteDocument,
    addMember,
    isAddingMember,
    updateMemberRole,
    removeMember,
  } = useFolderDetail(folderId, {
    docsParams: {
      page: docsPage,
      limit: 12,
      search: searchDoc.trim() || undefined,
    },
    membersParams: {
      page: membersPage,
      limit: 10,
    },
  })

  const { users: directoryUsers } = useUsers({ page: 1, limit: 25 }, showMembersModal)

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

  const docsList: DisplayDocRow[] = documents.map((d) => ({
    id: d.id,
    name: d.name,
    size: d.sizeFormatted,
    updatedAt: new Date(d.updatedAt).toLocaleDateString(),
    type: d.extension.toUpperCase(),
    extension: d.extension,
    mediaUrl: d.downloadUrl || '',
    status: d.status === 'ready' || d.status === 'indexed' ? 'Indexed' : d.status,
    author: {
      name: d.author?.name || 'Workspace Member',
      avatar: d.author?.avatar,
      email: d.author?.email,
    },
    summary: d.summary,
    tags: d.tags || [],
  }))

  const filteredDocs = docsList

  const docColumns: TableColumn<DisplayDocRow>[] = [
    {
      id: 'name',
      header: 'File Name',
      cell: (doc) => (
        <div className="flex items-center gap-2.5 font-medium">
          <FileCheck className="h-4 w-4 text-muted-foreground shrink-0" />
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
      cell: (doc) => (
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
        <div className="flex items-center gap-2">
          <ThemeAvatar src={doc.author.avatar} name={doc.author.name} size="xs" />
          <span className="text-muted-foreground text-[11px] truncate">
            {doc.author.name}
          </span>
        </div>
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
      cell: (doc) => (
        <div className="flex items-center justify-end gap-1.5">
          <button
            onClick={() => void handleOpenPresignedUrl(doc.id, true)}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            title="Download"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setDeleteDocTarget({ id: doc.id, name: doc.name })}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ]

  if (isLoading && !folder) {
    return (
      <div className="flex items-center justify-center py-20">
        <Spinner size="lg" />
      </div>
    )
  }

  if (!folder) {
    return (
      <div className="p-12 text-center rounded-2xl border border-dashed border-border bg-card animate-in fade-in-0">
        <Folder className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-40" />
        <h2 className="text-base font-bold text-foreground">Folder not found</h2>
        <p className="text-xs text-muted-foreground mt-1 mb-4">
          Select a folder from the workspace sidebar or go back to the workspace overview.
        </p>
        {workspace && (
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            onClick={() => navigate(`/workspaces/${workspace.id}/overview`)}
          >
            Back to {workspace.name}
          </ThemeButton>
        )}
      </div>
    )
  }

  const availableUsers = directoryUsers.filter(
    (u) => !members.some((m) => m.userId === u.id)
  )

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-300">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => void handleFileSelected(e)}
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

      {/* Folder Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0 border border-border/60">
              {folder.isPrivate ? (
                <Lock className="h-5 w-5" />
              ) : (
                <Folder className="h-5 w-5" />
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
                {folder.currentUserRole && (
                  <RoleBadge role={folder.currentUserRole} size="xs" type="folder" />
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Workspace:{' '}
                <span className="text-foreground font-medium">
                  {workspace?.name || folder.workspaceId}
                </span>{' '}
                • {docsPagination?.total ?? folder.filesCount} file
                {(docsPagination?.total ?? folder.filesCount) === 1 ? '' : 's'}
              </p>
              {folder.description && (
                <p className="text-xs text-muted-foreground mt-1 max-w-xl leading-relaxed">
                  {folder.description}
                </p>
              )}
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground mt-1.5">
                <span>
                  Created by{' '}
                  <strong className="text-foreground">
                    {folder.creator?.name || 'Workspace Owner'}
                  </strong>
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

        <div className="flex flex-wrap items-center gap-2.5">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<Share2 className="h-3.5 w-3.5" />}
            onClick={() => setShowMembersModal(true)}
          >
            Members & Roles
          </ThemeButton>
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
        </div>
      </div>

      {/* Search & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search files in folder..."
            value={searchDoc}
            onChange={(e) => {
              setSearchDoc(e.target.value)
              setDocsPage(1)
            }}
            className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Filter className="h-3.5 w-3.5" />
            <span>
              Showing {filteredDocs.length} of {docsPagination?.total ?? filteredDocs.length} files
            </span>
          </div>
          <ViewToggle view={viewMode} onChange={setViewMode} />
        </div>
      </div>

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
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <DataTable
              columns={docColumns}
              data={filteredDocs}
              keyExtractor={(d) => d.id}
              hoverable
            />
          </div>
          <PaginationControls
            pagination={docsPagination}
            onPageChange={setDocsPage}
            itemLabel="files"
            isFetching={isDocsFetching}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredDocs.map((doc) => (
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
                onPreview={() => void handleOpenPresignedUrl(doc.id, false)}
                onDownload={() => void handleOpenPresignedUrl(doc.id, true)}
                onDelete={() => setDeleteDocTarget({ id: doc.id, name: doc.name })}
              />
            ))}
          </div>
          <PaginationControls
            pagination={docsPagination}
            onPageChange={setDocsPage}
            itemLabel="files"
            isFetching={isDocsFetching}
          />
        </div>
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

      {/* Folder Members & Roles Management Dialog */}
      <Dialog.Root open={showMembersModal} onOpenChange={setShowMembersModal}>
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Folder Members & Roles</DialogTitle>
              <DialogDescription>
                Assign users and folder permissions for {folder.name}.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleInviteMember} className="space-y-3 pb-4 border-b border-border/60">
              {memberError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs font-medium text-destructive">
                  {memberError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">
                    Select User
                  </label>
                  <select
                    value={selectedUserId}
                    onChange={(e) => {
                      setSelectedUserId(e.target.value)
                      if (e.target.value) setInviteEmail('')
                    }}
                    className="w-full h-9 px-2.5 text-xs rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  >
                    <option value="">Choose user...</option>
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>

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

            <div className="space-y-2 max-h-60 overflow-y-auto pt-3 custom-scrollbar">
              {members.map((member) => (
                <div
                  key={member.userId}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border bg-background text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ThemeAvatar src={member.avatar} name={member.name} size="sm" />
                    <div className="min-w-0">
                      <div className="font-semibold text-foreground truncate">
                        {member.name}
                      </div>
                      <div className="text-[10px] text-muted-foreground truncate">
                        {member.email || member.userId}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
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
                    {member.role !== 'creator' && (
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
              ))}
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
    </div>
  )
}
