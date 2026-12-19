import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import { env } from '../../../config/env'
import { useAuthStore } from '../../../store/useAuthStore'
import type {
  AgentChatRequest,
  AgentChatResponse,
  AgentStreamEvent,
  AgentToolsListResponse,
} from '../types'

function buildStreamUrl(endpoint: string): string {
  const baseUrl = (env.apiUrl || 'http://localhost:8000').replace(/\/+$/, '')
  const cleanBase =
    baseUrl.endsWith('/api') && endpoint.startsWith('/api')
      ? baseUrl.slice(0, -4)
      : baseUrl
  return `${cleanBase}${endpoint}`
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

export const agentService = {
  async listTools(): Promise<AgentToolsListResponse> {
    return apiClient.get<AgentToolsListResponse>(API_ENDPOINTS.AGENT.TOOLS)
  },

  async chat(payload: AgentChatRequest): Promise<AgentChatResponse> {
    return apiClient.post<AgentChatResponse>(API_ENDPOINTS.AGENT.CHAT, payload)
  },

  async chatStream(
    payload: AgentChatRequest,
    onEvent: (event: AgentStreamEvent) => void,
    signal?: AbortSignal
  ): Promise<void> {
    const token = getAuthToken()
    const response = await fetch(buildStreamUrl(API_ENDPOINTS.AGENT.CHAT_STREAM), {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
      signal,
    })

    if (response.status === 401) {
      useAuthStore.getState().logout()
      throw new Error('Your session expired. Please sign in again.')
    }

    if (!response.ok || !response.body) {
      const text = await response.text().catch(() => '')
      let message = `Request failed (HTTP ${response.status})`
      try {
        const parsed = JSON.parse(text) as { error?: string; message?: string }
        message = parsed.error || parsed.message || message
      } catch {
        if (text) message = text.slice(0, 300)
      }
      throw new Error(message)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const frames = buffer.split(/\r?\n\r?\n/)
      buffer = frames.pop() || ''

      for (const frame of frames) {
        const lines = frame.split(/\r?\n/)
        for (const line of lines) {
          if (!line.startsWith('data:')) continue
          const raw = line.slice(5).trim()
          if (!raw) continue
          try {
            const event = JSON.parse(raw) as AgentStreamEvent
            onEvent(event)
          } catch {
            // ignore malformed frame
          }
        }
      }
    }
  },
}
