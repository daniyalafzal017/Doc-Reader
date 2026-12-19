import { useEffect, useMemo, useState, type FC } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Folder, FolderInput, Layers, Lock, Search } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Spinner,
  ThemeButton,
} from '@packages/library'
import { workspaceService } from '../../features/workspace/services/workspaceService'
import { WorkspaceEmblem } from '../../features/workspace/components/WorkspaceEmblem'

export interface BulkMoveModalProps {
  open: boolean
  onClose: () => void
  mode: 'files' | 'folders'
  itemCount: number
  currentWorkspaceId?: string
  currentFolderId?: string
  isSubmitting?: boolean
  onConfirm: (target: {
    targetWorkspaceId: string
    targetFolderId?: string
  }) => Promise<void>
}

export const BulkMoveModal: FC<BulkMoveModalProps> = ({
  open,
  onClose,
  mode,
  itemCount,
  currentWorkspaceId,
  currentFolderId,
  isSubmitting = false,
  onConfirm,
}) => {
  const [selectedWsId, setSelectedWsId] = useState<string>(currentWorkspaceId || '')
  const [selectedFolderId, setSelectedFolderId] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setSelectedWsId(mode === 'files' ? currentWorkspaceId || '' : '')
      setSelectedFolderId('')
      setSearchTerm('')
      setErrorMsg(null)
    }
  }, [open, mode, currentWorkspaceId])

  const { data: wsPage, isLoading: isWsLoading } = useQuery({
    queryKey: ['bulk-move', 'workspaces'],
    queryFn: () => workspaceService.getWorkspaces({ page: 1, limit: 50 }),
    enabled: open,
    staleTime: 15_000,
  })

  const workspaces = wsPage?.data || []

  useEffect(() => {
    if (open && mode === 'files' && !selectedWsId && workspaces.length > 0) {
      setSelectedWsId(workspaces[0].id)
    }
  }, [open, mode, selectedWsId, workspaces])

  const { data: foldersPage, isLoading: isFoldersLoading } = useQuery({
    queryKey: ['bulk-move', 'folders', selectedWsId],
    queryFn: () => workspaceService.getFolders(selectedWsId, { page: 1, limit: 100 }),
    enabled: open && mode === 'files' && Boolean(selectedWsId),
    staleTime: 15_000,
  })

  const folders = foldersPage?.data || []

  const filteredWorkspaces = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q || mode === 'files') return workspaces
    return workspaces.filter(
      (w) =>
        w.name.toLowerCase().includes(q) ||
        (w.description || '').toLowerCase().includes(q)
    )
  }, [workspaces, searchTerm, mode])

  const filteredFolders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase()
    if (!q || mode !== 'files') return folders
    return folders.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.description || '').toLowerCase().includes(q)
    )
  }, [folders, searchTerm, mode])

  const canConfirm =
    mode === 'folders'
      ? Boolean(selectedWsId) && selectedWsId !== currentWorkspaceId
      : Boolean(selectedWsId && selectedFolderId) &&
        selectedFolderId !== currentFolderId

  const handleConfirm = async () => {
    if (!canConfirm) return
    setErrorMsg(null)
    try {
      await onConfirm({
        targetWorkspaceId: selectedWsId,
        ...(mode === 'files' ? { targetFolderId: selectedFolderId } : {}),
      })
      onClose()
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : `Failed to move selected ${mode}.`
      )
    }
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay />
        <DialogContent className="max-w-xl p-0 overflow-hidden">
          {/* Header Band */}
          <div className="bg-gradient-to-r from-primary/12 via-accent/10 to-transparent border-b border-border/60 px-6 py-5">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm shrink-0">
                  <FolderInput className="h-5 w-5" />
                </div>
                <div className="text-left">
                  <DialogTitle>
                    Move {itemCount} {mode === 'files' ? (itemCount === 1 ? 'File' : 'Files') : itemCount === 1 ? 'Folder' : 'Folders'}
                  </DialogTitle>
                  <DialogDescription className="mb-0 mt-0.5">
                    {mode === 'files'
                      ? 'Choose a destination workspace and folder for the selected files.'
                      : 'Choose a destination workspace for the selected folders and all their files.'}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
          </div>

          <div className="p-6 space-y-4">
            {errorMsg && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                {errorMsg}
              </div>
            )}

            {/* Workspace picker (for files mode, select workspace first) */}
            {mode === 'files' && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  Target Workspace
                </label>
                <select
                  value={selectedWsId}
                  onChange={(e) => {
                    setSelectedWsId(e.target.value)
                    setSelectedFolderId('')
                  }}
                  className="w-full h-10 px-3 text-xs rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  {isWsLoading && <option value="">Loading workspaces...</option>}
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                      {w.id === currentWorkspaceId ? ' (Current)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Search Filter */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={
                  mode === 'files'
                    ? 'Filter destination folders...'
                    : 'Filter destination workspaces...'
                }
                className="w-full h-9 pl-9 pr-3 text-xs rounded-xl border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            {/* Destination List */}
            <div className="space-y-1.5 max-h-64 overflow-y-auto custom-scrollbar pr-1">
              {mode === 'folders' ? (
                isWsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <Spinner size="md" />
                  </div>
                ) : filteredWorkspaces.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground rounded-xl border border-dashed border-border">
                    No matching workspaces found.
                  </div>
                ) : (
                  filteredWorkspaces.map((ws) => {
                    const isCurrent = ws.id === currentWorkspaceId
                    const isSelected = ws.id === selectedWsId
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        disabled={isCurrent}
                        onClick={() => setSelectedWsId(ws.id)}
                        className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                          isCurrent
                            ? 'opacity-50 cursor-not-allowed bg-muted/30 border-border/60'
                            : isSelected
                              ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                              : 'border-border bg-card hover:bg-muted/50 hover:border-primary/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <WorkspaceEmblem
                            name={ws.name}
                            avatar={ws.avatar}
                            iconName={ws.iconName}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-foreground truncate">
                              {ws.name}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {ws.foldersCount} folder{ws.foldersCount === 1 ? '' : 's'}
                              {isCurrent ? ' • Current workspace' : ''}
                            </div>
                          </div>
                        </div>
                        {isSelected && !isCurrent && (
                          <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </button>
                    )
                  })
                )
              ) : isFoldersLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner size="md" />
                </div>
              ) : filteredFolders.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground rounded-xl border border-dashed border-border">
                  No accessible folders found in this workspace.
                </div>
              ) : (
                filteredFolders.map((folder) => {
                  const isCurrent = folder.id === currentFolderId
                  const isSelected = folder.id === selectedFolderId
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      disabled={isCurrent}
                      onClick={() => setSelectedFolderId(folder.id)}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-left transition-all ${
                        isCurrent
                          ? 'opacity-50 cursor-not-allowed bg-muted/30 border-border/60'
                          : isSelected
                            ? 'border-primary bg-primary/10 ring-1 ring-primary/40'
                            : 'border-border bg-card hover:bg-muted/50 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-xl border border-border/70 bg-muted/60 overflow-hidden flex items-center justify-center shrink-0">
                          {folder.avatar ? (
                            <img
                              src={folder.avatar}
                              alt={folder.name}
                              className="h-full w-full object-cover"
                            />
                          ) : folder.isPrivate ? (
                            <Lock className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <Folder className="h-4 w-4 text-primary" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground truncate">
                            {folder.name}
                          </div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {folder.filesCount} file{folder.filesCount === 1 ? '' : 's'}
                            {folder.isPrivate ? ' • Private' : ''}
                            {isCurrent ? ' • Current folder' : ''}
                          </div>
                        </div>
                      </div>
                      {isSelected && !isCurrent && (
                        <span className="h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  )
                })
              )}
            </div>

            <DialogFooter className="pt-2 border-t border-border/60 gap-2">
              <ThemeButton
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </ThemeButton>
              <ThemeButton
                type="button"
                variant="primary"
                size="sm"
                disabled={!canConfirm}
                isLoading={isSubmitting}
                loadingText="Moving..."
                leftIcon={<FolderInput className="h-3.5 w-3.5" />}
                onClick={() => void handleConfirm()}
              >
                Move {itemCount} {mode === 'files' ? (itemCount === 1 ? 'File' : 'Files') : itemCount === 1 ? 'Folder' : 'Folders'}
              </ThemeButton>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export default BulkMoveModal
