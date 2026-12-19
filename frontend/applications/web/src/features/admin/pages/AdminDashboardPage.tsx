import { useState, type FC } from 'react'
import { useNavigate } from 'react-router-dom'
import { ThemeButton, Spinner } from '@packages/library'
import { AdminAppLayout } from '../../../components/layout/AdminAppLayout'
import type { AdminNavKey } from '../../../components/layout/AdminSidebar'
import { useAdmin } from '../hooks/useAdmin'
import { PaginationControls } from '../../../components/common/PaginationControls'
import { formatBytes } from '../../../types/models'
import { appRoutes } from '../../../utils/routes'
import {
  BarChart3,
  Layers,
  Users,
  Activity,
  Server,
  Zap,
  CheckCircle2,
  Lock,
} from 'lucide-react'

export const AdminDashboardPage: FC = () => {
  const navigate = useNavigate()
  const [currentTab, setCurrentTab] = useState<AdminNavKey>('overview')
  const [workspacePage, setWorkspacePage] = useState(1)
  const {
    overview,
    workspaces,
    workspacesPagination,
    isWorkspacesFetching,
    aiModels,
    servicesHealth,
    isLoading,
    isCheckingHealth,
    runHealthCheck,
  } = useAdmin({ page: workspacePage, limit: 10 })

  const getPageTitle = () => {
    switch (currentTab) {
      case 'overview':
        return 'Cluster Overview'
      case 'tenants':
        return 'Workspaces & Storage Quotas'
      case 'gateway':
        return 'LLM Multi-Provider Gateway'
      case 'keys':
        return 'API Keys & Secrets'
      case 'audit':
        return 'Audit Logs & Telemetry'
      case 'settings':
        return 'Platform Governance'
    }
  }

  return (
    <AdminAppLayout
      currentTab={currentTab}
      onSelectTab={setCurrentTab}
      pageTitle={getPageTitle()}
      breadcrumbs={['Admin Console', getPageTitle()]}
      onRunHealthCheck={() => void runHealthCheck()}
    >
      <div className="space-y-8">
        {/* Welcome Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/40">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
              <Zap className="h-3.5 w-3.5" />
              <span>Platform Administration Console</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Control Center & LLM Orchestration
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Live telemetry from Neon Lakebase Postgres, Neon Auth, Object Storage, and AI Gateway.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ThemeButton
              variant="primary"
              size="sm"
              isLoading={isCheckingHealth}
              loadingText="Checking..."
              leftIcon={<Server className="h-4 w-4" />}
              onClick={() => void runHealthCheck()}
            >
              Run Diagnostics
            </ThemeButton>
            <ThemeButton
              variant="outline"
              size="sm"
              leftIcon={<Lock className="h-4 w-4" />}
              onClick={() => setCurrentTab('keys')}
            >
              AI Providers
            </ThemeButton>
          </div>
        </div>

        {isLoading && !overview ? (
          <div className="flex items-center justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            {/* Live Metrics Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Workspaces</span>
                  <Layers className="h-4 w-4" />
                </div>
                <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                  {overview?.tenantsCount ?? workspaces.length}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {overview?.foldersCount ?? 0} total folders
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Registered Users</span>
                  <Users className="h-4 w-4" />
                </div>
                <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                  {overview?.usersCount ?? 0}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Synced with Neon Auth
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>Stored Files</span>
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                  {overview?.documentsCount ?? 0}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {formatBytes(overview?.storageBytes ?? 0)} in Object Storage
                </div>
              </div>

              <div className="p-4 rounded-xl border border-border bg-card">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>AI Calls Logged</span>
                  <Activity className="h-4 w-4" />
                </div>
                <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                  {overview?.aiCallsCount ?? 0}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {overview?.aiTokensCount ?? 0} tokens total
                </div>
              </div>
            </div>

            {/* Live Neon Service Diagnostics */}
            {servicesHealth && (
              <div className="rounded-xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-foreground">
                    Live Neon Backend Services
                  </h2>
                  <span className="text-xs font-semibold text-primary">
                    Overall: {servicesHealth.status.toUpperCase()}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                  {Object.entries(servicesHealth.services).map(([name, info]) => (
                    <div
                      key={name}
                      className="p-3 rounded-lg border border-border/60 bg-background/40 space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold text-foreground">
                        <span className="capitalize">{name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/15 text-primary uppercase">
                          {info.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Latency: {info.latencyMs}ms
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* LLM Gateway Providers Row */}
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Multi-Provider LLM Gateway
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Live status from Neon AI Gateway and free-tier provider env configuration
                  </p>
                </div>
                <span className="text-xs text-primary font-semibold flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                  Default: {aiModels?.defaultProvider || 'neon'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border border-primary/30 bg-primary/5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-foreground">Neon AI Gateway</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary text-primary-foreground">
                        {aiModels?.neonGateway.totalModels ?? 0} MODELS
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Enabled models: {aiModels?.neonGateway.enabledCount ?? 0}
                      {aiModels?.neonGateway.unavailableReason
                        ? ` (${aiModels.neonGateway.unavailableReason})`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-border/60 bg-background/40 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-foreground">Groq Free Tier</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-secondary text-secondary-foreground border border-border/60">
                        {aiModels?.freeProviders.groq.configured ? 'CONFIGURED' : 'NOT SET'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Model: {aiModels?.freeProviders.groq.defaultModel || 'llama-3.3-70b-versatile'}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-lg border border-border/60 bg-background/40 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-foreground">
                        Gemini & OpenRouter
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground">
                        {aiModels?.freeProviders.gemini.configured ||
                        aiModels?.freeProviders.openrouter.configured
                          ? 'CONFIGURED'
                          : 'STANDBY'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Add GROQ_API_KEY, GEMINI_API_KEY, or OPENROUTER_API_KEY in .env.local.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Live Workspaces Table */}
            <div className="rounded-xl border border-border bg-card overflow-hidden">
              <div className="p-5 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-foreground">
                    Live Workspaces & Storage Quotas
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Real workspaces stored in Neon Lakebase Postgres
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/30 text-muted-foreground font-semibold uppercase tracking-wider border-b border-border/40">
                    <tr>
                      <th className="px-5 py-3">Workspace</th>
                      <th className="px-5 py-3">Plan</th>
                      <th className="px-5 py-3">Members</th>
                      <th className="px-5 py-3">Folders</th>
                      <th className="px-5 py-3">Storage Used</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/40 text-foreground">
                    {workspaces.map((ws) => (
                      <tr key={ws.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-5 py-3.5 font-bold text-foreground flex items-center gap-2">
                          <div className="h-6 w-6 rounded-md bg-primary/10 text-primary flex items-center justify-center font-black">
                            {ws.name.charAt(0)}
                          </div>
                          <span>{ws.name}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/15 text-primary border border-primary/20">
                            {ws.plan}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-medium">
                          {ws.membersCount} members
                        </td>
                        <td className="px-5 py-3.5 font-medium">
                          {ws.foldersCount} folders
                        </td>
                        <td className="px-5 py-3.5 font-medium">
                          {formatBytes(ws.storageUsedBytes)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                            <CheckCircle2 className="h-3 w-3" />
                            Active
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => navigate(appRoutes.manageWorkspace(ws))}
                            className="text-primary hover:underline font-semibold"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-5 pb-4">
                <PaginationControls
                  pagination={workspacesPagination}
                  onPageChange={setWorkspacePage}
                  itemLabel="workspaces"
                  isFetching={isWorkspacesFetching}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </AdminAppLayout>
  )
}
