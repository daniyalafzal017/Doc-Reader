export type AgentDomain =
  | 'workspaces'
  | 'folders'
  | 'files'
  | 'meetings'
  | 'trash'
  | 'users'
  | 'storage'
  | 'notifications'

export interface AgentContextPayload {
  workspaceId?: string | null
  workspaceName?: string | null
  folderId?: string | null
  folderName?: string | null
  fileId?: string | null
  fileName?: string | null
}

export interface AgentToolTrace {
  id: string
  name: string
  domain: AgentDomain
  args: Record<string, unknown>
  status?: 'running' | 'done' | 'error'
  success: boolean
  summary: string
  durationMs: number
  error?: string
}

export interface AgentNavigationHint {
  type: 'workspace' | 'folder' | 'file' | 'meetings' | 'trash'
  workspaceId?: string
  folderId?: string
  fileId?: string
  label: string
}

export interface AgentChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  isStreaming?: boolean
  statusText?: string
  toolCalls?: AgentToolTrace[]
  affectedDomains?: AgentDomain[]
  navigationHint?: AgentNavigationHint | null
  provider?: string
  model?: string
  latencyMs?: number
  isError?: boolean
}

export type AgentStreamEvent =
  | {
      type: 'thinking'
      round: number
      message: string
    }
  | {
      type: 'tool_start'
      id: string
      name: string
      domain: AgentDomain
      args: Record<string, unknown>
    }
  | {
      type: 'tool_result'
      id: string
      name: string
      domain: AgentDomain
      args: Record<string, unknown>
      success: boolean
      summary: string
      durationMs: number
      error?: string
      affectedDomains?: AgentDomain[]
      navigationHint?: AgentNavigationHint
    }
  | {
      type: 'done'
      data: AgentChatResponse
    }
  | {
      type: 'error'
      message: string
    }

export interface AgentChatRequest {
  message: string
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  context?: AgentContextPayload
  configId?: string | null
}

export interface AgentChatResponse {
  reply: string
  toolCalls: AgentToolTrace[]
  affectedDomains: AgentDomain[]
  navigationHint?: AgentNavigationHint | null
  provider: string
  model: string
  latencyMs: number
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

export interface AgentToolsListResponse {
  total: number
  tools: Array<{
    name: string
    domain: AgentDomain
    description: string
  }>
  byDomain: Record<
    string,
    Array<{ name: string; domain: AgentDomain; description: string }>
  >
}
