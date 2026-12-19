import { useState, type FC } from 'react'
import {
  Bot,
  Check,
  ChevronDown,
  Cpu,
  Globe,
  KeyRound,
  Plus,
  Settings,
  Sparkles,
  Zap,
} from 'lucide-react'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  cn,
} from '@packages/library'
import type { CustomAiProvider, UserAiModelConfig } from '../../settings/types'

interface AiModelSelectorPopoverProps {
  configs: UserAiModelConfig[]
  activeConfig: UserAiModelConfig | null
  isLoading?: boolean
  onSelectConfig: (configId: string) => void
  onManageModels: () => void
  side?: 'top' | 'bottom'
  align?: 'start' | 'end'
  triggerClassName?: string
}

function renderProviderIcon(id?: CustomAiProvider, className = 'h-3.5 w-3.5') {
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

export const AiModelSelectorPopover: FC<AiModelSelectorPopoverProps> = ({
  configs,
  activeConfig,
  isLoading = false,
  onSelectConfig,
  onManageModels,
  side = 'top',
  align = 'end',
  triggerClassName,
}) => {
  const [open, setOpen] = useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Select AI Model"
          title={
            activeConfig
              ? `${activeConfig.name} (${activeConfig.modelName})`
              : 'Add or select an AI model'
          }
          className={cn(
            'inline-flex items-center gap-1.5 h-7 sm:h-8 px-2.5 sm:px-3 rounded-full border border-border/70 bg-muted/50 hover:bg-muted text-xs font-medium text-foreground transition-colors max-w-[200px] sm:max-w-[260px] focus:outline-none focus:ring-2 focus:ring-ring',
            triggerClassName
          )}
        >
          <span className="text-primary shrink-0">
            {activeConfig ? (
              renderProviderIcon(activeConfig.provider, 'h-3.5 w-3.5')
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="truncate">
            {isLoading && !activeConfig
              ? 'Loading models...'
              : activeConfig
                ? activeConfig.modelName
                : 'Add AI Model'}
          </span>
          {activeConfig && (
            <span
              className={cn(
                'hidden sm:inline rounded-full px-1.5 py-0.2 text-[9px] font-bold uppercase border shrink-0',
                activeConfig.tier === 'paid'
                  ? 'border-accent/30 bg-accent/10 text-accent'
                  : 'border-primary/30 bg-primary/10 text-primary'
              )}
            >
              {activeConfig.tier}
            </span>
          )}
          <ChevronDown
            className={cn(
              'h-3 w-3 text-muted-foreground shrink-0 transition-transform duration-150',
              open && 'rotate-180'
            )}
          />
        </button>
      </PopoverTrigger>

      <PopoverContent
        side={side}
        align={align}
        sideOffset={8}
        className="z-50 w-72 p-1.5 rounded-xl border border-border bg-card shadow-xl"
      >
        <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-border/60">
          <span className="text-[11px] font-bold text-foreground">
            Your AI Models
          </span>
          <span className="rounded-full bg-muted px-1.5 py-0.2 text-[10px] font-semibold text-muted-foreground">
            {configs.length}
          </span>
        </div>

        {configs.length === 0 ? (
          <div className="px-3 py-4 text-center space-y-1.5">
            <p className="text-xs font-semibold text-foreground">
              No custom models added yet
            </p>
            <p className="text-[11px] text-muted-foreground leading-snug">
              Add any free or paid API key in Settings to pick your preferred model here.
            </p>
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto py-1 space-y-0.5 custom-scrollbar">
            {configs.map((cfg) => {
              const isSelected = activeConfig?.id === cfg.id
              return (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => {
                    onSelectConfig(cfg.id)
                    setOpen(false)
                  }}
                  className={cn(
                    'w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                    isSelected
                      ? 'bg-primary/10 text-foreground'
                      : 'hover:bg-muted/70 text-foreground/90'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border',
                        isSelected
                          ? 'border-primary/30 bg-primary/15 text-primary'
                          : 'border-border bg-muted/50 text-muted-foreground'
                      )}
                    >
                      {renderProviderIcon(cfg.provider, 'h-3.5 w-3.5')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold truncate">
                          {cfg.name}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-1.5 text-[9px] font-bold uppercase border shrink-0',
                            cfg.tier === 'paid'
                              ? 'border-accent/30 bg-accent/10 text-accent'
                              : 'border-primary/30 bg-primary/10 text-primary'
                          )}
                        >
                          {cfg.tier}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-muted-foreground truncate">
                        {cfg.modelName}
                      </div>
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        )}

        <div className="pt-1 border-t border-border/60">
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onManageModels()
            }}
            className="w-full flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-primary hover:bg-primary/10 transition-colors"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Add / Manage Models</span>
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
