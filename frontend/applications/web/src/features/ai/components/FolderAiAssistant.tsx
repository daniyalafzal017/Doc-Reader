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
import {
  ArrowLeft,
  ChevronRight,
  Eraser,
  FileSpreadsheet,
  FileText,
  Film,
  History,
  Image as ImageIcon,
  Maximize2,
  MessageSquare,
  Minimize2,
  Paperclip,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  MarkdownViewer,
  Spinner,
  ThemeAvatar,
  ThemeButton,
} from '@packages/library'
import { useAuthStore } from '../../../store/useAuthStore'
import type { DocumentItem, FolderMember } from '../../../types/models'
import {
  useChatMessages,
  useDeleteChatSession,
  useFolderChatSessions,
  useRagQuery,
} from '../hooks/useDocumentAi'
import type { AiChatMessage, AiProviderId } from '../types'

interface FolderAiAssistantProps {
  workspaceId: string
  folderId: string
  folderName: string
  files: DocumentItem[]
  members: FolderMember[]
  filesCount?: number
  onBackToFiles?: () => void
}

interface ChatTurn {
  id: string
  role: 'user' | 'assistant'
  content: string
  attachedFiles?: Array<{ id: string; name: string }>
}

type CategoryFilter = 'all' | 'image' | 'video' | 'pdf' | 'document' | 'spreadsheet'
type ModelChoice = 'auto' | Exclude<AiProviderId, 'neon'>

type MentionOption =
  | {
      kind: 'file'
      id: string
      label: string
      extension: string
      sizeFormatted: string
      fileCategory?: string
    }
  | {
      kind: 'user'
      id: string
      label: string
      subLabel: string
      avatar?: string
    }

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'image', label: 'Image' },
  { id: 'video', label: 'Video' },
  { id: 'pdf', label: 'PDF' },
  { id: 'document', label: 'Documents' },
  { id: 'spreadsheet', label: 'Analytics' },
]

const TOOL_PROMPTS = [
  'Summarize all key insights across this folder',
  'Extract key figures, dates, and action items',
  'Compare the main points across the selected files',
]

function renderFileTypeIcon(extension?: string, fileCategory?: string) {
  const ext = (extension || '').toLowerCase()
  if (fileCategory === 'image' || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
    return <ImageIcon className="h-4 w-4 text-primary shrink-0" />
  }
  if (fileCategory === 'video' || ['mp4', 'webm', 'mov', 'mkv'].includes(ext)) {
    return <Film className="h-4 w-4 text-primary shrink-0" />
  }
  if (fileCategory === 'spreadsheet' || ['xlsx', 'xls', 'csv', 'ods'].includes(ext)) {
    return <FileSpreadsheet className="h-4 w-4 text-primary shrink-0" />
  }
  return <FileText className="h-4 w-4 text-primary shrink-0" />
}

function matchesCategoryFilter(file: DocumentItem, filter: CategoryFilter): boolean {
  if (filter === 'all') return true
  const ext = (file.extension || '').toLowerCase()
  const cat = (file.fileCategory || '').toLowerCase()
  if (filter === 'image') return cat === 'image' || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)
  if (filter === 'video') return cat === 'video' || ['mp4', 'webm', 'mov', 'mkv'].includes(ext)
  if (filter === 'pdf') return ext === 'pdf'
  if (filter === 'spreadsheet') return cat === 'spreadsheet' || ['xlsx', 'xls', 'csv'].includes(ext)
  if (filter === 'document') return cat === 'document' && ext !== 'pdf'
  return true
}

function getSessionStorageKey(folderId: string): string {
  return `intellidocs_ai_session_${folderId}`
}

function mapDbMessagesToTurns(messages?: AiChatMessage[]): ChatTurn[] {
  if (!messages || messages.length === 0) return []
  return messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    attachedFiles: m.attachedFiles,
  }))
}

export const FolderAiAssistant: FC<FolderAiAssistantProps> = ({
  workspaceId,
  folderId,
  folderName,
  files,
  members,
  filesCount,
  onBackToFiles,
}) => {
  const { user } = useAuthStore()
  const ragMutation = useRagQuery()
  const deleteSessionMutation = useDeleteChatSession(folderId)

  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const threadEndRef = useRef<HTMLDivElement | null>(null)

  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(getSessionStorageKey(folderId))
    } catch {
      return null
    }
  })
  const [showHistory, setShowHistory] = useState(false)

  const { data: sessionsPage, isLoading: isSessionsLoading } =
    useFolderChatSessions(folderId)
  const { data: messagesPage, isLoading: isMessagesLoading } =
    useChatMessages(activeSessionId)

  const sessions = sessionsPage?.data || []

  const [question, setQuestion] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('all')
  const [modelChoice, setModelChoice] = useState<ModelChoice>('auto')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [optimisticTurns, setOptimisticTurns] = useState<ChatTurn[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [boundFiles, setBoundFiles] = useState<
    Array<{
      id: string
      name: string
      extension: string
      sizeFormatted: string
      fileCategory?: string
    }>
  >([])
  const [boundUsers, setBoundUsers] = useState<
    Array<{ id: string; name: string; avatar?: string }>
  >([])

  // @ Mention & File Picker Popover
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mentionTriggerIndex, setMentionTriggerIndex] = useState<number | null>(null)
  const [mentionQuery, setMentionQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [showToolsMenu, setShowToolsMenu] = useState(false)

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(getSessionStorageKey(folderId))
      setActiveSessionId(saved)
    } catch {
      setActiveSessionId(null)
    }
    setOptimisticTurns([])
    setErrorMsg(null)
  }, [folderId])

  useEffect(() => {
    try {
      if (activeSessionId) {
        sessionStorage.setItem(getSessionStorageKey(folderId), activeSessionId)
      } else {
        sessionStorage.removeItem(getSessionStorageKey(folderId))
      }
    } catch {
      // ignore storage restriction
    }
  }, [folderId, activeSessionId])

  useEffect(() => {
    if (messagesPage?.data && !ragMutation.isPending) {
      setOptimisticTurns([])
    }
  }, [messagesPage?.data, ragMutation.isPending])

  const persistedTurns = useMemo(
    () => mapDbMessagesToTurns(messagesPage?.data),
    [messagesPage?.data]
  )

  const turns = useMemo<ChatTurn[]>(() => {
    if (optimisticTurns.length === 0) return persistedTurns
    return [...persistedTurns, ...optimisticTurns]
  }, [persistedTurns, optimisticTurns])

  const firstName = useMemo(() => {
    const raw = (user?.name || 'there').trim()
    return raw.split(/\s+/)[0] || 'there'
  }, [user?.name])

  const mentionOptions = useMemo<MentionOption[]>(() => {
    if (!pickerOpen && mentionTriggerIndex === null) return []
    const q = mentionQuery.trim().toLowerCase()

    const fileMatches: MentionOption[] = files
      .filter((f) => !boundFiles.some((bf) => bf.id === f.id))
      .filter((f) => q || matchesCategoryFilter(f, selectedCategory))
      .filter(
        (f) =>
          !q ||
          f.name.toLowerCase().includes(q) ||
          (f.extension || '').toLowerCase().includes(q)
      )
      .slice(0, 10)
      .map((f) => ({
        kind: 'file',
        id: f.id,
        label: f.name,
        extension: f.extension || 'FILE',
        sizeFormatted: f.sizeFormatted,
        fileCategory: f.fileCategory,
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
        subLabel: m.role,
        avatar: m.avatar,
      }))

    return [...fileMatches, ...userMatches]
  }, [
    pickerOpen,
    mentionTriggerIndex,
    mentionQuery,
    files,
    members,
    boundFiles,
    boundUsers,
    selectedCategory,
  ])

  useEffect(() => {
    setHighlightedIndex(0)
  }, [mentionOptions.length, mentionQuery])

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [turns.length, ragMutation.isPending])

  useEffect(() => {
    if (!isFullscreen) return
    const onWindowKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape' && !pickerOpen && !showToolsMenu) {
        setIsFullscreen(false)
      }
    }
    window.addEventListener('keydown', onWindowKey)
    return () => window.removeEventListener('keydown', onWindowKey)
  }, [isFullscreen, pickerOpen, showToolsMenu])

  const detectMentionTrigger = (text: string, caretPos: number) => {
    const beforeCaret = text.slice(0, caretPos)
    const match = beforeCaret.match(/(?:^|\s)@([^\s@]*)$/)
    if (match) {
      const atIdx = beforeCaret.lastIndexOf('@')
      setMentionTriggerIndex(atIdx)
      setMentionQuery(match[1] || '')
      setPickerOpen(true)
      setShowToolsMenu(false)
    } else {
      setMentionTriggerIndex(null)
      setMentionQuery('')
      setPickerOpen(false)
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

    if (mentionTriggerIndex !== null) {
      const prefix = question.slice(0, mentionTriggerIndex).replace(/\s+$/, '')
      const suffix = question.slice(caret).replace(/^\s+/, '')
      const nextText = prefix && suffix ? `${prefix} ${suffix}` : prefix || suffix
      setQuestion(nextText)
    }

    setMentionTriggerIndex(null)
    setMentionQuery('')
    setPickerOpen(false)

    if (opt.kind === 'file') {
      setBoundFiles((prev) =>
        prev.some((f) => f.id === opt.id)
          ? prev
          : [
              ...prev,
              {
                id: opt.id,
                name: opt.label,
                extension: opt.extension,
                sizeFormatted: opt.sizeFormatted,
                fileCategory: opt.fileCategory,
              },
            ]
      )
    } else {
      setBoundUsers((prev) =>
        prev.some((u) => u.id === opt.id)
          ? prev
          : [...prev, { id: opt.id, name: opt.label, avatar: opt.avatar }]
      )
    }

    requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
  }

  const toggleAddFilesPicker = () => {
    setShowToolsMenu(false)
    setMentionTriggerIndex(null)
    setMentionQuery('')
    setPickerOpen((prev) => !prev)
  }

  const handleNewChat = () => {
    setActiveSessionId(null)
    setOptimisticTurns([])
    setErrorMsg(null)
    setShowHistory(false)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const handleSelectSession = (sessionId: string) => {
    setActiveSessionId(sessionId)
    setOptimisticTurns([])
    setErrorMsg(null)
    if (window.innerWidth < 768) {
      setShowHistory(false)
    }
  }

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteSessionMutation.mutateAsync(sessionId)
      if (activeSessionId === sessionId) {
        setActiveSessionId(null)
        setOptimisticTurns([])
      }
    } catch {
      // handled cleanly by mutation
    }
  }

  const askQuestion = async (rawText: string) => {
    const clean = rawText.trim()
    if (!clean || ragMutation.isPending) return

    setErrorMsg(null)
    setPickerOpen(false)
    setShowToolsMenu(false)
    setMentionTriggerIndex(null)
    setMentionQuery('')

    const effectiveDocIds = boundFiles.map((f) => f.id)
    const effectiveUserIds = boundUsers.map((u) => u.id)

    const userTurn: ChatTurn = {
      id: `opt-u-${Date.now()}`,
      role: 'user',
      content: clean,
      attachedFiles: boundFiles.map((f) => ({ id: f.id, name: f.name })),
    }

    setOptimisticTurns((prev) => [...prev, userTurn])
    setQuestion('')

    try {
      const res = await ragMutation.mutateAsync({
        question: clean,
        sessionId: activeSessionId || undefined,
        persist: true,
        folderId,
        workspaceId,
        documentIds: effectiveDocIds.length > 0 ? effectiveDocIds : undefined,
        userIds: effectiveUserIds.length > 0 ? effectiveUserIds : undefined,
        provider: modelChoice === 'auto' ? undefined : modelChoice,
        history: turns.slice(-6).map((t) => ({ role: t.role, content: t.content })),
      })

      if (res.sessionId && res.sessionId !== activeSessionId) {
        setActiveSessionId(res.sessionId)
      }

      setOptimisticTurns((prev) => [
        ...prev,
        {
          id: res.assistantMessageId || `opt-a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
        },
      ])
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to generate response right now.'
      )
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (pickerOpen && mentionOptions.length > 0) {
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
        setPickerOpen(false)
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

  const hasAttachments = boundFiles.length > 0 || boundUsers.length > 0
  const hasConversation = turns.length > 0

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen bg-background overflow-hidden flex'
          : 'relative h-full w-full bg-background overflow-hidden flex'
      }
    >
      {/* Subtle Ambient Glow Layer (pure app.css tokens) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-primary/12 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 h-96 w-96 rounded-full bg-accent/12 blur-3xl"
      />

      {/* Collapsible Saved Chat History Sidebar (Desktop Rail + Mobile Overlay) */}
      {showHistory && (
        <>
          <div
            onClick={() => setShowHistory(false)}
            className="md:hidden fixed inset-0 bg-background/80 backdrop-blur-sm z-30"
          />
          <aside className="fixed md:relative inset-y-0 left-0 z-40 w-72 shrink-0 h-full border-r border-border bg-card/95 backdrop-blur-xl flex flex-col">
            <div className="h-12 px-3.5 border-b border-border/60 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                <History className="h-3.5 w-3.5 text-primary" />
                <span>Saved Chats</span>
              </div>
              <div className="flex items-center gap-1">
                <ThemeButton
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-3 w-3" />}
                  onClick={handleNewChat}
                  className="h-7 px-2.5 text-[11px]"
                >
                  New
                </ThemeButton>
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="md:hidden p-1 rounded-md text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
              {isSessionsLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner size="sm" />
                </div>
              ) : sessions.length === 0 ? (
                <div className="p-4 text-center text-xs text-muted-foreground">
                  No saved chats in this folder yet. Ask a question to start one.
                </div>
              ) : (
                sessions.map((s) => {
                  const isActive = s.id === activeSessionId
                  return (
                    <div
                      key={s.id}
                      onClick={() => handleSelectSession(s.id)}
                      className={`group flex items-start justify-between gap-2 p-2.5 rounded-xl cursor-pointer border transition-colors ${
                        isActive
                          ? 'bg-primary/10 border-primary/30 text-foreground'
                          : 'bg-transparent border-transparent hover:bg-muted/60 text-foreground'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                          <MessageSquare className="h-3 w-3 text-primary shrink-0" />
                          <span className="truncate">{s.title}</span>
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {s.messageCount} message{s.messageCount === 1 ? '' : 's'} •{' '}
                          {new Date(s.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete chat"
                        onClick={(e) => {
                          e.stopPropagation()
                          void handleDeleteSession(s.id)
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded text-muted-foreground hover:text-destructive transition-all shrink-0"
                        title="Delete chat"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                })
              )}
            </div>
          </aside>
        </>
      )}

      {/* Main Chat Canvas */}
      <div className="relative z-10 flex-1 min-w-0 h-full flex flex-col">
        {/* Clean Top Header Bar (Never hidden behind Navbar) */}
        <div className="h-12 shrink-0 flex items-center justify-between gap-3 px-4 sm:px-5 border-b border-border/60 bg-card/75 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            {onBackToFiles && (
              <ThemeButton
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                onClick={() => {
                  setIsFullscreen(false)
                  onBackToFiles()
                }}
                className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground shrink-0"
              >
                Files
              </ThemeButton>
            )}
            <ThemeButton
              type="button"
              variant={showHistory ? 'secondary' : 'ghost'}
              size="sm"
              leftIcon={<History className="h-3.5 w-3.5 text-primary" />}
              onClick={() => setShowHistory((prev) => !prev)}
              className="h-8 px-2.5 text-xs shrink-0"
            >
              Chats{sessions.length > 0 ? ` (${sessions.length})` : ''}
            </ThemeButton>
            <span className="hidden sm:inline text-xs font-medium text-muted-foreground truncate">
              {folderName}
              {typeof filesCount === 'number' ? ` • ${filesCount} files` : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {(hasConversation || activeSessionId) && (
              <ThemeButton
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<Eraser className="h-3.5 w-3.5" />}
                onClick={handleNewChat}
                className="h-8 px-2.5 text-xs text-muted-foreground"
              >
                New chat
              </ThemeButton>
            )}
            <ThemeButton
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setIsFullscreen((prev) => !prev)}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen AI view'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen AI view'}
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </ThemeButton>
          </div>
        </div>

        {/* Scrollable Center Stage */}
        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto custom-scrollbar">
          {activeSessionId && isMessagesLoading && turns.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <Spinner size="md" />
            </div>
          ) : !hasConversation ? (
            <div className="w-full max-w-3xl mx-auto text-center space-y-5 my-auto px-4 sm:px-6 py-8">
              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
                  Hello, {firstName}!
                </h2>
                <p className="text-lg sm:text-2xl font-medium text-muted-foreground">
                  What do you want to explore today?
                </p>
              </div>

              {/* Horizontal Category Filter Pills */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 pt-1">
                {CATEGORY_TABS.map((tab) => {
                  const isActive = selectedCategory === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedCategory(tab.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                        isActive
                          ? 'bg-card text-foreground border border-border shadow-xs'
                          : 'text-muted-foreground hover:text-foreground border border-transparent'
                      }`}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
              {turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col w-full ${
                    turn.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  {turn.attachedFiles && turn.attachedFiles.length > 0 && (
                    <div className="flex flex-wrap justify-end gap-1.5 mb-1.5">
                      {turn.attachedFiles.map((af) => (
                        <span
                          key={af.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium bg-card/90 border border-border text-foreground"
                        >
                          <FileText className="h-3 w-3 text-primary" />
                          <span className="truncate max-w-[180px]">{af.name}</span>
                        </span>
                      ))}
                    </div>
                  )}

                  {turn.role === 'user' ? (
                    <div className="max-w-[85%] sm:max-w-[72%] px-4 py-3 rounded-2xl rounded-br-sm bg-primary text-primary-foreground text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs">
                      {turn.content}
                    </div>
                  ) : (
                    <div className="w-full rounded-2xl rounded-bl-sm bg-card/90 backdrop-blur-md border border-border/75 px-4 sm:px-5 py-4 text-xs sm:text-sm text-foreground shadow-xs space-y-2">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Intelli Docs AI</span>
                      </div>
                      <MarkdownViewer content={turn.content} compact />
                    </div>
                  )}
                </div>
              ))}

              {ragMutation.isPending && (
                <div className="flex items-start w-full">
                  <div className="px-4 py-3 rounded-2xl rounded-bl-sm bg-card/90 border border-border/80 flex items-center gap-2.5 text-xs text-muted-foreground">
                    <Spinner size="sm" />
                    <span>Thinking...</span>
                  </div>
                </div>
              )}
              <div ref={threadEndRef} />
            </div>
          )}
        </div>

        {/* Always-Centered Docked Composer Stack */}
        <div className="relative z-20 shrink-0 w-full max-w-3xl mx-auto px-4 sm:px-6 pb-3 pt-2 space-y-2">
          {errorMsg && (
            <div className="px-3.5 py-2 rounded-xl border border-destructive/30 bg-destructive/10 text-xs text-destructive">
              {errorMsg}
            </div>
          )}

          {/* @ Mention / Add Files Picker Popover */}
          {(pickerOpen || showToolsMenu) && (
            <div className="rounded-2xl border border-border bg-popover/95 backdrop-blur-xl text-popover-foreground shadow-lg max-h-60 overflow-y-auto custom-scrollbar">
              {showToolsMenu ? (
                <div className="p-2 space-y-1">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                    Quick Actions
                  </div>
                  {TOOL_PROMPTS.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => void askQuestion(tpl)}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs hover:bg-muted text-foreground transition-colors flex items-center gap-2"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span>{tpl}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-2 space-y-1">
                  <div className="px-2.5 py-1 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
                    <span>Select files or collaborators (@)</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPickerOpen(false)
                        setMentionTriggerIndex(null)
                      }}
                      className="hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {mentionOptions.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-muted-foreground">
                      No matching files in this folder.
                    </div>
                  ) : (
                    mentionOptions.map((opt, idx) => {
                      const isActive = idx === highlightedIndex
                      return (
                        <button
                          key={`${opt.kind}-${opt.id}`}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            selectMentionOption(opt)
                          }}
                          className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl text-left text-xs transition-colors ${
                            isActive ? 'bg-primary/15 text-foreground' : 'hover:bg-muted'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {opt.kind === 'file' ? (
                              <div className="h-8 w-8 rounded-lg bg-muted/70 border border-border/60 flex items-center justify-center shrink-0">
                                {renderFileTypeIcon(opt.extension, opt.fileCategory)}
                              </div>
                            ) : (
                              <ThemeAvatar src={opt.avatar} name={opt.label} size="xs" />
                            )}
                            <div className="min-w-0">
                              <div className="font-semibold text-foreground truncate">
                                {opt.label}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {opt.kind === 'file'
                                  ? `${opt.extension.toUpperCase()} • ${opt.sizeFormatted}`
                                  : opt.subLabel}
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-medium text-muted-foreground capitalize shrink-0">
                            {opt.kind}
                          </span>
                        </button>
                      )
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* Top Selected Files Dock */}
          {hasAttachments && (
            <div className="rounded-2xl border border-border/80 bg-card/90 backdrop-blur-xl p-2 flex flex-wrap gap-2 shadow-xs">
              {boundFiles.map((bf) => (
                <div
                  key={bf.id}
                  className="group flex items-center gap-2.5 pl-2 pr-2.5 py-1.5 rounded-xl bg-muted/50 border border-border/70 max-w-[230px]"
                >
                  <div className="h-8 w-8 rounded-lg bg-card border border-border/60 flex items-center justify-center shrink-0">
                    {renderFileTypeIcon(bf.extension, bf.fileCategory)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-foreground truncate">
                      {bf.name}
                    </div>
                    <div className="text-[10px] text-muted-foreground uppercase">
                      {bf.extension} • {bf.sizeFormatted}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${bf.name}`}
                    onClick={() =>
                      setBoundFiles((prev) => prev.filter((f) => f.id !== bf.id))
                    }
                    className="p-0.5 rounded-md text-muted-foreground hover:text-destructive transition-colors shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}

              {boundUsers.map((bu) => (
                <div
                  key={bu.id}
                  className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-xl bg-muted/50 border border-border/70"
                >
                  <ThemeAvatar src={bu.avatar} name={bu.name} size="xs" />
                  <span className="text-xs font-semibold text-foreground">{bu.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${bu.name}`}
                    onClick={() =>
                      setBoundUsers((prev) => prev.filter((u) => u.id !== bu.id))
                    }
                    className="p-0.5 rounded-md text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Centered Prompt Composer Card */}
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xl p-3 sm:p-3.5 shadow-sm space-y-2.5"
          >
            <div className="flex items-center gap-2.5">
              <textarea
                ref={inputRef}
                rows={1}
                value={question}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={
                  boundFiles.length > 0
                    ? `Ask about ${boundFiles.map((f) => f.name).join(', ')}...`
                    : `Ask anything about ${folderName}, or type @ to select files...`
                }
                disabled={ragMutation.isPending}
                className="flex-1 min-h-[38px] max-h-32 py-1.5 bg-transparent border-0 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:outline-none resize-none"
              />
              <ThemeButton
                type="submit"
                variant="primary"
                size="icon"
                disabled={!question.trim() || ragMutation.isPending}
                aria-label="Send message"
                className="h-9 w-9 rounded-full shrink-0"
              >
                {ragMutation.isPending ? (
                  <Spinner size="sm" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </ThemeButton>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleAddFilesPicker}
                  title="Select file with @"
                  className="h-7 w-7 rounded-full border border-border/70 bg-muted/50 hover:bg-muted text-foreground flex items-center justify-center transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={toggleAddFilesPicker}
                  className="h-7 px-2.5 rounded-full border border-border/70 bg-muted/50 hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors"
                >
                  <Paperclip className="h-3 w-3" />
                  Add files
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPickerOpen(false)
                    setShowToolsMenu((prev) => !prev)
                  }}
                  className="h-7 px-2.5 rounded-full border border-border/70 bg-muted/50 hover:bg-muted text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 transition-colors"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  Tools
                </button>
              </div>

              <select
                aria-label="Select AI Model"
                value={modelChoice}
                onChange={(e) => setModelChoice(e.target.value as ModelChoice)}
                className="h-7 px-3 rounded-full border border-border/70 bg-muted/50 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="auto">Auto (Free Multi-Model)</option>
                <option value="gemini">Gemini 3.5 Flash</option>
                <option value="groq">Groq GPT-OSS 120B</option>
                <option value="openrouter">OpenRouter Free</option>
              </select>
            </div>
          </form>

          <p className="text-center text-[11px] text-muted-foreground">
            Type <span className="font-mono font-semibold text-foreground">@</span> to
            focus on specific files • AI can make mistakes
          </p>
        </div>
      </div>
    </div>
  )
}
