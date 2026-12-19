import { useEffect, useMemo, useState, type FC, type FormEvent } from 'react'
import {
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  Cpu,
  ExternalLink,
  Eye,
  Globe,
  KeyRound,
  PlugZap,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Switch,
  ThemeButton,
  ThemeInput,
  cn,
} from '@packages/library'
import type {
  AiModelTier,
  AiProviderPreset,
  CreateAiModelConfigPayload,
  CustomAiProvider,
  TestAiModelPayload,
  TestAiModelResult,
  UpdateAiModelConfigPayload,
  UserAiModelConfig,
} from '../types'

interface AiModelConfigModalProps {
  open: boolean
  editingConfig: UserAiModelConfig | null
  presets: AiProviderPreset[]
  isSubmitting: boolean
  isTesting: boolean
  onClose: () => void
  onCreate: (payload: CreateAiModelConfigPayload) => Promise<unknown>
  onUpdate: (
    configId: string,
    payload: UpdateAiModelConfigPayload
  ) => Promise<unknown>
  onTest: (payload: TestAiModelPayload) => Promise<TestAiModelResult>
}

function renderProviderIcon(id?: CustomAiProvider) {
  switch (id) {
    case 'openai':
      return <Sparkles className="h-3.5 w-3.5" />
    case 'anthropic':
      return <Bot className="h-3.5 w-3.5" />
    case 'gemini':
      return <Cpu className="h-3.5 w-3.5" />
    case 'groq':
      return <Zap className="h-3.5 w-3.5" />
    case 'openrouter':
      return <Globe className="h-3.5 w-3.5" />
    default:
      return <KeyRound className="h-3.5 w-3.5" />
  }
}

export const AiModelConfigModal: FC<AiModelConfigModalProps> = ({
  open,
  editingConfig,
  presets,
  isSubmitting,
  isTesting,
  onClose,
  onCreate,
  onUpdate,
  onTest,
}) => {
  const [provider, setProvider] = useState<CustomAiProvider>('openai')
  const [providerMenuOpen, setProviderMenuOpen] = useState(false)
  const [tier, setTier] = useState<AiModelTier>('free')
  const [name, setName] = useState('')
  const [modelName, setModelName] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [supportsVision, setSupportsVision] = useState(true)
  const [setActive, setSetActive] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)
  const [testResult, setTestResult] = useState<TestAiModelResult | null>(null)

  const selectedPreset = useMemo(
    () => presets.find((p) => p.id === provider) || presets[0],
    [presets, provider]
  )

  useEffect(() => {
    if (!open) return
    setFormError(null)
    setTestResult(null)
    setProviderMenuOpen(false)
    if (editingConfig) {
      setProvider(editingConfig.provider)
      setTier(editingConfig.tier)
      setName(editingConfig.name)
      setModelName(editingConfig.modelName)
      setApiKey('')
      setBaseUrl(editingConfig.baseUrl || '')
      setSupportsVision(editingConfig.supportsVision)
      setSetActive(editingConfig.isActive)
    } else {
      const initialPreset = presets.find((p) => p.id === 'openai') || presets[0]
      setProvider(initialPreset?.id || 'openai')
      setTier('free')
      setName('')
      setModelName('')
      setApiKey('')
      setBaseUrl(initialPreset?.defaultBaseUrl || '')
      setSupportsVision(initialPreset?.defaultSupportsVision ?? true)
      setSetActive(true)
    }
  }, [open, editingConfig, presets])

  const handleSelectProvider = (nextId: CustomAiProvider) => {
    setProvider(nextId)
    setProviderMenuOpen(false)
    setTestResult(null)
    setFormError(null)
    const nextPreset = presets.find((p) => p.id === nextId)
    if (nextPreset) {
      setBaseUrl(nextPreset.defaultBaseUrl)
      setSupportsVision(nextPreset.defaultSupportsVision)
    }
  }

  const exampleModels = useMemo(() => {
    if (!selectedPreset) return []
    const tiered = selectedPreset.exampleModels[tier]
    if (tiered.length > 0) return tiered
    return tier === 'free'
      ? selectedPreset.exampleModels.paid
      : selectedPreset.exampleModels.free
  }, [selectedPreset, tier])

  const handleTestConnection = async () => {
    setFormError(null)
    setTestResult(null)
    const cleanModel = modelName.trim()
    if (!cleanModel) {
      setFormError('Enter a model name first to test the connection.')
      return
    }
    if (!editingConfig && !apiKey.trim()) {
      setFormError('Enter an API key first to test the connection.')
      return
    }
    if (provider === 'custom' && !baseUrl.trim()) {
      setFormError('Base URL is required for custom OpenAI-compatible endpoints.')
      return
    }
    try {
      const result = await onTest({
        configId: editingConfig?.id,
        provider,
        modelName: cleanModel,
        apiKey: apiKey.trim() || undefined,
        baseUrl: baseUrl.trim(),
        tier,
        supportsVision,
      })
      setTestResult(result)
    } catch (err) {
      setTestResult({
        ok: false,
        latencyMs: 0,
        error: err instanceof Error ? err.message : 'Connection test failed.',
      })
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)

    const cleanModel = modelName.trim()
    if (!cleanModel) {
      setFormError('Please enter a model name (e.g. gpt-4o-mini or gemini-2.5-flash).')
      return
    }
    if (!editingConfig && !apiKey.trim()) {
      setFormError('Please enter your API key.')
      return
    }
    if (provider === 'custom' && !baseUrl.trim()) {
      setFormError('Base URL is required for Custom OpenAI-Compatible providers.')
      return
    }

    const displayName =
      name.trim() || `${selectedPreset?.label || provider} • ${cleanModel}`

    try {
      if (editingConfig) {
        await onUpdate(editingConfig.id, {
          name: displayName,
          provider,
          modelName: cleanModel,
          ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
          baseUrl: baseUrl.trim(),
          tier,
          supportsVision,
          isActive: setActive,
        })
      } else {
        await onCreate({
          name: displayName,
          provider,
          modelName: cleanModel,
          apiKey: apiKey.trim(),
          baseUrl: baseUrl.trim(),
          tier,
          supportsVision,
          isActive: setActive,
        })
      }
      onClose()
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save AI model configuration.'
      )
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next: boolean) => !next && onClose()}>
      <DialogContent className="sm:max-w-xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto custom-scrollbar">
        <DialogHeader className="space-y-0">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <KeyRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg font-extrabold leading-tight">
                {editingConfig ? 'Edit AI Model' : 'Add Custom AI Model'}
              </DialogTitle>
              <DialogDescription className="text-xs mt-0.5 leading-snug">
                Bring your own API key for any free or paid model. Encrypted with
                AES-256-GCM.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-3">
          {formError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {formError}
            </div>
          )}

          {/* Row 1: Provider Popover + Segmented Free/Paid Tier */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-foreground">
                  Provider
                </label>
                {selectedPreset?.docsUrl && (
                  <a
                    href={selectedPreset.docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary hover:underline"
                  >
                    Get API key
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                )}
              </div>

              <Popover open={providerMenuOpen} onOpenChange={setProviderMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 flex items-center justify-between gap-2 text-xs font-semibold text-foreground hover:border-primary/40 focus:outline-none focus:ring-2 focus:ring-ring transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        {renderProviderIcon(selectedPreset?.id)}
                      </span>
                      <span className="truncate">
                        {selectedPreset?.label || 'Select provider'}
                      </span>
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150',
                        providerMenuOpen && 'rotate-180'
                      )}
                    />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  sideOffset={6}
                  className="z-[60] w-[var(--radix-popover-trigger-width)] min-w-[260px] p-1.5 rounded-xl border border-border bg-card shadow-xl"
                >
                  <div className="space-y-0.5 max-h-64 overflow-y-auto custom-scrollbar">
                    {presets.map((p) => {
                      const selected = provider === p.id
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleSelectProvider(p.id)}
                          className={cn(
                            'w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                            selected
                              ? 'bg-primary/10 text-foreground'
                              : 'hover:bg-muted/70 text-foreground/90'
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border',
                                selected
                                  ? 'border-primary/30 bg-primary/15 text-primary'
                                  : 'border-border bg-muted/50 text-muted-foreground'
                              )}
                            >
                              {renderProviderIcon(p.id)}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{p.label}</div>
                              <div className="text-[10px] text-muted-foreground truncate">
                                {p.description}
                              </div>
                            </div>
                          </div>
                          {selected && (
                            <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </PopoverContent>
              </Popover>
            </div>

            <div className="sm:col-span-5 space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Model Tier
              </label>
              <div className="grid grid-cols-2 gap-1 h-10 rounded-xl border border-border bg-muted/40 p-1">
                {(
                  [
                    { value: 'free' as const, label: 'Free' },
                    { value: 'paid' as const, label: 'Paid' },
                  ]
                ).map((opt) => {
                  const active = tier === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setTier(opt.value)}
                      className={cn(
                        'rounded-lg text-xs font-semibold transition-all',
                        active
                          ? 'bg-card text-foreground shadow-xs border border-border/60'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Row 2: Model Name + API Key */}
          <div className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <ThemeInput
                label="Model Name"
                value={modelName}
                onChange={(e) => {
                  setModelName(e.target.value)
                  setTestResult(null)
                }}
                placeholder={exampleModels[0] || 'e.g. gpt-4o-mini'}
                required
              />
              <ThemeInput
                label={editingConfig ? 'Replace API Key (optional)' : 'API Key'}
                type="password"
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value)
                  setTestResult(null)
                }}
                placeholder={
                  editingConfig
                    ? `Keep ${editingConfig.apiKeyHint}`
                    : selectedPreset?.apiKeyPlaceholder || 'Enter your API key'
                }
                autoComplete="off"
                required={!editingConfig}
              />
            </div>

            {exampleModels.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-medium text-muted-foreground mr-0.5">
                  Examples:
                </span>
                {exampleModels.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => {
                      setModelName(ex)
                      setTestResult(null)
                    }}
                    className={cn(
                      'rounded-full border px-2 py-0.5 text-[10px] font-mono transition-colors',
                      modelName === ex
                        ? 'border-primary bg-primary/10 text-primary font-semibold'
                        : 'border-border bg-muted/45 text-muted-foreground hover:text-foreground hover:border-primary/40'
                    )}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Row 3: Display Name + Base URL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ThemeInput
              label="Display Name (optional)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={`${selectedPreset?.label || 'Custom'} ${tier === 'paid' ? 'Pro' : 'Free'}`}
            />
            <ThemeInput
              label={provider === 'custom' ? 'Base URL (required)' : 'Base URL'}
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value)
                setTestResult(null)
              }}
              placeholder={
                selectedPreset?.defaultBaseUrl || 'https://api.example.com/v1'
              }
              required={provider === 'custom'}
            />
          </div>

          {/* Row 4: Unified Single-Row Capability & Active Toggle Strip */}
          <div className="rounded-xl border border-border bg-muted/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center justify-between sm:justify-start gap-2.5 flex-1 min-w-[150px]">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Eye className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>Vision / Images</span>
              </span>
              <Switch
                checked={supportsVision}
                onCheckedChange={setSupportsVision}
                aria-label="Supports Vision"
              />
            </div>

            <span className="hidden sm:block h-4 w-px bg-border shrink-0" />

            <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-1 min-w-[150px]">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                <span>Set as Active</span>
              </span>
              <Switch
                checked={setActive}
                onCheckedChange={setSetActive}
                aria-label="Set as Active Model"
              />
            </div>
          </div>

          {/* Live Test Result Banner */}
          {testResult && (
            <div
              className={cn(
                'flex items-center gap-2 rounded-xl border px-3 py-2 text-xs',
                testResult.ok
                  ? 'border-primary/30 bg-primary/10 text-foreground'
                  : 'border-destructive/30 bg-destructive/10 text-destructive'
              )}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 text-destructive shrink-0" />
              )}
              <div className="min-w-0 flex-1 truncate">
                {testResult.ok
                  ? `Connected in ${testResult.latencyMs} ms — "${testResult.reply || 'OK'}"`
                  : `Connection failed: ${testResult.error}`}
              </div>
            </div>
          )}

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 pt-3 border-t border-border/60">
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              isLoading={isTesting}
              loadingText="Testing..."
              leftIcon={<PlugZap className="h-3.5 w-3.5" />}
              onClick={() => void handleTestConnection()}
            >
              Test Connection
            </ThemeButton>

            <div className="flex items-center justify-end gap-2">
              <ThemeButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                Cancel
              </ThemeButton>
              <ThemeButton
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                loadingText={editingConfig ? 'Saving...' : 'Saving...'}
              >
                {editingConfig ? 'Save Changes' : 'Save Model'}
              </ThemeButton>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog.Root>
  )
}
