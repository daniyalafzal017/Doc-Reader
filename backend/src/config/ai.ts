import OpenAI, { toFile } from 'openai'
import { GoogleGenAI } from '@google/genai'
import { ChatOpenAI } from '@langchain/openai'
import { ChatPromptTemplate } from '@langchain/core/prompts'
import { StringOutputParser } from '@langchain/core/output_parsers'
import { env } from './environment.js'

export type AiProviderId = 'neon' | 'groq' | 'gemini' | 'openrouter' | 'pollinations'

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
    image: 'gemini-3.1-flash-image',
    imageFallback: 'gemini-2.5-flash-image',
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
  pollinations: {
    image: 'flux',
    imageFallback: 'turbo',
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
  provider: Exclude<AiProviderId, 'neon' | 'pollinations'>
): OpenAI {
  if (provider === 'groq') {
    if (!env.groqApiKey) throw new Error('GROQ_API_KEY is not configured in .env')
    return new OpenAI({
      apiKey: env.groqApiKey,
      baseURL: 'https://api.groq.com/openai/v1',
      timeout: 30000,
    })
  }
  if (provider === 'gemini') {
    if (!env.geminiApiKey) throw new Error('GEMINI_API_KEY is not configured in .env')
    return new OpenAI({
      apiKey: env.geminiApiKey,
      baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai',
      timeout: 30000,
    })
  }
  if (!env.openRouterApiKey) {
    throw new Error('OPENROUTER_API_KEY is not configured in .env')
  }
  return new OpenAI({
    apiKey: env.openRouterApiKey,
    baseURL: 'https://openrouter.ai/api/v1',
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
  if (provider === 'groq') {
    if (!env.groqApiKey) throw new Error('GROQ_API_KEY is not configured')
    return new ChatOpenAI({
      apiKey: env.groqApiKey,
      model: model || FREE_PROVIDER_MODELS.groq.text,
      temperature,
      configuration: {
        baseURL: 'https://api.groq.com/openai/v1',
      },
    })
  }
  if (!env.openRouterApiKey) throw new Error('OPENROUTER_API_KEY is not configured')
  return new ChatOpenAI({
    apiKey: env.openRouterApiKey,
    model: model || FREE_PROVIDER_MODELS.openrouter.text,
    temperature,
    configuration: {
      baseURL: 'https://openrouter.ai/api/v1',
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

async function runGeminiText(params: {
  model?: string
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>
  temperature?: number
}): Promise<{
  content: string
  model: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
}> {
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

  let lastErr: unknown
  for (const model of candidates) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          temperature: params.temperature ?? 0.2,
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
}): Promise<{
  provider: AiProviderId
  model: string
  content: string
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  latencyMs: number
}> {
  const providerOrder = getConfiguredFreeProviders(params.provider)
  if (providerOrder.length === 0) {
    providerOrder.push(params.provider || env.defaultAiProvider || 'neon')
  }

  const defaultModelByProvider: Record<AiProviderId, string> = {
    neon: 'gemini-3-flash',
    groq: FREE_PROVIDER_MODELS.groq.text,
    gemini: FREE_PROVIDER_MODELS.gemini.text,
    openrouter: FREE_PROVIDER_MODELS.openrouter.text,
    pollinations: FREE_PROVIDER_MODELS.pollinations.image,
  }

  const start = Date.now()
  let lastError: unknown

  for (const provider of providerOrder) {
    if (provider === 'pollinations') continue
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
          : getFreeProviderClient(
              provider as Exclude<AiProviderId, 'neon' | 'pollinations'>
            )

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

/**
 * Runs a LangChain prompt + output parser chain with free-provider failover.
 */
export async function langChainTextCompletion(params: {
  systemTemplate: string
  userTemplate: string
  variables: Record<string, string>
  provider?: AiProviderId
  temperature?: number
}): Promise<{
  provider: AiProviderId
  model: string
  content: string
  latencyMs: number
}> {
  const prompt = ChatPromptTemplate.fromMessages([
    ['system', params.systemTemplate],
    ['human', params.userTemplate],
  ])
  const start = Date.now()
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
}): Promise<{
  provider: AiProviderId
  model: string
  content: string
  latencyMs: number
}> {
  const start = Date.now()
  const errors: string[] = []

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
}): Promise<{
  provider: AiProviderId
  model: string
  content: string
  latencyMs: number
}> {
  if (!env.geminiApiKey) {
    throw new Error('GEMINI_API_KEY is required for native PDF multimodal extraction')
  }
  const start = Date.now()
  const ai = getGoogleGenAiClient()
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
    model: FREE_PROVIDER_MODELS.gemini.vision,
    contents: [{ role: 'user', parts }],
    config: { temperature: 0.1 },
  })

  return {
    provider: 'gemini',
    model: FREE_PROVIDER_MODELS.gemini.vision,
    content: (res.text || '').trim(),
    latencyMs: Date.now() - start,
  }
}

export async function transcribeAudio(params: {
  buffer: Buffer
  filename: string
  mimeType: string
}): Promise<{
  provider: AiProviderId
  model: string
  transcript: string
  latencyMs: number
}> {
  const start = Date.now()
  const errors: string[] = []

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
                text: 'Transcribe all spoken speech verbatim. If there is no speech (only tones or silence), reply concisely with "[No spoken speech detected]".',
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

/**
 * Generates an image using live free image generation models.
 * Supports optional Gemini native image generation first (when billed/quota available),
 * and reliably serves live FLUX / Turbo generation via Pollinations.
 */
export async function generateAiImage(params: {
  prompt: string
  width?: number
  height?: number
  model?: string
  preferGemini?: boolean
}): Promise<{
  buffer: Buffer
  mimeType: string
  provider: string
  model: string
  prompt: string
  width: number
  height: number
  latencyMs: number
}> {
  const start = Date.now()
  const cleanPrompt = params.prompt.replace(/\s+/g, ' ').trim().slice(0, 700)
  const width = Math.min(1280, Math.max(256, Math.round(params.width ?? 1024)))
  const height = Math.min(1280, Math.max(256, Math.round(params.height ?? 1024)))
  const errors: string[] = []

  if (params.preferGemini && env.geminiApiKey) {
    for (const geminiModel of [
      FREE_PROVIDER_MODELS.gemini.image,
      FREE_PROVIDER_MODELS.gemini.imageFallback,
    ]) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: cleanPrompt }] }],
            generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
          }),
          signal: AbortSignal.timeout(25000),
        })
        if (res.ok) {
          const data = (await res.json()) as {
            candidates?: Array<{
              content?: {
                parts?: Array<{ inlineData?: { mimeType?: string; data?: string } }>
              }
            }>
          }
          const parts = data.candidates?.[0]?.content?.parts || []
          const imgPart = parts.find((p) => p.inlineData?.data)
          if (imgPart?.inlineData?.data) {
            const buffer = Buffer.from(imgPart.inlineData.data, 'base64')
            if (buffer.byteLength > 500) {
              return {
                buffer,
                mimeType: imgPart.inlineData.mimeType || 'image/png',
                provider: 'gemini',
                model: geminiModel,
                prompt: cleanPrompt,
                width,
                height,
                latencyMs: Date.now() - start,
              }
            }
          }
        } else {
          errors.push(`gemini(${geminiModel}): HTTP ${res.status}`)
        }
      } catch (err) {
        errors.push(
          `gemini(${geminiModel}): ${err instanceof Error ? err.message : String(err)}`
        )
      }
    }
  }

  const candidateModels = params.model
    ? [params.model, FREE_PROVIDER_MODELS.pollinations.imageFallback]
    : [
        FREE_PROVIDER_MODELS.pollinations.image,
        FREE_PROVIDER_MODELS.pollinations.imageFallback,
      ]

  for (const modelName of candidateModels) {
    try {
      const seed = Math.floor(Math.random() * 1_000_000)
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?model=${encodeURIComponent(modelName)}&width=${width}&height=${height}&nologo=true&seed=${seed}`
      const res = await fetch(url, {
        redirect: 'follow',
        signal: AbortSignal.timeout(45000),
      })
      const contentType = (res.headers.get('content-type') || '').toLowerCase()
      if (!res.ok) {
        errors.push(`pollinations(${modelName}): HTTP ${res.status}`)
        continue
      }
      if (!contentType.startsWith('image/')) {
        errors.push(`pollinations(${modelName}): unexpected content-type "${contentType}"`)
        continue
      }
      const arr = await res.arrayBuffer()
      const buffer = Buffer.from(arr)
      if (buffer.byteLength <= 500) {
        errors.push(`pollinations(${modelName}): image buffer too small (${buffer.byteLength}B)`)
        continue
      }
      return {
        buffer,
        mimeType: contentType.split(';')[0] || 'image/jpeg',
        provider: 'pollinations',
        model: modelName,
        prompt: cleanPrompt,
        width,
        height,
        latencyMs: Date.now() - start,
      }
    } catch (err) {
      errors.push(
        `pollinations(${modelName}): ${err instanceof Error ? err.message : String(err)}`
      )
    }
  }

  throw new Error(`Image generation failed (${errors.join(' | ')})`)
}

export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  if (!env.geminiApiKey || texts.length === 0) return null
  try {
    const ai = getGoogleGenAiClient()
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
