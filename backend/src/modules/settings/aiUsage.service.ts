import { query } from '../../config/database.js'
import { BUILTIN_AI_CONFIG_ID } from '../../config/ai.js'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { AiConfigModel } from './aiConfig.model.js'
import { AiConfigService } from './aiConfig.service.js'

export interface AiUsageTotals {
  requests: number
  failedRequests: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
  /** Tokens that were estimated (~4 chars/token) because the provider did not report usage. */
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
  /** `live` = fetched from provider API; `unsupported` = provider has no quota endpoint. */
  status: 'live' | 'unsupported' | 'error'
  limit: number | null
  used: number | null
  remaining: number | null
  unit: 'credits' | 'tokens' | null
  note: string
  dashboardUrl?: string
}

const DASHBOARD_URLS: Record<string, string> = {
  openai: 'https://platform.openai.com/usage',
  anthropic: 'https://console.anthropic.com/settings/usage',
  gemini: 'https://aistudio.google.com/usage',
  groq: 'https://console.groq.com/dashboard/usage',
  openrouter: 'https://openrouter.ai/activity',
}

function clampDays(raw: unknown): number {
  const n = Number(raw)
  if (!Number.isFinite(n)) return 30
  return Math.min(365, Math.max(1, Math.round(n)))
}

export const AiUsageService = {
  async getSummary(userId: string | undefined, rawDays?: unknown): Promise<AiUsageSummary> {
    const uid = requireUserId(userId)
    const days = clampDays(rawDays)

    const [totalsRes, modelRes, dailyRes, list] = await Promise.all([
      query<{
        requests: number
        failed: number
        prompt: string
        completion: string
        estimated: string
      }>(
        `SELECT COUNT(*)::int AS requests,
                COUNT(*) FILTER (WHERE status = 'error')::int AS failed,
                COALESCE(SUM(prompt_tokens), 0)::text AS prompt,
                COALESCE(SUM(completion_tokens), 0)::text AS completion,
                COALESCE(SUM(CASE WHEN is_estimated THEN prompt_tokens + completion_tokens ELSE 0 END), 0)::text AS estimated
         FROM ai_usage_logs
         WHERE user_id = $1 AND created_at >= NOW() - make_interval(days => $2)`,
        [uid, days]
      ),
      query<{
        config_id: string | null
        provider: string
        model: string
        requests: number
        prompt: string
        completion: string
        last_used: string | null
      }>(
        `SELECT config_id, provider, model,
                COUNT(*)::int AS requests,
                COALESCE(SUM(prompt_tokens), 0)::text AS prompt,
                COALESCE(SUM(completion_tokens), 0)::text AS completion,
                MAX(created_at) AS last_used
         FROM ai_usage_logs
         WHERE user_id = $1 AND created_at >= NOW() - make_interval(days => $2)
         GROUP BY config_id, provider, model
         ORDER BY (COALESCE(SUM(prompt_tokens), 0) + COALESCE(SUM(completion_tokens), 0)) DESC
         LIMIT 50`,
        [uid, days]
      ),
      query<{ day: string; requests: number; tokens: string }>(
        `SELECT to_char(date_trunc('day', created_at), 'YYYY-MM-DD') AS day,
                COUNT(*)::int AS requests,
                COALESCE(SUM(prompt_tokens + completion_tokens), 0)::text AS tokens
         FROM ai_usage_logs
         WHERE user_id = $1 AND created_at >= NOW() - make_interval(days => $2)
         GROUP BY 1
         ORDER BY 1 ASC`,
        [uid, days]
      ),
      AiConfigService.list(uid),
    ])

    const nameById = new Map(list.configs.map((c) => [c.id, c.name]))
    const t = totalsRes.rows[0]
    const prompt = Number(t?.prompt || 0)
    const completion = Number(t?.completion || 0)

    return {
      rangeDays: days,
      totals: {
        requests: Number(t?.requests || 0),
        failedRequests: Number(t?.failed || 0),
        promptTokens: prompt,
        completionTokens: completion,
        totalTokens: prompt + completion,
        estimatedTokens: Number(t?.estimated || 0),
      },
      byModel: modelRes.rows.map((r) => {
        const configId = r.config_id || BUILTIN_AI_CONFIG_ID
        const p = Number(r.prompt || 0)
        const c = Number(r.completion || 0)
        return {
          configId,
          configName:
            nameById.get(configId) ||
            (r.config_id ? 'Removed model' : 'IntelliDocs Built-in AI'),
          provider: r.provider,
          model: r.model,
          isBuiltin: configId === BUILTIN_AI_CONFIG_ID,
          requests: Number(r.requests || 0),
          promptTokens: p,
          completionTokens: c,
          totalTokens: p + c,
          lastUsedAt: r.last_used,
        }
      }),
      daily: dailyRes.rows.map((r) => ({
        date: r.day,
        requests: Number(r.requests || 0),
        totalTokens: Number(r.tokens || 0),
      })),
    }
  },

  /**
   * Live provider quota (what the API key is allowed to spend). Only providers that expose
   * a quota endpoint can report it (OpenRouter today). Others point to the provider dashboard.
   */
  async getQuotas(userId: string | undefined): Promise<AiQuotaInfo[]> {
    const uid = requireUserId(userId)
    const configs = await AiConfigModel.listByUser(uid)

    return Promise.all(
      configs.map(async (cfg): Promise<AiQuotaInfo> => {
        const base = {
          configId: cfg.id,
          configName: cfg.name,
          provider: cfg.provider,
          dashboardUrl: DASHBOARD_URLS[cfg.provider],
        }
        if (cfg.provider !== 'openrouter') {
          return {
            ...base,
            status: 'unsupported',
            limit: null,
            used: null,
            remaining: null,
            unit: null,
            note: 'This provider does not expose quota via API. Check its dashboard for your granted limit.',
          }
        }
        try {
          const runtime = await AiConfigService.resolveRuntimeConfig(uid, cfg.id)
          if (!runtime) throw new Error('Unable to read stored API key')
          const res = await fetch('https://openrouter.ai/api/v1/key', {
            headers: { Authorization: `Bearer ${runtime.apiKey}` },
            signal: AbortSignal.timeout(8000),
          })
          if (!res.ok) throw new Error(`OpenRouter returned HTTP ${res.status}`)
          const json = (await res.json()) as {
            data?: {
              limit?: number | null
              usage?: number
              limit_remaining?: number | null
              is_free_tier?: boolean
            }
          }
          const d = json.data || {}
          return {
            ...base,
            status: 'live',
            limit: d.limit ?? null,
            used: d.usage ?? null,
            remaining: d.limit_remaining ?? null,
            unit: 'credits',
            note:
              d.limit == null
                ? `No spending cap on this key${d.is_free_tier ? ' (free tier)' : ''}.`
                : 'Credit limit granted to this API key.',
          }
        } catch (err) {
          return {
            ...base,
            status: 'error',
            limit: null,
            used: null,
            remaining: null,
            unit: null,
            note: err instanceof Error ? err.message : 'Failed to fetch quota',
          }
        }
      })
    )
  },
}
