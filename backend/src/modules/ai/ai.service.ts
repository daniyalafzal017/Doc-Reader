import {
  chatCompletion,
  listGatewayModels,
  type AiProviderId,
} from '../../config/ai.js'
import { env } from '../../config/environment.js'
import { cache } from '../../config/redis.js'
import { AiModel } from './ai.model.js'
import type { ChatRequestInput } from './ai.types.js'

export const AiService = {
  async getModels() {
    return cache.getOrSet('ai:models', 60, async () => {
      const gateway = await listGatewayModels()
      return {
        defaultProvider: env.defaultAiProvider,
        neonGateway: {
          baseUrl: env.neonAiGatewayBaseUrl,
          totalModels: gateway.models.length,
          enabledCount: gateway.enabledCount,
          unavailableReason: gateway.unavailableReason,
          recoveryUrl: gateway.recoveryUrl,
          models: gateway.models.slice(0, 25),
        },
        freeProviders: {
          groq: {
            configured: Boolean(env.groqApiKey),
            defaultModel: 'llama-3.3-70b-versatile',
          },
          gemini: {
            configured: Boolean(env.geminiApiKey),
            defaultModel: 'gemini-2.0-flash',
          },
          openrouter: {
            configured: Boolean(env.openRouterApiKey),
            defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
          },
        },
      }
    })
  },

  async chat(input: ChatRequestInput, userId = 'usr-1') {
    const resolvedMessages =
      input.messages && input.messages.length > 0
        ? input.messages
        : [{ role: 'user' as const, content: input.prompt || '' }]

    const chosenProvider: AiProviderId =
      input.provider || env.defaultAiProvider || 'neon'
    const start = Date.now()

    try {
      const result = await chatCompletion({
        provider: chosenProvider,
        model: input.model,
        messages: resolvedMessages,
      })

      await AiModel.logUsage({
        userId,
        workspaceId: input.workspaceId || 'ws-1',
        provider: result.provider,
        model: result.model,
        promptTokens: result.usage?.promptTokens,
        completionTokens: result.usage?.completionTokens,
        latencyMs: result.latencyMs,
        status: 'ok',
      })

      return { ok: true as const, data: result }
    } catch (err) {
      const latencyMs = Date.now() - start
      const message = err instanceof Error ? err.message : 'AI inference failed'

      await AiModel.logUsage({
        userId,
        workspaceId: input.workspaceId || 'ws-1',
        provider: chosenProvider,
        model: input.model || 'default',
        latencyMs,
        status: 'error',
        errorMessage: message,
      }).catch(() => {})

      return {
        ok: false as const,
        error: {
          error: message,
          provider: chosenProvider,
          hint:
            chosenProvider === 'neon'
              ? 'If using Neon AI Gateway on a Free plan, add prepaid AI credits on your Neon Billing page or set GROQ_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY in .env.'
              : undefined,
        },
      }
    }
  },
}
