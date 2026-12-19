import type { AiModelTier, CustomAiProvider } from '../../config/ai.js'

export interface WorkspaceSettingsDto {
  id: string
  name: string
  plan: string
  retrievalModel: string
  chunkSize: number
  twoFactorEnforced: boolean
}

export interface UpdateWorkspaceSettingsInput {
  name?: string
  retrievalModel?: string
  chunkSize?: number
  twoFactorEnforced?: boolean
}

export interface UserAiModelRow {
  id: string
  user_id: string
  name: string
  provider: string
  model_name: string
  api_key_encrypted: string
  api_key_hint: string
  base_url: string
  tier: string
  supports_vision: boolean
  is_active: boolean
  last_tested_at: string | null
  last_test_status: string | null
  created_at: string
  updated_at: string
}

export interface UserAiModelDto {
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
  /** True for the platform-provided default model (not user-owned, no API key). */
  isBuiltin?: boolean
  /** Providers the built-in model auto-routes across (built-in entry only). */
  builtinProviders?: string[]
}

export interface CreateAiConfigInput {
  name?: string
  provider: CustomAiProvider
  modelName: string
  apiKey: string
  baseUrl?: string
  tier?: AiModelTier
  supportsVision?: boolean
  isActive?: boolean
}

export interface UpdateAiConfigInput {
  name?: string
  provider?: CustomAiProvider
  modelName?: string
  apiKey?: string
  baseUrl?: string
  tier?: AiModelTier
  supportsVision?: boolean
  isActive?: boolean
}

export interface TestAiConfigInput {
  configId?: string
  provider?: CustomAiProvider
  modelName?: string
  apiKey?: string
  baseUrl?: string
  tier?: AiModelTier
  supportsVision?: boolean
}
