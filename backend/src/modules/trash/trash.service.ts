import { cache } from '../../config/redis.js'
import { deleteObject } from '../../config/storage.js'
import { TrashModel } from './trash.model.js'

export const TrashService = {
  async list(workspaceId = 'ws-1') {
    return TrashModel.findByWorkspace(workspaceId)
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
