import { type FC, useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Logo,
  ThemeButton,
  ThemeAvatar,
  LogoutConfirmationDialog,
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  cn,
} from "@packages/library";
import { useAuthStore } from "../../store/useAuthStore";
import {
  WORKSPACES,
  getOnlyMeFolder,
  mockDb,
  type WorkspaceFolder,
} from "../../data/workspaces";
import {
  Layers,
  Sparkles,
  ShieldCheck,
  Folder,
  HardDrive,
  Trash2,
  Settings,
  Video,
  Briefcase,
  LogOut,
  Plus,
  Lock,
} from "lucide-react";

interface SidebarProps {
  onCloseMobile?: () => void;
  onToggleCollapse?: () => void;
  isCollapsed?: boolean;
}

export const Sidebar: FC<SidebarProps> = ({ onCloseMobile }) => {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  // Match /workspaces/:workspaceId(/folders/:folderId)?
  const wsMatch = location.pathname.match(
    /^\/workspaces\/([^/]+)(?:\/folders\/([^/]+))?/,
  );
  const currentWorkspaceId = wsMatch ? wsMatch[1] : null;
  const currentFolderId = wsMatch ? wsMatch[2] : null;

  // User's accessible workspaces
  const userWorkspaces = user?.id ? mockDb.getWorkspacesByUserId(user.id) : [];
  const effectiveWorkspaces =
    userWorkspaces.length > 0 ? userWorkspaces : WORKSPACES;

  // Route matches for bottom items
  const isMeetingsActive = location.pathname.startsWith("/meetings");
  const isManageWorkspacesActive = location.pathname.startsWith("/manage-workspaces");
  const isTrashActive = location.pathname.startsWith("/trash");
  const isSettingsActive = location.pathname.startsWith("/settings");
  const isStorageActive = location.pathname.startsWith("/storage");

  const [openWorkspaceAccordion, setOpenWorkspaceAccordion] = useState<string>(
    currentWorkspaceId || effectiveWorkspaces[0]?.id || "ws-1",
  );
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    if (currentWorkspaceId) {
      setOpenWorkspaceAccordion(currentWorkspaceId);
    }
  }, [currentWorkspaceId]);

  const handleSelectWorkspace = (workspaceId: string) => {
    const ws =
      effectiveWorkspaces.find((w) => w.id === workspaceId) ||
      effectiveWorkspaces[0];
    const onlyMe = getOnlyMeFolder(ws);
    navigate(`/workspaces/${workspaceId}/folders/${onlyMe.id}`);
    if (onCloseMobile) onCloseMobile();
  };

  const handleSelectFolder = (workspaceId: string, folder: WorkspaceFolder) => {
    navigate(`/workspaces/${workspaceId}/folders/${folder.id}`);
    if (onCloseMobile) onCloseMobile();
  };

  const handleNav = (path: string) => {
    navigate(path);
    if (onCloseMobile) onCloseMobile();
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <aside className="w-full h-full bg-card flex flex-col justify-between select-none overflow-hidden border-r border-border">
      {/* Top Header & Branding */}
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="h-16 px-5 border-b border-border flex items-center justify-between shrink-0">
          <Logo size="sm" showSubtitle subtitleText="Workspace Platform" />

          {/* Close button on mobile */}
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
            <div className="h-4 w-4 rounded-md from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white shadow-xs">
              <Layers className="h-2.5 w-2.5" />
            </div>
            Workspaces
          </span>
          <button
            onClick={() => alert("New Workspace creation modal")}
            className="text-[11px] font-semibold text-muted-foreground hover:text-foreground flex items-center gap-0.5 transition-colors"
            title="Create Workspace"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New</span>
          </button>
        </div>

        {/* Workspaces Accordion Navigation Area - Scrollable */}
        <div className="px-3 flex-1 overflow-y-auto min-h-0 custom-scrollbar scrollbar-thin scrollbar-thumb-border/40 scrollbar-track-transparent space-y-1">
          <Accordion
            type="single"
            collapsible
            value={openWorkspaceAccordion}
            onValueChange={(val) => setOpenWorkspaceAccordion(val || "")}
            className="space-y-1.5"
          >
            {effectiveWorkspaces.map((ws) => {
              const isWsCurrent = currentWorkspaceId === ws.id;
              const WsIcon =
                ws.iconName === "Sparkles"
                  ? Sparkles
                  : ws.iconName === "ShieldCheck"
                    ? ShieldCheck
                    : Layers;

              return (
                <AccordionItem
                  key={ws.id}
                  value={ws.id}
                  className={cn(
                    "rounded-xl border transition-all overflow-hidden",
                    isWsCurrent
                      ? "border-border bg-card shadow-xs"
                      : "border-border/60 bg-muted/40 hover:bg-muted/70 hover:border-border",
                  )}
                >
                  <AccordionTrigger className="px-3 py-2.5 hover:bg-muted/40 transition-colors">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectWorkspace(ws.id);
                        }}
                        className={cn(
                          "h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-all cursor-pointer text-white shadow-sm",
                          ws.color.gradient,
                          isWsCurrent
                            ? `${ws.color.activeGlow} scale-105`
                            : "opacity-90 hover:opacity-100 hover:scale-102",
                        )}
                        title={`Open ${ws.name}`}
                      >
                        <WsIcon className="h-3.5 w-3.5 text-white stroke-[2.2]" />
                      </div>
                      <div className="flex flex-col min-w-0 text-left">
                        <span
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectWorkspace(ws.id);
                          }}
                          className="text-xs font-bold truncate transition-colors text-foreground hover:underline cursor-pointer"
                        >
                          {ws.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground truncate">
                          {ws.folders.length} folders
                        </span>
                      </div>
                    </div>
                  </AccordionTrigger>

                  <AccordionContent className="px-2 pt-0.5 pb-2">
                    <div className="space-y-0.5 pl-2 border-l-2 border-border/60 ml-3">
                      {ws.folders.map((folder) => {
                        const isFolderActive =
                          currentWorkspaceId === ws.id &&
                          currentFolderId === folder.id;

                        return (
                          <button
                            key={folder.id}
                            onClick={() => handleSelectFolder(ws.id, folder)}
                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all group ${
                              isFolderActive
                                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                                : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {folder.isPrivate ? (
                                <Lock className="h-3.5 w-3.5 shrink-0" />
                              ) : (
                                <Folder className="h-3.5 w-3.5 shrink-0" />
                              )}
                              <span className="truncate text-left">
                                {folder.name}
                              </span>
                              {folder.isPrivate && (
                                <span
                                  className={`text-[9px] px-1 py-0.2 rounded font-semibold uppercase tracking-wider ${
                                    isFolderActive
                                      ? "bg-white/20 text-white"
                                      : "bg-muted text-muted-foreground border border-border/60"
                                  }`}
                                >
                                  Private
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded shrink-0 ml-1.5 font-medium ${
                                isFolderActive
                                  ? "bg-white/20 text-white"
                                  : "text-muted-foreground bg-muted/60"
                              }`}
                            >
                              {folder.filesCount}
                            </span>
                          </button>
                        );
                      })}

                      {/* Quick Add Folder inside this workspace */}
                      <button
                        onClick={() =>
                          alert(`Add Folder triggered in ${ws.name}`)
                        }
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                        <span className="text-[11px]">Add Folder</span>
                      </button>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </div>
      </div>

      {/* Bottom Section: Storage, Meeting, Trash, Settings & User Info */}
      <div className="p-3 border-t border-border space-y-2 shrink-0 bg-card">
        {/* Navigation Items: Meetings, Trash, Settings */}
        <div className="space-y-0.5">
          {/* Meeting Option */}
          <button
            onClick={() => handleNav("/meetings")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isMeetingsActive
                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Video className="h-4 w-4" />
              <span>Meetings</span>
            </div>
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                isMeetingsActive
                  ? "bg-white/20 text-white"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              Live
            </span>
          </button>

          {/* Manage Workspaces */}
          <button
            onClick={() => handleNav("/manage-workspaces")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isManageWorkspacesActive
                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Briefcase className="h-4 w-4" />
              <span>Manage Workspaces</span>
            </div>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                isManageWorkspacesActive
                  ? "bg-white/20 text-white"
                  : "text-muted-foreground bg-muted/60"
              }`}
            >
              {effectiveWorkspaces.length}
            </span>
          </button>

          {/* Trash */}
          <button
            onClick={() => handleNav("/trash")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isTrashActive
                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Trash2 className="h-4 w-4" />
              <span>Trash</span>
            </div>
            <span
              className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                isTrashActive
                  ? "bg-white/20 text-white"
                  : "text-muted-foreground bg-muted/60"
              }`}
            >
              2
            </span>
          </button>

          {/* Settings */}
          <button
            onClick={() => handleNav("/settings")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              isSettingsActive
                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </div>
          </button>
        </div>

        {/* Storage Usage Widget - Clickable to open Storage Page */}
        <div
          onClick={() => handleNav("/storage")}
          className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
            isStorageActive
              ? "border-border bg-muted ring-1 ring-border"
              : "border-border bg-card hover:bg-muted/50"
          }`}
          title="View detailed storage breakdown"
        >
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="flex items-center gap-1.5 font-semibold text-foreground text-[11px]">
              <HardDrive className="h-3.5 w-3.5" />
              Storage Usage
            </span>
            <span className="text-[10px] font-bold text-muted-foreground">
              12.4 / 50 GB
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{ width: "25%" }}
            />
          </div>
        </div>

        {/* User Pill & Sign Out */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <ThemeAvatar
              src={user?.avatar}
              name={user?.name || "Alex River"}
              size="lg"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-foreground truncate">
                {user?.name || "Alex River"}
              </span>
              <span className="text-[10px] text-muted-foreground truncate">
                {user?.designation || user?.email || "alex@company.com"}
              </span>
            </div>
          </div>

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

      {/* Reusable Logout Confirmation Dialog */}
      <LogoutConfirmationDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false);
          handleLogout();
        }}
        userName={user?.name}
        userEmail={user?.email}
      />
    </aside>
  );
};
