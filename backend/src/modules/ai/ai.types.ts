import type { AiProviderId } from '../../config/ai.js'

export interface ChatRequestInput {
  prompt?: string
  messages?: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  provider?: AiProviderId
  model?: string
  workspaceId?: string
}
