import OpenAI from 'openai'
import { env } from './environment.js'

export type AiProviderId = 'neon' | 'groq' | 'gemini' | 'openrouter'

export interface GatewayModelEntry {
  id: string
  name?: string
  owned_by?: string
  enabled?: boolean
  unavailable_reason?: string
  recovery_url?: string
}

export function getNeonGatewayClient(): OpenAI {
  if (!env.neonAiGatewayBaseUrl || !env.neonAiGatewayToken) {
    throw new Error('NEON_AI_GATEWAY_BASE_URL or NEON_AI_GATEWAY_TOKEN is not configured.')
  }
  return new OpenAI({
    apiKey: env.neonAiGatewayToken,
    baseURL: `${env.neonAiGatewayBaseUrl}/v1`,
  })
}

export function getFreeProviderClient(provider: Exclude<AiProviderId, 'neon'>): OpenAI {
  if (provider === 'groq') {
    if (!env.groqApiKey) throw new Error('GROQ_API_KEY is not configured in .env')
    return new OpenAI({
      apiKey: env.groqApiKey,
      baseURL: 'https://api.groq.com/openai/v1',
    })
  }
  if (provider === 'gemini') {
    if (!env.geminiApiKey) throw new Error('GEMINI_API_KEY is not configured in .env')
    return new OpenAI({
      apiKey: env.geminiApiKey,
      baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai',
    })
  }
  if (!env.openRouterApiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured in .env')
  }
  return new OpenAI({
    apiKey: env.openRouterApiKey,
    baseURL: 'https://openrouter.ai/api/v1',
  })
}

export async function listGatewayModels(): Promise<{
  models: GatewayModelEntry[]
  enabledCount: number
  unavailableReason?: string
  recoveryUrl?: string
}> {
  if (!env.neonAiGatewayBaseUrl || !env.neonAiGatewayToken) {
    throw new Error('Neon AI Gateway environment variables are missing.')
  }

  const res = await fetch(`${env.neonAiGatewayBaseUrl}/v1/models`, {
    headers: {
      Authorization: `Bearer ${env.neonAiGatewayToken}`,
    },
  })

  if (!res.ok) {
    throw new Error(`Neon AI Gateway /v1/models returned HTTP ${res.status}`)
  }

  const payload = (await res.json()) as { data?: GatewayModelEntry[] }
  const models = Array.isArray(payload.data) ? payload.data : []
  const enabledCount = models.filter((m) => m.enabled !== false).length
  const firstUnavailable = models.find((m) => m.enabled === false)

  return {
    models,
    enabledCount,
    unavailableReason: firstUnavailable?.unavailable_reason,
    recoveryUrl: firstUnavailable?.recovery_url,
  }
}

export async function chatCompletion(params: {
  provider?: AiProviderId
  model?: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
}): Promise<{
  provider: AiProviderId
  model: string
  content: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  latencyMs: number
}> {
  const provider = params.provider || env.defaultAiProvider || 'neon'
  const defaultModelByProvider: Record<AiProviderId, string> = {
    neon: 'gemini-3-flash',
    groq: 'llama-3.3-70b-versatile',
    gemini: 'gemini-2.0-flash',
    openrouter: 'meta-llama/llama-3.3-70b-instruct:free',
  }
  const model = params.model || defaultModelByProvider[provider]

  const client =
    provider === 'neon' ? getNeonGatewayClient() : getFreeProviderClient(provider)

  const start = Date.now()
  const completion = await client.chat.completions.create({
    model,
    messages: params.messages,
    temperature: params.temperature ?? 0.3,
  })

  const latencyMs = Date.now() - start
  const content = completion.choices[0]?.message?.content || ''

  return {
    provider,
    model,
    content,
    usage: completion.usage
      ? {
          promptTokens: completion.usage.prompt_tokens || 0,
          completionTokens: completion.usage.completion_tokens || 0,
          totalTokens: completion.usage.total_tokens || 0,
        }
      : undefined,
    latencyMs,
  }
}

export async function checkAiGatewayHealth(): Promise<{
  status: 'ok' | 'error'
  baseUrl: string
  totalModels?: number
  enabledModels?: number
  unavailableReason?: string
  recoveryUrl?: string
  freeProvidersConfigured: Record<'groq' | 'gemini' | 'openrouter', boolean>
  latencyMs: number
  error?: string
}> {
  const start = Date.now()
  const freeProvidersConfigured = {
    groq: Boolean(env.groqApiKey),
    gemini: Boolean(env.geminiApiKey),
    openrouter: Boolean(env.openRouterApiKey),
  }

  try {
    const catalog = await listGatewayModels()
    return {
      status: 'ok',
      baseUrl: env.neonAiGatewayBaseUrl,
      totalModels: catalog.models.length,
      enabledModels: catalog.enabledCount,
      unavailableReason: catalog.unavailableReason,
      recoveryUrl: catalog.recoveryUrl,
      freeProvidersConfigured,
      latencyMs: Date.now() - start,
    }
  } catch (err) {
    return {
      status: 'error',
      baseUrl: env.neonAiGatewayBaseUrl,
      freeProvidersConfigured,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'AI Gateway check failed',
    }
  }
}
