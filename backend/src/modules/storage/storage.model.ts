import { query } from '../../config/database.js'

export const StorageModel = {
  async getUsageStats(workspaceId?: string, userId?: string) {
    const wsRes = workspaceId
      ? await query<{ storage_quota_bytes: string }>(
          `SELECT storage_quota_bytes FROM workspaces WHERE id = $1 LIMIT 1`,
          [workspaceId]
        )
      : await query<{ storage_quota_bytes: string }>(
          `SELECT COALESCE(SUM(w.storage_quota_bytes), 53687091200)::text AS storage_quota_bytes
           FROM workspaces w
           WHERE w.owner_id = $1
              OR EXISTS (
                SELECT 1 FROM workspace_members wm
                WHERE wm.workspace_id = w.id AND wm.user_id = $1
              )`,
          [userId || '']
        )

    const docsRes = workspaceId
      ? await query<{
          total_bytes: string
          docs_count: string
          trash_bytes: string
          doc_bytes: string
          media_bytes: string
          other_bytes: string
        }>(
          `SELECT
             COALESCE(SUM(size_bytes) FILTER (WHERE deleted_at IS NULL), 0)::text AS total_bytes,
             COUNT(*) FILTER (WHERE deleted_at IS NULL)::text AS docs_count,
             COALESCE(SUM(size_bytes) FILTER (WHERE deleted_at IS NOT NULL), 0)::text AS trash_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE deleted_at IS NULL AND file_category IN ('document', 'spreadsheet', 'presentation', 'ebook')), 0)::text AS doc_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE deleted_at IS NULL AND file_category IN ('image', 'video', 'audio')), 0)::text AS media_bytes,
             COALESCE(SUM(size_bytes) FILTER (WHERE deleted_at IS NULL AND file_category IN ('archive', 'code', 'other')), 0)::text AS other_bytes
           FROM documents WHERE workspace_id = $1`,
          [workspaceId]
        )
      : await query<{
          total_bytes: string
          docs_count: string
          trash_bytes: string
          doc_bytes: string
          media_bytes: string
          other_bytes: string
        }>(
          `SELECT
             COALESCE(SUM(d.size_bytes) FILTER (WHERE d.deleted_at IS NULL), 0)::text AS total_bytes,
             COUNT(*) FILTER (WHERE d.deleted_at IS NULL)::text AS docs_count,
             COALESCE(SUM(d.size_bytes) FILTER (WHERE d.deleted_at IS NOT NULL), 0)::text AS trash_bytes,
             COALESCE(SUM(d.size_bytes) FILTER (WHERE d.deleted_at IS NULL AND d.file_category IN ('document', 'spreadsheet', 'presentation', 'ebook')), 0)::text AS doc_bytes,
             COALESCE(SUM(d.size_bytes) FILTER (WHERE d.deleted_at IS NULL AND d.file_category IN ('image', 'video', 'audio')), 0)::text AS media_bytes,
             COALESCE(SUM(d.size_bytes) FILTER (WHERE d.deleted_at IS NULL AND d.file_category IN ('archive', 'code', 'other')), 0)::text AS other_bytes
           FROM documents d
           WHERE EXISTS (
             SELECT 1 FROM workspaces w
             WHERE w.id = d.workspace_id
               AND (
                 w.owner_id = $1
                 OR EXISTS (
                   SELECT 1 FROM workspace_members wm
                   WHERE wm.workspace_id = w.id AND wm.user_id = $1
                 )
               )
           )`,
          [userId || '']
        )

    return {
      quotaBytes: Number(wsRes.rows[0]?.storage_quota_bytes || 50 * 1024 * 1024 * 1024),
      usedBytes: Number(docsRes.rows[0]?.total_bytes || 0),
      docsCount: Number(docsRes.rows[0]?.docs_count || 0),
      trashBytes: Number(docsRes.rows[0]?.trash_bytes || 0),
      docBytes: Number(docsRes.rows[0]?.doc_bytes || 0),
      mediaBytes: Number(docsRes.rows[0]?.media_bytes || 0),
      otherBytes: Number(docsRes.rows[0]?.other_bytes || 0),
    }
  },
}
