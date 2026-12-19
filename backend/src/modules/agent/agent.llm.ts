import OpenAI from 'openai'
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from 'openai/resources/chat/completions'
import {
  FREE_PROVIDER_MODELS,
  getConfiguredFreeProviders,
  getFreeProviderClient,
  getNeonGatewayClient,
  PROVIDER_PRESETS,
  type AiProviderId,
  type CustomAiProvider,
  type RuntimeAiConfig,
} from '../../config/ai.js'
import { env } from '../../config/environment.js'

export interface LlmToolSchema {
  name: string
  description: string
  parameters: Record<string, unknown>
}

export interface LlmToolCallRequest {
  id: string
  name: string
  arguments: Record<string, unknown>
}

export type LlmAgentMessage =
  | { role: 'system'; content: string }
  | { role: 'user'; content: string }
  | {
      role: 'assistant'
      content: string | null
      toolCalls?: LlmToolCallRequest[]
    }
  | {
      role: 'tool'
      toolCallId: string
      name: string
      content: string
    }

export interface LlmToolTurnResult {
  provider: AiProviderId | CustomAiProvider
  model: string
  content: string
  toolCalls: LlmToolCallRequest[]
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

function safeParseArgs(raw: string | undefined | null): Record<string, unknown> {
  if (!raw || typeof raw !== 'string') return {}
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
    return {}
  } catch {
    return {}
  }
}

function resolveBaseUrl(cfg: RuntimeAiConfig): string {
  const explicit = (cfg.baseUrl || '').trim().replace(/\/+$/, '')
  if (explicit) return explicit
  return PROVIDER_PRESETS[cfg.provider]?.defaultBaseUrl || ''
}

function createCustomOpenAiClient(cfg: RuntimeAiConfig): OpenAI {
  const baseURL = resolveBaseUrl(cfg)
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

function toOpenAiMessages(messages: LlmAgentMessage[]): ChatCompletionMessageParam[] {
  return messages.map((msg): ChatCompletionMessageParam => {
    if (msg.role === 'system') {
      return { role: 'system', content: msg.content }
    }
    if (msg.role === 'user') {
      return { role: 'user', content: msg.content }
    }
    if (msg.role === 'tool') {
      return {
        role: 'tool',
        tool_call_id: msg.toolCallId,
        content: msg.content,
      }
    }
    if (msg.toolCalls && msg.toolCalls.length > 0) {
      return {
        role: 'assistant',
        content: msg.content || null,
        tool_calls: msg.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function' as const,
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.arguments || {}),
          },
        })),
      }
    }
    return {
      role: 'assistant',
      content: msg.content || '',
    }
  })
}

function toOpenAiTools(tools: LlmToolSchema[]): ChatCompletionTool[] {
  return tools.map((t) => ({
    type: 'function',
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }))
}

async function runAnthropicToolTurn(params: {
  cfg: RuntimeAiConfig
  messages: LlmAgentMessage[]
  tools: LlmToolSchema[]
  temperature?: number
}): Promise<LlmToolTurnResult> {
  const baseUrl = (resolveBaseUrl(params.cfg) || 'https://api.anthropic.com').replace(
    /\/v1\/?$/,
    ''
  )

  const systemPrompt = params.messages
    .filter((m): m is Extract<LlmAgentMessage, { role: 'system' }> => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')

  const anthropicMessages: Array<{
    role: 'user' | 'assistant'
    content: string | Array<Record<string, unknown>>
  }> = []

  for (const msg of params.messages) {
    if (msg.role === 'system') continue

    if (msg.role === 'user') {
      anthropicMessages.push({ role: 'user', content: msg.content })
      continue
    }

    if (msg.role === 'assistant') {
      const blocks: Array<Record<string, unknown>> = []
      if (msg.content) {
        blocks.push({ type: 'text', text: msg.content })
      }
      if (msg.toolCalls && msg.toolCalls.length > 0) {
        for (const tc of msg.toolCalls) {
          blocks.push({
            type: 'tool_use',
            id: tc.id,
            name: tc.name,
            input: tc.arguments || {},
          })
        }
      }
      anthropicMessages.push({
        role: 'assistant',
        content: blocks.length > 0 ? blocks : msg.content || '',
      })
      continue
    }

    if (msg.role === 'tool') {
      const toolResultBlock = {
        type: 'tool_result',
        tool_use_id: msg.toolCallId,
        content: msg.content,
      }
      const prev = anthropicMessages[anthropicMessages.length - 1]
      if (prev && prev.role === 'user' && Array.isArray(prev.content)) {
        prev.content.push(toolResultBlock)
      } else {
        anthropicMessages.push({
          role: 'user',
          content: [toolResultBlock],
        })
      }
    }
  }

  const anthropicTools = params.tools.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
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
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: anthropicMessages,
      tools: anthropicTools,
    }),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Anthropic API error (HTTP ${res.status}): ${errText.slice(0, 300)}`)
  }

  const data = (await res.json()) as {
    content?: Array<{
      type?: string
      text?: string
      id?: string
      name?: string
      input?: Record<string, unknown>
    }>
    usage?: { input_tokens?: number; output_tokens?: number }
  }

  const textParts: string[] = []
  const toolCalls: LlmToolCallRequest[] = []

  for (const block of data.content || []) {
    if (block.type === 'text' && block.text) {
      textParts.push(block.text)
    } else if (block.type === 'tool_use' && block.id && block.name) {
      toolCalls.push({
        id: block.id,
        name: block.name,
        arguments:
          block.input && typeof block.input === 'object' ? block.input : {},
      })
    }
  }

  const promptTokens = data.usage?.input_tokens || 0
  const completionTokens = data.usage?.output_tokens || 0

  return {
    provider: 'anthropic',
    model: params.cfg.model,
    content: textParts.join('\n').trim(),
    toolCalls,
    usage: data.usage
      ? {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
        }
      : undefined,
  }
}

async function runOpenAiCompatibleToolTurn(params: {
  client: OpenAI
  provider: AiProviderId | CustomAiProvider
  model: string
  messages: LlmAgentMessage[]
  tools: LlmToolSchema[]
  temperature?: number
}): Promise<LlmToolTurnResult> {
  const completion = await params.client.chat.completions.create({
    model: params.model,
    messages: toOpenAiMessages(params.messages),
    tools: toOpenAiTools(params.tools),
    tool_choice: 'auto',
    temperature: params.temperature ?? 0.2,
  })

  const message = completion.choices[0]?.message
  const rawToolCalls = message?.tool_calls || []

  const toolCalls: LlmToolCallRequest[] = []
  for (const tc of rawToolCalls) {
    if (tc.type === 'function' && tc.function?.name) {
      toolCalls.push({
        id: tc.id || `call_${Date.now()}_${toolCalls.length}`,
        name: tc.function.name,
        arguments: safeParseArgs(tc.function.arguments),
      })
    }
  }

  return {
    provider: params.provider,
    model: params.model,
    content: (message?.content || '').trim(),
    toolCalls,
    usage: completion.usage
      ? {
          promptTokens: completion.usage.prompt_tokens || 0,
          completionTokens: completion.usage.completion_tokens || 0,
          totalTokens: completion.usage.total_tokens || 0,
        }
      : undefined,
  }
}

/**
 * Executes a single LLM turn with function/tool calling support across
 * user-configured custom providers or server built-in free providers.
 */
export async function runAgentToolTurn(params: {
  messages: LlmAgentMessage[]
  tools: LlmToolSchema[]
  customConfig?: RuntimeAiConfig | null
  temperature?: number
}): Promise<LlmToolTurnResult> {
  // 1. User's custom configured model (strict, no silent fallback)
  if (params.customConfig) {
    const cfg = params.customConfig
    if (cfg.provider === 'anthropic') {
      return runAnthropicToolTurn({
        cfg,
        messages: params.messages,
        tools: params.tools,
        temperature: params.temperature,
      })
    }
    const client = createCustomOpenAiClient(cfg)
    return runOpenAiCompatibleToolTurn({
      client,
      provider: cfg.provider,
      model: cfg.model,
      messages: params.messages,
      tools: params.tools,
      temperature: params.temperature,
    })
  }

  // 2. Built-in free providers with fallback
  const providerOrder = getConfiguredFreeProviders()
  if (providerOrder.length === 0) {
    providerOrder.push(env.defaultAiProvider || 'neon')
  }

  const candidateModelsByProvider: Record<AiProviderId, string[]> = {
    groq: [
      'llama-3.3-70b-versatile',
      FREE_PROVIDER_MODELS.groq.text,
      FREE_PROVIDER_MODELS.groq.textFallback,
    ],
    gemini: [
      'gemini-2.5-flash',
      FREE_PROVIDER_MODELS.gemini.textFallback,
    ],
    openrouter: [
      FREE_PROVIDER_MODELS.openrouter.textFallback,
      FREE_PROVIDER_MODELS.openrouter.text,
    ],
    neon: ['gemini-3-flash'],
  }

  let lastError: unknown

  for (const provider of providerOrder) {
    const models = candidateModelsByProvider[provider] || []
    for (const model of models) {
      try {
        const client =
          provider === 'neon'
            ? getNeonGatewayClient()
            : getFreeProviderClient(provider)
        return await runOpenAiCompatibleToolTurn({
          client,
          provider,
          model,
          messages: params.messages,
          tools: params.tools,
          temperature: params.temperature,
        })
      } catch (err) {
        lastError = err
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('All AI providers failed to execute tool calling')
}
