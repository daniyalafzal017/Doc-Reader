import {
  chatCompletion,
  FREE_PROVIDER_MODELS,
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
      const gateway = await listGatewayModels().catch(() => ({
        models: [],
        enabledCount: 0,
        unavailableReason: 'Using live free cloud AI providers',
        recoveryUrl: undefined,
      }))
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
            defaultModel: FREE_PROVIDER_MODELS.groq.text,
            audioModel: FREE_PROVIDER_MODELS.groq.whisper,
          },
          gemini: {
            configured: Boolean(env.geminiApiKey),
            defaultModel: FREE_PROVIDER_MODELS.gemini.text,
            visionModel: FREE_PROVIDER_MODELS.gemini.vision,
            imageModel: FREE_PROVIDER_MODELS.gemini.image,
            embeddingModel: FREE_PROVIDER_MODELS.gemini.embedding,
          },
          openrouter: {
            configured: Boolean(env.openRouterApiKey),
            defaultModel: FREE_PROVIDER_MODELS.openrouter.text,
            visionModel: FREE_PROVIDER_MODELS.openrouter.vision,
          },
          pollinations: {
            configured: true,
            imageModel: FREE_PROVIDER_MODELS.pollinations.image,
            fallbackModel: FREE_PROVIDER_MODELS.pollinations.imageFallback,
          },
        },
        pipelines: [
          'image',
          'scanned_pdf',
          'normal_pdf',
          'video',
          'audio',
          'document',
          'spreadsheet',
          'code',
        ],
      }
    })
  },

  async chat(input: ChatRequestInput, userId = 'usr-1') {
    const resolvedMessages =
      input.messages && input.messages.length > 0
        ? input.messages
        : [{ role: 'user' as const, content: input.prompt || '' }]

    const chosenProvider: AiProviderId =
      input.provider || env.defaultAiProvider || 'groq'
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
              ? 'If using Neon AI Gateway on a Free plan, add prepaid AI credits or configure GROQ_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY in .env.local.'
              : undefined,
        },
      }
    }
  },
}
