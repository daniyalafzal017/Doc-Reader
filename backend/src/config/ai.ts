import OpenAI, { toFile } from 'openai'
import { GoogleGenAI } from '@google/genai'
import { ChatOpenAI } from '@langchain/openai'
import { ChatPromptTemplate } from '@langchain/core/prompts'
import { StringOutputParser } from '@langchain/core/output_parsers'
import { env } from './environment.js'

export type AiProviderId = 'neon' | 'groq' | 'gemini' | 'openrouter'
export type CustomAiProvider =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'custom'

export type AiModelTier = 'free' | 'paid'

export interface RuntimeAiConfig {
  id?: string
  name?: string
  provider: CustomAiProvider
  model: string
  apiKey: string
  baseUrl?: string | null
  tier: AiModelTier
  supportsVision?: boolean
}

export interface AiProviderPreset {
  id: CustomAiProvider
  label: string
  description: string
  defaultBaseUrl: string
  apiKeyPlaceholder: string
  docsUrl: string
  defaultSupportsVision: boolean
  exampleModels: {
    free: string[]
    paid: string[]
  }
}

export const PROVIDER_PRESETS: Record<CustomAiProvider, AiProviderPreset> = {
  openai: {
    id: 'openai',
    label: 'OpenAI',
    description: 'GPT-4o, GPT-4.1, GPT-5, and o-series models directly from OpenAI.',
    defaultBaseUrl: 'https://api.openai.com/v1',
    apiKeyPlaceholder: 'sk-...',
    docsUrl: 'https://platform.openai.com/api-keys',
    defaultSupportsVision: true,
    exampleModels: {
      free: ['gpt-4o-mini'],
      paid: ['gpt-4.1', 'gpt-4o', 'gpt-5-mini', 'o4-mini'],
    },
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic Claude',
    description: 'Claude Sonnet, Opus, and Haiku models via the Anthropic Messages API.',
    defaultBaseUrl: 'https://api.anthropic.com',
    apiKeyPlaceholder: 'sk-ant-...',
    docsUrl: 'https://console.anthropic.com/settings/keys',
    defaultSupportsVision: true,
    exampleModels: {
      free: [],
      paid: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-3-5-haiku-latest'],
    },
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    description: 'Gemini Flash & Pro multimodal models (free tier and paid billing).',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    apiKeyPlaceholder: 'AIza...',
    docsUrl: 'https://aistudio.google.com/apikey',
    defaultSupportsVision: true,
    exampleModels: {
      free: ['gemini-2.5-flash', 'gemini-2.5-flash-lite'],
      paid: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    },
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    description: 'Ultra-fast inference for Llama, Qwen, and GPT-OSS models.',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    apiKeyPlaceholder: 'gsk_...',
    docsUrl: 'https://console.groq.com/keys',
    defaultSupportsVision: false,
    exampleModels: {
      free: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'],
      paid: ['llama-3.3-70b-versatile', 'openai/gpt-oss-120b'],
    },
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    description: 'One API key for hundreds of free and paid models from every lab.',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    apiKeyPlaceholder: 'sk-or-v1-...',
    docsUrl: 'https://openrouter.ai/keys',
    defaultSupportsVision: true,
    exampleModels: {
      free: ['openrouter/free', 'nvidia/nemotron-3.5-super-vl:free', 'meta-llama/llama-3.3-70b-instruct:free'],
      paid: ['anthropic/claude-sonnet-4', 'openai/gpt-4o', 'google/gemini-2.5-pro'],
    },
  },
  custom: {
    id: 'custom',
    label: 'Custom OpenAI-Compatible',
    description: 'Proxyon, DeepSeek, Mistral, Together, Fireworks, vLLM, LM Studio, or any custom proxy.',
    defaultBaseUrl: env.proxyonUrl,
    apiKeyPlaceholder: 'Enter your API key',
    docsUrl: '',
    defaultSupportsVision: false,
    exampleModels: {
      free: ['llama-3.3-70b-versatile', 'gemini-2.5-flash', 'openai/gpt-4o-mini'],
      paid: ['deepseek-chat', 'deepseek-reasoner', 'mistral-large-latest'],
    },
  },
}

export function getProviderPresetsList(): AiProviderPreset[] {
  return Object.values(PROVIDER_PRESETS)
}

function resolveCustomBaseUrl(cfg: RuntimeAiConfig): string {
  const explicit = (cfg.baseUrl || '').trim().replace(/\/+$/, '')
  if (explicit) return explicit
  return PROVIDER_PRESETS[cfg.provider]?.defaultBaseUrl || ''
}

function createCustomOpenAiClient(cfg: RuntimeAiConfig): OpenAI {
  const baseURL = resolveCustomBaseUrl(cfg)
  if (!baseURL && cfg.provider === 'custom') {
    throw new Error('Base URL is required for Custom OpenAI-Compatible providers.')
  }
  return new OpenAI({
    apiKey: cfg.apiKey,
    ...(baseURL ? { baseURL } : {}),
    ...(cfg.provider === 'openrouter'
      ? {
          defaultHeaders: {
            'HTTP-Referer': env.frontendUrl || 'http://localhost:5173',
            'X-Title': 'Intelli Docs',
          },
        }
      : {}),
    timeout: 45000,
  })
}

async function runAnthropicText(params: {
  cfg: RuntimeAiConfig
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  maxTokens?: number
}): Promise<{
  content: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
}> {
  const baseUrl = (resolveCustomBaseUrl(params.cfg) || 'https://api.anthropic.com').replace(
    /\/v1\/?$/,
    ''
  )
  const systemMsg = params.messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const nonSystem = params.messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    }))

  const res = await fetch(`${baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': params.cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: params.cfg.model,
      max_tokens: params.maxTokens ?? 4096,
      temperature: params.temperature ?? 0.2,
      ...(systemMsg ? { system: systemMsg } : {}),
      messages: nonSystem,
    }),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Anthropic API error (HTTP ${res.status}): ${errText.slice(0, 300)}`)
  }

  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>
    usage?: { input_tokens?: number; output_tokens?: number }
  }
  const text = (data.content || [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text || '')
    .join('')
    .trim()
  const promptTokens = data.usage?.input_tokens || 0
  const completionTokens = data.usage?.output_tokens || 0
  return {
    content: text,
    usage: data.usage
      ? {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
        }
      : undefined,
  }
}

async function* runAnthropicStream(params: {
  cfg: RuntimeAiConfig
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  signal?: AbortSignal
}): AsyncGenerator<string, void, unknown> {
  const baseUrl = (resolveCustomBaseUrl(params.cfg) || 'https://api.anthropic.com').replace(
    /\/v1\/?$/,
    ''
  )
  const systemMsg = params.messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const nonSystem = params.messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: m.content,
    }))

  const res = await fetch(`${baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': params.cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: params.cfg.model,
      max_tokens: 4096,
      temperature: params.temperature ?? 0.2,
      stream: true,
      ...(systemMsg ? { system: systemMsg } : {}),
      messages: nonSystem,
    }),
    signal: params.signal,
  })

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Anthropic stream error (HTTP ${res.status}): ${errText.slice(0, 300)}`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    if (params.signal?.aborted) break
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const raw = line.slice(5).trim()
      if (!raw || raw === '[DONE]') continue
      try {
        const evt = JSON.parse(raw) as {
          type?: string
          delta?: { type?: string; text?: string }
        }
        if (evt.type === 'content_block_delta' && evt.delta?.type === 'text_delta' && evt.delta.text) {
          yield evt.delta.text
        }
      } catch {
        // ignore partial JSON chunks
      }
    }
  }
}

async function runAnthropicVision(params: {
  cfg: RuntimeAiConfig
  images: Array<{ mimeType: string; base64: string; label?: string }>
  prompt: string
  systemPrompt?: string
}): Promise<string> {
  const baseUrl = (resolveCustomBaseUrl(params.cfg) || 'https://api.anthropic.com').replace(
    /\/v1\/?$/,
    ''
  )
  const contentParts: Array<Record<string, unknown>> = []
  for (const img of params.images) {
    if (img.label) contentParts.push({ type: 'text', text: img.label })
    contentParts.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: img.mimeType || 'image/png',
        data: img.base64,
      },
    })
  }
  contentParts.push({ type: 'text', text: params.prompt })

  const res = await fetch(`${baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'x-api-key': params.cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: params.cfg.model,
      max_tokens: 4096,
      temperature: 0.2,
      ...(params.systemPrompt ? { system: params.systemPrompt } : {}),
      messages: [{ role: 'user', content: contentParts }],
    }),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Anthropic vision error (HTTP ${res.status}): ${errText.slice(0, 300)}`)
  }
  const data = (await res.json()) as {
    content?: Array<{ type?: string; text?: string }>
  }
  return (data.content || [])
    .filter((c) => c.type === 'text')
    .map((c) => c.text || '')
    .join('')
    .trim()
}

export async function testCustomAiConfig(cfg: RuntimeAiConfig): Promise<{
  ok: boolean
  latencyMs: number
  reply?: string
  error?: string
}> {
  const start = Date.now()
  try {
    const res = await chatCompletion({
      customConfig: cfg,
      messages: [{ role: 'user', content: 'Reply with OK' }],
      temperature: 0,
      maxTokens: 16,
    })
    return {
      ok: true,
      latencyMs: Date.now() - start,
      reply: res.content.slice(0, 80) || 'OK',
    }
  } catch (err) {
    return {
      ok: false,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Connection test failed',
    }
  }
}

export interface GatewayModelEntry {
  id: string
  name?: string
  owned_by?: string
  enabled?: boolean
  unavailable_reason?: string
  recovery_url?: string
}

export const FREE_PROVIDER_MODELS = {
  gemini: {
    text: 'gemini-3.5-flash-lite',
    textFallback: 'gemini-2.5-flash-lite',
    vision: 'gemini-3.5-flash-lite',
    embedding: 'gemini-embedding-001',
  },
  groq: {
    text: 'openai/gpt-oss-120b',
    textFallback: 'openai/gpt-oss-20b',
    whisper: 'whisper-large-v3-turbo',
    whisperFallback: 'whisper-large-v3',
  },
  openrouter: {
    text: 'nvidia/nemotron-3.5-super-vl:free',
    textFallback: 'openrouter/free',
    vision: 'nvidia/nemotron-3.5-super-vl:free',
  },
} as const

export function getNeonGatewayClient(): OpenAI {
  if (!env.neonAiGatewayBaseUrl || !env.neonAiGatewayToken) {
    throw new Error('NEON_AI_GATEWAY_BASE_URL or NEON_AI_GATEWAY_TOKEN is not configured.')
  }
  return new OpenAI({
    apiKey: env.neonAiGatewayToken,
    baseURL: `${env.neonAiGatewayBaseUrl}/v1`,
  })
}

export function getGoogleGenAiClient(): GoogleGenAI {
  if (!env.geminiApiKey) {
    throw new Error('GEMINI_API_KEY is not configured in .env')
  }
  return new GoogleGenAI({ apiKey: env.geminiApiKey })
}

export function getFreeProviderClient(
  provider: Exclude<AiProviderId, 'neon'>
): OpenAI {
  const proxyonUrl = env.proxyonUrl

  if (provider === 'groq') {
    if (!env.groqApiKey) throw new Error('GROQ_API_KEY is not configured in .env')
    return new OpenAI({
      apiKey: env.groqApiKey,
      baseURL: proxyonUrl || 'https://api.groq.com/openai/v1',
      timeout: 30000,
    })
  }
  if (provider === 'gemini') {
    if (!env.geminiApiKey) throw new Error('GEMINI_API_KEY is not configured in .env')
    return new OpenAI({
      apiKey: env.geminiApiKey,
      baseURL: proxyonUrl || 'https://generativelanguage.googleapis.com/v1beta/openai',
      timeout: 30000,
    })
  }
  if (!env.openRouterApiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured in .env')
  }
  return new OpenAI({
    apiKey: env.openRouterApiKey,
    baseURL: proxyonUrl || 'https://openrouter.ai/api/v1',
    defaultHeaders: {
      'HTTP-Referer': env.frontendUrl || 'http://localhost:5173',
      'X-Title': 'Intelli Docs',
    },
    timeout: 35000,
  })
}

export function getLangChainChatModel(
  provider: 'groq' | 'openrouter',
  model?: string,
  temperature = 0.2
): ChatOpenAI {
  const proxyonUrl = env.proxyonUrl

  if (provider === 'groq') {
    if (!env.groqApiKey) throw new Error('GROQ_API_KEY is not configured')
    return new ChatOpenAI({
      apiKey: env.groqApiKey,
      model: model || FREE_PROVIDER_MODELS.groq.text,
      temperature,
      configuration: {
        baseURL: proxyonUrl || 'https://api.groq.com/openai/v1',
      },
    })
  }
  if (!env.openRouterApiKey) throw new Error('OPENROUTER_API_KEY is not configured')
  return new ChatOpenAI({
    apiKey: env.openRouterApiKey,
    model: model || FREE_PROVIDER_MODELS.openrouter.text,
    temperature,
    configuration: {
      baseURL: proxyonUrl || 'https://openrouter.ai/api/v1',
      defaultHeaders: {
        'HTTP-Referer': env.frontendUrl || 'http://localhost:5173',
        'X-Title': 'Intelli Docs',
      },
    },
  })
}

export function getConfiguredFreeProviders(preferred?: AiProviderId): AiProviderId[] {
  const available: AiProviderId[] = []
  const candidates: Array<{ id: AiProviderId; enabled: boolean }> = [
    { id: 'groq', enabled: Boolean(env.groqApiKey) },
    { id: 'gemini', enabled: Boolean(env.geminiApiKey) },
    { id: 'openrouter', enabled: Boolean(env.openRouterApiKey) },
  ]
  if (preferred && preferred !== 'neon') {
    const match = candidates.find((c) => c.id === preferred && c.enabled)
    if (match) available.push(match.id)
  }
  if (
    env.defaultAiProvider &&
    env.defaultAiProvider !== 'neon' &&
    !available.includes(env.defaultAiProvider)
  ) {
    const match = candidates.find((c) => c.id === env.defaultAiProvider && c.enabled)
    if (match) available.push(match.id)
  }
  for (const c of candidates) {
    if (c.enabled && !available.includes(c.id)) {
      available.push(c.id)
    }
  }
  if (preferred === 'neon' && env.neonAiGatewayToken && !available.includes('neon')) {
    available.unshift('neon')
  }
  return available
}

export const BUILTIN_AI_CONFIG_ID = 'builtin'

/** True when the server has at least one built-in (env-configured) AI provider. */
export function isBuiltinAiAvailable(): boolean {
  return getConfiguredFreeProviders().length > 0
}

export function getBuiltinAiInfo(): {
  providers: AiProviderId[]
  primaryProvider: AiProviderId
  primaryModel: string
} {
  const providers = getConfiguredFreeProviders()
  const primary = providers[0] || 'groq'
  const models: Record<AiProviderId, string> = {
    neon: 'gemini-3-flash',
    groq: FREE_PROVIDER_MODELS.groq.text,
    gemini: FREE_PROVIDER_MODELS.gemini.text,
    openrouter: FREE_PROVIDER_MODELS.openrouter.text,
  }
  return { providers, primaryProvider: primary, primaryModel: models[primary] }
}

/** Rough token estimate (~4 chars/token) used when a provider does not report usage (streaming). */
export function estimateTokens(text: string): number {
  return Math.max(0, Math.ceil((text || '').length / 4))
}

async function runGeminiText(params: {
  model?: string
  apiKey?: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  maxTokens?: number
}): Promise<{
  content: string
  model: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
}> {
  const ai = params.apiKey
    ? new GoogleGenAI({ apiKey: params.apiKey })
    : getGoogleGenAiClient()
  const systemMsg = params.messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const nonSystem = params.messages.filter((m) => m.role !== 'system')
  const contents =
    nonSystem.length === 1 && nonSystem[0].role === 'user'
      ? nonSystem[0].content
      : nonSystem.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }))

  const candidates = params.model
    ? [params.model]
    : [FREE_PROVIDER_MODELS.gemini.text, FREE_PROVIDER_MODELS.gemini.textFallback]

  let lastErr: unknown
  for (const model of candidates) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          temperature: params.temperature ?? 0.2,
          ...(params.maxTokens ? { maxOutputTokens: params.maxTokens } : {}),
          ...(systemMsg ? { systemInstruction: systemMsg } : {}),
        },
      })
      const usageMeta = response.usageMetadata
      return {
        content: (response.text || '').trim(),
        model,
        usage: usageMeta
          ? {
              promptTokens: usageMeta.promptTokenCount || 0,
              completionTokens: usageMeta.candidatesTokenCount || 0,
              totalTokens: usageMeta.totalTokenCount || 0,
            }
          : undefined,
      }
    } catch (err) {
      lastErr = err
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Gemini inference failed')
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
  maxTokens?: number
  customConfig?: RuntimeAiConfig | null
}): Promise<{
  provider: AiProviderId | CustomAiProvider
  model: string
  content: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  latencyMs: number
}> {
  const start = Date.now()

  // Strictly execute against user's configured model when provided (no silent fallback)
  if (params.customConfig) {
    const cfg = params.customConfig
    if (cfg.provider === 'gemini') {
      const res = await runGeminiText({
        apiKey: cfg.apiKey,
        model: cfg.model,
        messages: params.messages,
        temperature: params.temperature,
        maxTokens: params.maxTokens,
      })
      return {
        provider: 'gemini',
        model: res.model,
        content: res.content,
        usage: res.usage,
        latencyMs: Date.now() - start,
      }
    }
    if (cfg.provider === 'anthropic') {
      const res = await runAnthropicText({
        cfg,
        messages: params.messages,
        temperature: params.temperature,
        maxTokens: params.maxTokens,
      })
      return {
        provider: 'anthropic',
        model: cfg.model,
        content: res.content,
        usage: res.usage,
        latencyMs: Date.now() - start,
      }
    }
    const client = createCustomOpenAiClient(cfg)
    const completion = await client.chat.completions.create({
      model: cfg.model,
      messages: params.messages,
      temperature: params.temperature ?? 0.3,
      ...(params.maxTokens ? { max_tokens: params.maxTokens } : {}),
    })
    return {
      provider: cfg.provider,
      model: cfg.model,
      content: completion.choices[0]?.message?.content || '',
      usage: completion.usage
        ? {
            promptTokens: completion.usage.prompt_tokens || 0,
            completionTokens: completion.usage.completion_tokens || 0,
            totalTokens: completion.usage.total_tokens || 0,
          }
        : undefined,
      latencyMs: Date.now() - start,
    }
  }

  const providerOrder = getConfiguredFreeProviders(params.provider)
  if (providerOrder.length === 0) {
    providerOrder.push(params.provider || env.defaultAiProvider || 'neon')
  }

  const defaultModelByProvider: Record<AiProviderId, string> = {
    neon: 'gemini-3-flash',
    groq: FREE_PROVIDER_MODELS.groq.text,
    gemini: FREE_PROVIDER_MODELS.gemini.text,
    openrouter: FREE_PROVIDER_MODELS.openrouter.text,
  }

  let lastError: unknown

  for (const provider of providerOrder) {
    const model =
      provider === (params.provider || providerOrder[0]) && params.model
        ? params.model
        : defaultModelByProvider[provider]

    try {
      if (provider === 'gemini') {
        const res = await runGeminiText({
          model,
          messages: params.messages,
          temperature: params.temperature,
        })
        return {
          provider,
          model: res.model,
          content: res.content,
          usage: res.usage,
          latencyMs: Date.now() - start,
        }
      }

      const client =
        provider === 'neon'
          ? getNeonGatewayClient()
          : getFreeProviderClient(provider)

      const completion = await client.chat.completions.create({
        model,
        messages: params.messages,
        temperature: params.temperature ?? 0.3,
      })

      return {
        provider,
        model,
        content: completion.choices[0]?.message?.content || '',
        usage: completion.usage
          ? {
              promptTokens: completion.usage.prompt_tokens || 0,
              completionTokens: completion.usage.completion_tokens || 0,
              totalTokens: completion.usage.total_tokens || 0,
            }
          : undefined,
        latencyMs: Date.now() - start,
      }
    } catch (err) {
      lastError = err
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All AI providers failed')
}

export type StreamCompletionEvent =
  | { type: 'delta'; delta: string; provider: AiProviderId | CustomAiProvider; model: string }
  | { type: 'done'; provider: AiProviderId | CustomAiProvider; model: string; latencyMs: number }

/**
 * Streams chat completion tokens live. When `customConfig` is provided,
 * streams strictly from the user's configured free/paid model.
 */
export async function* chatCompletionStream(params: {
  provider?: AiProviderId
  model?: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
  signal?: AbortSignal
  customConfig?: RuntimeAiConfig | null
}): AsyncGenerator<StreamCompletionEvent, void, unknown> {
  const start = Date.now()

  if (params.customConfig) {
    const cfg = params.customConfig
    if (params.signal?.aborted) return

    if (cfg.provider === 'gemini') {
      const ai = new GoogleGenAI({ apiKey: cfg.apiKey })
      const systemMsg = params.messages
        .filter((m) => m.role === 'system')
        .map((m) => m.content)
        .join('\n\n')
      const nonSystem = params.messages.filter((m) => m.role !== 'system')
      const contents =
        nonSystem.length === 1 && nonSystem[0].role === 'user'
          ? nonSystem[0].content
          : nonSystem.map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: m.content }],
            }))
      const stream = await ai.models.generateContentStream({
        model: cfg.model,
        contents,
        config: {
          temperature: params.temperature ?? 0.2,
          ...(systemMsg ? { systemInstruction: systemMsg } : {}),
          ...(params.signal ? { abortSignal: params.signal } : {}),
        },
      })
      for await (const chunk of stream) {
        if (params.signal?.aborted) break
        const text = chunk.text || ''
        if (text) {
          yield { type: 'delta', delta: text, provider: 'gemini', model: cfg.model }
        }
      }
      yield { type: 'done', provider: 'gemini', model: cfg.model, latencyMs: Date.now() - start }
      return
    }

    if (cfg.provider === 'anthropic') {
      for await (const delta of runAnthropicStream({
        cfg,
        messages: params.messages,
        temperature: params.temperature,
        signal: params.signal,
      })) {
        yield { type: 'delta', delta, provider: 'anthropic', model: cfg.model }
      }
      yield { type: 'done', provider: 'anthropic', model: cfg.model, latencyMs: Date.now() - start }
      return
    }

    const client = createCustomOpenAiClient(cfg)
    const stream = await client.chat.completions.create(
      {
        model: cfg.model,
        messages: params.messages,
        temperature: params.temperature ?? 0.2,
        stream: true,
      },
      params.signal ? { signal: params.signal } : undefined
    )
    for await (const chunk of stream) {
      if (params.signal?.aborted) break
      const delta = chunk.choices[0]?.delta?.content || ''
      if (delta) {
        yield { type: 'delta', delta, provider: cfg.provider, model: cfg.model }
      }
    }
    yield { type: 'done', provider: cfg.provider, model: cfg.model, latencyMs: Date.now() - start }
    return
  }

  const providerOrder = getConfiguredFreeProviders(params.provider)
  if (providerOrder.length === 0) {
    providerOrder.push(params.provider || env.defaultAiProvider || 'neon')
  }

  const defaultModelByProvider: Record<AiProviderId, string> = {
    neon: 'gemini-3-flash',
    groq: FREE_PROVIDER_MODELS.groq.text,
    gemini: FREE_PROVIDER_MODELS.gemini.text,
    openrouter: FREE_PROVIDER_MODELS.openrouter.text,
  }

  let lastError: unknown

  for (const provider of providerOrder) {
    if (params.signal?.aborted) return

    const preferredModel =
      provider === (params.provider || providerOrder[0]) && params.model
        ? params.model
        : defaultModelByProvider[provider]

    let emittedAny = false

    try {
      if (provider === 'gemini') {
        const ai = getGoogleGenAiClient()
        const systemMsg = params.messages
          .filter((m) => m.role === 'system')
          .map((m) => m.content)
          .join('\n\n')
        const nonSystem = params.messages.filter((m) => m.role !== 'system')
        const contents =
          nonSystem.length === 1 && nonSystem[0].role === 'user'
            ? nonSystem[0].content
            : nonSystem.map((m) => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.content }],
              }))

        const candidates = params.model
          ? [params.model]
          : [FREE_PROVIDER_MODELS.gemini.text, FREE_PROVIDER_MODELS.gemini.textFallback]

        let geminiErr: unknown
        for (const model of candidates) {
          if (params.signal?.aborted) return
          try {
            const stream = await ai.models.generateContentStream({
              model,
              contents,
              config: {
                temperature: params.temperature ?? 0.2,
                ...(systemMsg ? { systemInstruction: systemMsg } : {}),
                ...(params.signal ? { abortSignal: params.signal } : {}),
              },
            })
            for await (const chunk of stream) {
              if (params.signal?.aborted) break
              const text = chunk.text || ''
              if (text) {
                emittedAny = true
                yield { type: 'delta', delta: text, provider, model }
              }
            }
            yield { type: 'done', provider, model, latencyMs: Date.now() - start }
            return
          } catch (err) {
            geminiErr = err
            if (emittedAny || params.signal?.aborted) throw err
          }
        }
        throw geminiErr instanceof Error ? geminiErr : new Error('Gemini stream failed')
      }

      const client =
        provider === 'neon'
          ? getNeonGatewayClient()
          : getFreeProviderClient(provider)

      const stream = await client.chat.completions.create(
        {
          model: preferredModel,
          messages: params.messages,
          temperature: params.temperature ?? 0.2,
          stream: true,
        },
        params.signal ? { signal: params.signal } : undefined
      )

      for await (const chunk of stream) {
        if (params.signal?.aborted) break
        const delta = chunk.choices[0]?.delta?.content || ''
        if (delta) {
          emittedAny = true
          yield { type: 'delta', delta, provider, model: preferredModel }
        }
      }

      yield {
        type: 'done',
        provider,
        model: preferredModel,
        latencyMs: Date.now() - start,
      }
      return
    } catch (err) {
      if (params.signal?.aborted) return
      lastError = err
      if (emittedAny) {
        throw err
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All AI streaming providers failed')
}

/**
 * Runs a LangChain prompt + output parser chain with free-provider failover.
 */
export async function langChainTextCompletion(params: {
  systemTemplate: string
  userTemplate: string
  variables: Record<string, string>
  provider?: AiProviderId
  temperature?: number
  customConfig?: RuntimeAiConfig | null
}): Promise<{
  provider: AiProviderId | CustomAiProvider
  model: string
  content: string
  latencyMs: number
}> {
  const prompt = ChatPromptTemplate.fromMessages([
    ['system', params.systemTemplate],
    ['human', params.userTemplate],
  ])
  const start = Date.now()

  if (params.customConfig) {
    const formatted = await prompt.formatMessages(params.variables)
    const messages = formatted.map((msg) => ({
      role:
        msg.getType() === 'system'
          ? ('system' as const)
          : msg.getType() === 'ai'
            ? ('assistant' as const)
            : ('user' as const),
      content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
    }))
    const res = await chatCompletion({
      customConfig: params.customConfig,
      messages,
      temperature: params.temperature ?? 0.2,
    })
    return {
      provider: res.provider,
      model: res.model,
      content: res.content,
      latencyMs: Date.now() - start,
    }
  }

  const providerOrder = getConfiguredFreeProviders(params.provider)
  let lastErr: unknown

  for (const provider of providerOrder) {
    try {
      if (provider === 'groq' || provider === 'openrouter') {
        const llm = getLangChainChatModel(provider, undefined, params.temperature ?? 0.2)
        const chain = prompt.pipe(llm).pipe(new StringOutputParser())
        const content = await chain.invoke(params.variables)
        return {
          provider,
          model:
            provider === 'groq'
              ? FREE_PROVIDER_MODELS.groq.text
              : FREE_PROVIDER_MODELS.openrouter.text,
          content: (content || '').trim(),
          latencyMs: Date.now() - start,
        }
      }

      // Format via LangChain prompt and invoke Gemini / Neon cleanly
      const formatted = await prompt.formatMessages(params.variables)
      const messages = formatted.map((msg) => ({
        role:
          msg.getType() === 'system'
            ? ('system' as const)
            : msg.getType() === 'ai'
              ? ('assistant' as const)
              : ('user' as const),
        content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
      }))
      const res = await chatCompletion({
        provider,
        messages,
        temperature: params.temperature ?? 0.2,
      })
      return {
        provider: res.provider,
        model: res.model,
        content: res.content,
        latencyMs: Date.now() - start,
      }
    } catch (err) {
      lastErr = err
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('LangChain completion failed')
}

export async function visionCompletion(params: {
  images: Array<{ mimeType: string; base64: string; label?: string }>
  prompt: string
  systemPrompt?: string
  preferredProvider?: AiProviderId
  customConfig?: RuntimeAiConfig | null
}): Promise<{
  provider: AiProviderId | CustomAiProvider
  model: string
  content: string
  latencyMs: number
}> {
  const start = Date.now()
  const errors: string[] = []

  if (
    params.customConfig &&
    (params.customConfig.supportsVision !== false ||
      ['gemini', 'openai', 'anthropic', 'openrouter'].includes(params.customConfig.provider))
  ) {
    const cfg = params.customConfig
    try {
      if (cfg.provider === 'gemini') {
        const ai = new GoogleGenAI({ apiKey: cfg.apiKey })
        const parts: Array<
          { text: string } | { inlineData: { mimeType: string; data: string } }
        > = []
        if (params.systemPrompt) parts.push({ text: params.systemPrompt })
        for (const img of params.images) {
          if (img.label) parts.push({ text: img.label })
          parts.push({
            inlineData: { mimeType: img.mimeType || 'image/png', data: img.base64 },
          })
        }
        parts.push({ text: params.prompt })
        const res = await ai.models.generateContent({
          model: cfg.model,
          contents: [{ role: 'user', parts }],
          config: { temperature: 0.2 },
        })
        const text = (res.text || '').trim()
        if (text) {
          return { provider: 'gemini', model: cfg.model, content: text, latencyMs: Date.now() - start }
        }
      } else if (cfg.provider === 'anthropic') {
        const text = await runAnthropicVision({
          cfg,
          images: params.images,
          prompt: params.prompt,
          systemPrompt: params.systemPrompt,
        })
        if (text) {
          return { provider: 'anthropic', model: cfg.model, content: text, latencyMs: Date.now() - start }
        }
      } else {
        const client = createCustomOpenAiClient(cfg)
        const userParts: Array<
          { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }
        > = [{ type: 'text', text: params.prompt }]
        for (const img of params.images) {
          if (img.label) userParts.push({ type: 'text', text: img.label })
          userParts.push({
            type: 'image_url',
            image_url: { url: `data:${img.mimeType || 'image/png'};base64,${img.base64}` },
          })
        }
        const completion = await client.chat.completions.create({
          model: cfg.model,
          messages: [
            ...(params.systemPrompt
              ? [{ role: 'system' as const, content: params.systemPrompt }]
              : []),
            { role: 'user', content: userParts },
          ],
          temperature: 0.2,
        })
        const content = (completion.choices[0]?.message?.content || '').trim()
        if (content) {
          return { provider: cfg.provider, model: cfg.model, content, latencyMs: Date.now() - start }
        }
      }
    } catch (err) {
      errors.push(`custom(${cfg.provider}/${cfg.model}): ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  const tryGeminiFirst = params.preferredProvider !== 'openrouter'

  if (tryGeminiFirst && env.geminiApiKey) {
    try {
      const ai = getGoogleGenAiClient()
      const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
      > = []
      if (params.systemPrompt) {
        parts.push({ text: params.systemPrompt })
      }
      for (const img of params.images) {
        if (img.label) parts.push({ text: img.label })
        parts.push({
          inlineData: {
            mimeType: img.mimeType || 'image/png',
            data: img.base64,
          },
        })
      }
      parts.push({ text: params.prompt })

      const res = await ai.models.generateContent({
        model: FREE_PROVIDER_MODELS.gemini.vision,
        contents: [{ role: 'user', parts }],
        config: { temperature: 0.2 },
      })
      const text = (res.text || '').trim()
      if (text) {
        return {
          provider: 'gemini',
          model: FREE_PROVIDER_MODELS.gemini.vision,
          content: text,
          latencyMs: Date.now() - start,
        }
      }
    } catch (err) {
      errors.push(`gemini: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  if (env.openRouterApiKey) {
    const client = getFreeProviderClient('openrouter')
    for (const model of [
      FREE_PROVIDER_MODELS.openrouter.vision,
      FREE_PROVIDER_MODELS.openrouter.textFallback,
    ]) {
      try {
        const userParts: Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string } }
        > = [{ type: 'text', text: params.prompt }]
        for (const img of params.images) {
          if (img.label) userParts.push({ type: 'text', text: img.label })
          userParts.push({
            type: 'image_url',
            image_url: {
              url: `data:${img.mimeType || 'image/png'};base64,${img.base64}`,
            },
          })
        }

        const completion = await client.chat.completions.create({
          model,
          messages: [
            ...(params.systemPrompt
              ? [{ role: 'system' as const, content: params.systemPrompt }]
              : []),
            { role: 'user', content: userParts },
          ],
          temperature: 0.2,
        })
        const content = (completion.choices[0]?.message?.content || '').trim()
        if (content) {
          return {
            provider: 'openrouter',
            model,
            content,
            latencyMs: Date.now() - start,
          }
        }
      } catch (err) {
        errors.push(`openrouter(${model}): ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  }

  throw new Error(`All vision providers failed (${errors.join(' | ')})`)
}

export async function pdfMultimodalCompletion(params: {
  pdfBase64: string
  prompt: string
  systemPrompt?: string
  customConfig?: RuntimeAiConfig | null
}): Promise<{
  provider: AiProviderId | CustomAiProvider
  model: string
  content: string
  latencyMs: number
}> {
  const useCustomGemini = params.customConfig?.provider === 'gemini'
  if (!useCustomGemini && !env.geminiApiKey) {
    throw new Error('GEMINI_API_KEY is required for native PDF multimodal extraction')
  }
  const start = Date.now()
  const ai = useCustomGemini
    ? new GoogleGenAI({ apiKey: params.customConfig!.apiKey })
    : getGoogleGenAiClient()
  const targetModel = useCustomGemini
    ? params.customConfig!.model
    : FREE_PROVIDER_MODELS.gemini.vision
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [
    ...(params.systemPrompt ? [{ text: params.systemPrompt }] : []),
    {
      inlineData: {
        mimeType: 'application/pdf',
        data: params.pdfBase64,
      },
    },
    { text: params.prompt },
  ]

  const res = await ai.models.generateContent({
    model: targetModel,
    contents: [{ role: 'user', parts }],
    config: { temperature: 0.1 },
  })

  return {
    provider: 'gemini',
    model: targetModel,
    content: (res.text || '').trim(),
    latencyMs: Date.now() - start,
  }
}

export async function transcribeAudio(params: {
  buffer: Buffer
  filename: string
  mimeType: string
  customConfig?: RuntimeAiConfig | null
}): Promise<{
  provider: AiProviderId | CustomAiProvider
  model: string
  transcript: string
  latencyMs: number
}> {
  const start = Date.now()
  const errors: string[] = []

  if (params.customConfig?.provider === 'gemini') {
    try {
      const ai = new GoogleGenAI({ apiKey: params.customConfig.apiKey })
      const res = await ai.models.generateContent({
        model: params.customConfig.model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: params.mimeType || 'audio/mpeg',
                  data: params.buffer.toString('base64'),
                },
              },
              {
                text: 'Transcribe all spoken speech verbatim in the exact original language(s) spoken (including mixed/code-switched languages such as Urdu/English, Hindi/English, Arabic, Spanish, etc.). Do not translate. If there is no speech (only tones or silence), reply concisely with "[No spoken speech detected]".',
              },
            ],
          },
        ],
      })
      return {
        provider: 'gemini',
        model: params.customConfig.model,
        transcript: (res.text || '').trim(),
        latencyMs: Date.now() - start,
      }
    } catch (err) {
      errors.push(`custom-gemini: ${err instanceof Error ? err.message : String(err)}`)
    }
  } else if (
    params.customConfig &&
    (params.customConfig.provider === 'openai' || params.customConfig.provider === 'groq')
  ) {
    try {
      const client = createCustomOpenAiClient(params.customConfig)
      const whisperModel =
        params.customConfig.provider === 'openai'
          ? 'whisper-1'
          : FREE_PROVIDER_MODELS.groq.whisper
      const file = await toFile(params.buffer, params.filename, {
        type: params.mimeType || 'audio/mpeg',
      })
      const res = await client.audio.transcriptions.create({
        file,
        model: whisperModel,
        response_format: 'text',
      })
      const transcript =
        typeof res === 'string'
          ? res.trim()
          : String((res as { text?: string })?.text || '').trim()
      return {
        provider: params.customConfig.provider,
        model: whisperModel,
        transcript,
        latencyMs: Date.now() - start,
      }
    } catch (err) {
      errors.push(`custom-whisper(${params.customConfig.provider}): ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  if (env.groqApiKey) {
    const client = getFreeProviderClient('groq')
    for (const model of [
      FREE_PROVIDER_MODELS.groq.whisper,
      FREE_PROVIDER_MODELS.groq.whisperFallback,
    ]) {
      try {
        const file = await toFile(params.buffer, params.filename, {
          type: params.mimeType || 'audio/mpeg',
        })
        const res = await client.audio.transcriptions.create({
          file,
          model,
          response_format: 'text',
        })
        const transcript =
          typeof res === 'string'
            ? res.trim()
            : String((res as { text?: string })?.text || '').trim()
        return {
          provider: 'groq',
          model,
          transcript,
          latencyMs: Date.now() - start,
        }
      } catch (err) {
        errors.push(`groq(${model}): ${err instanceof Error ? err.message : String(err)}`)
      }
    }
  }

  if (env.geminiApiKey) {
    try {
      const ai = getGoogleGenAiClient()
      const res = await ai.models.generateContent({
        model: FREE_PROVIDER_MODELS.gemini.vision,
        contents: [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: params.mimeType || 'audio/mpeg',
                  data: params.buffer.toString('base64'),
                },
              },
              {
                text: 'Transcribe all spoken speech verbatim in the exact original language(s) spoken (including mixed/code-switched languages such as Urdu/English, Hindi/English, Arabic, Spanish, etc.). Do not translate. If there is no speech (only tones or silence), reply concisely with "[No spoken speech detected]".',
              },
            ],
          },
        ],
      })
      return {
        provider: 'gemini',
        model: FREE_PROVIDER_MODELS.gemini.vision,
        transcript: (res.text || '').trim(),
        latencyMs: Date.now() - start,
      }
    } catch (err) {
      errors.push(`gemini: ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  throw new Error(`Audio transcription failed (${errors.join(' | ')})`)
}

export async function embedTexts(
  texts: string[],
  customConfig?: RuntimeAiConfig | null
): Promise<number[][] | null> {
  if (texts.length === 0) return null

  // 1. Prefer user's custom OpenAI key for embeddings if configured
  if (customConfig?.provider === 'openai') {
    try {
      const client = createCustomOpenAiClient(customConfig)
      const res = await client.embeddings.create({
        model: 'text-embedding-3-small',
        input: texts.map((t) => t.slice(0, 8000)),
        dimensions: 768,
      })
      const vectors = res.data.map((d) => d.embedding)
      if (vectors.length === texts.length && vectors.every((v) => v.length === 768)) {
        return vectors
      }
    } catch (err) {
      console.warn(
        '[Embeddings] Custom OpenAI embedding failed, falling back:',
        err instanceof Error ? err.message : err
      )
    }
  }

  // 2. Use user's custom Gemini key or env Gemini key
  const geminiKey =
    customConfig?.provider === 'gemini' ? customConfig.apiKey : env.geminiApiKey
  if (!geminiKey) return null
  try {
    const ai = new GoogleGenAI({ apiKey: geminiKey })
    const vectors: number[][] = []
    for (const text of texts) {
      const res = await ai.models.embedContent({
        model: FREE_PROVIDER_MODELS.gemini.embedding,
        contents: text.slice(0, 8000),
        config: { outputDimensionality: 768 },
      })
      const values = res.embeddings?.[0]?.values
      if (!Array.isArray(values) || values.length !== 768) {
        return null
      }
      vectors.push(values)
    }
    return vectors
  } catch (err) {
    console.warn(
      '[Embeddings] Falling back to Postgres full-text search:',
      err instanceof Error ? err.message : err
    )
    return null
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
    const anyFreeConfigured =
      freeProvidersConfigured.groq ||
      freeProvidersConfigured.gemini ||
      freeProvidersConfigured.openrouter
    return {
      status: anyFreeConfigured ? 'ok' : 'error',
      baseUrl: env.neonAiGatewayBaseUrl || 'free-cloud-providers',
      freeProvidersConfigured,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'AI Gateway check failed',
    }
  }
}
