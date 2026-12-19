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
}

export interface AiConfigsListResponse {
  configs: UserAiModelConfig[]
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
