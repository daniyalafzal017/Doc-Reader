import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FC,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AtSign,
  Bot,
  Eraser,
  FileText,
  FolderOpen,
  Send,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react'
import { Spinner, ThemeAvatar, ThemeButton } from '@packages/library'
import { useOcrProgressStore } from '../../../store/useOcrProgressStore'
import type { DocumentItem, FolderMember } from '../../../types/models'
import { useRagQuery } from '../hooks/useDocumentAi'
import type { AiProviderId, RagCitation, RagQueryScopeInfo } from '../types'

interface FolderAiAssistantProps {
  workspaceId: string
  folderId: string
  folderName: string
  files: DocumentItem[]
  members: FolderMember[]
}

interface ChatTurn {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations?: RagCitation[]
  scope?: RagQueryScopeInfo
  provider?: string
  model?: string
  latencyMs?: number
  retrievalMode?: string
}

type MentionOption =
  | { kind: 'file'; id: string; label: string; subLabel: string; status: string }
  | { kind: 'user'; id: string; label: string; subLabel: string; avatar?: string }

const FOLDER_SUGGESTIONS = [
  'Summarize all analyzed files in this folder',
  'What key numbers, dates, or action items appear across this folder?',
  'Compare the main topics covered by each document',
]

export const FolderAiAssistant: FC<FolderAiAssistantProps> = ({
  workspaceId,
  folderId,
  folderName,
  files,
  members,
}) => {
  const navigate = useNavigate()
  const ragMutation = useRagQuery()
  const progressByDocId = useOcrProgressStore((s) => s.progressByDocId)

  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const threadEndRef = useRef<HTMLDivElement | null>(null)

  const [question, setQuestion] = useState('')
  const [provider, setProvider] = useState<'auto' | AiProviderId>('auto')
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [boundFiles, setBoundFiles] = useState<Array<{ id: string; name: string }>>([])
  const [boundUsers, setBoundUsers] = useState<Array<{ id: string; name: string }>>([])

  // @ Mention autocomplete state
  const [mentionTriggerIndex, setMentionTriggerIndex] = useState<number | null>(null)
  const [mentionQuery, setMentionQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const activeOcrList = useMemo(() => {
    return files
      .map((f) => ({
        file: f,
        live: progressByDocId[f.id],
      }))
      .filter(
        ({ file, live }) =>
          (live && live.stage !== 'completed' && live.stage !== 'failed') ||
          file.status === 'processing'
      )
  }, [files, progressByDocId])

  const readyFilesCount = useMemo(
    () =>
      files.filter((f) => {
        const live = progressByDocId[f.id]
        const liveBusy = Boolean(
          live && live.stage !== 'completed' && live.stage !== 'failed'
        )
        return !liveBusy && f.status !== 'processing'
      }).length,
    [files, progressByDocId]
  )

  const mentionOptions = useMemo<MentionOption[]>(() => {
    if (mentionTriggerIndex === null) return []
    const q = mentionQuery.trim().toLowerCase()

    const fileMatches: MentionOption[] = files
      .filter((f) => !boundFiles.some((bf) => bf.id === f.id))
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          (f.extension || '').toLowerCase().includes(q)
      )
      .slice(0, 8)
      .map((f) => ({
        kind: 'file',
        id: f.id,
        label: f.name,
        subLabel: `${(f.extension || 'FILE').toUpperCase()} • ${f.sizeFormatted}`,
        status: f.status,
      }))

    const userMatches: MentionOption[] = members
      .filter((m) => !boundUsers.some((bu) => bu.id === m.userId))
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          (m.email || '').toLowerCase().includes(q)
      )
      .slice(0, 5)
      .map((m) => ({
        kind: 'user',
        id: m.userId,
        label: m.name,
        subLabel: `${m.role} • ${m.email || 'Member'}`,
        avatar: m.avatar,
      }))

    return [...fileMatches, ...userMatches]
  }, [mentionTriggerIndex, mentionQuery, files, members, boundFiles, boundUsers])

  useEffect(() => {
    setHighlightedIndex(0)
  }, [mentionOptions.length, mentionQuery])

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns.length, ragMutation.isPending])

  const detectMentionTrigger = (text: string, caretPos: number) => {
    const beforeCaret = text.slice(0, caretPos)
    const match = beforeCaret.match(/(?:^|\s)@([^\s@]*)$/)
    if (match) {
      const atIdx = beforeCaret.lastIndexOf('@')
      setMentionTriggerIndex(atIdx)
      setMentionQuery(match[1] || '')
    } else {
      setMentionTriggerIndex(null)
      setMentionQuery('')
    }
  }

  const handleInputChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const nextVal = e.target.value
    const caret = e.target.selectionStart ?? nextVal.length
    setQuestion(nextVal)
    detectMentionTrigger(nextVal, caret)
  }

  const selectMentionOption = (opt: MentionOption) => {
    const caret = inputRef.current?.selectionStart ?? question.length
    const startIdx = mentionTriggerIndex !== null ? mentionTriggerIndex : question.length
    const prefix = question.slice(0, startIdx)
    const suffix = question.slice(caret)
    const inserted = `@${opt.label} `
    const nextText = `${prefix}${inserted}${suffix}`

    setQuestion(nextText)
    setMentionTriggerIndex(null)
    setMentionQuery('')

    if (opt.kind === 'file') {
      setBoundFiles((prev) =>
        prev.some((f) => f.id === opt.id) ? prev : [...prev, { id: opt.id, name: opt.label }]
      )
    } else {
      setBoundUsers((prev) =>
        prev.some((u) => u.id === opt.id) ? prev : [...prev, { id: opt.id, name: opt.label }]
      )
    }

    requestAnimationFrame(() => {
      const el = inputRef.current
      if (el) {
        const nextPos = prefix.length + inserted.length
        el.focus()
        el.setSelectionRange(nextPos, nextPos)
      }
    })
  }

  const openMentionPickerButton = () => {
    const el = inputRef.current
    const needsSpace = question.length > 0 && !/\s$/.test(question)
    const addition = `${needsSpace ? ' ' : ''}@`
    const nextText = `${question}${addition}`
    const atPos = nextText.length - 1
    setQuestion(nextText)
    setMentionTriggerIndex(atPos)
    setMentionQuery('')
    requestAnimationFrame(() => {
      if (el) {
        el.focus()
        el.setSelectionRange(nextText.length, nextText.length)
      }
    })
  }

  const askQuestion = async (rawText: string) => {
    const clean = rawText.trim()
    if (!clean || ragMutation.isPending) return

    setErrorMsg(null)
    setMentionTriggerIndex(null)
    setMentionQuery('')

    // Also match any typed @fileName that wasn't clicked from dropdown
    const matchedExtraDocIds = files
      .filter((f) => clean.toLowerCase().includes(`@${f.name.toLowerCase()}`))
      .map((f) => f.id)
    const matchedExtraUserIds = members
      .filter((m) => clean.toLowerCase().includes(`@${m.name.toLowerCase()}`))
      .map((m) => m.userId)

    const effectiveDocIds = Array.from(
      new Set([...boundFiles.map((f) => f.id), ...matchedExtraDocIds])
    )
    const effectiveUserIds = Array.from(
      new Set([...boundUsers.map((u) => u.id), ...matchedExtraUserIds])
    )

    const userTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: clean,
      scope: {
        mode:
          effectiveDocIds.length > 0
            ? 'files'
            : effectiveUserIds.length > 0
              ? 'users'
              : 'folder',
        boundFiles: files
          .filter((f) => effectiveDocIds.includes(f.id))
          .map((f) => ({ id: f.id, name: f.name })),
        boundUsers: members
          .filter((m) => effectiveUserIds.includes(m.userId))
          .map((m) => ({ id: m.userId, name: m.name })),
      },
    }

    const nextTurns = [...turns, userTurn]
    setTurns(nextTurns)
    setQuestion('')

    try {
      const res = await ragMutation.mutateAsync({
        question: clean,
        folderId,
        workspaceId,
        documentIds: effectiveDocIds.length > 0 ? effectiveDocIds : undefined,
        userIds: effectiveUserIds.length > 0 ? effectiveUserIds : undefined,
        provider: provider === 'auto' ? undefined : provider,
        history: nextTurns.slice(-6).map((t) => ({ role: t.role, content: t.content })),
      })

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          scope: res.scope,
          provider: res.provider,
          model: res.model,
          latencyMs: res.latencyMs,
          retrievalMode: res.retrievalMode,
        },
      ])
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to complete Folder RAG query.'
      )
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionTriggerIndex !== null && mentionOptions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlightedIndex((prev) => (prev + 1) % mentionOptions.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightedIndex((prev) =>
          prev === 0 ? mentionOptions.length - 1 : prev - 1
        )
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        selectMentionOption(mentionOptions[highlightedIndex] || mentionOptions[0])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setMentionTriggerIndex(null)
        return
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void askQuestion(question)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    void askQuestion(question)
  }

  return (
    <div className="rounded-2xl border border-border bg-card overflow-hidden flex flex-col">
      {/* Header & Folder Knowledge Status */}
      <div className="p-4 sm:p-5 border-b border-border/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-muted/20">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Bot className="h-4 w-4 text-primary shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold text-foreground">
              Folder AI & LangChain RAG Assistant
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
              {readyFilesCount}/{files.length} files indexed
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Ask across <strong className="text-foreground">{folderName}</strong> or type{' '}
            <code className="px-1.5 py-0.5 rounded bg-muted text-foreground font-mono text-[11px]">
              @
            </code>{' '}
            to bind your question to specific file(s) or collaborators.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Select AI Provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as 'auto' | AiProviderId)}
            className="h-8 px-2.5 rounded-lg border border-border bg-background text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <option value="auto">Auto (Best Free Model)</option>
            <option value="gemini">Google Gemini</option>
            <option value="groq">Groq (Llama / GPT-OSS 120B)</option>
            <option value="openrouter">OpenRouter Free</option>
          </select>

          {turns.length > 0 && (
            <ThemeButton
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Eraser className="h-3.5 w-3.5" />}
              onClick={() => setTurns([])}
            >
              Clear
            </ThemeButton>
          )}
        </div>
      </div>

      {/* Live SSE OCR Progress Banner for Active Uploads in This Folder */}
      {activeOcrList.length > 0 && (
        <div className="px-4 py-2.5 bg-primary/5 border-b border-primary/20 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <Spinner size="sm" />
            <span>
              Live OCR running on {activeOcrList.length} file
              {activeOcrList.length > 1 ? 's' : ''} — RAG index updates automatically:
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeOcrList.map(({ file, live }) => {
              const pct = live?.progress ?? 15
              return (
                <div
                  key={file.id}
                  className="p-2 rounded-lg bg-background/80 border border-border/60 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-semibold text-foreground truncate">
                      {file.name}
                    </span>
                    <span className="text-primary font-bold shrink-0">{pct}%</span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full bg-primary transition-all duration-500"
                      style={{ width: `${Math.max(5, Math.min(100, pct))}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Message Thread */}
      <div className="p-4 sm:p-5 space-y-4 min-h-[320px] max-h-[520px] overflow-y-auto custom-scrollbar">
        {turns.length === 0 ? (
          <div className="py-8 text-center space-y-4 max-w-xl mx-auto">
            <div className="h-11 w-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto border border-primary/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-foreground">
                Chat with "{folderName}" Knowledge Base
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                By default, responses synthesize data from the entire folder. Mention a
                file with <span className="font-mono font-semibold text-foreground">@filename</span>{' '}
                to focus strictly on that file.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {FOLDER_SUGGESTIONS.map((s) => (
                <ThemeButton
                  key={s}
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<Sparkles className="h-3 w-3 text-primary" />}
                  onClick={() => void askQuestion(s)}
                  className="text-left whitespace-normal h-auto py-1.5"
                >
                  {s}
                </ThemeButton>
              ))}
            </div>
          </div>
        ) : (
          turns.map((turn) => (
            <div
              key={turn.id}
              className={`p-3.5 sm:p-4 rounded-xl border text-xs sm:text-sm space-y-2.5 ${
                turn.role === 'user'
                  ? 'bg-primary/10 border-primary/25 ml-4 sm:ml-12'
                  : 'bg-muted/35 border-border mr-4 sm:mr-12'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                    {turn.role === 'user' ? (
                      <>
                        <User className="h-3.5 w-3.5 text-primary" /> You
                      </>
                    ) : (
                      <>
                        <Bot className="h-3.5 w-3.5 text-primary" /> Intelli Docs AI
                      </>
                    )}
                  </span>

                  {turn.scope && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-background border border-border text-muted-foreground">
                      {turn.scope.mode === 'files'
                        ? `Bound to: ${turn.scope.boundFiles.map((f) => f.name).join(', ')}`
                        : turn.scope.mode === 'users'
                          ? `By member: ${turn.scope.boundUsers.map((u) => u.name).join(', ')}`
                          : 'Scope: Overall folder data'}
                    </span>
                  )}
                </div>

                {turn.provider && (
                  <span className="text-[11px]">
                    {turn.provider}
                    {turn.model ? ` • ${turn.model}` : ''}
                    {turn.retrievalMode ? ` • ${turn.retrievalMode}` : ''}
                    {turn.latencyMs ? ` • ${turn.latencyMs}ms` : ''}
                  </span>
                )}
              </div>

              <div className="text-foreground leading-relaxed whitespace-pre-wrap break-words">
                {turn.content}
              </div>

              {turn.citations && turn.citations.length > 0 && (
                <div className="pt-2 border-t border-border/50 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Sources ({turn.citations.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {turn.citations.map((cite, idx) => (
                      <button
                        key={cite.chunkId}
                        type="button"
                        onClick={() =>
                          navigate(
                            `/workspaces/${cite.workspaceId}/folders/${cite.folderId}/files/${cite.documentId}`
                          )
                        }
                        title={cite.excerpt}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-background border border-border hover:border-primary/50 hover:text-primary transition-colors text-left max-w-full"
                      >
                        <FileText className="h-3 w-3 shrink-0 text-primary" />
                        <span className="truncate max-w-[200px]">
                          [{idx + 1}] {cite.documentName}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}

        {ragMutation.isPending && (
          <div className="p-3.5 rounded-xl border border-border bg-muted/30 flex items-center gap-2.5 text-xs text-muted-foreground mr-4 sm:mr-12">
            <Spinner size="sm" />
            <span>
              {boundFiles.length > 0
                ? `Searching ${boundFiles.map((f) => f.name).join(', ')} & generating answer...`
                : 'Searching folder vector index & generating grounded answer...'}
            </span>
          </div>
        )}
        <div ref={threadEndRef} />
      </div>

      {errorMsg && (
        <div className="mx-4 sm:mx-5 mb-3 p-2.5 rounded-lg border border-destructive/30 bg-destructive/10 text-xs text-destructive">
          {errorMsg}
        </div>
      )}

      {/* Composer + Scope Strip + @ Autocomplete */}
      <form
        onSubmit={handleSubmit}
        className="relative p-4 sm:p-5 border-t border-border/60 bg-muted/15 space-y-3"
      >
        {/* @ Mention Dropdown */}
        {mentionTriggerIndex !== null && (
          <div className="absolute left-4 right-4 bottom-full mb-2 z-30 rounded-xl border border-border bg-popover text-popover-foreground shadow-lg max-h-64 overflow-y-auto custom-scrollbar">
            <div className="px-3 py-2 border-b border-border/60 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
              <span>Mention a file or collaborator to bind AI scope</span>
              <span className="font-mono">↑↓ • Enter • Esc</span>
            </div>
            {mentionOptions.length === 0 ? (
              <div className="p-3 text-xs text-muted-foreground">
                No matching files or collaborators found.
              </div>
            ) : (
              <div className="p-1.5 space-y-0.5">
                {mentionOptions.map((opt, idx) => {
                  const isActive = idx === highlightedIndex
                  return (
                    <button
                      key={`${opt.kind}-${opt.id}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        selectMentionOption(opt)
                      }}
                      className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-primary/15 text-foreground'
                          : 'hover:bg-muted text-foreground'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {opt.kind === 'file' ? (
                          <FileText className="h-4 w-4 text-primary shrink-0" />
                        ) : (
                          <ThemeAvatar
                            src={opt.avatar}
                            name={opt.label}
                            size="xs"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{opt.label}</div>
                          <div className="text-[11px] text-muted-foreground truncate">
                            {opt.subLabel}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-muted text-muted-foreground shrink-0 capitalize">
                        {opt.kind}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* Active Scope Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {boundFiles.length === 0 && boundUsers.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-muted text-muted-foreground border border-border/60">
              <FolderOpen className="h-3 w-3 text-primary" />
              Scope: Overall folder data
            </span>
          ) : (
            <>
              {boundFiles.map((bf) => (
                <span
                  key={bf.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/25"
                >
                  <FileText className="h-3 w-3" />
                  <span className="truncate max-w-[180px]">@{bf.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${bf.name}`}
                    onClick={() =>
                      setBoundFiles((prev) => prev.filter((f) => f.id !== bf.id))
                    }
                    className="hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
              {boundUsers.map((bu) => (
                <span
                  key={bu.id}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-secondary text-secondary-foreground border border-border"
                >
                  <Users className="h-3 w-3 text-primary" />
                  <span>@{bu.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${bu.name}`}
                    onClick={() =>
                      setBoundUsers((prev) => prev.filter((u) => u.id !== bu.id))
                    }
                    className="hover:text-destructive"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </>
          )}

          <ThemeButton
            type="button"
            variant="ghost"
            size="sm"
            leftIcon={<AtSign className="h-3.5 w-3.5 text-primary" />}
            onClick={openMentionPickerButton}
            className="h-7 px-2 text-[11px]"
          >
            Mention @file
          </ThemeButton>
        </div>

        {/* Question Input + Send Button */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
          <textarea
            ref={inputRef}
            rows={2}
            value={question}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Ask about everything in this folder, or type @ to mention a specific file..."
            disabled={ragMutation.isPending}
            className="flex-1 min-h-[56px] max-h-36 px-3.5 py-2.5 rounded-xl border border-input bg-background text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-y"
          />
          <ThemeButton
            type="submit"
            variant="primary"
            size="default"
            isLoading={ragMutation.isPending}
            loadingText="Thinking"
            leftIcon={<Send className="h-3.5 w-3.5" />}
            disabled={!question.trim()}
            className="shrink-0"
          >
            Send
          </ThemeButton>
        </div>
      </form>
    </div>
  )
}
