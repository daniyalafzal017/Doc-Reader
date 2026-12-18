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
import type { MarkdownCitation } from '@packages/library'
import { useAuthStore } from '../../../store/useAuthStore'
import type { DocumentItem, FolderMember } from '../../../types/models'
import {
  useChatMessages,
  useDeleteChatSession,
  useFolderChatSessions,
  useRagQuery,
} from '../hooks/useDocumentAi'
import { AssistantComposer } from './assistant/AssistantComposer'
import { AssistantContentArea } from './assistant/AssistantContentArea'
import { AssistantHistorySidebar } from './assistant/AssistantHistorySidebar'
import { AssistantTopBar } from './assistant/AssistantTopBar'
import {
  getSessionStorageKey,
  mapDbMessagesToTurns,
  matchesCategoryFilter,
  type AssistantBoundFile,
  type AssistantBoundUser,
  type AssistantCategoryFilter,
  type AssistantChatTurn,
  type AssistantMentionOption,
  type AssistantModelChoice,
} from './assistant/types'

interface FolderAiAssistantProps {
  workspaceId: string
  folderId: string
  folderName: string
  files: DocumentItem[]
  members: FolderMember[]
  filesCount?: number
  onBackToFiles?: () => void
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
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const ragMutation = useRagQuery()
  const deleteSessionMutation = useDeleteChatSession(folderId)

  const inputRef = useRef<HTMLTextAreaElement | null>(null)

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
  const [selectedCategory, setSelectedCategory] =
    useState<AssistantCategoryFilter>('all')
  const [modelChoice, setModelChoice] = useState<AssistantModelChoice>('auto')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [optimisticTurns, setOptimisticTurns] = useState<AssistantChatTurn[]>([])
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [boundFiles, setBoundFiles] = useState<AssistantBoundFile[]>([])
  const [boundUsers, setBoundUsers] = useState<AssistantBoundUser[]>([])

  // @ Mention & File Picker Popover
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mentionTriggerIndex, setMentionTriggerIndex] = useState<number | null>(
    null
  )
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

  const turns = useMemo<AssistantChatTurn[]>(() => {
    if (optimisticTurns.length === 0) return persistedTurns
    return [...persistedTurns, ...optimisticTurns]
  }, [persistedTurns, optimisticTurns])

  const firstName = useMemo(() => {
    const raw = (user?.name || 'there').trim()
    return raw.split(/\s+/)[0] || 'there'
  }, [user?.name])

  const mentionOptions = useMemo<AssistantMentionOption[]>(() => {
    if (!pickerOpen && mentionTriggerIndex === null) return []
    const q = mentionQuery.trim().toLowerCase()

    const fileMatches: AssistantMentionOption[] = files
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

    const userMatches: AssistantMentionOption[] = members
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

  const selectMentionOption = (opt: AssistantMentionOption) => {
    const caret = inputRef.current?.selectionStart ?? question.length

    if (mentionTriggerIndex !== null) {
      const prefix = question.slice(0, mentionTriggerIndex).replace(/\s+$/, '')
      const suffix = question.slice(caret).replace(/^\s+/, '')
      const nextText =
        prefix && suffix ? `${prefix} ${suffix}` : prefix || suffix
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

    const userTurn: AssistantChatTurn = {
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
        responseMode: modelChoice === 'pollinations' ? 'image' : 'auto',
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
          images: res.images,
          citations: res.citations,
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

  const hasConversation = turns.length > 0

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen bg-background overflow-hidden flex'
          : 'relative flex-1 min-h-0 h-full w-full bg-background overflow-hidden flex'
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

      {/* Saved Chats Rail / Drawer */}
      <AssistantHistorySidebar
        isOpen={showHistory}
        sessions={sessions}
        activeSessionId={activeSessionId}
        isLoading={isSessionsLoading}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        onDeleteSession={(id) => void handleDeleteSession(id)}
        onClose={() => setShowHistory(false)}
      />

      {/* Main Column: Top Navbar -> Scrollable Content -> Input Composer */}
      <div className="relative z-10 flex-1 min-w-0 min-h-0 h-full flex flex-col overflow-hidden">
        <AssistantTopBar
          folderName={folderName}
          filesCount={filesCount}
          sessionsCount={sessions.length}
          showHistory={showHistory}
          hasConversation={hasConversation}
          hasActiveSession={Boolean(activeSessionId)}
          isFullscreen={isFullscreen}
          onBackToFiles={
            onBackToFiles
              ? () => {
                  setIsFullscreen(false)
                  onBackToFiles()
                }
              : undefined
          }
          onToggleHistory={() => setShowHistory((prev) => !prev)}
          onNewChat={handleNewChat}
          onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
        />

        <AssistantContentArea
          firstName={firstName}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          turns={turns}
          isMessagesLoading={isMessagesLoading}
          hasActiveSession={Boolean(activeSessionId)}
          isPending={ragMutation.isPending}
          isImageMode={modelChoice === 'pollinations'}
          onOpenCitation={(cite: MarkdownCitation) => {
            setIsFullscreen(false)
            const ws = cite.workspaceId || workspaceId
            const fld = cite.folderId || folderId
            navigate(`/workspaces/${ws}/folders/${fld}/files/${cite.documentId}`)
          }}
        />

        <AssistantComposer
          inputRef={inputRef}
          folderName={folderName}
          question={question}
          onChangeQuestion={handleInputChange}
          onKeyDown={handleKeyDown}
          onSubmit={handleSubmit}
          isPending={ragMutation.isPending}
          hasConversation={hasConversation}
          errorMsg={errorMsg}
          boundFiles={boundFiles}
          boundUsers={boundUsers}
          onRemoveFile={(fileId) =>
            setBoundFiles((prev) => prev.filter((f) => f.id !== fileId))
          }
          onRemoveUser={(userId) =>
            setBoundUsers((prev) => prev.filter((u) => u.id !== userId))
          }
          pickerOpen={pickerOpen}
          showToolsMenu={showToolsMenu}
          mentionOptions={mentionOptions}
          highlightedIndex={highlightedIndex}
          onClosePicker={() => {
            setPickerOpen(false)
            setMentionTriggerIndex(null)
          }}
          onToggleAddFilesPicker={toggleAddFilesPicker}
          onToggleToolsMenu={() => {
            setPickerOpen(false)
            setShowToolsMenu((prev) => !prev)
          }}
          onSelectMentionOption={selectMentionOption}
          onSelectToolPrompt={(tpl) => void askQuestion(tpl)}
          modelChoice={modelChoice}
          onChangeModelChoice={setModelChoice}
        />
      </div>
    </div>
  )
}
