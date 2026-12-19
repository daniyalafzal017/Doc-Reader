import type { FC } from 'react'
import {
  Bot,
  Cpu,
  Globe,
  KeyRound,
  Plus,
  Settings,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'
import { ThemeButton } from '@packages/library'
import type { AiProviderPreset, CustomAiProvider } from '../../settings/types'

interface AssistantNoModelViewProps {
  onAddModel: () => void
  onOpenSettings: () => void
  compact?: boolean
  presets?: AiProviderPreset[]
}

const DEFAULT_PROVIDER_LABELS: Array<{ id: CustomAiProvider; label: string }> = [
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic Claude' },
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'groq', label: 'Groq' },
  { id: 'openrouter', label: 'OpenRouter' },
  { id: 'custom', label: 'Custom Endpoint' },
]

function renderProviderIcon(id: CustomAiProvider) {
  switch (id) {
    case 'openai':
      return <Sparkles className="h-3 w-3" />
    case 'anthropic':
      return <Bot className="h-3 w-3" />
    case 'gemini':
      return <Cpu className="h-3 w-3" />
    case 'groq':
      return <Zap className="h-3 w-3" />
    case 'openrouter':
      return <Globe className="h-3 w-3" />
    default:
      return <KeyRound className="h-3 w-3" />
  }
}

export const AssistantNoModelView: FC<AssistantNoModelViewProps> = ({
  onAddModel,
  onOpenSettings,
  compact = false,
  presets,
}) => {
  const providerList =
    presets && presets.length > 0
      ? presets.map((p) => ({ id: p.id, label: p.label }))
      : DEFAULT_PROVIDER_LABELS

  if (compact) {
    return (
      <div className="w-full rounded-2xl border border-primary/25 bg-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <KeyRound className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-foreground">
              Connect an AI model to continue
            </div>
            <p className="text-[11px] text-muted-foreground truncate sm:whitespace-normal">
              Add your own free or paid API key to ask questions about your files.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeButton
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Settings className="h-3.5 w-3.5" />}
            onClick={onOpenSettings}
          >
            Settings
          </ThemeButton>
          <ThemeButton
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-3.5 w-3.5" />}
            onClick={onAddModel}
          >
            Add AI Model
          </ThemeButton>
        </div>
      </div>
    )
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex items-center justify-center px-4 sm:px-6 py-8">
      <div className="relative w-full max-w-lg rounded-3xl border border-border bg-card p-7 sm:p-9 text-center overflow-hidden shadow-sm">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-44 w-80 rounded-full bg-primary/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col items-center space-y-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary shadow-xs">
            <KeyRound className="h-7 w-7" />
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
            Setup Required
          </span>

          <div className="space-y-2 max-w-md">
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              Connect an AI Model to Start Chatting
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Add your own API key and choose any free or paid model. Your key is
              encrypted with AES-256-GCM before storage and can be switched anytime.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {providerList.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[10px] font-medium text-muted-foreground"
              >
                <span className="text-primary">{renderProviderIcon(p.id)}</span>
                <span>{p.label}</span>
              </span>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>No built-in model lock-in — 100% your choice of provider & tier.</span>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 w-full sm:w-auto pt-1">
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Settings className="h-3.5 w-3.5" />}
              onClick={onOpenSettings}
              className="w-full sm:w-auto"
            >
              Open AI Settings
            </ThemeButton>
            <ThemeButton
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={onAddModel}
              className="w-full sm:w-auto"
            >
              Add AI Model Now
            </ThemeButton>
          </div>
        </div>
      </div>
    </div>
  )
}
