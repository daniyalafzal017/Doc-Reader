import { query } from '../../config/database.js'

export const AiModel = {
  async logUsage(input: {
    userId: string
    workspaceId: string
    provider: string
    model: string
    promptTokens?: number
    completionTokens?: number
    latencyMs: number
    status: 'ok' | 'error'
    errorMessage?: string
    configId?: string | null
    estimated?: boolean
  }): Promise<void> {
    await query(
      `INSERT INTO ai_usage_logs (
         user_id, workspace_id, provider, model, prompt_tokens, completion_tokens, latency_ms, status, error_message,
         config_id, is_estimated
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        input.userId,
        input.workspaceId,
        input.provider,
        input.model,
        input.promptTokens || 0,
        input.completionTokens || 0,
        input.latencyMs,
        input.status,
        input.errorMessage ?? null,
        input.configId ?? null,
        input.estimated === true,
      ]
    )
  },
}
