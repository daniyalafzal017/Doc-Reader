import { useCallback, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queryKeys } from '../../../config/queryKeys'
import { useAuthStore } from '../../../store/useAuthStore'
import { agentService } from '../services/agentService'
import type {
  AgentChatMessage,
  AgentContextPayload,
  AgentDomain,
  AgentToolTrace,
} from '../types'

export const useAgentTools = (enabled = true) => {
  const { isAuthenticated } = useAuthStore()
  return useQuery({
    queryKey: ['agent', 'tools'] as const,
    queryFn: () => agentService.listTools(),
    enabled: isAuthenticated && enabled,
    staleTime: 5 * 60_000,
  })
}

export const useAgentChat = (context?: AgentContextPayload) => {
  const queryClient = useQueryClient()
  const [messages, setMessages] = useState<AgentChatMessage[]>([])
  const [isSending, setIsSending] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const invalidateDomains = useCallback(
    async (domains: AgentDomain[]) => {
      const unique = new Set(domains)
      const tasks: Array<Promise<unknown>> = []

      if (unique.has('workspaces')) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all() })
        )
      }
      if (unique.has('folders')) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
        )
        if (context?.workspaceId) {
          tasks.push(
            queryClient.invalidateQueries({
              queryKey: queryKeys.folders.byWorkspaceAll(context.workspaceId),
            })
          )
        }
      }
      if (unique.has('files')) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.documents.all() })
        )
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.folders.all() })
        )
      }
      if (unique.has('meetings')) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.meetings.all() })
        )
      }
      if (unique.has('trash')) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.trash.all() })
        )
      }
      if (unique.has('storage')) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.storage.all() })
        )
      }
      if (unique.has('notifications')) {
        tasks.push(
          queryClient.invalidateQueries({
            queryKey: queryKeys.notifications.all(),
          })
        )
      }
      if (unique.has('users')) {
        tasks.push(
          queryClient.invalidateQueries({ queryKey: queryKeys.users.all() })
        )
      }

      await Promise.all(tasks)
    },
    [context?.workspaceId, queryClient]
  )

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
  }, [])

  const sendMessage = useCallback(
    async (text: string, configId?: string | null) => {
      const trimmed = text.trim()
      if (!trimmed || isSending) return

      const userMsg: AgentChatMessage = {
        id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        role: 'user',
        content: trimmed,
        createdAt: new Date().toISOString(),
      }

      const assistantId = `agt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      const placeholderAssistant: AgentChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        isStreaming: true,
        statusText: 'Connecting to Agentic AI...',
        toolCalls: [],
      }

      const historyPayload = messages
        .filter((m) => !m.isError && !m.isStreaming && m.content.trim())
        .slice(-16)
        .map((m) => ({ role: m.role, content: m.content }))

      setMessages((prev) => [...prev, userMsg, placeholderAssistant])
      setIsSending(true)

      const controller = new AbortController()
      abortRef.current = controller

      const updateAssistant = (
        updater: (msg: AgentChatMessage) => AgentChatMessage
      ) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? updater(m) : m))
        )
      }

      let receivedDone = false

      try {
        await agentService.chatStream(
          {
            message: trimmed,
            history: historyPayload,
            context,
            configId,
          },
          (event) => {
            if (event.type === 'thinking') {
              updateAssistant((m) => ({
                ...m,
                statusText: event.message,
              }))
              return
            }

            if (event.type === 'tool_start') {
              const runningTrace: AgentToolTrace = {
                id: event.id,
                name: event.name,
                domain: event.domain,
                args: event.args,
                status: 'running',
                success: false,
                summary: 'Running...',
                durationMs: 0,
              }
              updateAssistant((m) => {
                const existing = m.toolCalls || []
                const nextTools = [...existing, runningTrace]
                const runningCount = nextTools.filter(
                  (t) => t.status === 'running'
                ).length
                return {
                  ...m,
                  statusText:
                    runningCount > 1
                      ? `Executing ${runningCount} tasks in parallel...`
                      : `Running ${event.name}...`,
                  toolCalls: nextTools,
                }
              })
              return
            }

            if (event.type === 'tool_result') {
              updateAssistant((m) => {
                const existing = m.toolCalls || []
                const updatedTools = existing.map((t) =>
                  t.id === event.id
                    ? {
                        ...t,
                        status: event.success ? ('done' as const) : ('error' as const),
                        success: event.success,
                        summary: event.summary,
                        durationMs: event.durationMs,
                        error: event.error,
                      }
                    : t
                )
                const remainingRunning = updatedTools.filter(
                  (t) => t.status === 'running'
                ).length
                return {
                  ...m,
                  toolCalls: updatedTools,
                  navigationHint: event.navigationHint || m.navigationHint,
                  statusText:
                    remainingRunning > 0
                      ? `Executing ${remainingRunning} remaining task${remainingRunning === 1 ? '' : 's'}...`
                      : 'Reviewing results...',
                }
              })

              // Live-refresh the app UI immediately as each individual tool succeeds!
              if (event.affectedDomains && event.affectedDomains.length > 0) {
                void invalidateDomains(event.affectedDomains)
              }
              return
            }

            if (event.type === 'done') {
              receivedDone = true
              const res = event.data
              updateAssistant((m) => ({
                ...m,
                isStreaming: false,
                statusText: undefined,
                content: res.reply,
                toolCalls: res.toolCalls.map((t) => ({
                  ...t,
                  status: t.success ? 'done' : 'error',
                })),
                affectedDomains: res.affectedDomains,
                navigationHint: res.navigationHint ?? m.navigationHint,
                provider: res.provider,
                model: res.model,
                latencyMs: res.latencyMs,
              }))
              if (res.affectedDomains && res.affectedDomains.length > 0) {
                void invalidateDomains(res.affectedDomains)
              }
              return
            }

            if (event.type === 'error') {
              receivedDone = true
              updateAssistant((m) => ({
                ...m,
                isStreaming: false,
                statusText: undefined,
                content: event.message,
                isError: true,
              }))
            }
          },
          controller.signal
        )

        if (!receivedDone) {
          updateAssistant((m) => ({
            ...m,
            isStreaming: false,
            statusText: undefined,
            content:
              m.content ||
              (m.toolCalls && m.toolCalls.length > 0
                ? 'Completed the executed tasks.'
                : 'Stream ended without a final response.'),
          }))
        }
      } catch (err) {
        const isAbort =
          err instanceof DOMException && err.name === 'AbortError'
        updateAssistant((m) => ({
          ...m,
          isStreaming: false,
          statusText: undefined,
          isError: !isAbort,
          content: isAbort
            ? m.toolCalls && m.toolCalls.length > 0
              ? 'Stopped. Any tools already marked green have completed.'
              : 'Stopped by user.'
            : err instanceof Error
              ? err.message
              : 'The Agentic AI request failed. Please check your AI model settings and try again.',
        }))
      } finally {
        abortRef.current = null
        setIsSending(false)
      }
    },
    [context, invalidateDomains, isSending, messages]
  )

  const clearChat = useCallback(() => {
    stopStreaming()
    setMessages([])
  }, [stopStreaming])

  return {
    messages,
    isSending,
    sendMessage,
    stopStreaming,
    clearChat,
  }
}
