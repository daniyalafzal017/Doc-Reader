import { query } from '../../config/database.js'
import type { AdminOverviewDto } from './admin.types.js'

export const AdminModel = {
  async getOverview(): Promise<AdminOverviewDto> {
    const [wsCount, userCount, folderCount, docStats, aiStats] = await Promise.all([
      query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM workspaces`),
      query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM user_profiles`),
      query<{ count: string }>(`SELECT COUNT(*)::text AS count FROM folders`),
      query<{ count: string; bytes: string }>(
        `SELECT COUNT(*)::text AS count, COALESCE(SUM(size_bytes), 0)::text AS bytes
         FROM documents WHERE deleted_at IS NULL`
      ),
      query<{ calls: string; tokens: string }>(
        `SELECT COUNT(*)::text AS calls,
                COALESCE(SUM(prompt_tokens + completion_tokens), 0)::text AS tokens
         FROM ai_usage_logs`
      ),
    ])

    return {
      tenantsCount: Number(wsCount.rows[0]?.count || 0),
      usersCount: Number(userCount.rows[0]?.count || 0),
      foldersCount: Number(folderCount.rows[0]?.count || 0),
      documentsCount: Number(docStats.rows[0]?.count || 0),
      storageBytes: Number(docStats.rows[0]?.bytes || 0),
      aiCallsCount: Number(aiStats.rows[0]?.calls || 0),
      aiTokensCount: Number(aiStats.rows[0]?.tokens || 0),
    }
  },
}
