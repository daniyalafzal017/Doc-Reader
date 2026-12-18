import type { FC } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ThemeToggle,
  ThemeButton,
  ThemeAvatar,
  Tooltip,
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbMenu,
  type BreadcrumbMenuOption,
} from "@packages/library";
import { useUIStore } from "../../store/useUIStore";
import { useAuthStore } from "../../store/useAuthStore";
import { WORKSPACES, getOnlyMeFolder, mockDb } from "../../data/workspaces";
import {
  Search,
  Plus,
  UploadCloud,
  Bell,
  Command,
  PanelLeftClose,
  Layers,
  Sparkles,
  ShieldCheck,
  Folder,
  HardDrive,
  Trash2,
  Settings,
  Video,
  Briefcase,
  Lock,
} from "lucide-react";

interface NavbarProps {
  onOpenUpload?: () => void;
  onOpenCreateSpace?: () => void;
}

const SECONDARY_ROUTES: Record<
  string,
  { label: string; icon: React.ReactNode }
> = {
  "/storage": {
    label: "Storage Usage",
    icon: <HardDrive className="h-3.5 w-3.5" />,
  },
  "/trash": {
    label: "Trash",
    icon: <Trash2 className="h-3.5 w-3.5" />,
  },
  "/settings": {
    label: "Settings",
    icon: <Settings className="h-3.5 w-3.5" />,
  },
  "/meetings": {
    label: "Meetings",
    icon: <Video className="h-3.5 w-3.5" />,
  },
  "/manage-workspaces": {
    label: "Manage Workspaces",
    icon: <Briefcase className="h-3.5 w-3.5" />,
  },
};

export const Navbar: FC<NavbarProps> = ({
  onOpenUpload,
  onOpenCreateSpace,
}) => {
  const { theme, toggleTheme, isSidebarCollapsed, toggleSidebar } =
    useUIStore();
  const location = useLocation();
  const navigate = useNavigate();

  // Match /workspaces/:workspaceId(/folders/:folderId)?
  const wsMatch = location.pathname.match(
    /^\/workspaces\/([^/]+)(?:\/folders\/([^/]+))?/,
  );
  const routeWorkspaceId = wsMatch ? wsMatch[1] : null;
  const routeFolderId = wsMatch ? wsMatch[2] : null;

  const { user, setActivePortal } = useAuthStore();
  const userWorkspaces = user?.id ? mockDb.getWorkspacesByUserId(user.id) : [];
  const effectiveWorkspaces = userWorkspaces.length > 0 ? userWorkspaces : WORKSPACES;

  const currentWorkspace =
    effectiveWorkspaces.find((ws) => ws.id === routeWorkspaceId) || effectiveWorkspaces[0];

  const currentFolder = routeFolderId
    ? currentWorkspace.folders.find((f) => f.id === routeFolderId)
    : undefined;

  // Workspace options for clickable breadcrumb menu
  const workspaceOptions: BreadcrumbMenuOption[] = effectiveWorkspaces.map((ws) => {
    const WsIcon =
      ws.iconName === 'Sparkles'
        ? Sparkles
        : ws.iconName === 'ShieldCheck'
        ? ShieldCheck
        : Layers

    return {
      label: ws.name,
      value: ws.id,
      badge: `${ws.folders.length} folders`,
      icon: (
        <div
          className={`h-4 w-4 rounded flex items-center justify-center text-white shrink-0 ${ws.color.gradient}`}
        >
          <WsIcon className="h-2.5 w-2.5 stroke-[2.2]" />
        </div>
      ),
    }
  });

  // Sibling folder options for clickable folder breadcrumb menu
  const folderOptions: BreadcrumbMenuOption[] = currentWorkspace.folders.map(
    (f) => ({
      label: f.name,
      value: f.id,
      badge: `${f.filesCount} files`,
      icon: f.isPrivate ? (
        <Lock className="h-3.5 w-3.5" />
      ) : (
        <Folder className="h-3.5 w-3.5" />
      ),
    }),
  );

  const secondaryTabInfo = Object.entries(SECONDARY_ROUTES).find(([prefix]) =>
    location.pathname.startsWith(prefix),
  )?.[1];

  return (
    <header className="h-16 shrink-0 border-b border-border bg-background px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
      {/* Left: Sidebar Toggle Button + Reusable Clickable Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Toggle Button for Desktop & Mobile */}
        <Tooltip
          content={isSidebarCollapsed ? "Open Sidebar" : "Collapse Sidebar"}
        >
          <button
            onClick={toggleSidebar}
            className="h-9 w-9 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-all shrink-0"
            title={isSidebarCollapsed ? "Open Sidebar" : "Collapse Sidebar"}
          >
            <PanelLeftClose
              className={`h-4 w-4 transition-transform duration-200 ${
                isSidebarCollapsed ? "rotate-180" : ""
              }`}
            />
          </button>
        </Tooltip>

        <span className="h-5 w-px bg-border/60 shrink-0" />

        {/* Clickable Breadcrumbs with Interactive Menus */}
        <Breadcrumb className="min-w-0">
          <BreadcrumbList className="flex-nowrap">
            {/* Root item: Workspaces */}
            <BreadcrumbItem className="hidden sm:inline-flex">
              <BreadcrumbLink
                onClick={() =>
                  navigate(
                    `/workspaces/${currentWorkspace.id}/folders/${getOnlyMeFolder(currentWorkspace).id}`,
                  )
                }
              >
                Workspaces
              </BreadcrumbLink>
            </BreadcrumbItem>

            <BreadcrumbSeparator className="hidden sm:inline-flex" />

            {/* Workspace item with clickable menu to switch workspaces */}
            <BreadcrumbItem>
              {(() => {
                const CurrentWsIcon =
                  currentWorkspace.iconName === 'Sparkles'
                    ? Sparkles
                    : currentWorkspace.iconName === 'ShieldCheck'
                    ? ShieldCheck
                    : Layers;

                return (
                  <BreadcrumbMenu
                    label={currentWorkspace.name}
                    icon={
                      <div
                        className={`h-4 w-4 rounded flex items-center justify-center text-white shrink-0 shadow-xs ${currentWorkspace.color.gradient}`}
                      >
                        <CurrentWsIcon className="h-2.5 w-2.5 stroke-[2.2]" />
                      </div>
                    }
                    options={workspaceOptions}
                    activeValue={currentWorkspace.id}
                    onSelect={(opt) => {
                      const ws =
                        WORKSPACES.find((w) => w.id === opt.value) ||
                        currentWorkspace;
                      navigate(
                        `/workspaces/${ws.id}/folders/${getOnlyMeFolder(ws).id}`,
                      );
                    }}
                    onClickLabel={() =>
                      navigate(
                        `/workspaces/${currentWorkspace.id}/folders/${getOnlyMeFolder(currentWorkspace).id}`,
                      )
                    }
                  />
                );
              })()}
            </BreadcrumbItem>

            {/* Folder level (if active route has folder) */}
            {currentFolder && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbMenu
                    label={currentFolder.name}
                    icon={
                      currentFolder.isPrivate ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Folder className="h-3.5 w-3.5" />
                      )
                    }
                    options={folderOptions}
                    activeValue={currentFolder.id}
                    onSelect={(opt) =>
                      navigate(
                        `/workspaces/${currentWorkspace.id}/folders/${opt.value}`,
                      )
                    }
                    onClickLabel={() =>
                      navigate(
                        `/workspaces/${currentWorkspace.id}/folders/${currentFolder.id}`,
                      )
                    }
                  />
                </BreadcrumbItem>
              </>
            )}

            {/* Bottom tabs level (Storage, Trash, Settings, Meeting) */}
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
      </div>

      {/* Middle / Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Global Search Bar */}
        <div className="relative w-36 sm:w-56 lg:w-72">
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

        {/* Quick Action: New Folder / Space */}
        <ThemeButton
          variant="primary"
          size="sm"
          className="hidden md:inline-flex text-xs h-9"
          leftIcon={<Plus className="h-3.5 w-3.5" />}
          onClick={
            onOpenCreateSpace || (() => alert("Create New Folder prompt"))
          }
        >
          New Folder
        </ThemeButton>

        {/* Quick Action: Upload */}
        <ThemeButton
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex text-xs h-9"
          leftIcon={<UploadCloud className="h-3.5 w-3.5" />}
          onClick={onOpenUpload || (() => alert("Upload File prompt"))}
        >
          Upload
        </ThemeButton>

        <div className="h-5 w-px bg-border/60 hidden sm:block" />

        {/* Admin Console Switch (visible to admin / superadmin users) */}
        {(user?.role === "admin" || user?.role === "superadmin") && (
          <ThemeButton
            variant="outline"
            size="sm"
            className="text-xs h-9"
            leftIcon={<ShieldCheck className="h-3.5 w-3.5" />}
            onClick={() => {
              setActivePortal("admin");
              navigate("/admin");
            }}
          >
            <span className="hidden sm:inline">Admin Console</span>
            <span className="sm:hidden">Admin</span>
          </ThemeButton>
        )}

        {/* Notification Bell */}
        <button
          onClick={() =>
            alert("All workspace systems operational. No unread alerts.")
          }
          className="h-9 w-9 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors relative"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-primary" />
        </button>

        {/* Theme Toggle */}
        <ThemeToggle theme={theme} onToggle={toggleTheme} />

        {/* User Profile Avatar */}
        <ThemeAvatar
          src={user?.avatar}
          name={user?.name || "User"}
          size="sm"
          className="cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all ml-0.5"
          onClick={() => navigate("/settings")}
          title={`${user?.name || "User"} • Click for Settings`}
        />
      </div>
    </header>
  );
};
