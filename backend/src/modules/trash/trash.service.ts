import { cache } from '../../config/redis.js'
import { deleteObject } from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import {
  assertFolderAccess,
  assertWorkspaceAdmin,
  assertWorkspaceMember,
  requireUserId,
} from '../../shared/auth/accessControl.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { FileModel } from '../files/file.model.js'
import { TrashModel } from './trash.model.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

export const TrashService = {
  async list(
    workspaceId: string,
    params: PaginationParams = DEFAULT_PAGINATION,
    actingUserId?: string
  ) {
    const uid = requireUserId(actingUserId)
    if (!workspaceId) {
      throw new HttpError(400, 'workspaceId is required')
    }
    await assertWorkspaceMember(workspaceId, uid)
    const { items, total } = await TrashModel.findByWorkspace(workspaceId, params)
    return buildPaginatedResponse(items, total, params.page, params.limit)
  },

  async restore(itemId: string, actingUserId?: string) {
    const uid = requireUserId(actingUserId)
    const doc = await FileModel.findById(itemId)
    if (!doc) throw new HttpError(404, 'Trash item not found')
    await assertFolderAccess(doc.folder_id, uid, 'canDeleteFiles')

    await TrashModel.restore(itemId)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('storage:')
    return { success: true }
  },

  async permanentDelete(itemId: string, actingUserId?: string) {
    const uid = requireUserId(actingUserId)
    const doc = await FileModel.findById(itemId)
    if (!doc) throw new HttpError(404, 'Trash item not found')
    await assertFolderAccess(doc.folder_id, uid, 'canDeleteFiles')

    const deleted = await TrashModel.deletePermanent(itemId)
    if (deleted) {
      await deleteObject(deleted.storage_key, deleted.storage_bucket).catch(() => {})
    }
    await cache.delByPrefix('storage:')
    return { success: true }
  },

  async empty(workspaceId: string, actingUserId?: string) {
    const uid = requireUserId(actingUserId)
    if (!workspaceId) {
      throw new HttpError(400, 'workspaceId is required')
    }
    await assertWorkspaceAdmin(workspaceId, uid)
    const rows = await TrashModel.emptyWorkspace(workspaceId)
    await Promise.all(
      rows.map((r) => deleteObject(r.storage_key, r.storage_bucket).catch(() => {}))
    )
    await cache.delByPrefix('storage:')
    return { success: true, removedCount: rows.length }
  },
}
