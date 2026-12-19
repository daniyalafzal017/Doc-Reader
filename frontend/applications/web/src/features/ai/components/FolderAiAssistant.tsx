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
import { useQueryClient } from '@tanstack/react-query'
import {
  fetchServerSentEvents,
  useChat,
  type UIMessage,
} from '@tanstack/ai-react'
import type { MarkdownCitation } from '@packages/library'
import { API_ENDPOINTS } from '../../../api/endpoints'
import { env } from '../../../config/env'
import { queryKeys } from '../../../config/queryKeys'
import { useAuthStore } from '../../../store/useAuthStore'
import { appRoutes } from '../../../utils/routes'
import { useAiModelConfigs } from '../../settings/hooks/useSettings'
import { AiModelConfigModal } from '../../settings/components/AiModelConfigModal'
import { AssistantNoModelView } from './AssistantNoModelView'
import type { DocumentItem, FolderMember } from '../../../types/models'
import {
  useChatMessages,
  useDeleteChatSession,
  useFolderChatSessions,
} from '../hooks/useDocumentAi'
import type {
  AiAttachedFile,
  AiAttachedUser,
  AiChatMessage,
  AiChatSession,
  RagCitation,
} from '../types'
import { AssistantComposer } from './assistant/AssistantComposer'
import { AssistantContentArea } from './assistant/AssistantContentArea'
import { AssistantHistorySidebar } from './assistant/AssistantHistorySidebar'
import { AssistantTopBar } from './assistant/AssistantTopBar'
import {
  getSessionStorageKey,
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

interface RagStreamMetadata {
  sessionId?: string
  sessionTitle?: string
  userMessageId?: string
  assistantMessageId?: string
  clientMessageId?: string
  citations?: RagCitation[]
  scope?: {
    mode?: string
    boundFiles?: AiAttachedFile[]
    boundUsers?: AiAttachedUser[]
  }
  provider?: string
  model?: string
  latencyMs?: number
}

function getAuthToken(): string | null {
  try {
    const rawAuth = localStorage.getItem('intelli_auth')
    if (rawAuth) {
      const parsed = JSON.parse(rawAuth) as { token?: string | null }
      if (parsed?.token) return parsed.token
    }
  } catch {
    // ignore malformed storage
  }
  return (
    localStorage.getItem('auth_token') ||
    sessionStorage.getItem('auth_token') ||
    null
  )
}

function extractUiMessageText(msg: UIMessage): string {
  return (msg.parts || [])
    .map((p) => (p.type === 'text' ? p.content || '' : ''))
    .join('')
}

function dbMessagesToUiMessages(messages: AiChatMessage[]): UIMessage[] {
  return messages.map((m) => ({
    id: m.id,
    role: m.role,
    parts: [{ type: 'text', content: m.content }],
    createdAt: m.createdAt ? new Date(m.createdAt) : new Date(),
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
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuthStore()
  const {
    configs: aiConfigs,
    activeConfig: activeAiConfig,
    presets: aiPresets,
    isLoading: isAiConfigsLoading,
    createConfig: createAiConfig,
    isCreating: isCreatingAiConfig,
    updateConfig: updateAiConfig,
    isUpdating: isUpdatingAiConfig,
    activateConfig: activateAiConfig,
    testConfig: testAiConfig,
    isTesting: isTestingAiConfig,
  } = useAiModelConfigs()
  const [showAddModelModal, setShowAddModelModal] = useState(false)
  const [selectedConfigId, setSelectedConfigId] = useState<string | null>(null)
  const resolvedActiveAiConfig =
    (selectedConfigId ? aiConfigs.find((c) => c.id === selectedConfigId) : null) ||
    activeAiConfig ||
    null
  const hasNoAiModel = !isAiConfigsLoading && aiConfigs.length === 0

  useEffect(() => {
    if (activeAiConfig?.id) {
      setSelectedConfigId(activeAiConfig.id)
    }
  }, [activeAiConfig?.id])

  const handleSelectAiConfig = (configId: string) => {
    setSelectedConfigId(configId)
    aiConfigIdRef.current = configId
    void activateAiConfig(configId)
  }

  const deleteSessionMutation = useDeleteChatSession(folderId)

  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(getSessionStorageKey(folderId, user?.id))
    } catch {
      return null
    }
  })
  const [showHistory, setShowHistory] = useState(false)

  const { data: sessionsPage, isLoading: isSessionsLoading } =
    useFolderChatSessions(folderId)
  const {
    data: messagesPage,
    isLoading: isMessagesLoading,
    isError: isMessagesError,
  } = useChatMessages(activeSessionId)

  const sessions = sessionsPage?.data || []

  const [question, setQuestion] = useState('')
  const [selectedCategory, setSelectedCategory] =
    useState<AssistantCategoryFilter>('all')
  const [modelChoice, setModelChoice] = useState<AssistantModelChoice>('auto')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [boundFiles, setBoundFiles] = useState<AssistantBoundFile[]>([])
  const [boundUsers, setBoundUsers] = useState<AssistantBoundUser[]>([])

  // Extra metadata keyed by UIMessage id (keeps citations & file/user badges zero-flicker across turns)
  const [citationsByMsgId, setCitationsByMsgId] = useState<Record<string, RagCitation[]>>({})
  const [attachedFilesByMsgId, setAttachedFilesByMsgId] = useState<
    Record<string, AiAttachedFile[]>
  >({})
  const [attachedUsersByMsgId, setAttachedUsersByMsgId] = useState<
    Record<string, AiAttachedUser[]>
  >({})

  // Track which session ID is already hydrated into TanStack AI useChat so completing a turn
  // never overwrites or flashes the live message list!
  const hydratedSessionRef = useRef<string | null>(null)
  const pendingSendRef = useRef<{
    files: AiAttachedFile[]
    users: AiAttachedUser[]
  } | null>(null)
  const lastAskedRef = useRef<{
    question: string
    files: AiAttachedFile[]
    users: AiAttachedUser[]
    attachedToMsgId: string | null
  } | null>(null)
  const messagesRef = useRef<ReadonlyArray<UIMessage>>([])

  // Live refs read by fetchServerSentEvents on every send without recreating ChatClient
  const activeSessionIdRef = useRef(activeSessionId)
  const folderIdRef = useRef(folderId)
  const workspaceIdRef = useRef(workspaceId)
  const userIdRef = useRef(user?.id)
  const boundFilesRef = useRef(boundFiles)
  const boundUsersRef = useRef(boundUsers)
  const modelChoiceRef = useRef(modelChoice)
  const aiConfigIdRef = useRef<string | undefined>(resolvedActiveAiConfig?.id)

  activeSessionIdRef.current = activeSessionId
  folderIdRef.current = folderId
  workspaceIdRef.current = workspaceId
  userIdRef.current = user?.id
  boundFilesRef.current = boundFiles
  boundUsersRef.current = boundUsers
  modelChoiceRef.current = modelChoice
  aiConfigIdRef.current = resolvedActiveAiConfig?.id

  // @ Mention & File Picker Popover
  const [pickerOpen, setPickerOpen] = useState(false)
  const [mentionTriggerIndex, setMentionTriggerIndex] = useState<number | null>(null)
  const [mentionQuery, setMentionQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [showToolsMenu, setShowToolsMenu] = useState(false)

  const sseConnection = useMemo(() => {
    const streamUrl = `${env.apiUrl.replace(/\/+$/, '')}${API_ENDPOINTS.AI.RAG_STREAM}`
    return fetchServerSentEvents(streamUrl, () => {
      const token = getAuthToken()
      const pending = pendingSendRef.current
      const filesToSend = pending ? pending.files : boundFilesRef.current
      const usersToSend = pending ? pending.users : boundUsersRef.current
      return {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: {
          data: {
            sessionId: activeSessionIdRef.current || undefined,
            folderId: folderIdRef.current,
            workspaceId: workspaceIdRef.current,
            documentIds:
              filesToSend.length > 0 ? filesToSend.map((f) => f.id) : undefined,
            userIds:
              usersToSend.length > 0 ? usersToSend.map((u) => u.id) : undefined,
            provider:
              modelChoiceRef.current === 'auto'
                ? undefined
                : modelChoiceRef.current,
            aiConfigId: aiConfigIdRef.current || undefined,
            persist: true,
          },
        },
      }
    })
  }, [])

  const {
    messages: uiMessages,
    sendMessage,
    setMessages,
    stop,
    isLoading: isStreaming,
    error: streamError,
  } = useChat({
    threadId: `user-${user?.id || 'anon'}-folder-${folderId}`,
    connection: sseConnection,
    onCustomEvent: (eventType, data) => {
      if (eventType !== 'rag_metadata' || !data || typeof data !== 'object') return
      const meta = data as RagStreamMetadata
      pendingSendRef.current = null
      const currentMsgs = messagesRef.current
      const lastAssistant = [...currentMsgs].reverse().find((m) => m.role === 'assistant')
      const lastUser = [...currentMsgs].reverse().find((m) => m.role === 'user')
      const assistantKey = lastAssistant?.id || meta.clientMessageId || ''

      const resolvedFiles: AiAttachedFile[] =
        meta.scope?.boundFiles && meta.scope.boundFiles.length > 0
          ? meta.scope.boundFiles
          : lastAskedRef.current?.files || []
      const resolvedUsers: AiAttachedUser[] =
        meta.scope?.boundUsers && meta.scope.boundUsers.length > 0
          ? meta.scope.boundUsers
          : lastAskedRef.current?.users || []

      if (assistantKey && Array.isArray(meta.citations) && meta.citations.length > 0) {
        setCitationsByMsgId((prev) => ({
          ...prev,
          [assistantKey]: meta.citations || [],
        }))
      }
      if (lastUser?.id && resolvedFiles.length > 0) {
        setAttachedFilesByMsgId((prev) => ({
          ...prev,
          [lastUser.id]: resolvedFiles,
        }))
      }
      if (lastUser?.id && resolvedUsers.length > 0) {
        setAttachedUsersByMsgId((prev) => ({
          ...prev,
          [lastUser.id]: resolvedUsers,
        }))
      }

      if (meta.sessionId) {
        const targetSid = meta.sessionId
        // Mark as hydrated BEFORE setting activeSessionId so React Query never overwrites live turns
        hydratedSessionRef.current = targetSid
        if (targetSid !== activeSessionIdRef.current) {
          setActiveSessionId(targetSid)
        }

        // Update React Query cache synchronously (zero flash / zero refetch blank-out!)
        const userText = lastUser ? extractUiMessageText(lastUser) : lastAskedRef.current?.question || ''
        const assistantText = lastAssistant ? extractUiMessageText(lastAssistant) : ''
        const nowIso = new Date().toISOString()

        queryClient.setQueryData<
          { session: AiChatSession; data: AiChatMessage[]; pagination: unknown } | undefined
        >(queryKeys.ai.chatMessages(targetSid, userIdRef.current), (old) => {
          const existing = old?.data ? [...old.data] : []
          const seenIds = new Set(existing.map((m) => m.id))

          const newUserId = meta.userMessageId || lastUser?.id
          if (newUserId && userText && !seenIds.has(newUserId)) {
            existing.push({
              id: newUserId,
              sessionId: targetSid,
              role: 'user',
              content: userText,
              attachedFiles: resolvedFiles,
              attachedUsers: resolvedUsers,
              citations: [],
              latencyMs: 0,
              createdAt: nowIso,
            })
            seenIds.add(newUserId)
          }

          const newAsstId = meta.assistantMessageId || lastAssistant?.id
          if (newAsstId && assistantText && !seenIds.has(newAsstId)) {
            existing.push({
              id: newAsstId,
              sessionId: targetSid,
              role: 'assistant',
              content: assistantText,
              attachedFiles: [],
              attachedUsers: [],
              citations: meta.citations || [],
              provider: meta.provider || null,
              model: meta.model || null,
              latencyMs: meta.latencyMs || 0,
              createdAt: nowIso,
            })
          }

          if (!old) {
            return {
              session: {
                id: targetSid,
                userId: userIdRef.current || '',
                workspaceId: workspaceIdRef.current,
                folderId: folderIdRef.current,
                title: meta.sessionTitle || userText.slice(0, 64) || 'New chat',
                messageCount: existing.length,
                lastMessagePreview: assistantText.slice(0, 120),
                createdAt: nowIso,
                updatedAt: nowIso,
              },
              data: existing,
              pagination: {
                page: 1,
                limit: 100,
                total: existing.length,
                totalPages: 1,
                hasNextPage: false,
                hasPrevPage: false,
              },
            }
          }
          return { ...old, data: existing }
        })

        // Refresh ONLY the sidebar session list (not the active thread!)
        void queryClient.invalidateQueries({
          queryKey: queryKeys.ai.chats(folderIdRef.current, userIdRef.current),
        })
        // Token usage in Settings changes after every answer
        void queryClient.invalidateQueries({ queryKey: ['settings', 'ai-usage'] })
      }
    },
    onError: (err) => {
      pendingSendRef.current = null
      setErrorMsg(err?.message || 'Unable to stream response right now.')
    },
  })

  messagesRef.current = uiMessages

  useEffect(() => {
    if (streamError) {
      setErrorMsg(streamError.message || 'Unable to stream response right now.')
    }
  }, [streamError])

  // Immediately display sent file/user attachments on the new user message bubble
  // as soon as TanStack AI appends it (before the SSE stream completes).
  useEffect(() => {
    const asked = lastAskedRef.current
    if (!asked || asked.attachedToMsgId) return
    if (asked.files.length === 0 && asked.users.length === 0) return
    const lastUser = [...uiMessages].reverse().find((m) => m.role === 'user')
    if (!lastUser?.id) return
    if (extractUiMessageText(lastUser).trim() !== asked.question.trim()) return

    asked.attachedToMsgId = lastUser.id
    if (asked.files.length > 0) {
      const filesSnap = asked.files
      setAttachedFilesByMsgId((prev) => ({
        ...prev,
        [lastUser.id]: filesSnap,
      }))
    }
    if (asked.users.length > 0) {
      const usersSnap = asked.users
      setAttachedUsersByMsgId((prev) => ({
        ...prev,
        [lastUser.id]: usersSnap,
      }))
    }
  }, [uiMessages])

  // Reset chat when switching folders or authenticated users
  useEffect(() => {
    stop()
    let saved: string | null = null
    try {
      saved = sessionStorage.getItem(getSessionStorageKey(folderId, user?.id))
    } catch {
      saved = null
    }
    hydratedSessionRef.current = null
    pendingSendRef.current = null
    lastAskedRef.current = null
    setActiveSessionId(saved)
    setMessages([])
    setBoundFiles([])
    setBoundUsers([])
    setCitationsByMsgId({})
    setAttachedFilesByMsgId({})
    setAttachedUsersByMsgId({})
    setErrorMsg(null)
  }, [folderId, user?.id, setMessages, stop])

  useEffect(() => {
    try {
      if (activeSessionId) {
        sessionStorage.setItem(getSessionStorageKey(folderId, user?.id), activeSessionId)
      } else {
        sessionStorage.removeItem(getSessionStorageKey(folderId, user?.id))
      }
    } catch {
      // ignore storage restriction
    }
  }, [folderId, user?.id, activeSessionId])

  // Recover cleanly if a saved sessionId is expired, deleted, or belongs to another user
  useEffect(() => {
    if (!activeSessionId || !isMessagesError) return
    hydratedSessionRef.current = null
    setActiveSessionId(null)
    try {
      sessionStorage.removeItem(getSessionStorageKey(folderId, user?.id))
    } catch {
      // ignore storage restriction
    }
  }, [activeSessionId, isMessagesError, folderId, user?.id])

  // Hydrate messages from DB ONLY when switching to a different persisted session
  useEffect(() => {
    if (!activeSessionId || isStreaming) return
    if (hydratedSessionRef.current === activeSessionId) return
    if (!messagesPage?.data) return

    hydratedSessionRef.current = activeSessionId
    const nextCiteMap: Record<string, RagCitation[]> = {}
    const nextAttachMap: Record<string, AiAttachedFile[]> = {}
    const nextAttachUserMap: Record<string, AiAttachedUser[]> = {}

    for (const m of messagesPage.data) {
      if (m.citations && m.citations.length > 0) {
        nextCiteMap[m.id] = m.citations
      }
      if (m.attachedFiles && m.attachedFiles.length > 0) {
        nextAttachMap[m.id] = m.attachedFiles
      }
      if (m.attachedUsers && m.attachedUsers.length > 0) {
        nextAttachUserMap[m.id] = m.attachedUsers
      }
    }

    setCitationsByMsgId(nextCiteMap)
    setAttachedFilesByMsgId(nextAttachMap)
    setAttachedUsersByMsgId(nextAttachUserMap)
    setMessages(dbMessagesToUiMessages(messagesPage.data))
  }, [activeSessionId, messagesPage?.data, isStreaming, setMessages])

  const turns = useMemo<AssistantChatTurn[]>(() => {
    return uiMessages.map((m) => ({
      id: m.id,
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: extractUiMessageText(m),
      attachedFiles: attachedFilesByMsgId[m.id],
      attachedUsers: attachedUsersByMsgId[m.id],
      citations: citationsByMsgId[m.id],
    }))
  }, [uiMessages, attachedFilesByMsgId, attachedUsersByMsgId, citationsByMsgId])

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
        ref: f.ref,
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
                ref: opt.ref,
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

  const handleStopStream = () => {
    pendingSendRef.current = null
    stop()
  }

  const handleNewChat = () => {
    handleStopStream()
    hydratedSessionRef.current = null
    lastAskedRef.current = null
    setActiveSessionId(null)
    setMessages([])
    setBoundFiles([])
    setBoundUsers([])
    setCitationsByMsgId({})
    setAttachedFilesByMsgId({})
    setAttachedUsersByMsgId({})
    setErrorMsg(null)
    setShowHistory(false)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const handleSelectSession = (sessionId: string) => {
    handleStopStream()
    hydratedSessionRef.current = null
    lastAskedRef.current = null
    setActiveSessionId(sessionId)
    setMessages([])
    setBoundFiles([])
    setBoundUsers([])
    setCitationsByMsgId({})
    setAttachedFilesByMsgId({})
    setAttachedUsersByMsgId({})
    setErrorMsg(null)
    if (window.innerWidth < 768) {
      setShowHistory(false)
    }
  }

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteSessionMutation.mutateAsync(sessionId)
      if (activeSessionId === sessionId) {
        handleStopStream()
        hydratedSessionRef.current = null
        lastAskedRef.current = null
        setActiveSessionId(null)
        setMessages([])
        setBoundFiles([])
        setBoundUsers([])
        setCitationsByMsgId({})
        setAttachedFilesByMsgId({})
        setAttachedUsersByMsgId({})
      }
    } catch {
      // handled cleanly by mutation
    }
  }

  const askQuestion = async (rawText: string) => {
    const clean = rawText.trim()
    if (!clean || isStreaming) return
    if (hasNoAiModel) {
      setShowAddModelModal(true)
      return
    }

    setErrorMsg(null)
    setPickerOpen(false)
    setShowToolsMenu(false)
    setMentionTriggerIndex(null)
    setMentionQuery('')

    const sentFiles: AiAttachedFile[] = boundFiles.map((f) => ({
      id: f.id,
      ref: f.ref,
      name: f.name,
      extension: f.extension,
      fileCategory: f.fileCategory,
      sizeFormatted: f.sizeFormatted,
    }))
    const sentUsers: AiAttachedUser[] = boundUsers.map((u) => ({
      id: u.id,
      name: u.name,
      avatar: u.avatar,
    }))

    pendingSendRef.current = {
      files: sentFiles,
      users: sentUsers,
    }
    lastAskedRef.current = {
      question: clean,
      files: sentFiles,
      users: sentUsers,
      attachedToMsgId: null,
    }

    setBoundFiles([])
    setBoundUsers([])
    setQuestion('')
    try {
      await sendMessage(clean)
    } catch (err: unknown) {
      pendingSendRef.current = null
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to stream response right now.'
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

        {hasNoAiModel && turns.length === 0 ? (
          <AssistantNoModelView
            presets={aiPresets}
            onAddModel={() => setShowAddModelModal(true)}
            onOpenSettings={() => {
              setIsFullscreen(false)
              navigate('/settings?tab=ai')
            }}
          />
        ) : (
          <>
            <AssistantContentArea
              firstName={firstName}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              turns={turns}
              isMessagesLoading={isMessagesLoading}
              hasActiveSession={Boolean(activeSessionId)}
              isPending={isStreaming}
              onOpenAttachedFile={(file) => {
                setIsFullscreen(false)
                navigate(appRoutes.content(workspaceId, folderId, file.ref || file.id))
              }}
              onOpenCitation={(cite: MarkdownCitation) => {
                setIsFullscreen(false)
                const ws = cite.workspaceRef || cite.workspaceId || workspaceId
                const fld = cite.folderRef || cite.folderId || folderId
                const doc = cite.documentRef || cite.documentId
                navigate(appRoutes.content(ws, fld, doc))
              }}
            />

            {hasNoAiModel ? (
              <div className="shrink-0 relative z-20 w-full px-4 sm:px-6 pt-2 pb-4">
                <div className="w-full max-w-3xl mx-auto">
                  <AssistantNoModelView
                    compact
                    presets={aiPresets}
                    onAddModel={() => setShowAddModelModal(true)}
                    onOpenSettings={() => {
                      setIsFullscreen(false)
                      navigate('/settings?tab=ai')
                    }}
                  />
                </div>
              </div>
            ) : (
              <AssistantComposer
                inputRef={inputRef}
                folderName={folderName}
                question={question}
                onChangeQuestion={handleInputChange}
                onKeyDown={handleKeyDown}
                onSubmit={handleSubmit}
                onStop={handleStopStream}
                isPending={isStreaming}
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
                aiConfigs={aiConfigs}
                activeAiConfig={resolvedActiveAiConfig}
                isAiConfigsLoading={isAiConfigsLoading}
                onSelectAiConfig={handleSelectAiConfig}
                onManageAiModels={() => {
                  setIsFullscreen(false)
                  navigate('/settings?tab=ai')
                }}
              />
            )}
          </>
        )}
      </div>

      <AiModelConfigModal
        open={showAddModelModal}
        editingConfig={null}
        presets={aiPresets}
        isSubmitting={isCreatingAiConfig || isUpdatingAiConfig}
        isTesting={isTestingAiConfig}
        onClose={() => setShowAddModelModal(false)}
        onCreate={createAiConfig}
        onUpdate={updateAiConfig}
        onTest={testAiConfig}
      />
    </div>
  )
}
