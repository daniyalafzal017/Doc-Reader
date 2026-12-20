import { useState, useRef, type FC, type FormEvent, type ChangeEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ThemeToggle,
  ThemeButton,
  ThemeInput,
  ThemeAvatar,
  Tooltip,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbMenu,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  Switch,
  type BreadcrumbMenuOption,
} from '@packages/library'
import { useUIStore } from '../../store/useUIStore'
import { useAuthStore } from '../../store/useAuthStore'
import {
  useWorkspaceFolders,
  useWorkspaces,
} from '../../features/workspace/hooks/useWorkspace'
import { workspaceService } from '../../features/workspace/services/workspaceService'
import { folderService } from '../../features/folders/services/folderService'
import { contentService } from '../../features/content/services/contentService'
import { NotificationBell } from '../../features/notifications/components/NotificationBell'
import { WorkspaceEmblem } from '../../features/workspace/components/WorkspaceEmblem'
import { AgenticDrawer } from '../../features/agent/components/AgenticDrawer'
import { queryKeys } from '../../config/queryKeys'
import { appRoutes, matchesRef } from '../../utils/routes'
import {
  Search,
  Plus,
  UploadCloud,
  Command,
  PanelLeftClose,
  ShieldCheck,
  Folder,
  FileText,
  HardDrive,
  Trash2,
  Settings,
  Video,
  Briefcase,
  Lock,
  User,
  Users,
} from 'lucide-react'

interface NavbarProps {
  onOpenUpload?: () => void
  onOpenCreateSpace?: () => void
}

const SECONDARY_ROUTES: Record<
  string,
  { label: string; icon: React.ReactNode }
> = {
  '/storage': {
    label: 'Storage Usage',
    icon: <HardDrive className="h-3.5 w-3.5" />,
  },
  '/trash': {
    label: 'Trash',
    icon: <Trash2 className="h-3.5 w-3.5" />,
  },
  '/settings': {
    label: 'Settings',
    icon: <Settings className="h-3.5 w-3.5" />,
  },
  '/profile': {
    label: 'My Profile',
    icon: <User className="h-3.5 w-3.5" />,
  },
  '/users': {
    label: 'People',
    icon: <Users className="h-3.5 w-3.5" />,
  },
  '/meetings': {
    label: 'Meetings',
    icon: <Video className="h-3.5 w-3.5" />,
  },
  '/manage-workspaces': {
    label: 'Manage Workspaces',
    icon: <Briefcase className="h-3.5 w-3.5" />,
  },
}

export const Navbar: FC<NavbarProps> = ({
  onOpenUpload,
  onOpenCreateSpace,
}) => {
  const { theme, toggleTheme, isSidebarCollapsed, toggleSidebar } = useUIStore()
  const { user, setActivePortal } = useAuthStore()
  const { workspaces } = useWorkspaces({ page: 1, limit: 25 })
  const queryClient = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [showNewFolderDialog, setShowNewFolderDialog] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [folderDescription, setFolderDescription] = useState('')
  const [folderPrivate, setFolderPrivate] = useState(false)
  const [isCreatingFolder, setIsCreatingFolder] = useState(false)
  const [isUploading, setIsUploading] = useState(false)

  const opaqueMatch = location.pathname.match(
    /^\/s\/([^/]+)(?:\/f\/([^/]+))?(?:\/c\/([^/]+))?/
  )
  const legacyMatch = location.pathname.match(
    /^\/workspaces\/([^/]+)(?:\/folders\/([^/]+))?(?:\/files\/([^/]+))?/
  )
  const wsMatch = opaqueMatch || legacyMatch
  const routeWorkspaceId = wsMatch ? decodeURIComponent(wsMatch[1]) : null
  const routeFolderId = wsMatch && wsMatch[2] ? decodeURIComponent(wsMatch[2]) : null
  const routeFileId = wsMatch && wsMatch[3] ? decodeURIComponent(wsMatch[3]) : null

  const { data: currentContentFile } = useQuery({
    queryKey: queryKeys.documents.detail(routeFileId || undefined),
    queryFn: () => contentService.getFileById(routeFileId!),
    enabled: Boolean(routeFileId),
  })

  const currentWorkspace =
    workspaces.find((ws) => matchesRef(ws, routeWorkspaceId)) || workspaces[0]

  const { folders: currentWorkspaceFolders } = useWorkspaceFolders(
    currentWorkspace?.id,
    { page: 1, limit: 50 },
    Boolean(currentWorkspace?.id)
  )

  const currentFolder =
    currentWorkspace && routeFolderId
      ? currentWorkspaceFolders.find((f) => matchesRef(f, routeFolderId))
      : currentWorkspace
        ? currentWorkspaceFolders.find((f) => f.id === currentWorkspace.defaultFolderId) ||
          currentWorkspaceFolders[0]
        : undefined

  const workspaceOptions: BreadcrumbMenuOption[] = workspaces.map((ws) => ({
    label: ws.name,
    value: ws.id,
    badge: `${ws.foldersCount} folders`,
    icon: (
      <WorkspaceEmblem
        name={ws.name}
        avatar={ws.avatar}
        iconName={ws.iconName}
        size="xs"
      />
    ),
  }))

  const folderOptions: BreadcrumbMenuOption[] = currentWorkspace
    ? currentWorkspaceFolders.map((f) => ({
        label: f.name,
        value: f.id,
        badge: `${f.filesCount} files`,
        icon: f.avatar ? (
          <img
            src={f.avatar}
            alt={f.name}
            className="h-3.5 w-3.5 rounded object-cover shrink-0 border border-border/50"
          />
        ) : f.isPrivate ? (
          <Lock className="h-3.5 w-3.5" />
        ) : (
          <Folder className="h-3.5 w-3.5" />
        ),
      }))
    : []

  const secondaryTabInfo = Object.entries(SECONDARY_ROUTES).find(([prefix]) =>
    location.pathname.startsWith(prefix)
  )?.[1]

  const handleCreateFolder = async (e: FormEvent) => {
    e.preventDefault()
    if (!currentWorkspace || !folderName.trim()) return
    setIsCreatingFolder(true)
    try {
      const created = await workspaceService.createFolder(currentWorkspace.id, {
        name: folderName.trim(),
        description: folderDescription.trim(),
        isPrivate: folderPrivate,
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.folders.byWorkspaceAll(currentWorkspace.id),
      })
      setShowNewFolderDialog(false)
      setFolderName('')
      setFolderDescription('')
      setFolderPrivate(false)
      navigate(appRoutes.folder(currentWorkspace, created))
    } finally {
      setIsCreatingFolder(false)
    }
  }

  const handleUploadSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !currentWorkspace || !currentFolder) return
    setIsUploading(true)
    try {
      await folderService.uploadFile(currentFolder.id, {
        workspaceId: currentWorkspace.id,
        file,
      })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.folders.detail(currentFolder.id),
      })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.folders.docsAll(currentFolder.id),
      })
      await queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
      await queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
      navigate(appRoutes.folder(currentWorkspace, currentFolder))
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <header className="h-14 sm:h-16 shrink-0 border-b border-border bg-background px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-20 overflow-x-clip">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={(e) => void handleUploadSelected(e)}
      />

      {/* Left: Sidebar Toggle Button + Breadcrumb */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <Tooltip
          content={isSidebarCollapsed ? 'Open Sidebar' : 'Collapse Sidebar'}
        >
          <button
            onClick={toggleSidebar}
            className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg border border-border bg-card text-foreground/80 hover:text-foreground hover:bg-muted flex items-center justify-center transition-all shrink-0"
            title={isSidebarCollapsed ? 'Open Sidebar' : 'Collapse Sidebar'}
          >
            <PanelLeftClose
              className={`h-4 w-4 transition-transform duration-200 ${
                isSidebarCollapsed ? 'rotate-180' : ''
              }`}
            />
          </button>
        </Tooltip>

        <span className="h-5 w-px bg-border/60 shrink-0 hidden sm:block" />

        {currentWorkspace ? (
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap">
              <BreadcrumbItem className="hidden sm:inline-flex">
                <BreadcrumbLink
                  onClick={() => navigate('/manage-workspaces')}
                >
                  Workspaces
                </BreadcrumbLink>
              </BreadcrumbItem>

              <BreadcrumbSeparator className="hidden sm:inline-flex" />

              <BreadcrumbItem>
                <BreadcrumbMenu
                  label={currentWorkspace.name}
                  icon={
                    <WorkspaceEmblem
                      name={currentWorkspace.name}
                      avatar={currentWorkspace.avatar}
                      iconName={currentWorkspace.iconName}
                      size="xs"
                    />
                  }
                  options={workspaceOptions}
                  activeValue={currentWorkspace.id}
                  onSelect={(opt) => {
                    const ws =
                      workspaces.find((w) => w.id === opt.value) ||
                      currentWorkspace
                    if (ws.defaultFolderRef || ws.defaultFolderId) {
                      navigate(
                        appRoutes.folder(ws, ws.defaultFolderRef || ws.defaultFolderId || '')
                      )
                    } else {
                      navigate(appRoutes.workspaceOverview(ws))
                    }
                  }}
                  onClickLabel={() =>
                    navigate(appRoutes.workspaceOverview(currentWorkspace))
                  }
                />
              </BreadcrumbItem>

              {routeFolderId && currentFolder && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbMenu
                      label={currentFolder.name}
                      icon={
                        currentFolder.avatar ? (
                          <img
                            src={currentFolder.avatar}
                            alt={currentFolder.name}
                            className="h-3.5 w-3.5 rounded object-cover shrink-0 border border-border/50"
                          />
                        ) : currentFolder.isPrivate ? (
                          <Lock className="h-3.5 w-3.5" />
                        ) : (
                          <Folder className="h-3.5 w-3.5" />
                        )
                      }
                      options={folderOptions}
                      activeValue={currentFolder.id}
                      onSelect={(opt) => {
                        const targetFld =
                          currentWorkspaceFolders.find((f) => f.id === opt.value) ||
                          opt.value
                        navigate(appRoutes.folder(currentWorkspace, targetFld))
                      }}
                      onClickLabel={() =>
                        navigate(appRoutes.folder(currentWorkspace, currentFolder))
                      }
                    />
                  </BreadcrumbItem>
                </>
              )}

              {routeFileId && currentContentFile && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage className="flex items-center gap-1.5 max-w-[180px] sm:max-w-[260px] truncate">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{currentContentFile.name}</span>
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}

              {secondaryTabInfo && (
                <>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    <BreadcrumbPage className="flex items-center gap-1.5">
                      {secondaryTabInfo.icon}
                      <span>{secondaryTabInfo.label}</span>
                    </BreadcrumbPage>
                  </BreadcrumbItem>
                </>
              )}
            </BreadcrumbList>
          </Breadcrumb>
        ) : (
          <span className="text-xs font-semibold text-muted-foreground">
            {secondaryTabInfo?.label || 'Workspaces'}
          </span>
        )}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <div className="relative hidden sm:block sm:w-48 md:w-56 lg:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search..."
            className="w-full h-9 pl-9 pr-8 text-xs rounded-lg border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
          />
          <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground bg-muted/60 rounded border border-border/60">
            <Command className="h-2.5 w-2.5" /> K
          </kbd>
        </div>

        <ThemeButton
          variant="primary"
          size="sm"
          className="hidden md:inline-flex text-xs h-9"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          disabled={!currentWorkspace}
          onClick={onOpenCreateSpace || (() => setShowNewFolderDialog(true))}
        >
          New Folder
        </ThemeButton>

        <ThemeButton
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex text-xs h-9"
          leftIcon={<UploadCloud className="h-3.5 w-3.5" />}
          isLoading={isUploading}
          disabled={!currentFolder}
          onClick={onOpenUpload || (() => fileInputRef.current?.click())}
        >
          Upload
        </ThemeButton>

        <div className="h-5 w-px bg-border/60 hidden sm:block" />

        {(user?.role === 'admin' || user?.role === 'superadmin') && (
          <ThemeButton
            variant="outline"
            size="sm"
            className="text-xs h-8 sm:h-9 px-2 sm:px-3"
            leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
            onClick={() => {
              setActivePortal('admin')
              navigate('/admin')
            }}
          >
            <span className="hidden md:inline">Admin Console</span>
            <span className="hidden sm:inline md:hidden">Admin</span>
          </ThemeButton>
        )}

        <NotificationBell />

        <ThemeToggle theme={theme} onToggle={toggleTheme} />

        <ThemeAvatar
          src={user?.avatar}
          name={user?.name || 'User'}
          size="sm"
          className="cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all ml-0.5"
          onClick={() => navigate('/profile')}
          title={`${user?.name || 'User'} • View Profile`}
        />
      </div>

      <Dialog.Root
        open={showNewFolderDialog}
        onOpenChange={setShowNewFolderDialog}
      >
        <Dialog.Portal>
          <Dialog.Overlay />
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Folder</DialogTitle>
              <DialogDescription>
                Add a new folder to {currentWorkspace?.name || 'workspace'}.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <ThemeInput
                label="Folder Name"
                placeholder="e.g. Architecture Docs"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                required
              />
              <ThemeInput
                label="Description"
                placeholder="Folder description"
                value={folderDescription}
                onChange={(e) => setFolderDescription(e.target.value)}
              />
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 p-3">
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    Private Folder
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Restrict access to invited folder members
                  </div>
                </div>
                <Switch
                  checked={folderPrivate}
                  onCheckedChange={setFolderPrivate}
                />
              </div>
              <DialogFooter>
                <ThemeButton
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNewFolderDialog(false)}
                >
                  Cancel
                </ThemeButton>
                <ThemeButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isLoading={isCreatingFolder}
                >
                  Create Folder
                </ThemeButton>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog.Portal>
      </Dialog.Root>
      <AgenticDrawer
        context={{
          workspaceId: currentWorkspace?.id ?? null,
          workspaceName: currentWorkspace?.name ?? null,
          folderId: routeFolderId ? (currentFolder?.id ?? null) : null,
          folderName: routeFolderId ? (currentFolder?.name ?? null) : null,
          fileId: routeFileId ? (currentContentFile?.id ?? null) : null,
          fileName: routeFileId ? (currentContentFile?.name ?? null) : null,
        }}
      />
    </header>
  )
}
