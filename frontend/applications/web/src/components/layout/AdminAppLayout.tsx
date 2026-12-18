import type { FC, ReactNode } from 'react'
import { AdminSidebar, type AdminNavKey } from './AdminSidebar'
import { AdminNavbar } from './AdminNavbar'
import { useUIStore } from '../../store/useUIStore'

interface AdminAppLayoutProps {
  children: ReactNode
  currentTab: AdminNavKey
  onSelectTab: (tab: AdminNavKey) => void
  pageTitle?: string
  breadcrumbs?: string[]
  onRunHealthCheck?: () => void
}

export const AdminAppLayout: FC<AdminAppLayoutProps> = ({
  children,
  currentTab,
  onSelectTab,
  pageTitle = 'Cluster Overview',
  breadcrumbs,
  onRunHealthCheck,
}) => {
  const { isSidebarCollapsed, toggleSidebar, setSidebarCollapsed } = useUIStore()

  return (
    <div className="h-screen max-h-screen bg-background text-foreground flex w-full transition-colors duration-300 relative overflow-hidden">
      {/* Desktop Sidebar: Smooth Collapsible Width */}
      <div
        className={`hidden md:block shrink-0 h-full overflow-hidden transition-all duration-300 ease-in-out border-r border-border/60 ${
          isSidebarCollapsed ? 'w-0 border-r-0' : 'w-64 lg:w-72'
        }`}
      >
        <div className="w-64 lg:w-72 h-full">
          <AdminSidebar
            currentTab={currentTab}
            onSelectTab={onSelectTab}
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
            <AdminSidebar
              currentTab={currentTab}
              onSelectTab={onSelectTab}
              onCloseMobile={() => setSidebarCollapsed(true)}
            />
          </div>
        </>
      )}

      {/* Right Side: Main Content Area (Rigid Navbar, Scrollable Main) */}
      <div className="flex-1 flex flex-col min-w-0 h-full max-h-screen overflow-hidden">
        {/* Top Navbar */}
        <div className="shrink-0 z-30">
          <AdminNavbar
            pageTitle={pageTitle}
            breadcrumbs={breadcrumbs}
            onRunHealthCheck={onRunHealthCheck}
          />
        </div>

        {/* Dynamic Content View Container - Full Width, Fluid, the ONLY scrollable area with Tailwind Scrollbar */}
        <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 lg:p-8 custom-scrollbar scrollbar-thin scrollbar-thumb-border hover:scrollbar-thumb-primary/50 scrollbar-track-transparent">
          {children}
        </main>
      </div>
    </div>
  )
}
