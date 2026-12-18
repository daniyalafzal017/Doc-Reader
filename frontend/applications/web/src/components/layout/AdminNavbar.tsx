import type { FC } from 'react'
import { useNavigate } from 'react-router-dom'
import { ThemeToggle, ThemeButton, Tooltip } from '@packages/library'
import { useUIStore } from '../../store/useUIStore'
import { useAuthStore } from '../../store/useAuthStore'
import { WORKSPACES, getOnlyMeFolder, mockDb } from '../../data/workspaces'
import {
  Search,
  Bell,
  Command,
  Server,
  PanelLeftClose,
  Layers,
} from 'lucide-react'

interface AdminNavbarProps {
  pageTitle: string
  breadcrumbs?: string[]
  onRunHealthCheck?: () => void
}

export const AdminNavbar: FC<AdminNavbarProps> = ({
  pageTitle,
  breadcrumbs = ['Admin', 'Cluster Overview'],
  onRunHealthCheck,
}) => {
  const { theme, toggleTheme, isSidebarCollapsed, toggleSidebar } = useUIStore()
  const { user, setActivePortal } = useAuthStore()
  const navigate = useNavigate()

  const handleSwitchToUserWorkspace = () => {
    const userWorkspaces = user?.id ? mockDb.getWorkspacesByUserId(user.id) : []
    const targetWs = userWorkspaces[0] || WORKSPACES[0]
    const onlyMe = getOnlyMeFolder(targetWs)
    setActivePortal('user')
    navigate(`/workspaces/${targetWs.id}/folders/${onlyMe.id}`)
  }

  return (
    <header className="h-16 shrink-0 border-b border-border bg-background px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
      {/* Left: Sidebar Toggle Button + Breadcrumbs & Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Toggle Button for Desktop & Mobile */}
        <Tooltip content={isSidebarCollapsed ? 'Open Sidebar' : 'Collapse Sidebar'}>
          <button
            onClick={toggleSidebar}
            className="h-9 w-9 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-all shrink-0"
            title={isSidebarCollapsed ? 'Open Sidebar' : 'Collapse Sidebar'}
          >
            <PanelLeftClose
              className={`h-4 w-4 transition-transform duration-200 ${
                isSidebarCollapsed ? 'rotate-180' : ''
              }`}
            />
          </button>
        </Tooltip>

        <span className="h-5 w-px bg-border/60 shrink-0" />

        {/* Breadcrumbs */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium truncate">
          {breadcrumbs.map((crumb, idx) => (
            <span key={idx} className="flex items-center gap-1.5">
              <span>{crumb}</span>
              {idx < breadcrumbs.length - 1 && <span className="text-border">/</span>}
            </span>
          ))}
        </div>

        <span className="h-4 w-px bg-border/60 hidden md:block shrink-0" />
        <h1 className="text-sm sm:text-base font-bold text-foreground hidden md:block truncate">
          {pageTitle}
        </h1>
      </div>

      {/* Middle / Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Global Cluster Search */}
        <div className="relative w-36 sm:w-56 lg:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search cluster..."
            className="w-full h-9 pl-9 pr-8 text-xs rounded-lg border border-border/70 bg-card/60 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all"
          />
          <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground bg-muted/60 rounded border border-border/60">
            <Command className="h-2.5 w-2.5" /> K
          </kbd>
        </div>

        {/* Quick Action: Health Check */}
        <ThemeButton
          variant="outline"
          size="sm"
          className="hidden sm:inline-flex text-xs h-9"
          leftIcon={<Server className="h-3.5 w-3.5" />}
          onClick={onRunHealthCheck}
        >
          Diagnostics
        </ThemeButton>

        <div className="h-5 w-px bg-border/60 hidden sm:block" />

        {/* Switch to User Workspace */}
        <ThemeButton
          variant="outline"
          size="sm"
          className="text-xs h-9"
          leftIcon={<Layers className="h-3.5 w-3.5" />}
          onClick={handleSwitchToUserWorkspace}
        >
          <span className="hidden sm:inline">User Workspace</span>
          <span className="sm:hidden">Workspace</span>
        </ThemeButton>

        {/* Audit Bell */}
        <button
          onClick={() => alert('Audit telemetry active. Zero security breaches.')}
          className="h-9 w-9 rounded-lg border border-border/60 bg-card/60 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors relative"
          title="Security Alerts"
        >
          <Bell className="h-4 w-4" />
          <span className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-primary" />
        </button>

        {/* Theme Toggle */}
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </div>
    </header>
  )
}
