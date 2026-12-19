import { useMemo, useState, type FC } from 'react'
import {
  Activity,
  BarChart3,
  ExternalLink,
  Gauge,
  Hash,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { Spinner, cn } from '@packages/library'
import { useAiUsage } from '../hooks/useSettings'
import type { AiQuotaInfo } from '../types'

const RANGE_OPTIONS = [7, 30, 90] as const

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat('en')

const StatCard: FC<{
  label: string
  value: string
  hint?: string
  icon: React.ReactNode
}> = ({ label, value, hint, icon }) => (
  <div className="rounded-2xl border border-border bg-card p-3.5 sm:p-4 shadow-xs space-y-1.5 min-w-0">
    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted-foreground">
      <span className="truncate">{label}</span>
      <span className="text-primary shrink-0">{icon}</span>
    </div>
    <div className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground truncate">
      {value}
    </div>
    {hint && <div className="text-[10px] text-muted-foreground truncate">{hint}</div>}
  </div>
)

const QuotaCard: FC<{ quota: AiQuotaInfo }> = ({ quota }) => {
  const pct =
    quota.limit && quota.limit > 0 && quota.used !== null
      ? Math.min(100, Math.round((quota.used / quota.limit) * 100))
      : null
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-2 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs font-bold text-foreground truncate">{quota.configName}</div>
          <div className="text-[10px] text-muted-foreground capitalize">{quota.provider}</div>
        </div>
        {quota.dashboardUrl && (
          <a
            href={quota.dashboardUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline shrink-0"
          >
            Dashboard <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      {quota.status === 'live' ? (
        <>
          {pct !== null && (
            <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
          )}
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-muted-foreground">
            <span>
              Granted:{' '}
              <b className="text-foreground">
                {quota.limit === null ? 'Unlimited' : `${quota.limit} ${quota.unit}`}
              </b>
            </span>
            <span>
              Used: <b className="text-foreground">{quota.used ?? 0}</b>
            </span>
            {quota.remaining !== null && (
              <span>
                Remaining: <b className="text-foreground">{quota.remaining}</b>
              </span>
            )}
          </div>
        </>
      ) : null}
      <p
        className={cn(
          'text-[11px] leading-relaxed',
          quota.status === 'error' ? 'text-destructive' : 'text-muted-foreground'
        )}
      >
        {quota.note}
      </p>
    </div>
  )
}

export const AiUsageSection: FC = () => {
  const [days, setDays] = useState<(typeof RANGE_OPTIONS)[number]>(30)
  const { usage, isLoading, isFetching, refetch, quotas, isQuotaLoading } = useAiUsage(days)

  const maxDaily = useMemo(
    () => Math.max(1, ...(usage?.daily.map((d) => d.totalTokens) || [1])),
    [usage?.daily]
  )
  const totalForShare = Math.max(1, usage?.totals.totalTokens || 1)

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Gauge className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-extrabold tracking-tight text-foreground">
              Token Usage
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Your tokens across chat, OCR and indexing, per model.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1">
            {RANGE_OPTIONS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-xs font-semibold transition-all',
                  days === d
                    ? 'bg-card text-foreground shadow-xs border border-border/60'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {d}d
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={refetch}
            aria-label="Refresh usage"
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
          </button>
        </div>
      </div>

      {isLoading || !usage ? (
        <div className="flex items-center justify-center py-12 rounded-2xl border border-border bg-card">
          <Spinner size="md" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <StatCard
              label="Total tokens"
              value={compact.format(usage.totals.totalTokens)}
              hint={`${full.format(usage.totals.totalTokens)} in last ${usage.rangeDays}d`}
              icon={<Hash className="h-4 w-4" />}
            />
            <StatCard
              label="Input (prompt)"
              value={compact.format(usage.totals.promptTokens)}
              icon={<Sparkles className="h-4 w-4" />}
            />
            <StatCard
              label="Output (completion)"
              value={compact.format(usage.totals.completionTokens)}
              icon={<BarChart3 className="h-4 w-4" />}
            />
            <StatCard
              label="Requests"
              value={full.format(usage.totals.requests)}
              hint={
                usage.totals.failedRequests > 0
                  ? `${usage.totals.failedRequests} failed`
                  : 'All succeeded'
              }
              icon={<Activity className="h-4 w-4" />}
            />
          </div>

          {usage.totals.estimatedTokens > 0 && (
            <p className="text-[11px] text-muted-foreground">
              ~{compact.format(usage.totals.estimatedTokens)} tokens are estimates (streamed chat and
              OCR/indexing, about 4 characters per token) because those calls do not report exact usage.
            </p>
          )}

          {/* Daily usage bars */}
          <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
            <div className="text-xs font-bold text-foreground">Daily tokens</div>
            {usage.daily.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No AI usage yet. Ask a question in the AI Assistant or upload a file.
              </p>
            ) : (
              <div className="flex items-end gap-1 h-28 overflow-x-auto custom-scrollbar">
                {usage.daily.map((d) => (
                  <div
                    key={d.date}
                    title={`${d.date}: ${full.format(d.totalTokens)} tokens, ${d.requests} requests`}
                    className="flex-1 min-w-[10px] max-w-[28px] h-full flex items-end"
                  >
                    <div
                      className="w-full rounded-t-md bg-primary/70 hover:bg-primary transition-colors"
                      style={{ height: `${Math.max(4, (d.totalTokens / maxDaily) * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Per-model breakdown */}
          <div className="rounded-2xl border border-border bg-card shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-border/60 text-xs font-bold text-foreground">
              Usage by model
            </div>
            {usage.byModel.length === 0 ? (
              <p className="text-xs text-muted-foreground p-5 text-center">Nothing recorded yet.</p>
            ) : (
              <div className="divide-y divide-border/60">
                {usage.byModel.map((m) => (
                  <div
                    key={`${m.configId}-${m.provider}-${m.model}`}
                    className="px-4 py-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-foreground truncate">
                          {m.configName}
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono truncate">
                          {m.provider} / {m.model}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-foreground">
                          {compact.format(m.totalTokens)}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {full.format(m.requests)} req
                        </div>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.min(100, (m.totalTokens / totalForShare) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Provider quota (what the API key is granted) */}
      <div className="rounded-2xl border border-border bg-card p-4 shadow-xs space-y-3">
        <div>
          <div className="text-xs font-bold text-foreground">Granted quota per API key</div>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Fetched live from the provider when it supports it. The built-in model is managed by
            IntelliDocs and has no personal key.
          </p>
        </div>
        {isQuotaLoading ? (
          <div className="flex justify-center py-4">
            <Spinner size="sm" />
          </div>
        ) : quotas.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Add your own model above to see its granted quota here.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {quotas.map((q) => (
              <QuotaCard key={q.configId} quota={q} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
