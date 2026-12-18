import { type FC } from 'react'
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
import { ThemeButton } from '@packages/library'
import { useStorage } from '../hooks/useStorage'
import { WORKSPACES } from '../../../data/workspaces'

export const StoragePage: FC = () => {
  const { metrics, isLoading } = useStorage()
  const workspace = WORKSPACES[0]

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
            Disk allocation, semantic vector storage, and chunk indexes for <span className="text-foreground font-medium">{workspace.name}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemeButton
            variant="outline"
            size="sm"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => alert('Recalculating storage footprint...')}
          >
            Recalculate
          </ThemeButton>
          <ThemeButton
            variant="primary"
            size="sm"
            leftIcon={<ArrowUpRight className="h-4 w-4" />}
            onClick={() => alert('Open enterprise capacity expansion inquiry')}
          >
            Upgrade Plan
          </ThemeButton>
        </div>
      </div>

      {/* Main Quota Visual Box */}
      <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
              Total Space Utilized
            </span>
            <div className="text-3xl font-black text-foreground mt-1 flex items-baseline gap-2">
              <span>12.4 GB</span>
              <span className="text-sm font-normal text-muted-foreground">used of 50.0 GB quota</span>
            </div>
          </div>
          <div className="text-right">
            <span className="text-xs text-emerald-500 font-semibold inline-flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" /> 24.8% Capacity Used
            </span>
            <div className="text-xs text-muted-foreground mt-0.5">37.6 GB available</div>
          </div>
        </div>

        {/* Multi-segment progress bar */}
        <div className="space-y-2">
          <div className="h-3.5 w-full rounded-full bg-muted/60 overflow-hidden flex">
            <div className="h-full bg-primary" style={{ width: '14%' }} title="Indexed PDFs & Docs (7.0 GB)" />
            <div className="h-full bg-accent" style={{ width: '8%' }} title="Vector DB Embeddings (4.0 GB)" />
            <div className="h-full bg-amber-500" style={{ width: '2.4%' }} title="Media & Attachments (1.2 GB)" />
            <div className="h-full bg-muted-foreground/30" style={{ width: '0.4%' }} title="Trash Bin (200 MB)" />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground pt-1">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-primary" />
              Documents & PDFs (7.0 GB)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
              Vector Embeddings (4.0 GB)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              Media & Attachments (1.2 GB)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-muted-foreground/30" />
              Trash Cache (200 MB)
            </span>
          </div>
        </div>
      </div>

      {/* Storage Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Documents Storage</span>
            <FileText className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">7.0 GB</div>
          <div className="mt-1 text-xs text-muted-foreground">142 total parsed documents</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Vector Dimensions</span>
            <Database className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">4.0 GB</div>
          <div className="mt-1 text-xs text-muted-foreground">1536-dim embeddings</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Raw Files & Archives</span>
            <FileArchive className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">1.2 GB</div>
          <div className="mt-1 text-xs text-muted-foreground">ZIP, JSON & schema dumps</div>
        </div>

        <div className="p-4 rounded-xl border border-border bg-card">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Trash Purge Pool</span>
            <Trash2 className="h-4 w-4" />
          </div>
          <div className="mt-2 text-2xl font-black tracking-tight text-foreground">200 MB</div>
          <div className="mt-1 text-xs text-muted-foreground">Auto-purged in 30 days</div>
        </div>
      </div>

      {/* Server & Node Status */}
      <div className="rounded-xl border border-border bg-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-muted/60 text-muted-foreground flex items-center justify-center shrink-0">
            <Server className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">Dedicated Object Store Engine</h3>
            <p className="text-xs text-muted-foreground">
              Encrypted at rest with AES-256. Dual-zone redundancy in eu-central-1.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-500 self-start sm:self-center">
          Healthy & Optimal
        </span>
      </div>
    </div>
  )
}
