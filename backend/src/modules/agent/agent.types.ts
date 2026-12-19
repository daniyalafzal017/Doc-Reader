export type AgentDomain =
  | 'workspaces'
  | 'folders'
  | 'files'
  | 'meetings'
  | 'trash'
  | 'users'
  | 'storage'
  | 'notifications'

export interface AgentContextInput {
  workspaceId?: string | null
  workspaceName?: string | null
  folderId?: string | null
  folderName?: string | null
  fileId?: string | null
  fileName?: string | null
}

export interface AgentHistoryMessage {
  role: 'user' | 'assistant'
  content: string
}

export interface AgentChatRequestInput {
  message: string
  history?: AgentHistoryMessage[]
  context?: AgentContextInput
  configId?: string | null
}

export interface AgentToolTrace {
  id: string
  name: string
  domain: AgentDomain
  args: Record<string, unknown>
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

export interface AgentToolMetadata {
  name: string
  domain: AgentDomain
  description: string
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
