import {
  useEffect,
  useRef,
  useState,
  type FC,
  type KeyboardEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bot,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Folder,
  HardDrive,
  Loader2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Users,
  Video,
  Wrench,
  X,
  XCircle,
  Bell,
} from 'lucide-react'
import { MarkdownViewer, ThemeButton, Tooltip, cn } from '@packages/library'
import { useUIStore } from '../../../store/useUIStore'
import { useAiModelConfigs } from '../../settings/hooks/useSettings'
import { AiModelSelectorPopover } from '../../ai/components/AiModelSelectorPopover'
import { appRoutes } from '../../../utils/routes'
import { useAgentChat, useAgentTools } from '../hooks/useAgentChat'
import type {
  AgentContextPayload,
  AgentDomain,
  AgentNavigationHint,
  AgentToolTrace,
} from '../types'

interface AgenticDrawerProps {
  context?: AgentContextPayload
}

function renderDomainIcon(domain: AgentDomain, className = 'h-3.5 w-3.5') {
  switch (domain) {
    case 'workspaces':
      return <Briefcase className={className} />
    case 'folders':
      return <Folder className={className} />
    case 'files':
      return <FileText className={className} />
    case 'meetings':
      return <Video className={className} />
    case 'trash':
      return <Trash2 className={className} />
    case 'users':
      return <Users className={className} />
    case 'storage':
      return <HardDrive className={className} />
    case 'notifications':
      return <Bell className={className} />
    default:
      return <Wrench className={className} />
  }
}

const ToolTraceCard: FC<{ trace: AgentToolTrace }> = ({ trace }) => {
  const [expanded, setExpanded] = useState(false)
  const hasArgs = trace.args && Object.keys(trace.args).length > 0
  const isRunning = trace.status === 'running'

  return (
    <div
      className={cn(
        'rounded-lg border overflow-hidden text-xs transition-colors',
        isRunning
          ? 'border-primary/40 bg-primary/5'
          : 'border-border/80 bg-muted/40'
      )}
    >
      <button
        type="button"
        onClick={() => hasArgs && setExpanded((prev) => !prev)}
        className={cn(
          'w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors',
          hasArgs && 'hover:bg-muted/70 cursor-pointer'
        )}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              'shrink-0',
              isRunning
                ? 'text-primary'
                : trace.success
                  ? 'text-primary'
                  : 'text-destructive'
            )}
          >
            {isRunning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : trace.success ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
          </span>
          <span className="text-muted-foreground shrink-0">
            {renderDomainIcon(trace.domain, 'h-3 w-3')}
          </span>
          <span className="font-mono text-[11px] font-semibold text-foreground truncate">
            {trace.name}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 text-[10px] text-muted-foreground">
          <span>{isRunning ? 'running' : `${trace.durationMs}ms`}</span>
          {hasArgs &&
            (expanded ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            ))}
        </div>
      </button>

      <div className="px-2.5 pb-2 text-[11px] text-muted-foreground leading-snug">
        {trace.summary}
      </div>

      {expanded && hasArgs && (
        <div className="border-t border-border/60 bg-background/60 px-2.5 py-2">
          <pre className="text-[10px] font-mono text-muted-foreground overflow-x-auto whitespace-pre-wrap break-all">
            {JSON.stringify(trace.args, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
}

export const AgenticDrawer: FC<AgenticDrawerProps> = ({ context }) => {
  const navigate = useNavigate()
  const { isAgentDrawerOpen, setAgentDrawerOpen, toggleAgentDrawer } = useUIStore()
  const { configs, activeConfig, isLoading: isModelsLoading, activateConfig } =
    useAiModelConfigs()

  const { messages, isSending, sendMessage, stopStreaming, clearChat } =
    useAgentChat(context)
  const { data: toolsInfo } = useAgentTools(isAgentDrawerOpen)

  const [input, setInput] = useState('')
  const [selectedConfigId, setSelectedConfigId] = useState<string | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const effectiveConfig =
    configs.find((c) => c.id === selectedConfigId) || activeConfig || null

  // Keyboard shortcut: Cmd/Ctrl + J to toggle, Escape to close
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault()
        toggleAgentDrawer()
      } else if (e.key === 'Escape' && isAgentDrawerOpen) {
        setAgentDrawerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isAgentDrawerOpen, setAgentDrawerOpen, toggleAgentDrawer])

  // Auto-focus composer when drawer opens
  useEffect(() => {
    if (isAgentDrawerOpen) {
      setTimeout(() => textareaRef.current?.focus(), 120)
    }
  }, [isAgentDrawerOpen])

  // Auto-scroll to latest message
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, isSending])

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim()
    if (!text || isSending) return
    if (!overrideText) setInput('')
    await sendMessage(text, effectiveConfig?.id ?? null)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void handleSend()
    }
  }

  const handleNavigateHint = (hint: AgentNavigationHint) => {
    if (hint.type === 'file' && hint.workspaceId && hint.folderId && hint.fileId) {
      navigate(appRoutes.content(hint.workspaceId, hint.folderId, hint.fileId))
      setAgentDrawerOpen(false)
      return
    }
    if (hint.type === 'folder' && hint.workspaceId && hint.folderId) {
      navigate(appRoutes.folder(hint.workspaceId, hint.folderId))
      setAgentDrawerOpen(false)
      return
    }
    if (hint.type === 'workspace' && hint.workspaceId) {
      navigate(appRoutes.workspaceOverview(hint.workspaceId))
      setAgentDrawerOpen(false)
      return
    }
    if (hint.type === 'meetings') {
      navigate('/meetings')
      setAgentDrawerOpen(false)
      return
    }
    if (hint.type === 'trash') {
      navigate('/trash')
      setAgentDrawerOpen(false)
    }
  }

  const quickPrompts = [
    context?.workspaceName
      ? `Create a folder named "Project Notes" in ${context.workspaceName}`
      : 'List all my workspaces and their folders',
    'Show all folders in this workspace',
    'Check my current storage usage',
    'Start a new meeting titled "Quick Sync"',
  ]

  return (
    <>
      {/* Floating Screen Popover anchored above bottom-right launcher */}
      {isAgentDrawerOpen && (
        <aside
          role="dialog"
          aria-label="Agentic AI Assistant"
          className={cn(
            'fixed z-50 bottom-[4.75rem] left-3 right-3 sm:left-auto sm:right-6 sm:bottom-[5.25rem] bg-card border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-4 duration-200 transition-[width,height]',
            isExpanded
              ? 'sm:w-[560px] lg:w-[620px] h-[min(78dvh,760px)] max-h-[calc(100dvh-6rem)]'
              : 'sm:w-[420px] lg:w-[460px] h-[min(72dvh,620px)] max-h-[calc(100dvh-6rem)]'
          )}
        >
          {/* Header */}
          <div className="shrink-0 px-4 py-3 border-b border-border bg-card/95 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-foreground truncate">
                    Agentic AI
                  </h2>
                  {toolsInfo?.total ? (
                    <span className="rounded-full bg-primary/10 border border-primary/25 px-1.5 py-0.5 text-[10px] font-semibold text-primary shrink-0">
                      {toolsInfo.total} tools
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  Create folders, manage members, move items &amp; more
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <Tooltip content="New Agent Session">
                  <button
                    type="button"
                    onClick={clearChat}
                    className="h-7 w-7 rounded-lg border border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors"
                    aria-label="Clear chat"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
              )}
              <Tooltip content={isExpanded ? 'Compact size' : 'Expand popover'}>
                <button
                  type="button"
                  onClick={() => setIsExpanded((prev) => !prev)}
                  className="hidden sm:flex h-7 w-7 rounded-lg border border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted items-center justify-center transition-colors"
                  aria-label={isExpanded ? 'Compact size' : 'Expand popover'}
                >
                  {isExpanded ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </Tooltip>
              <Tooltip content="Minimize (Esc)">
                <button
                  type="button"
                  onClick={() => setAgentDrawerOpen(false)}
                  className="h-7 w-7 rounded-lg border border-border/70 bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted flex items-center justify-center transition-colors"
                  aria-label="Close Agentic AI"
                >
                  <X className="h-4 w-4" />
                </button>
              </Tooltip>
            </div>
          </div>

        {/* Active Context Strip */}
        {(context?.workspaceName || context?.folderName) && (
          <div className="shrink-0 px-4 py-2 border-b border-border/60 bg-muted/30 flex items-center gap-2 text-[11px] text-muted-foreground overflow-x-auto">
            <span className="font-semibold text-foreground/80 shrink-0">
              Context:
            </span>
            {context.workspaceName && (
              <span className="inline-flex items-center gap-1 rounded-md bg-card border border-border/70 px-2 py-0.5 text-foreground/90 shrink-0">
                <Briefcase className="h-3 w-3 text-primary" />
                <span className="max-w-[140px] truncate">{context.workspaceName}</span>
              </span>
            )}
            {context.folderName && (
              <span className="inline-flex items-center gap-1 rounded-md bg-card border border-border/70 px-2 py-0.5 text-foreground/90 shrink-0">
                <Folder className="h-3 w-3 text-primary" />
                <span className="max-w-[140px] truncate">{context.folderName}</span>
              </span>
            )}
          </div>
        )}

        {/* Messages Area */}
        <div
          ref={scrollRef}
          className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-4 custom-scrollbar"
        >
          {messages.length === 0 ? (
            <div className="h-full flex flex-col justify-center items-center text-center px-2 py-6 space-y-5">
              <div className="h-14 w-14 rounded-2xl bg-primary/10 border border-primary/25 text-primary flex items-center justify-center">
                <Bot className="h-7 w-7" />
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h3 className="text-sm sm:text-base font-bold text-foreground">
                  What would you like me to do?
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Ask in plain language — I can create or move folders, invite members with roles, create notes, search files, start meetings, and manage trash directly.
                </p>
              </div>

              <div className="w-full space-y-2 pt-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Try asking
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSend(prompt)}
                      className="w-full text-left px-3 py-2.5 rounded-xl border border-border/80 bg-muted/30 hover:bg-muted/70 hover:border-primary/40 text-xs text-foreground/90 transition-all flex items-center justify-between gap-2 group"
                    >
                      <span className="line-clamp-2">{prompt}</span>
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user'
              const runningCount =
                msg.toolCalls?.filter((t) => t.status === 'running').length || 0
              return (
                <div
                  key={msg.id}
                  className={cn(
                    'flex flex-col gap-2',
                    isUser ? 'items-end' : 'items-start'
                  )}
                >
                  {/* Live or completed tool execution cards */}
                  {!isUser && msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="w-full max-w-[92%] space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                        <Wrench className="h-3 w-3 text-primary" />
                        <span>
                          {runningCount > 0
                            ? `Running ${runningCount} of ${msg.toolCalls.length} task${msg.toolCalls.length === 1 ? '' : 's'} live`
                            : `Executed ${msg.toolCalls.length} tool${msg.toolCalls.length === 1 ? '' : 's'}`}
                        </span>
                      </div>
                      {msg.toolCalls.map((trace) => (
                        <ToolTraceCard key={trace.id} trace={trace} />
                      ))}
                    </div>
                  )}

                  {/* Live streaming status indicator */}
                  {!isUser && msg.isStreaming && (
                    <div className="rounded-2xl rounded-bl-sm bg-muted/50 border border-border/80 px-3.5 py-2.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary shrink-0" />
                      <span>{msg.statusText || 'Working...'}</span>
                    </div>
                  )}

                  {/* Message bubble (user or completed assistant reply) */}
                  {(isUser || msg.content) && (
                    <div
                      className={cn(
                        'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm',
                        isUser
                          ? 'bg-primary text-primary-foreground rounded-br-sm'
                          : msg.isError
                            ? 'bg-destructive/10 border border-destructive/30 text-destructive rounded-bl-sm'
                            : 'bg-muted/50 border border-border/80 text-foreground rounded-bl-sm'
                      )}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.content}
                        </p>
                      ) : (
                        <MarkdownViewer content={msg.content} compact />
                      )}
                    </div>
                  )}

                  {/* Quick navigation CTA if item was created/moved */}
                  {!isUser && msg.navigationHint && (
                    <ThemeButton
                      variant="outline"
                      size="sm"
                      className="text-xs h-8"
                      rightIcon={<ExternalLink className="h-3 w-3" />}
                      onClick={() => handleNavigateHint(msg.navigationHint!)}
                    >
                      {msg.navigationHint.label}
                    </ThemeButton>
                  )}

                  {/* Subtle model metadata */}
                  {!isUser && !msg.isStreaming && msg.model && !msg.isError && (
                    <span className="text-[10px] text-muted-foreground/80 px-1">
                      {msg.provider} • {msg.model}
                      {msg.latencyMs ? ` • ${(msg.latencyMs / 1000).toFixed(1)}s` : ''}
                    </span>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Footer / Composer */}
        <div className="shrink-0 border-t border-border bg-card p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <AiModelSelectorPopover
              configs={configs}
              activeConfig={effectiveConfig}
              isLoading={isModelsLoading}
              onSelectConfig={(id) => {
                setSelectedConfigId(id)
                void activateConfig(id)
              }}
              onManageModels={() => {
                setAgentDrawerOpen(false)
                navigate('/settings')
              }}
              side="top"
              align="start"
            />
            <span className="text-[10px] text-muted-foreground hidden sm:inline">
              Enter to send • Shift+Enter for newline
            </span>
          </div>

          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder='e.g. "Create folder Design Specs and add sara@company.com as editor"'
              disabled={isSending}
              className="flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 transition-all max-h-32"
            />
            {isSending ? (
              <ThemeButton
                variant="destructive"
                size="sm"
                className="h-10 px-3.5 shrink-0"
                onClick={stopStreaming}
                aria-label="Stop agent"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </ThemeButton>
            ) : (
              <ThemeButton
                variant="primary"
                size="sm"
                className="h-10 px-3.5 shrink-0"
                disabled={!input.trim()}
                onClick={() => void handleSend()}
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </ThemeButton>
            )}
          </div>
        </div>
        </aside>
      )}

      {/* Floating Bottom-Right Circular Gradient Bubble Launcher */}
      <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50">
        <Tooltip
          content={
            isSending
              ? 'Agentic AI is working...'
              : isAgentDrawerOpen
                ? 'Close Agentic AI (Esc)'
                : 'Agentic AI Assistant (Ctrl+J)'
          }
        >
          <div className="relative group">
            {/* Soft gradient aura behind the circular bubble */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -inset-1 rounded-full bg-gradient-to-tr from-primary via-accent to-primary blur-lg transition-all duration-300',
                isSending
                  ? 'opacity-75 dark:opacity-85 animate-pulse scale-110'
                  : isAgentDrawerOpen
                    ? 'opacity-25 dark:opacity-35 group-hover:opacity-45'
                    : 'opacity-45 dark:opacity-55 group-hover:opacity-75 group-hover:scale-110'
              )}
            />

            <button
              type="button"
              onClick={toggleAgentDrawer}
              aria-label={
                isAgentDrawerOpen
                  ? 'Close Agentic AI Assistant'
                  : 'Open Agentic AI Assistant'
              }
              className={cn(
                'relative h-14 w-14 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background overflow-hidden cursor-pointer',
                isAgentDrawerOpen
                  ? 'bg-card text-primary border border-primary/35 dark:border-primary/45 shadow-lg hover:bg-muted/80'
                  : 'bg-gradient-to-br from-primary via-primary to-accent text-primary-foreground border border-primary-foreground/20 dark:border-foreground/15 shadow-xl shadow-primary/25 dark:shadow-primary/30'
              )}
            >
              {/* Subtle top glossy bubble sheen (light-catching in both themes) */}
              {!isAgentDrawerOpen && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-2 top-1 h-4 rounded-full bg-gradient-to-b from-primary-foreground/30 dark:from-foreground/25 to-transparent"
                />
              )}

              {isSending ? (
                <Loader2 className="relative h-6 w-6 animate-spin text-current" />
              ) : isAgentDrawerOpen ? (
                <X className="relative h-5 w-5 text-primary" />
              ) : (
                <Sparkles className="relative h-6 w-6 text-primary-foreground drop-shadow-xs" />
              )}
            </button>

            {/* Live activity dot when running */}
            {isSending && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5"
              >
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-accent border-2 border-background" />
              </span>
            )}
          </div>
        </Tooltip>
      </div>
    </>
  )
}
