import { useMemo, useState, type FC } from 'react'
import {
  Bot,
  Check,
  CheckCircle2,
  Cpu,
  Eye,
  Globe,
  KeyRound,
  Pencil,
  PlugZap,
  Plus,
  Sparkles,
  Trash2,
  X,
  XCircle,
  Zap,
} from 'lucide-react'
import {
  ActionMenuPopover,
  DeleteConfirmationDialog,
  Spinner,
  ThemeButton,
  cn,
  type ActionMenuItem,
} from '@packages/library'
import { useAiModelConfigs } from '../hooks/useSettings'
import type {
  CustomAiProvider,
  TestAiModelResult,
  UserAiModelConfig,
} from '../types'
import { AiModelConfigModal } from './AiModelConfigModal'

type TierFilter = 'all' | 'free' | 'paid'

function renderProviderIcon(id: CustomAiProvider, className = 'h-4 w-4') {
  switch (id) {
    case 'openai':
      return <Sparkles className={className} />
    case 'anthropic':
      return <Bot className={className} />
    case 'gemini':
      return <Cpu className={className} />
    case 'groq':
      return <Zap className={className} />
    case 'openrouter':
      return <Globe className={className} />
    default:
      return <KeyRound className={className} />
  }
}

export const AiModelConfigsSection: FC = () => {
  const {
    configs,
    activeConfig,
    presets,
    isLoading,
    createConfig,
    isCreating,
    updateConfig,
    isUpdating,
    activateConfig,
    isActivating,
    deleteConfig,
    isDeleting,
    testConfig,
    isTesting,
  } = useAiModelConfigs()

  const [tierFilter, setTierFilter] = useState<TierFilter>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingConfig, setEditingConfig] = useState<UserAiModelConfig | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<UserAiModelConfig | null>(null)
  const [testingId, setTestingId] = useState<string | null>(null)
  const [activatingId, setActivatingId] = useState<string | null>(null)
  const [banner, setBanner] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const getProviderLabel = (providerId: string) =>
    presets.find((p) => p.id === providerId)?.label || providerId

  const counts = useMemo(() => {
    const free = configs.filter((c) => c.tier === 'free').length
    const paid = configs.filter((c) => c.tier === 'paid').length
    return { all: configs.length, free, paid }
  }, [configs])

  const filteredConfigs = useMemo(() => {
    const list =
      tierFilter === 'all' ? configs : configs.filter((c) => c.tier === tierFilter)
    // Keep active model pinned cleanly at the top
    return [...list].sort((a, b) => Number(b.isActive) - Number(a.isActive))
  }, [configs, tierFilter])

  const handleOpenAdd = () => {
    setEditingConfig(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (cfg: UserAiModelConfig) => {
    setEditingConfig(cfg)
    setModalOpen(true)
  }

  const handleActivate = async (cfg: UserAiModelConfig) => {
    setBanner(null)
    setActivatingId(cfg.id)
    try {
      await activateConfig(cfg.id)
      setBanner({
        type: 'success',
        text: `Active model switched to "${cfg.name}" (${cfg.modelName}).`,
      })
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to activate model.',
      })
    } finally {
      setActivatingId(null)
    }
  }

  const handleTestExisting = async (cfg: UserAiModelConfig) => {
    setBanner(null)
    setTestingId(cfg.id)
    try {
      const res: TestAiModelResult = await testConfig({ configId: cfg.id })
      setBanner({
        type: res.ok ? 'success' : 'error',
        text: res.ok
          ? `"${cfg.name}" connected in ${res.latencyMs} ms.`
          : `"${cfg.name}" failed: ${res.error || 'Unknown error'}`,
      })
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Connection test failed.',
      })
    } finally {
      setTestingId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBanner(null)
    try {
      await deleteConfig(deleteTarget.id)
      setBanner({
        type: 'success',
        text: `Removed "${deleteTarget.name}".`,
      })
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete model.',
      })
    } finally {
      setDeleteTarget(null)
    }
  }

  const buildRowActions = (cfg: UserAiModelConfig): ActionMenuItem[] => {
    if (cfg.isBuiltin) {
      return [
        {
          id: 'activate',
          label: 'Use Built-in AI',
          icon: <Sparkles className="h-3.5 w-3.5 text-primary" />,
          hidden: cfg.isActive,
          onClick: () => void handleActivate(cfg),
        },
      ]
    }
    return [
      {
        id: 'activate',
        label: 'Set as Active',
        icon: <Sparkles className="h-3.5 w-3.5 text-primary" />,
        hidden: cfg.isActive,
        onClick: () => void handleActivate(cfg),
      },
      {
        id: 'test',
        label: 'Test Connection',
        icon: <PlugZap className="h-3.5 w-3.5" />,
        onClick: () => void handleTestExisting(cfg),
      },
      {
        id: 'edit',
        label: 'Edit Configuration',
        icon: <Pencil className="h-3.5 w-3.5" />,
        onClick: () => handleOpenEdit(cfg),
      },
      {
        id: 'delete',
        label: 'Delete Model',
        icon: <Trash2 className="h-3.5 w-3.5" />,
        destructive: true,
        separatorBefore: true,
        onClick: () => setDeleteTarget(cfg),
      },
    ]
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <KeyRound className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-extrabold tracking-tight text-foreground">
              Your AI Models & API Keys
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Use the built-in AI by default, or add your own free or paid model with an encrypted API key. Switch anytime.
            </p>
          </div>
        </div>

        <ThemeButton
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={handleOpenAdd}
          className="w-full sm:w-auto shrink-0"
        >
          Add AI Model
        </ThemeButton>
      </div>

      {/* Inline Feedback Banner */}
      {banner && (
        <div
          className={cn(
            'flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium',
            banner.type === 'success'
              ? 'border-primary/30 bg-primary/10 text-foreground'
              : 'border-destructive/30 bg-destructive/10 text-destructive'
          )}
        >
          <div className="flex items-center gap-2 min-w-0">
            {banner.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 text-destructive shrink-0" />
            )}
            <span className="truncate">{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
            className="text-muted-foreground hover:text-foreground shrink-0"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filter & Active Summary Toolbar */}
      {!isLoading && configs.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-muted/40 p-1 w-fit">
            {(
              [
                { key: 'all' as const, label: 'All', count: counts.all },
                { key: 'free' as const, label: 'Free', count: counts.free },
                { key: 'paid' as const, label: 'Paid', count: counts.paid },
              ]
            ).map((tab) => {
              const selected = tierFilter === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTierFilter(tab.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all',
                    selected
                      ? 'bg-card text-foreground shadow-xs border border-border/60'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.2 text-[10px] font-bold',
                      selected
                        ? 'bg-primary/10 text-primary'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>

          {activeConfig && (
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-medium text-foreground max-w-full sm:max-w-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
              <span className="text-muted-foreground shrink-0">Active:</span>
              <span className="font-mono font-semibold text-primary truncate">
                {activeConfig.modelName}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      {isLoading ? (
        <div className="flex items-center justify-center py-14 rounded-2xl border border-border bg-card">
          <Spinner size="md" />
        </div>
      ) : configs.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-dashed border-border bg-card p-8 sm:p-10 text-center space-y-4">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 h-36 w-72 rounded-full bg-primary/10 blur-3xl"
          />
          <div className="relative z-10 flex flex-col items-center space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Cpu className="h-6 w-6" />
            </div>
            <div className="space-y-1 max-w-md">
              <h4 className="text-sm sm:text-base font-bold text-foreground">
                No AI models configured yet
              </h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Bring your own API key and choose freely between free-tier or paid
                models for chat, OCR, and RAG indexing.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
              {presets.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-0.5 text-[10px] font-medium text-muted-foreground"
                >
                  {renderProviderIcon(p.id, 'h-2.5 w-2.5')}
                  {p.label}
                </span>
              ))}
            </div>
            <div className="pt-2">
              <ThemeButton
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={handleOpenAdd}
              >
                Add Your First AI Model
              </ThemeButton>
            </div>
          </div>
        </div>
      ) : filteredConfigs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center space-y-2">
          <p className="text-xs font-semibold text-foreground">
            No {tierFilter} models added yet
          </p>
          <p className="text-[11px] text-muted-foreground">
            Switch filter to All or add a new {tierFilter} model configuration.
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTierFilter('all')}
            >
              Show All
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={handleOpenAdd}
            >
              Add Model
            </ThemeButton>
          </div>
        </div>
      ) : (
        /* Unified Elevated Model List Container */
        <div className="rounded-2xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
          {filteredConfigs.map((cfg) => (
            <div
              key={cfg.id}
              className={cn(
                'group flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 px-4 sm:px-5 py-4 transition-colors',
                cfg.isActive
                  ? 'bg-primary/[0.04] border-l-2 border-l-primary'
                  : 'hover:bg-muted/35 border-l-2 border-l-transparent'
              )}
            >
              {/* Left: Provider Emblem + Name / Metadata */}
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <div
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors',
                    cfg.isActive
                      ? 'border-primary/30 bg-primary/15 text-primary'
                      : 'border-border bg-muted/60 text-muted-foreground group-hover:text-foreground'
                  )}
                >
                  {cfg.isBuiltin ? (
                    <Sparkles className="h-4.5 w-4.5" />
                  ) : (
                    renderProviderIcon(cfg.provider, 'h-4.5 w-4.5')
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-foreground truncate">
                      {cfg.name}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border shrink-0',
                        cfg.tier === 'paid'
                          ? 'border-accent/30 bg-accent/10 text-accent'
                          : 'border-primary/30 bg-primary/10 text-primary'
                      )}
                    >
                      {cfg.tier}
                    </span>
                    {cfg.isBuiltin && (
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border border-border bg-muted/60 text-muted-foreground shrink-0">
                        Default
                      </span>
                    )}
                    {cfg.supportsVision && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground shrink-0">
                        <Eye className="h-2.5 w-2.5" />
                        Vision
                      </span>
                    )}
                    {cfg.lastTestStatus && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border shrink-0',
                          cfg.lastTestStatus === 'ok'
                            ? 'border-primary/25 bg-primary/10 text-primary'
                            : 'border-destructive/25 bg-destructive/10 text-destructive'
                        )}
                      >
                        {cfg.lastTestStatus === 'ok' ? (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        ) : (
                          <XCircle className="h-2.5 w-2.5" />
                        )}
                        {cfg.lastTestStatus === 'ok' ? 'Verified' : 'Failed'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                    {cfg.isBuiltin ? (
                      <>
                        <span className="font-semibold text-foreground/80">
                          Auto-routed free models
                        </span>
                        {(cfg.builtinProviders || []).map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center rounded-md border border-border/70 bg-muted/60 px-2 py-0.5 font-mono text-[10px] text-foreground/90 capitalize"
                          >
                            {p}
                          </span>
                        ))}
                        <span className="text-[10px]">No API key needed</span>
                      </>
                    ) : (
                      <>
                        <span className="font-semibold text-foreground/80">
                          {getProviderLabel(cfg.provider)}
                        </span>
                        <span className="inline-flex items-center rounded-md border border-border/70 bg-muted/60 px-2 py-0.5 font-mono text-[10px] text-foreground/90 max-w-full truncate">
                          {cfg.modelName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                          <KeyRound className="h-2.5 w-2.5 shrink-0" />
                          {cfg.apiKeyHint}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Status / Primary Action + Test + Action Menu */}
              <div className="flex items-center justify-end gap-2 shrink-0 pl-13 sm:pl-0">
                {cfg.isActive ? (
                  <span className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-primary text-primary-foreground text-xs font-semibold shadow-xs">
                    <Check className="h-3.5 w-3.5" />
                    Active
                  </span>
                ) : (
                  <ThemeButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-8 px-3 text-xs"
                    isLoading={isActivating && activatingId === cfg.id}
                    onClick={() => void handleActivate(cfg)}
                  >
                    Set Active
                  </ThemeButton>
                )}

                {!cfg.isBuiltin && (
                  <ThemeButton
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5 text-xs"
                    isLoading={testingId === cfg.id}
                    loadingText="Testing"
                    leftIcon={<PlugZap className="h-3.5 w-3.5" />}
                    onClick={() => void handleTestExisting(cfg)}
                  >
                    Test
                  </ThemeButton>
                )}

                {!(cfg.isBuiltin && cfg.isActive) && (
                  <ActionMenuPopover
                    items={buildRowActions(cfg)}
                    size="sm"
                    ariaLabel={`Actions for ${cfg.name}`}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <AiModelConfigModal
        open={modalOpen}
        editingConfig={editingConfig}
        presets={presets}
        isSubmitting={isCreating || isUpdating}
        isTesting={isTesting}
        onClose={() => {
          setModalOpen(false)
          setEditingConfig(null)
        }}
        onCreate={createConfig}
        onUpdate={updateConfig}
        onTest={testConfig}
      />

      <DeleteConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete AI Model Configuration"
        description={`Remove "${deleteTarget?.name || ''}" and its encrypted API key? If this model is active, another saved model will be activated automatically.`}
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  )
}
