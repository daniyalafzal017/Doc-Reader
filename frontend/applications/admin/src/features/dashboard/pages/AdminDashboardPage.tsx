import { useState, type FC } from 'react'
import { ThemeButton } from '@packages/library'
import { useAuthStore } from '../../../store/useAuthStore'
import { AdminAppLayout } from '../../../components/layout/AdminAppLayout'
import type { AdminNavKey } from '../../../components/layout/AdminSidebar'
import {
  ShieldCheck,
  Cpu,
  BarChart3,
  Layers,
  Users,
  Activity,
  Server,
  Zap,
  CheckCircle2,
  Lock,
  ArrowRight,
  TrendingUp,
  Key,
  Database,
  ExternalLink,
} from 'lucide-react'

interface TenantRecord {
  id: string
  name: string
  plan: 'Enterprise' | 'Pro' | 'Starter'
  usersCount: number
  docsCount: number
  storageUsed: string
  status: 'Active' | 'Warning' | 'Provisioning'
}

const INITIAL_TENANTS: TenantRecord[] = [
  {
    id: 't_1',
    name: 'Acme Global Corp',
    plan: 'Enterprise',
    usersCount: 340,
    docsCount: 1420,
    storageUsed: '48.2 GB',
    status: 'Active',
  },
  {
    id: 't_2',
    name: 'Starlight Bio-Tech',
    plan: 'Enterprise',
    usersCount: 180,
    docsCount: 890,
    storageUsed: '24.6 GB',
    status: 'Active',
  },
  {
    id: 't_3',
    name: 'Nexus FinTech Labs',
    plan: 'Pro',
    usersCount: 95,
    docsCount: 420,
    storageUsed: '12.8 GB',
    status: 'Active',
  },
  {
    id: 't_4',
    name: 'Apex AI Research Group',
    plan: 'Enterprise',
    usersCount: 220,
    docsCount: 1850,
    storageUsed: '62.4 GB',
    status: 'Active',
  },
]

export const AdminDashboardPage: FC = () => {
  const { admin } = useAuthStore()
  const [currentTab, setCurrentTab] = useState<AdminNavKey>('overview')

  const [providerState, setProviderState] = useState({
    groq: true,
    gemini: true,
    openRouter: false,
  })

  const getPageTitle = () => {
    switch (currentTab) {
      case 'overview':
        return 'Cluster Overview'
      case 'tenants':
        return 'Tenants & Storage Quotas'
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
      onRunHealthCheck={() => alert('Diagnostics complete: 4/4 nodes operating at peak SLA.')}
    >
      <div className="space-y-8">
        {/* Welcome Section - Clean & Subtle, No Boxed Enclosure */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border/40">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
              <Zap className="h-3.5 w-3.5" />
              <span>Dedicated Platform Administration (Port 5174)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Control Center & LLM Orchestration 🛡️
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Live monitoring for enterprise tenants, token billing telemetry, and AI provider endpoints.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeButton
              variant="primary"
              size="sm"
              leftIcon={<Server className="h-4 w-4" />}
              onClick={() => alert('Diagnostic check executed across all clusters.')}
            >
              Run Diagnostics
            </ThemeButton>
            <ThemeButton
              variant="outline"
              size="sm"
              leftIcon={<Lock className="h-4 w-4" />}
              onClick={() => setCurrentTab('keys')}
            >
              Manage Keys
            </ThemeButton>
          </div>
        </div>

        {/* Minimal Metrics Row - Crisp Tailwind Font Sizes */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Managed Tenants</span>
              <Layers className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-black tracking-tight text-foreground">48</div>
            <div className="mt-1 text-xs text-muted-foreground">100% active SLA</div>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Provisioned Users</span>
              <Users className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-black tracking-tight text-foreground">1,280</div>
            <div className="mt-1 text-xs text-muted-foreground">Across all enterprises</div>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Tokens Monthly</span>
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-black tracking-tight text-foreground">4.82 M</div>
            <div className="mt-1 text-xs text-muted-foreground">Within billing budget</div>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>Avg Inference Latency</span>
              <Activity className="h-4 w-4" />
            </div>
            <div className="mt-2 text-2xl font-black tracking-tight text-foreground">42 ms</div>
            <div className="mt-1 text-xs text-muted-foreground">Groq Turbo speed</div>
          </div>
        </div>

        {/* LLM Gateway Providers Row */}
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Multi-Provider LLM Gateway
              </h2>
              <p className="text-xs text-muted-foreground">
                Inference endpoints available to user workspaces for semantic document Q&A
              </p>
            </div>
            <span className="text-xs text-primary font-semibold flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
              Automated Failover Route
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Groq LLaMA */}
            <div className="p-4 rounded-lg border border-primary/30 bg-primary/5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-foreground">Groq (LLaMA 3.3 70B)</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary text-primary-foreground">
                    PRIMARY
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Sub-50ms inference for real-time document search and vector answering.
                </p>
                <div className="mt-3 text-xs font-medium text-foreground">
                  Latency: <span className="text-emerald-500 font-bold">28ms</span> • Free Tier
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Enabled</span>
                <input
                  type="checkbox"
                  checked={providerState.groq}
                  onChange={(e) =>
                    setProviderState((prev) => ({ ...prev, groq: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-border accent-primary focus:ring-primary cursor-pointer"
                />
              </div>
            </div>

            {/* Google Gemini */}
            <div className="p-4 rounded-lg border border-border/60 bg-background/40 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-foreground">Google Gemini 2.0 Flash</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-secondary text-secondary-foreground border border-border/60">
                    FALLBACK
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Massive 1M token context window for full-book document ingestion.
                </p>
                <div className="mt-3 text-xs font-medium text-foreground">
                  Latency: <span className="text-emerald-500 font-bold">64ms</span> • Free Tier
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Enabled</span>
                <input
                  type="checkbox"
                  checked={providerState.gemini}
                  onChange={(e) =>
                    setProviderState((prev) => ({ ...prev, gemini: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-border accent-primary focus:ring-primary cursor-pointer"
                />
              </div>
            </div>

            {/* OpenRouter */}
            <div className="p-4 rounded-lg border border-border/60 bg-background/40 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-foreground">OpenRouter Hub</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground">
                    STANDBY
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Aggregated access to DeepSeek, Mistral, and Claude model endpoints.
                </p>
                <div className="mt-3 text-xs font-medium text-foreground">
                  Latency: <span className="text-muted-foreground font-bold">110ms</span> • Standby
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border/40 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Enabled</span>
                <input
                  type="checkbox"
                  checked={providerState.openRouter}
                  onChange={(e) =>
                    setProviderState((prev) => ({ ...prev, openRouter: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-border accent-primary focus:ring-primary cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Tenant Governance Table */}
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="p-5 border-b border-border/60 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-foreground">Enterprise Tenants & Storage Quotas</h2>
              <p className="text-xs text-muted-foreground">
                Multi-tenant organizations actively running on this platform
              </p>
            </div>
            <ThemeButton
              variant="outline"
              size="sm"
              onClick={() => alert('New Tenant onboarding modal opened.')}
            >
              Add Tenant
            </ThemeButton>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/30 text-muted-foreground font-semibold uppercase tracking-wider border-b border-border/40">
                <tr>
                  <th className="px-5 py-3">Organization</th>
                  <th className="px-5 py-3">Plan</th>
                  <th className="px-5 py-3">Seats</th>
                  <th className="px-5 py-3">Indexed Docs</th>
                  <th className="px-5 py-3">Storage</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40 text-foreground">
                {INITIAL_TENANTS.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-5 py-3.5 font-bold text-foreground flex items-center gap-2">
                      <div className="h-6 w-6 rounded-md bg-primary/10 text-primary flex items-center justify-center font-black">
                        {tenant.name.charAt(0)}
                      </div>
                      <span>{tenant.name}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/15 text-primary border border-primary/20">
                        {tenant.plan}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-medium">{tenant.usersCount} users</td>
                    <td className="px-5 py-3.5 font-medium">{tenant.docsCount} documents</td>
                    <td className="px-5 py-3.5 font-medium">{tenant.storageUsed}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                        <CheckCircle2 className="h-3 w-3" />
                        {tenant.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        onClick={() => alert(`Configuring quota for ${tenant.name}`)}
                        className="text-primary hover:underline font-semibold"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminAppLayout>
  )
}
