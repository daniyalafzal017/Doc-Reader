export type CustomAiProvider =
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'custom'

export type AiModelTier = 'free' | 'paid'

export interface WorkspaceSettings {
  id: string
  name: string
  plan: string
  retrievalModel: string
  chunkSize: number
  twoFactorEnforced: boolean
}

export interface UpdateSettingsPayload {
  name: string
  retrievalModel: string
  chunkSize: number
  twoFactorEnforced?: boolean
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

export interface UserAiModelConfig {
  id: string
  userId: string
  name: string
  provider: CustomAiProvider
  modelName: string
  apiKeyHint: string
  baseUrl: string
  tier: AiModelTier
  supportsVision: boolean
  isActive: boolean
  lastTestedAt: string | null
  lastTestStatus: 'ok' | 'error' | null
  createdAt: string
  updatedAt: string
  /** Platform-provided default model (id `builtin`): no API key, cannot be edited or deleted. */
  isBuiltin?: boolean
  builtinProviders?: string[]
}

export interface AiUsageTotals {
  requests: number
  failedRequests: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
  estimatedTokens: number
}

export interface AiUsageByModel {
  configId: string
  configName: string
  provider: string
  model: string
  isBuiltin: boolean
  requests: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
  lastUsedAt: string | null
}

export interface AiUsageDaily {
  date: string
  requests: number
  totalTokens: number
}

export interface AiUsageSummary {
  rangeDays: number
  totals: AiUsageTotals
  byModel: AiUsageByModel[]
  daily: AiUsageDaily[]
}

export interface AiQuotaInfo {
  configId: string
  configName: string
  provider: string
  status: 'live' | 'unsupported' | 'error'
  limit: number | null
  used: number | null
  remaining: number | null
  unit: 'credits' | 'tokens' | null
  note: string
  dashboardUrl?: string
}

export interface AiConfigsListResponse {  configs: UserAiModelConfig[]
  activeConfigId: string | null
  presets: AiProviderPreset[]
}

export interface CreateAiModelConfigPayload {
  name?: string
  provider: CustomAiProvider
  modelName: string
  apiKey: string
  baseUrl?: string
  tier: AiModelTier
  supportsVision?: boolean
  isActive?: boolean
}

export interface UpdateAiModelConfigPayload {
  name?: string
  provider?: CustomAiProvider
  modelName?: string
  apiKey?: string
  baseUrl?: string
  tier?: AiModelTier
  supportsVision?: boolean
  isActive?: boolean
}

export interface TestAiModelPayload {
  configId?: string
  provider?: CustomAiProvider
  modelName?: string
  apiKey?: string
  baseUrl?: string
  tier?: AiModelTier
  supportsVision?: boolean
}

export interface TestAiModelResult {
  ok: boolean
  latencyMs: number
  reply?: string
  error?: string
}
