import {
  getProviderPresetsList,
  PROVIDER_PRESETS,
  testCustomAiConfig,
  type AiModelTier,
  type CustomAiProvider,
  type RuntimeAiConfig,
} from '../../config/ai.js'
import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { generateSecureId } from '../../utils/opaqueId.js'
import { decryptSecret, encryptSecret, maskApiKey } from '../../utils/secretCrypto.js'
import { AiConfigModel } from './aiConfig.model.js'
import type {
  CreateAiConfigInput,
  TestAiConfigInput,
  UpdateAiConfigInput,
  UserAiModelDto,
  UserAiModelRow,
} from './settings.types.js'

function rowToRuntime(row: UserAiModelRow): RuntimeAiConfig {
  return {
    id: row.id,
    name: row.name,
    provider: row.provider as CustomAiProvider,
    model: row.model_name,
    apiKey: decryptSecret(row.api_key_encrypted),
    baseUrl: row.base_url || '',
    tier: row.tier === 'paid' ? 'paid' : 'free',
    supportsVision: Boolean(row.supports_vision),
  }
}

export const AiConfigService = {
  async list(userId?: string) {
    const uid = requireUserId(userId)
    const configs = await AiConfigModel.listByUser(uid)
    const active = configs.find((c) => c.isActive) || null
    return {
      configs,
      activeConfigId: active?.id || null,
      presets: getProviderPresetsList(),
    }
  },

  async create(userId: string | undefined, input: CreateAiConfigInput): Promise<UserAiModelDto> {
    const uid = requireUserId(userId)
    const preset = PROVIDER_PRESETS[input.provider]
    const existingCount = await AiConfigModel.countByUser(uid)
    const baseUrl = (input.baseUrl ?? preset.defaultBaseUrl ?? '').trim().replace(/\/+$/, '')

    if (input.provider === 'custom' && !baseUrl) {
      throw new HttpError(400, 'Base URL is required for Custom OpenAI-Compatible providers.')
    }

    const displayName = input.name?.trim() || `${preset.label} • ${input.modelName.trim()}`
    const created = await AiConfigModel.create({
      id: generateSecureId('aicfg'),
      userId: uid,
      name: displayName,
      provider: input.provider,
      modelName: input.modelName.trim(),
      apiKeyEncrypted: encryptSecret(input.apiKey),
      apiKeyHint: maskApiKey(input.apiKey),
      baseUrl,
      tier: input.tier || 'free',
      supportsVision:
        input.supportsVision !== undefined
          ? input.supportsVision
          : preset.defaultSupportsVision,
      isActive: input.isActive === true || existingCount === 0,
    })

    await cache.delByPrefix(`aiconfig:${uid}:`)
    return created
  },

  async update(
    id: string,
    userId: string | undefined,
    input: UpdateAiConfigInput
  ): Promise<UserAiModelDto> {
    const uid = requireUserId(userId)
    const existing = await AiConfigModel.findByIdForUser(id, uid)
    if (!existing) throw new HttpError(404, 'AI model configuration not found')

    const nextProvider = (input.provider || existing.provider) as CustomAiProvider
    const nextBaseUrl =
      input.baseUrl !== undefined
        ? input.baseUrl.trim().replace(/\/+$/, '')
        : existing.base_url

    if (nextProvider === 'custom' && !nextBaseUrl) {
      throw new HttpError(400, 'Base URL is required for Custom OpenAI-Compatible providers.')
    }

    const hasNewKey = Boolean(input.apiKey && input.apiKey.trim().length > 0)
    const updated = await AiConfigModel.update(id, uid, {
      name: input.name?.trim(),
      provider: input.provider,
      modelName: input.modelName?.trim(),
      apiKeyEncrypted: hasNewKey ? encryptSecret(input.apiKey!) : undefined,
      apiKeyHint: hasNewKey ? maskApiKey(input.apiKey!) : undefined,
      baseUrl: input.baseUrl !== undefined ? nextBaseUrl : undefined,
      tier: input.tier,
      supportsVision: input.supportsVision,
      isActive: input.isActive,
    })
    if (!updated) throw new HttpError(404, 'AI model configuration not found')

    await cache.delByPrefix(`aiconfig:${uid}:`)
    return updated
  },

  async activate(id: string, userId: string | undefined): Promise<UserAiModelDto> {
    const uid = requireUserId(userId)
    const updated = await AiConfigModel.activate(id, uid)
    if (!updated) throw new HttpError(404, 'AI model configuration not found')
    await cache.delByPrefix(`aiconfig:${uid}:`)
    return updated
  },

  async remove(
    id: string,
    userId: string | undefined
  ): Promise<{ success: boolean; id: string }> {
    const uid = requireUserId(userId)
    const deleted = await AiConfigModel.delete(id, uid)
    if (!deleted) throw new HttpError(404, 'AI model configuration not found')
    await cache.delByPrefix(`aiconfig:${uid}:`)
    return { success: true, id }
  },

  async testConfig(userId: string | undefined, input: TestAiConfigInput) {
    const uid = requireUserId(userId)
    let runtime: RuntimeAiConfig
    let configIdToRecord: string | null = null

    if (input.configId) {
      const row = await AiConfigModel.findByIdForUser(input.configId, uid)
      if (!row) throw new HttpError(404, 'AI model configuration not found')
      configIdToRecord = row.id
      const apiKey =
        input.apiKey && input.apiKey.trim()
          ? input.apiKey.trim()
          : decryptSecret(row.api_key_encrypted)
      runtime = {
        id: row.id,
        name: row.name,
        provider: (input.provider || row.provider) as CustomAiProvider,
        model: (input.modelName || row.model_name).trim(),
        apiKey,
        baseUrl: input.baseUrl !== undefined ? input.baseUrl : row.base_url,
        tier: (input.tier || row.tier) as AiModelTier,
        supportsVision: input.supportsVision ?? row.supports_vision,
      }
    } else {
      if (!input.provider || !input.modelName?.trim() || !input.apiKey?.trim()) {
        throw new HttpError(
          400,
          'Provider, model name, and API key are required to test the connection.'
        )
      }
      runtime = {
        provider: input.provider,
        model: input.modelName.trim(),
        apiKey: input.apiKey.trim(),
        baseUrl: input.baseUrl || PROVIDER_PRESETS[input.provider].defaultBaseUrl,
        tier: input.tier || 'free',
        supportsVision: input.supportsVision,
      }
    }

    const result = await testCustomAiConfig(runtime)
    if (configIdToRecord) {
      await AiConfigModel.recordTestResult(
        configIdToRecord,
        uid,
        result.ok ? 'ok' : 'error'
      ).catch(() => {})
      await cache.delByPrefix(`aiconfig:${uid}:`)
    }
    return result
  },

  async resolveRuntimeConfig(
    userId?: string | null,
    configId?: string | null
  ): Promise<RuntimeAiConfig | null> {
    if (!userId) return null
    const row = configId
      ? await AiConfigModel.findByIdForUser(configId, userId)
      : await AiConfigModel.findActiveForUser(userId)
    if (!row) return null
    try {
      return rowToRuntime(row)
    } catch (err) {
      console.warn(
        '[AiConfigService] Failed to decrypt stored API key:',
        err instanceof Error ? err.message : err
      )
      return null
    }
  },
}
