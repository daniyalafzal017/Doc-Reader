import { type FC, type FormEvent, useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  Logo,
  ThemeButton,
  ThemeInput,
  ThemeAvatar,
  LogoutConfirmationDialog,
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Switch,
  Spinner,
  cn,
} from '@packages/library'
import { useAuthStore } from '../../store/useAuthStore'
import { useAuth } from '../../features/login/hooks/useAuth'
import {
  useWorkspaceFolders,
  useWorkspaces,
} from '../../features/workspace/hooks/useWorkspace'
import { workspaceService } from '../../features/workspace/services/workspaceService'
import { folderService } from '../../features/folders/services/folderService'
import { useStorage } from '../../features/storage/hooks/useStorage'
import { useTrash } from '../../features/trash/hooks/useTrash'
import { queryKeys } from '../../config/queryKeys'
import { WorkspaceEmblem } from '../../features/workspace/components/WorkspaceEmblem'
import { EntityMediaPicker } from '../../features/workspace/components/WorkspaceMediaPickerFields'
import { appRoutes, matchesRef } from '../../utils/routes'
import type { WorkspaceFolder } from '../../types/models'
import {
  Layers,
  Folder,
  HardDrive,
  Trash2,
  Settings,
  Video,
  Briefcase,
  Users,
  LogOut,
  Plus,
  Lock,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

interface SidebarProps {
  onCloseMobile?: () => void
  onToggleCollapse?: () => void
  isCollapsed?: boolean
}

interface SidebarWorkspaceFoldersProps {
  workspace: { id: string; ref?: string }
  isOpen: boolean
  routeWorkspaceParam: string | null
  routeFolderParam: string | null
  onSelectFolder: (workspace: { id: string; ref?: string }, folder: WorkspaceFolder) => void
  onAddFolder: (workspaceId: string) => void
}

const SidebarWorkspaceFolders: FC<SidebarWorkspaceFoldersProps> = ({
  workspace,
  isOpen,
  routeWorkspaceParam,
  routeFolderParam,
  onSelectFolder,
  onAddFolder,
}) => {
  const workspaceId = workspace.id
  const [folderPage, setFolderPage] = useState(1)
  const { folders, pagination, isLoading } = useWorkspaceFolders(
    workspaceId,
    { page: folderPage, limit: 15 },
    isOpen
  )

  return (
    <div className="space-y-0.5 pl-2 border-l-2 border-border/60 ml-3">
      {isLoading ? (
        <div className="flex items-center gap-2 px-2.5 py-2 text-[11px] text-muted-foreground">
          <Spinner size="sm" />
          <span>Loading folders...</span>
        </div>
      ) : (
        folders.map((folder) => {
          const isFolderActive =
            matchesRef(workspace, routeWorkspaceParam) &&
            matchesRef(folder, routeFolderParam)

          return (
            <button
              key={folder.id}
              onClick={() => onSelectFolder(workspace, folder)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all group ${
                isFolderActive
                  ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                  : 'text-foreground/75 hover:text-foreground hover:bg-muted/70'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {folder.avatar ? (
                  <img
                    src={folder.avatar}
                    alt={folder.name}
                    className="h-4 w-4 rounded object-cover shrink-0 border border-border/50"
                  />
                ) : folder.isPrivate ? (
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Folder className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate text-left">{folder.name}</span>
                {folder.isPrivate && (
                  <span
                    className={`text-[9px] px-1 py-0.2 rounded font-semibold uppercase tracking-wider ${
                      isFolderActive
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-muted text-muted-foreground border border-border/60'
                    }`}
                  >
                    Private
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded shrink-0 ml-1.5 font-medium ${
                  isFolderActive
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'text-muted-foreground bg-muted/60'
                }`}
              >
                {folder.filesCount}
              </span>
            </button>
          )
        })
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between px-2 py-1 text-[10px] text-muted-foreground">
          <button
            type="button"
            disabled={!pagination.hasPrevPage}
            onClick={() => setFolderPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-0.5 hover:text-foreground disabled:opacity-40"
          >
            <ChevronLeft className="h-3 w-3" /> Prev
          </button>
          <span>
            {pagination.page}/{pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => setFolderPage((p) => p + 1)}
            className="inline-flex items-center gap-0.5 hover:text-foreground disabled:opacity-40"
          >
            Next <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      )}

      <button
        onClick={() => onAddFolder(workspaceId)}
        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
      >
        <Plus className="h-3 w-3" />
        <span className="text-[11px]">Add Folder</span>
      </button>
    </div>
  )
}

export const Sidebar: FC<SidebarProps> = ({ onCloseMobile }) => {
  const { user } = useAuthStore()
  const { logout } = useAuth()
  const [wsPage, setWsPage] = useState(1)
  const {
    workspaces,
    pagination: workspacesPagination,
    createWorkspace,
    isCreatingWorkspace,
  } = useWorkspaces({ page: wsPage, limit: 15 })
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()

  const opaqueMatch = location.pathname.match(
    /^\/s\/([^/]+)(?:\/f\/([^/]+))?/
  )
  const legacyMatch = location.pathname.match(
    /^\/workspaces\/([^/]+)(?:\/folders\/([^/]+))?/
  )
  const wsMatch = opaqueMatch || legacyMatch
  const routeWorkspaceParam = wsMatch ? decodeURIComponent(wsMatch[1]) : null
  const routeFolderParam = wsMatch && wsMatch[2] ? decodeURIComponent(wsMatch[2]) : null

  const activeWorkspace =
    workspaces.find((w) => matchesRef(w, routeWorkspaceParam)) || workspaces[0]
  const currentWorkspaceId = activeWorkspace?.id || null
  const { metrics } = useStorage(activeWorkspace?.id)
  const { items: trashItems, pagination: trashPagination } = useTrash(
    activeWorkspace?.id,
    { page: 1, limit: 1 }
  )

  const isMeetingsActive = location.pathname.startsWith('/meetings')
  const isUsersActive = location.pathname.startsWith('/users')
  const isManageWorkspacesActive = location.pathname.startsWith('/manage-workspaces')
  const isTrashActive = location.pathname.startsWith('/trash')
  const isSettingsActive = location.pathname.startsWith('/settings')
  const isStorageActive = location.pathname.startsWith('/storage')

  const [openWorkspaceAccordion, setOpenWorkspaceAccordion] = useState<string>(
    currentWorkspaceId || workspaces[0]?.id || ''
  )
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  // New Workspace modal
  const [showNewWorkspaceModal, setShowNewWorkspaceModal] = useState(false)
  const [newWsName, setNewWsName] = useState('')
  const [newWsDescription, setNewWsDescription] = useState('')
  const [croppedWsAvatarFile, setCroppedWsAvatarFile] = useState<File | null>(null)
  const [croppedWsAvatarPreview, setCroppedWsAvatarPreview] = useState<string | null>(null)
  const [croppedWsBannerFile, setCroppedWsBannerFile] = useState<File | null>(null)
  const [croppedWsBannerPreview, setCroppedWsBannerPreview] = useState<string | null>(null)
  const [isUploadingNewWsMedia, setIsUploadingNewWsMedia] = useState(false)

  // New Folder modal
  const [newFolderWsId, setNewFolderWsId] = useState<string | null>(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [newFolderDescription, setNewFolderDescription] = useState('')
  const [newFolderPrivate, setNewFolderPrivate] = useState(false)
  const [croppedFolderAvatarFile, setCroppedFolderAvatarFile] = useState<File | null>(null)
  const [croppedFolderAvatarPreview, setCroppedFolderAvatarPreview] = useState<string | null>(null)
  const [croppedFolderBannerFile, setCroppedFolderBannerFile] = useState<File | null>(null)
  const [croppedFolderBannerPreview, setCroppedFolderBannerPreview] = useState<string | null>(null)
  const [isCreatingFolder, setIsCreatingFolder] = useState(false)

  useEffect(() => {
    if (currentWorkspaceId) {
      setOpenWorkspaceAccordion(currentWorkspaceId)
    } else if (!openWorkspaceAccordion && workspaces[0]?.id) {
      setOpenWorkspaceAccordion(workspaces[0].id)
    }
  }, [currentWorkspaceId, workspaces, openWorkspaceAccordion])

  const handleSelectWorkspace = (workspaceId: string) => {
    setOpenWorkspaceAccordion(workspaceId)
    const ws = workspaces.find((w) => w.id === workspaceId)
    if (ws && (ws.defaultFolderRef || ws.defaultFolderId)) {
      navigate(appRoutes.folder(ws, ws.defaultFolderRef || ws.defaultFolderId || ''))
    } else if (ws) {
      navigate(appRoutes.workspaceOverview(ws))
    } else {
      navigate(appRoutes.workspaceOverview(workspaceId))
    }
    if (onCloseMobile) onCloseMobile()
  }

  const handleSelectFolder = (
    workspace: { id: string; ref?: string },
    folder: WorkspaceFolder
  ) => {
    navigate(appRoutes.folder(workspace, folder))
    if (onCloseMobile) onCloseMobile()
  }

  const handleNav = (path: string) => {
    navigate(path)
    if (onCloseMobile) onCloseMobile()
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  const handleCreateWorkspaceSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!newWsName.trim()) return
    setIsUploadingNewWsMedia(true)
    try {
      const created = await createWorkspace({
        name: newWsName.trim(),
        description: newWsDescription.trim(),
      })
      if (croppedWsAvatarFile || croppedWsBannerFile) {
        await Promise.all([
          croppedWsAvatarFile
            ? workspaceService.uploadWorkspaceAvatar(created.id, croppedWsAvatarFile)
            : Promise.resolve(),
          croppedWsBannerFile
            ? workspaceService.uploadWorkspaceCover(created.id, croppedWsBannerFile)
            : Promise.resolve(),
        ])
        await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      }
      if (croppedWsAvatarPreview) URL.revokeObjectURL(croppedWsAvatarPreview)
      if (croppedWsBannerPreview) URL.revokeObjectURL(croppedWsBannerPreview)
      setShowNewWorkspaceModal(false)
      setNewWsName('')
      setNewWsDescription('')
      setCroppedWsAvatarFile(null)
      setCroppedWsAvatarPreview(null)
      setCroppedWsBannerFile(null)
      setCroppedWsBannerPreview(null)
      if (created.defaultFolderRef || created.defaultFolderId) {
        navigate(
          appRoutes.folder(created, created.defaultFolderRef || created.defaultFolderId || '')
        )
      } else {
        navigate(appRoutes.workspaceOverview(created))
      }
      if (onCloseMobile) onCloseMobile()
    } finally {
      setIsUploadingNewWsMedia(false)
    }
  }

  const handleCreateFolderSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!newFolderWsId || !newFolderName.trim()) return
    setIsCreatingFolder(true)
    try {
      const created = await workspaceService.createFolder(newFolderWsId, {
        name: newFolderName.trim(),
        description: newFolderDescription.trim(),
        isPrivate: newFolderPrivate,
      })
      if (croppedFolderAvatarFile || croppedFolderBannerFile) {
        await Promise.all([
          croppedFolderAvatarFile
            ? folderService.uploadFolderAvatar(created.id, croppedFolderAvatarFile)
            : Promise.resolve(),
          croppedFolderBannerFile
            ? folderService.uploadFolderCover(created.id, croppedFolderBannerFile)
            : Promise.resolve(),
        ])
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.folders.byWorkspaceAll(newFolderWsId),
      })
      if (croppedFolderAvatarPreview) URL.revokeObjectURL(croppedFolderAvatarPreview)
      if (croppedFolderBannerPreview) URL.revokeObjectURL(croppedFolderBannerPreview)
      const targetWs = workspaces.find((w) => w.id === newFolderWsId) || newFolderWsId
      setNewFolderWsId(null)
      setNewFolderName('')
      setNewFolderDescription('')
      setNewFolderPrivate(false)
      setCroppedFolderAvatarFile(null)
      setCroppedFolderAvatarPreview(null)
      setCroppedFolderBannerFile(null)
      setCroppedFolderBannerPreview(null)
      navigate(appRoutes.folder(targetWs, created))
      if (onCloseMobile) onCloseMobile()
    } finally {
      setIsCreatingFolder(false)
    }
  }

  const storagePct = metrics ? Math.min(100, Math.max(0, metrics.percentageUsed)) : 0
  const workspacesCountBadge = workspacesPagination?.total ?? workspaces.length
  const trashCountBadge = trashPagination?.total ?? trashItems.length

  return (
    <aside className="w-full h-full bg-card flex flex-col justify-between select-none overflow-hidden border-r border-border">
      {/* Top Header & Branding */}
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="h-16 px-5 border-b border-border flex items-center justify-between shrink-0">
          <Logo size="sm" showSubtitle subtitleText="Workspace Platform" />

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="md:hidden h-8 w-8 rounded-lg border border-border text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
              title="Close Sidebar"
            >
              ✕
            </button>
          )}
        </div>

        {/* Section Header: Workspaces */}
        <div className="px-4 pt-4 pb-2 flex items-center justify-between shrink-0">
          <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
            <div className="h-4 w-4 rounded-md bg-primary/15 text-primary flex items-center justify-center shadow-xs">
              <Layers className="h-2.5 w-2.5" />
            </div>
            Workspaces
          </span>
          <button
            onClick={() => setShowNewWorkspaceModal(true)}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground flex items-center gap-0.5 transition-colors"
            title="Create Workspace"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        </div>

        {/* Workspaces Accordion Navigation Area */}
        <div className="px-3 flex-1 overflow-y-auto min-h-0 custom-scrollbar scrollbar-thin scrollbar-thumb-border/40 scrollbar-track-transparent space-y-1">
          {workspaces.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground space-y-2">
              <p>No workspaces yet.</p>
              <ThemeButton
                size="sm"
                variant="outline"
                className="w-full text-xs"
                onClick={() => setShowNewWorkspaceModal(true)}
              >
                Create Workspace
              </ThemeButton>
            </div>
          ) : (
            <div className="space-y-2">
              <Accordion
                type="single"
                collapsible
                value={openWorkspaceAccordion}
                onValueChange={(val) => setOpenWorkspaceAccordion(val || '')}
                className="space-y-1.5"
              >
                {workspaces.map((ws) => {
                  const isWsCurrent = currentWorkspaceId === ws.id
                  const isWsOpen = openWorkspaceAccordion === ws.id

                  return (
                    <AccordionItem
                      key={ws.id}
                      value={ws.id}
                      className={cn(
                        'rounded-xl border transition-all overflow-hidden',
                        isWsCurrent
                          ? 'border-border bg-card shadow-xs'
                          : 'border-border/60 bg-muted/40 hover:bg-muted/70 hover:border-border'
                      )}
                    >
                      <AccordionTrigger className="px-3 py-2.5 hover:bg-muted/40 transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <WorkspaceEmblem
                            name={ws.name}
                            avatar={ws.avatar}
                            iconName={ws.iconName}
                            size="sm"
                            active={isWsCurrent}
                            title={`Open ${ws.name}`}
                            onClick={(e) => {
                              e.stopPropagation()
                              handleSelectWorkspace(ws.id)
                            }}
                          />
                          <div className="flex flex-col min-w-0 text-left">
                            <span
                              onClick={(e) => {
                                e.stopPropagation()
                                handleSelectWorkspace(ws.id)
                              }}
                              className="text-xs font-bold truncate transition-colors text-foreground hover:underline cursor-pointer"
                            >
                              {ws.name}
                            </span>
                            <span className="text-[10px] text-muted-foreground truncate">
                              {ws.foldersCount} folder{ws.foldersCount === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>
                      </AccordionTrigger>

                      <AccordionContent className="px-2 pt-0.5 pb-2">
                        <SidebarWorkspaceFolders
                          workspace={ws}
                          isOpen={isWsOpen}
                          routeWorkspaceParam={routeWorkspaceParam}
                          routeFolderParam={routeFolderParam}
                          onSelectFolder={handleSelectFolder}
                          onAddFolder={(workspaceId) => setNewFolderWsId(workspaceId)}
                        />
                      </AccordionContent>
                    </AccordionItem>
                  )
                })}
              </Accordion>

              {workspacesPagination && workspacesPagination.totalPages > 1 && (
                <div className="flex items-center justify-between px-2 py-1 text-[10px] text-muted-foreground">
                  <button
                    type="button"
                    disabled={!workspacesPagination.hasPrevPage}
                    onClick={() => setWsPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-0.5 hover:text-foreground disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3 w-3" /> Prev
                  </button>
                  <span>
                    Page {workspacesPagination.page} of {workspacesPagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={!workspacesPagination.hasNextPage}
                    onClick={() => setWsPage((p) => p + 1)}
                    className="inline-flex items-center gap-0.5 hover:text-foreground disabled:opacity-40"
                  >
                    Next <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Section */}
      <div className="p-3 border-t border-border space-y-2 shrink-0 bg-card">
        <div className="space-y-0.5">
          <button
            onClick={() => handleNav('/meetings')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isMeetingsActive
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-foreground/75 hover:text-foreground hover:bg-muted/70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Video className="h-4 w-4" />
              <span>Meetings</span>
            </div>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                isMeetingsActive
                  ? 'bg-primary-foreground/20 text-primary-foreground'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              Live
            </span>
          </button>

          <button
            onClick={() => handleNav('/users')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isUsersActive
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-foreground/75 hover:text-foreground hover:bg-muted/70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Users className="h-4 w-4" />
              <span>People</span>
            </div>
          </button>

          <button
            onClick={() => handleNav('/manage-workspaces')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isManageWorkspacesActive
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-foreground/75 hover:text-foreground hover:bg-muted/70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Briefcase className="h-4 w-4" />
              <span>Manage Workspaces</span>
            </div>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                isManageWorkspacesActive
                  ? 'bg-primary-foreground/20 text-primary-foreground'
                  : 'text-muted-foreground bg-muted/60'
              }`}
            >
              {workspacesCountBadge}
            </span>
          </button>

          <button
            onClick={() => handleNav('/trash')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isTrashActive
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-foreground/75 hover:text-foreground hover:bg-muted/70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Trash2 className="h-4 w-4" />
              <span>Trash</span>
            </div>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                isTrashActive
                  ? 'bg-primary-foreground/20 text-primary-foreground'
                  : 'text-muted-foreground bg-muted/60'
              }`}
            >
              {trashCountBadge}
            </span>
          </button>

          <button
            onClick={() => handleNav('/settings')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isSettingsActive
                ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </div>
          </button>
        </div>

        {/* Storage Usage Widget */}
        <div
          onClick={() => handleNav('/storage')}
          className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
            isStorageActive
              ? 'border-border bg-muted ring-1 ring-border'
              : 'border-border bg-card hover:bg-muted/50'
          }`}
          title="View detailed storage breakdown"
        >
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-semibold text-foreground text-[11px]">
              <HardDrive className="h-3.5 w-3.5" />
              Storage Usage
            </span>
            <span className="text-[10px] font-bold text-muted-foreground">
              {metrics
                ? `${metrics.usedFormatted} / ${metrics.quotaFormatted}`
                : '0 B / 50 GB'}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: `${storagePct}%` }}
            />
          </div>
        </div>

        {/* User Pill & Sign Out */}
        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => handleNav('/profile')}
            className="flex items-center gap-2.5 min-w-0 text-left rounded-lg p-1 -ml-1 hover:bg-muted/50 transition-colors flex-1 mr-1"
            title="View & edit your profile"
          >
            <ThemeAvatar
              src={user?.avatar}
              name={user?.name || 'User'}
              size="lg"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-foreground truncate">
                {user?.name || 'User'}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                {user?.designation || user?.email || ''}
              </span>
            </div>
          </button>

          <ThemeButton
            variant="ghost"
            size="sm"
            onClick={() => setShowLogoutConfirm(true)}
            className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            title="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </ThemeButton>
        </div>
      </div>

      {/* Logout Confirmation Dialog */}
      <LogoutConfirmationDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false)
          void handleLogout()
        }}
        userName={user?.name}
        userEmail={user?.email}
      />

      {/* Upgraded Create Workspace Dialog */}
      <Dialog.Root
        open={showNewWorkspaceModal}
        onOpenChange={setShowNewWorkspaceModal}
      >
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent className="max-w-xl p-0 overflow-hidden">
            <div className="bg-gradient-to-r from-primary/12 via-accent/10 to-transparent border-b border-border/60 px-6 py-5">
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm shrink-0">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div className="text-left">
                    <DialogTitle>Create Workspace</DialogTitle>
                    <DialogDescription className="mb-0 mt-0.5">
                      Customize branding and launch a new collaborative workspace.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
            </div>
            <form onSubmit={handleCreateWorkspaceSubmit} className="p-6 space-y-4">
              <EntityMediaPicker
                entityType="workspace"
                previewTitle={newWsName}
                previewSubtitle="Pro Tenant"
                avatarPreviewUrl={croppedWsAvatarPreview}
                bannerPreviewUrl={croppedWsBannerPreview}
                onChangeAvatar={(file, preview) => {
                  setCroppedWsAvatarFile(file)
                  setCroppedWsAvatarPreview(preview)
                }}
                onChangeBanner={(file, preview) => {
                  setCroppedWsBannerFile(file)
                  setCroppedWsBannerPreview(preview)
                }}
              />
              <ThemeInput
                label="Workspace Name"
                placeholder="e.g. Engineering Docs"
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                required
              />
              <ThemeInput
                label="Description"
                placeholder="Short workspace summary"
                value={newWsDescription}
                onChange={(e) => setNewWsDescription(e.target.value)}
              />
              <DialogFooter className="pt-3 border-t border-border/60 gap-2">
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNewWorkspaceModal(false)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isCreatingWorkspace || isUploadingNewWsMedia}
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

      {/* Upgraded Create Folder Dialog */}
      <Dialog.Root
        open={Boolean(newFolderWsId)}
        onOpenChange={(open) => {
          if (!open) setNewFolderWsId(null)
        }}
      >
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
                    <DialogTitle>Create Folder</DialogTitle>
                    <DialogDescription className="mb-0 mt-0.5">
                      Add a branded folder with custom icon, cover, and privacy settings.
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>
            </div>
            <form onSubmit={handleCreateFolderSubmit} className="p-6 space-y-4">
              <EntityMediaPicker
                entityType="folder"
                previewTitle={newFolderName}
                previewSubtitle={newFolderPrivate ? 'Private' : 'Shared'}
                avatarPreviewUrl={croppedFolderAvatarPreview}
                bannerPreviewUrl={croppedFolderBannerPreview}
                onChangeAvatar={(file, preview) => {
                  setCroppedFolderAvatarFile(file)
                  setCroppedFolderAvatarPreview(preview)
                }}
                onChangeBanner={(file, preview) => {
                  setCroppedFolderBannerFile(file)
                  setCroppedFolderBannerPreview(preview)
                }}
              />
              <ThemeInput
                label="Folder Name"
                placeholder="e.g. Design Assets"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                required
              />
              <ThemeInput
                label="Description"
                placeholder="Folder description"
                value={newFolderDescription}
                onChange={(e) => setNewFolderDescription(e.target.value)}
              />
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    Private Folder
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Only invited collaborators can access
                  </div>
                </div>
                <Switch
                  checked={newFolderPrivate}
                  onCheckedChange={setNewFolderPrivate}
                />
              </div>
              <DialogFooter className="pt-3 border-t border-border/60 gap-2">
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setNewFolderWsId(null)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isCreatingFolder}
                  loadingText="Creating..."
                  leftIcon={<Plus className="h-4 w-4" />}
                >
                  Create Folder
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>
    </aside>
  )
}
