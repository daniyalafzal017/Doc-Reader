import { query } from '../../config/database.js'
import { formatBytes } from '../../utils/formatBytes.js'
import type { TrashItemDto } from './trash.types.js'

export const TrashModel = {
  async findByWorkspace(workspaceId: string): Promise<TrashItemDto[]> {
    const res = await query<{
      id: string
      name: string
      original_location: string
      deleted_at: string
      size_bytes: string
      type: string
    }>(
      `SELECT d.id, d.name, COALESCE(f.name, 'Workspace') AS original_location,
              d.deleted_at, d.size_bytes, UPPER(d.extension) AS type
       FROM documents d
       LEFT JOIN folders f ON f.id = d.folder_id
       WHERE d.workspace_id = $1 AND d.deleted_at IS NOT NULL
       ORDER BY d.deleted_at DESC`,
      [workspaceId]
    )
    return res.rows.map((r) => ({
      id: r.id,
      name: r.name,
      originalLocation: r.original_location,
      deletedAt: r.deleted_at,
      size: formatBytes(Number(r.size_bytes || 0)),
      type: r.type,
    }))
  },

  async restore(itemId: string): Promise<void> {
    await query(
      `UPDATE documents SET deleted_at = NULL, updated_at = NOW() WHERE id = $1`,
      [itemId]
    )
  },

  async deletePermanent(itemId: string) {
    const res = await query<{
      workspace_id: string
      size_bytes: string
      storage_bucket: string
      storage_key: string
    }>(
      `DELETE FROM documents WHERE id = $1
       RETURNING workspace_id, size_bytes, storage_bucket, storage_key`,
      [itemId]
    )
    const row = res.rows[0]
    if (row) {
      await query(
        `UPDATE workspaces
         SET storage_used_bytes = GREATEST(0, storage_used_bytes - $2), updated_at = NOW()
         WHERE id = $1`,
        [row.workspace_id, Number(row.size_bytes || 0)]
      )
    }
    return row || null
  },

  async emptyWorkspace(workspaceId: string) {
    const res = await query<{
      size_bytes: string
      storage_bucket: string
      storage_key: string
    }>(
      `DELETE FROM documents
       WHERE workspace_id = $1 AND deleted_at IS NOT NULL
       RETURNING size_bytes, storage_bucket, storage_key`,
      [workspaceId]
    )
    const totalFreed = res.rows.reduce((acc, r) => acc + Number(r.size_bytes || 0), 0)
    if (totalFreed > 0) {
      await query(
        `UPDATE workspaces
         SET storage_used_bytes = GREATEST(0, storage_used_bytes - $2), updated_at = NOW()
         WHERE id = $1`,
        [workspaceId, totalFreed]
      )
    }
    return res.rows
  },
}
