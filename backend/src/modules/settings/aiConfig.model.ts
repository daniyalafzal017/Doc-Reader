import { query } from '../../config/database.js'
import type { AiModelTier, CustomAiProvider } from '../../config/ai.js'
import type { UserAiModelDto, UserAiModelRow } from './settings.types.js'

const SAFE_COLUMNS = `
  id, user_id, name, provider, model_name, api_key_hint, base_url,
  tier, supports_vision, is_active, last_tested_at, last_test_status,
  created_at, updated_at
`

export function toUserAiModelDto(
  row: Omit<UserAiModelRow, 'api_key_encrypted'>
): UserAiModelDto {
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    provider: row.provider as CustomAiProvider,
    modelName: row.model_name,
    apiKeyHint: row.api_key_hint || '',
    baseUrl: row.base_url || '',
    tier: row.tier === 'paid' ? 'paid' : 'free',
    supportsVision: Boolean(row.supports_vision),
    isActive: Boolean(row.is_active),
    lastTestedAt: row.last_tested_at || null,
    lastTestStatus:
      row.last_test_status === 'ok' || row.last_test_status === 'error'
        ? row.last_test_status
        : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const AiConfigModel = {
  async listByUser(userId: string): Promise<UserAiModelDto[]> {
    const res = await query<Omit<UserAiModelRow, 'api_key_encrypted'>>(
      `SELECT ${SAFE_COLUMNS}
       FROM user_ai_models
       WHERE user_id = $1
       ORDER BY is_active DESC, created_at DESC`,
      [userId]
    )
    return res.rows.map(toUserAiModelDto)
  },

  async findByIdForUser(id: string, userId: string): Promise<UserAiModelRow | null> {
    const res = await query<UserAiModelRow>(
      `SELECT * FROM user_ai_models WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [id, userId]
    )
    return res.rows[0] || null
  },

  async findActiveForUser(userId: string): Promise<UserAiModelRow | null> {
    const res = await query<UserAiModelRow>(
      `SELECT * FROM user_ai_models
       WHERE user_id = $1 AND is_active = TRUE
       ORDER BY updated_at DESC
       LIMIT 1`,
      [userId]
    )
    return res.rows[0] || null
  },

  async countByUser(userId: string): Promise<number> {
    const res = await query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM user_ai_models WHERE user_id = $1`,
      [userId]
    )
    return Number(res.rows[0]?.count || 0)
  },

  async create(input: {
    id: string
    userId: string
    name: string
    provider: CustomAiProvider
    modelName: string
    apiKeyEncrypted: string
    apiKeyHint: string
    baseUrl: string
    tier: AiModelTier
    supportsVision: boolean
    isActive: boolean
  }): Promise<UserAiModelDto> {
    if (input.isActive) {
      await query(`UPDATE user_ai_models SET is_active = FALSE WHERE user_id = $1`, [
        input.userId,
      ])
    }
    const res = await query<Omit<UserAiModelRow, 'api_key_encrypted'>>(
      `INSERT INTO user_ai_models (
         id, user_id, name, provider, model_name, api_key_encrypted, api_key_hint,
         base_url, tier, supports_vision, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING ${SAFE_COLUMNS}`,
      [
        input.id,
        input.userId,
        input.name,
        input.provider,
        input.modelName,
        input.apiKeyEncrypted,
        input.apiKeyHint,
        input.baseUrl,
        input.tier,
        input.supportsVision,
        input.isActive,
      ]
    )
    return toUserAiModelDto(res.rows[0])
  },

  async update(
    id: string,
    userId: string,
    input: {
      name?: string
      provider?: CustomAiProvider
      modelName?: string
      apiKeyEncrypted?: string
      apiKeyHint?: string
      baseUrl?: string
      tier?: AiModelTier
      supportsVision?: boolean
      isActive?: boolean
    }
  ): Promise<UserAiModelDto | null> {
    if (input.isActive) {
      await query(
        `UPDATE user_ai_models SET is_active = FALSE WHERE user_id = $1 AND id <> $2`,
        [userId, id]
      )
    }
    const res = await query<Omit<UserAiModelRow, 'api_key_encrypted'>>(
      `UPDATE user_ai_models
       SET name = COALESCE($3, name),
           provider = COALESCE($4, provider),
           model_name = COALESCE($5, model_name),
           api_key_encrypted = COALESCE($6, api_key_encrypted),
           api_key_hint = COALESCE($7, api_key_hint),
           base_url = COALESCE($8, base_url),
           tier = COALESCE($9, tier),
           supports_vision = COALESCE($10, supports_vision),
           is_active = COALESCE($11, is_active),
           updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING ${SAFE_COLUMNS}`,
      [
        id,
        userId,
        input.name ?? null,
        input.provider ?? null,
        input.modelName ?? null,
        input.apiKeyEncrypted ?? null,
        input.apiKeyHint ?? null,
        input.baseUrl ?? null,
        input.tier ?? null,
        input.supportsVision ?? null,
        input.isActive ?? null,
      ]
    )
    return res.rows[0] ? toUserAiModelDto(res.rows[0]) : null
  },

  async activate(id: string, userId: string): Promise<UserAiModelDto | null> {
    const existing = await this.findByIdForUser(id, userId)
    if (!existing) return null
    await query(`UPDATE user_ai_models SET is_active = FALSE WHERE user_id = $1`, [userId])
    const res = await query<Omit<UserAiModelRow, 'api_key_encrypted'>>(
      `UPDATE user_ai_models
       SET is_active = TRUE, updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING ${SAFE_COLUMNS}`,
      [id, userId]
    )
    return res.rows[0] ? toUserAiModelDto(res.rows[0]) : null
  },

  async deactivateAll(userId: string): Promise<void> {
    await query(`UPDATE user_ai_models SET is_active = FALSE WHERE user_id = $1`, [userId])
  },

  async delete(id: string, userId: string, promoteNext = true): Promise<boolean> {
    const existing = await this.findByIdForUser(id, userId)
    if (!existing) return false
    await query(`DELETE FROM user_ai_models WHERE id = $1 AND user_id = $2`, [id, userId])
    if (existing.is_active && promoteNext) {
      await query(
        `UPDATE user_ai_models
         SET is_active = TRUE, updated_at = NOW()
         WHERE id = (
           SELECT id FROM user_ai_models
           WHERE user_id = $1
           ORDER BY updated_at DESC
           LIMIT 1
         )`,
        [userId]
      )
    }
    return true
  },

  async recordTestResult(
    id: string,
    userId: string,
    status: 'ok' | 'error'
  ): Promise<void> {
    await query(
      `UPDATE user_ai_models
       SET last_tested_at = NOW(), last_test_status = $3, updated_at = NOW()
       WHERE id = $1 AND user_id = $2`,
      [id, userId, status]
    )
  },
}
