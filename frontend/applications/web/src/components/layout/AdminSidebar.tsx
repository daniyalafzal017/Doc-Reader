import { useState, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import { Logo, ThemeButton, LogoutConfirmationDialog } from '@packages/library'
import { useAuthStore } from '../../store/useAuthStore'
import {
  LayoutDashboard,
  Layers,
  Cpu,
  Key,
  ShieldCheck,
  Settings,
  LogOut,
  Server,
  Activity,
  ChevronDown,
} from 'lucide-react'

export type AdminNavKey =
  | 'overview'
  | 'tenants'
  | 'gateway'
  | 'keys'
  | 'audit'
  | 'settings'

interface AdminSidebarProps {
  currentTab: AdminNavKey
  onSelectTab: (tab: AdminNavKey) => void
  onCloseMobile?: () => void
  onToggleCollapse?: () => void
  isCollapsed?: boolean
}

export const AdminSidebar: FC<AdminSidebarProps> = ({
  currentTab,
  onSelectTab,
  onCloseMobile,
  onToggleCollapse,
  isCollapsed = false,
}) => {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)

  const navItems: Array<{ key: AdminNavKey; label: string; icon: React.ReactNode; badge?: string }> = [
    { key: 'overview', label: 'Cluster Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { key: 'tenants', label: 'Tenants & Quotas', icon: <Layers className="h-4 w-4" />, badge: '48' },
    { key: 'gateway', label: 'LLM Gateway', icon: <Cpu className="h-4 w-4" />, badge: '3' },
    { key: 'keys', label: 'API Keys & Secrets', icon: <Key className="h-4 w-4" /> },
    { key: 'audit', label: 'Audit & Telemetry', icon: <Activity className="h-4 w-4" /> },
    { key: 'settings', label: 'Platform Config', icon: <Settings className="h-4 w-4" /> },
  ]

  const handleSelect = (key: AdminNavKey) => {
    onSelectTab(key)
    if (onCloseMobile) onCloseMobile()
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <aside className="w-full h-full bg-card flex flex-col justify-between select-none overflow-hidden border-r border-border">
      {/* Top Branding & Status */}
      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
        <div className="h-16 px-5 border-b border-border/60 flex items-center justify-between shrink-0">
          <Logo size="sm" badge="ADMIN" badgeVariant="admin" showSubtitle subtitleText="Control Center" />

          {/* Close button on mobile / collapse toggle */}
          <div className="flex items-center gap-1">
            {onCloseMobile && (
              <button
                onClick={onCloseMobile}
                className="md:hidden h-8 w-8 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground flex items-center justify-center transition-colors"
                title="Close Sidebar"
              >
                ✕
              </button>
            )}
            {onToggleCollapse && (
              <button
                onClick={onToggleCollapse}
                className="hidden md:flex h-8 w-8 rounded-lg border border-border/60 text-muted-foreground hover:text-foreground items-center justify-center transition-colors"
                title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              >
                <ChevronDown className="h-4 w-4 rotate-90" />
              </button>
            )}
          </div>
        </div>

        {/* Cluster Status Pill */}
        <div className="p-3 shrink-0">
          <div className="p-2.5 rounded-lg border border-primary/30 bg-primary/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              <span className="text-xs font-bold text-primary">All Clusters Online</span>
            </div>
            <span className="text-[10px] font-mono text-muted-foreground">99.9%</span>
          </div>
        </div>

        {/* Navigation Section - Internally Scrollable */}
        <nav className="px-3 py-2 space-y-1 flex-1 overflow-y-auto min-h-0 custom-scrollbar scrollbar-thin scrollbar-thumb-border/40 scrollbar-track-transparent">
          <div className="px-3 pb-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Management
          </div>
          {navItems.map((item) => {
            const isActive = currentTab === item.key
            return (
              <button
                key={item.key}
                onClick={() => handleSelect(item.key)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                    : 'text-foreground/75 hover:text-foreground hover:bg-muted/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="shrink-0">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-md font-semibold ${
                      isActive
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-secondary text-secondary-foreground'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {/* Bottom Footer Section: Health & Admin Info */}
      <div className="p-3 border-t border-border/60 space-y-3 shrink-0">
        {/* Token Budget Gauge */}
        <div className="p-3 rounded-lg border border-border/50 bg-background/40">
          <div className="flex items-center justify-between text-xs text-muted-foreground mb-1.5">
            <span className="flex items-center gap-1.5 font-medium">
              <Server className="h-3.5 w-3.5" />
              Tokens This Month
            </span>
            <span className="text-[11px] font-semibold text-foreground">4.8M / 10M</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: '48%' }} />
          </div>
        </div>

        {/* Admin Operator & Logout */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-full bg-primary/15 text-primary font-bold text-xs flex items-center justify-center shrink-0 border border-primary/20">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-foreground truncate">
                {user?.name || 'Chief Operator'}
              </span>
              <span className="text-[11px] text-primary truncate font-semibold">
                {user?.email || 'admin@intellidocs.local'}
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

      <LogoutConfirmationDialog
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={() => {
          setShowLogoutConfirm(false)
          handleLogout()
        }}
        userName={user?.name}
        userEmail={user?.email}
      />
    </aside>
  )
}
