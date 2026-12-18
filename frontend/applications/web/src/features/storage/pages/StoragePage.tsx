import { useState, type FC } from 'react'
import {
  HardDrive,
  Database,
  FileText,
  FileArchive,
  Trash2,
  RefreshCw,
  TrendingUp,
  Server,
  ArrowUpRight,
} from 'lucide-react'
import { ThemeButton, Spinner } from '@packages/library'
import { useStorage } from '../hooks/useStorage'
import { useWorkspaces } from '../../workspace/hooks/useWorkspace'
import { formatBytes } from '../../../types/models'

export const StoragePage: FC = () => {
  const { workspaces } = useWorkspaces()
  const activeWorkspace = workspaces[0]
  const { metrics, isLoading, refetch, upgradePlan, isUpgrading } = useStorage(
    activeWorkspace?.id
  )
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const handleUpgrade = async () => {
    const res = await upgradePlan('Enterprise')
    setStatusMessage(res.message)
  }

  return (
    <div className="space-y-8 animate-in fade-in-0 duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border/40">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
            <HardDrive className="h-3.5 w-3.5" />
            <span>Infrastructure & Capacity</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Storage Usage
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Neon Object Storage & Postgres footprint for{' '}
            <span className="text-foreground font-medium">
              {activeWorkspace?.name || 'All Workspaces'}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => void refetch()}
          >
            Recalculate
          </ThemeButton>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<ArrowUpRight className="h-4 w-4" />}
            isLoading={isUpgrading}
            onClick={() => void handleUpgrade()}
          >
            Upgrade Plan
          </ThemeButton>
        </div>
      </div>

      {statusMessage && (
        <div className="p-3 rounded-xl border border-primary/30 bg-primary/10 text-xs font-medium text-primary flex items-center justify-between">
          <span>{statusMessage}</span>
          <button onClick={() => setStatusMessage(null)} className="hover:underline font-bold">
            Dismiss
          </button>
        </div>
      )}

      {isLoading && !metrics ? (
        <div className="flex items-center justify-center py-20">
          <Spinner size="lg" />
        </div>
      ) : metrics ? (
        <>
          {/* Main Quota Visual Box */}
          <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
                  Total Space Utilized
                </span>
                <div className="text-3xl font-black text-foreground mt-1 flex items-baseline gap-2">
                  <span>{metrics.usedFormatted}</span>
                  <span className="text-sm font-normal text-muted-foreground">
                    used of {metrics.quotaFormatted} quota
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-primary font-semibold inline-flex items-center gap-1">
                  <TrendingUp className="h-3.5 w-3.5" /> {metrics.percentageUsed}% Capacity Used
                </span>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {metrics.availableFormatted} available
                </div>
              </div>
            </div>

            {/* Multi-segment progress bar */}
            <div className="space-y-2">
              <div className="h-3.5 w-full rounded-full bg-muted/60 overflow-hidden flex">
                {metrics.breakdown.map((seg) => (
                  <div
                    key={seg.label}
                    className={`h-full ${seg.color}`}
                    style={{ width: `${Math.max(seg.percentage, seg.sizeBytes > 0 ? 1 : 0)}%` }}
                    title={`${seg.label} (${seg.sizeFormatted})`}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
                {metrics.breakdown.map((seg) => (
                  <span key={seg.label} className="flex items-center gap-1.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${seg.color}`} />
                    {seg.label} ({seg.sizeFormatted})
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Storage Breakdown Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Active Files</span>
                <FileText className="h-4 w-4" />
              </div>
              <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                {metrics.docsCount}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                {metrics.usedFormatted} stored
              </div>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Estimated Vectors</span>
                <Database className="h-4 w-4" />
              </div>
              <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                {metrics.vectorsCount}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">Indexed chunks</div>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Bucket Objects</span>
                <FileArchive className="h-4 w-4" />
              </div>
              <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                {metrics.rawFilesCount}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">
                Bucket: {metrics.bucket || 'uploads'}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>Trash Purge Pool</span>
                <Trash2 className="h-4 w-4" />
              </div>
              <div className="mt-2 text-2xl font-black tracking-tight text-foreground">
                {formatBytes(metrics.trashBytes)}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">Pending purge</div>
            </div>
          </div>

          {/* Server & Node Status */}
          <div className="rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Neon Object Storage</h3>
                <p className="text-xs text-muted-foreground">
                  S3-compatible private bucket ({metrics.bucket || 'uploads'}) branching with Lakebase Postgres.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary self-start sm:self-center">
              Connected
            </span>
          </div>
        </>
      ) : null}
    </div>
  )
}
