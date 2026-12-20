import type { FC, ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import { AlertCircle, X } from 'lucide-react'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'
import { GlobalActiveMeetingHost } from '../../features/meetings/components/GlobalActiveMeetingHost'
import { useUIStore } from '../../store/useUIStore'

interface AppLayoutProps {
  children?: ReactNode
  onOpenUpload?: () => void
  onOpenCreateSpace?: () => void
}

export const AppLayout: FC<AppLayoutProps> = ({
  children,
  onOpenUpload,
  onOpenCreateSpace,
}) => {
  const { isSidebarCollapsed, toggleSidebar, setSidebarCollapsed, notice, clearNotice } =
    useUIStore()

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-background text-foreground flex w-full transition-colors duration-300 relative overflow-hidden">
      {/* Desktop Sidebar: Smooth Collapsible Width */}
      <div
        className={`hidden md:block shrink-0 h-full overflow-hidden transition-all duration-300 ease-in-out border-r border-border ${
          isSidebarCollapsed ? 'w-0 border-r-0' : 'w-64 lg:w-72'
        }`}
      >
        <div className="w-64 lg:w-72 h-full">
          <Sidebar
            onToggleCollapse={toggleSidebar}
            isCollapsed={isSidebarCollapsed}
          />
        </div>
      </div>

      {/* Mobile Drawer Overlay: Slide-over Drawer with Backdrop */}
      {!isSidebarCollapsed && (
        <>
          {/* Backdrop for Mobile */}
          <div
            className="md:hidden fixed inset-0 bg-black/60 z-40 transition-opacity backdrop-blur-sm animate-in fade-in-0"
            onClick={() => setSidebarCollapsed(true)}
          />
          {/* Mobile Drawer Pane */}
          <div className="md:hidden fixed inset-y-0 left-0 z-50 w-72 h-full shadow-2xl bg-card border-r border-border overflow-hidden flex flex-col animate-in slide-in-from-left duration-300">
            <Sidebar onCloseMobile={() => setSidebarCollapsed(true)} />
          </div>
        </>
      )}

      {/* Right Side: Main Content Area (Rigid Navbar, Scrollable Main) */}
      <div className="flex-1 flex flex-col min-w-0 h-full max-h-screen overflow-hidden">
        {/* Top Navbar with Sidebar Toggle */}
        <div className="shrink-0 z-30">
          <Navbar
            onOpenUpload={onOpenUpload}
            onOpenCreateSpace={onOpenCreateSpace}
          />
        </div>

        {/* Dynamic Content View Container - Full Width, Fluid, the ONLY scrollable area with Tailwind Scrollbar */}
        <main className="flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden p-3 sm:p-6 lg:p-8 custom-scrollbar scrollbar-thin scrollbar-thumb-border hover:scrollbar-thumb-primary/50 scrollbar-track-transparent">
          {notice && (
            <div
              role="alert"
              className={`shrink-0 mb-5 p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-medium animate-in fade-in-0 ${
                notice.type === 'error' || notice.type === 'warning'
                  ? 'bg-destructive/10 text-destructive border-destructive/30'
                  : 'bg-primary/10 text-primary border-primary/30'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="truncate">{notice.message}</span>
              </div>
              <button
                type="button"
                onClick={clearNotice}
                className="p-1 rounded-md hover:bg-background/40 transition-colors shrink-0"
                aria-label="Dismiss notice"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {children || <Outlet />}
        </main>
      </div>

      {/* Persistent Global LiveKit Meeting (Full-Screen or Draggable Floating PiP) */}
      <GlobalActiveMeetingHost />
    </div>
  )
}
