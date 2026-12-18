import { cache } from '../../config/redis.js'
import { deleteObject } from '../../config/storage.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { TrashModel } from './trash.model.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

export const TrashService = {
  async list(workspaceId = 'ws-1', params: PaginationParams = DEFAULT_PAGINATION) {
    const { items, total } = await TrashModel.findByWorkspace(workspaceId, params)
    return buildPaginatedResponse(items, total, params.page, params.limit)
  },

  async restore(itemId: string) {
    await TrashModel.restore(itemId)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('storage:')
    return { success: true }
  },

  async permanentDelete(itemId: string) {
    const deleted = await TrashModel.deletePermanent(itemId)
    if (deleted) {
      await deleteObject(deleted.storage_key, deleted.storage_bucket).catch(() => {})
    }
    await cache.delByPrefix('storage:')
    return { success: true }
  },

  async empty(workspaceId = 'ws-1') {
    const rows = await TrashModel.emptyWorkspace(workspaceId)
    await Promise.all(
      rows.map((r) => deleteObject(r.storage_key, r.storage_bucket).catch(() => {}))
    )
    await cache.delByPrefix('storage:')
    return { success: true, removedCount: rows.length }
  },
}
