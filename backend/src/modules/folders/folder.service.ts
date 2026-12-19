import { cache } from '../../config/redis.js'
import {
  deleteObject,
  getObjectBuffer,
  getPresignedDownloadUrl,
} from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import {
  hasFolderPermission,
  type FolderPermissionSet,
} from '../../shared/constants/roles.js'
import {
  assertFolderAccess,
  assertWorkspaceMember,
  requireUserId,
} from '../../shared/auth/accessControl.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { generateSecureId, sealResourceId } from '../../utils/opaqueId.js'
import {
  storeEntityImage,
  type EntityImageKind,
  type UploadedImageFile,
} from '../../utils/imageUpload.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { NotificationService } from '../notifications/notification.service.js'
import { UserModel } from '../users/user.model.js'
import { WorkspaceModel } from '../workspaces/workspace.model.js'
import { FolderModel } from './folder.model.js'
import type {
  AddFolderMemberInput,
  CreateFolderInput,
  FolderDocumentSummaryDto,
  FolderDto,
  FolderMemberDto,
  FolderRow,
  UpdateFolderInput,
} from './folder.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

async function assertFolderPermission(
  folderId: string,
  actingUserId: string | undefined,
  permission: keyof FolderPermissionSet,
  errorMessage: string
): Promise<FolderRow> {
  const uid = requireUserId(actingUserId)
  const folder = await FolderModel.findRawById(folderId)
  if (!folder) throw new HttpError(404, 'Folder not found')

  // Folder creator always holds full permissions in the folder
  if (folder.creator_id === uid) {
    return folder
  }

  const role = await FolderModel.resolveUserRole(folderId, uid)
  if (!hasFolderPermission(role, permission)) {
    throw new HttpError(403, errorMessage)
  }

  return folder
}

export const FolderService = {
  async listByWorkspace(
    workspaceId: string,
    currentUserId?: string,
    params: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<FolderDto>> {
    const uid = requireUserId(currentUserId)
    await assertWorkspaceMember(workspaceId, uid)
    const key = `folders:ws:${workspaceId}:${uid}:p${params.page}:l${params.limit}:s${params.search || ''}`
    return cache.getOrSet(key, 30, async () => {
      const { items, total } = await FolderModel.findByWorkspaceId(
        workspaceId,
        uid,
        params
      )
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })
  },

  async getById(folderId: string, currentUserId?: string): Promise<FolderDto> {
    const uid = requireUserId(currentUserId)
    await assertFolderAccess(folderId, uid, 'canViewFiles')
    const key = `folders:detail:${folderId}:${uid}`
    return cache.getOrSet(key, 30, async () => {
      const folder = await FolderModel.findById(folderId, uid)
      if (!folder) throw new HttpError(404, 'Folder not found')
      return folder
    })
  },

  async create(
    workspaceId: string,
    input: CreateFolderInput,
    creatorId: string,
    creatorName?: string
  ): Promise<FolderDto> {
    const uid = requireUserId(creatorId)
    await assertWorkspaceMember(workspaceId, uid)
    const ws = await WorkspaceModel.findById(workspaceId, uid)
    if (!ws) throw new HttpError(404, 'Workspace not found')

    const id = generateSecureId('f')
    await FolderModel.create({
      id,
      workspaceId,
      name: input.name,
      description: input.description || '',
      isPrivate: Boolean(input.isPrivate),
      creatorId: uid,
    })

    if (input.members && input.members.length > 0) {
      for (const m of input.members) {
        if (m.userId || m.email) {
          await this.addMember(
            id,
            {
              userId: m.userId,
              email: m.email,
              role: m.role || 'viewer',
            },
            creatorId,
            creatorName
          ).catch(() => {})
        }
      }
    }

    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')

    if (!input.isPrivate) {
      await NotificationService.notifyWorkspaceUsers(workspaceId, {
        actorUserId: creatorId,
        actorName: creatorName || 'Workspace Member',
        workspaceId,
        folderId: id,
        entityType: 'folder',
        entityId: id,
        eventType: 'folder.created',
        title: `New folder "${input.name}"`,
        message: `${creatorName || 'A teammate'} created folder "${input.name}" in ${ws.name}.`,
      }).catch(() => {})
    }

    return (await FolderModel.findById(id, creatorId))!
  },

  async update(
    folderId: string,
    input: UpdateFolderInput,
    currentUserId?: string,
    actingUserName?: string
  ): Promise<FolderDto> {
    await assertFolderPermission(
      folderId,
      currentUserId,
      'canManageFolder',
      'Only the folder creator can update this folder.'
    )

    const updated = await FolderModel.update(folderId, input)
    if (!updated) throw new HttpError(404, `Folder not found: ${folderId}`)

    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')

    await NotificationService.notifyFolderUsers(folderId, {
      actorUserId: currentUserId || null,
      actorName: actingUserName || 'Folder Creator',
      workspaceId: updated.workspace_id,
      folderId,
      entityType: 'folder',
      entityId: folderId,
      eventType: 'folder.updated',
      title: `Folder "${updated.name}" updated`,
      message: `${actingUserName || 'Folder creator'} updated details for "${updated.name}".`,
    }).catch(() => {})

    return (await FolderModel.findById(folderId, currentUserId))!
  },

  async delete(
    folderId: string,
    currentUserId?: string,
    actingUserName?: string
  ): Promise<{ success: boolean; id: string }> {
    const folder = await assertFolderPermission(
      folderId,
      currentUserId,
      'canManageFolder',
      'Only the folder creator can delete this folder.'
    )

    const recipientsBeforeDelete = await FolderModel.findMemberUserIds(folderId)

    const deleted = await FolderModel.delete(folderId)
    if (!deleted) throw new HttpError(404, `Folder not found: ${folderId}`)

    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('storage:')

    await NotificationService.notifyUsers({
      recipientUserIds: recipientsBeforeDelete,
      actorUserId: currentUserId || null,
      actorName: actingUserName || 'Folder Creator',
      workspaceId: folder.workspace_id,
      folderId,
      entityType: 'folder',
      entityId: folderId,
      eventType: 'folder.deleted',
      title: `Folder "${folder.name}" deleted`,
      message: `${actingUserName || 'Folder creator'} deleted folder "${folder.name}".`,
    }).catch(() => {})

    return { success: true, id: folderId }
  },

  async listDocuments(
    folderId: string,
    params: PaginationParams = DEFAULT_PAGINATION,
    currentUserId?: string
  ): Promise<PaginatedResponse<FolderDocumentSummaryDto>> {
    await assertFolderPermission(
      folderId,
      currentUserId,
      'canViewFiles',
      'You do not have access to this folder.'
    )
    const key = `folders:docs:${folderId}:p${params.page}:l${params.limit}:s${params.search || ''}`
    const pageData = await cache.getOrSet(key, 20, async () => {
      const { items, total } = await FolderModel.findDocuments(folderId, params)
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })

    const withUrls = await Promise.all(
      pageData.data.map(async (item) => {
        if (!item.storageKey || !item.storageBucket) return item
        const downloadUrl = await getPresignedDownloadUrl(
          item.storageKey,
          3600,
          item.storageBucket
        ).catch(() => undefined)
        return downloadUrl ? { ...item, downloadUrl } : item
      })
    )

    return {
      ...pageData,
      data: withUrls,
    }
  },

  async listMembers(
    folderId: string,
    params: PaginationParams = DEFAULT_PAGINATION,
    currentUserId?: string
  ): Promise<PaginatedResponse<FolderMemberDto>> {
    await assertFolderPermission(
      folderId,
      currentUserId,
      'canViewFiles',
      'You do not have access to this folder.'
    )
    const key = `folders:members:${folderId}:p${params.page}:l${params.limit}:s${params.search || ''}`
    return cache.getOrSet(key, 30, async () => {
      const { items, total } = await FolderModel.findMembers(folderId, params)
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })
  },

  async addMember(
    folderId: string,
    input: AddFolderMemberInput,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<FolderMemberDto> {
    const folder = await assertFolderPermission(
      folderId,
      actingUserId,
      'canManageMembers',
      'Only the folder creator can manage folder members.'
    )

    let targetUserId = input.userId
    if (!targetUserId && input.email) {
      const user = await UserModel.findByEmail(input.email)
      if (!user) {
        throw new HttpError(404, `No user found with email: ${input.email}`)
      }
      targetUserId = user.id
    }
    if (!targetUserId) {
      throw new HttpError(400, 'Could not resolve user to add to folder')
    }

    // Ensure user belongs to parent workspace so they can access this folder in navigation
    await WorkspaceModel.upsertMember(folder.workspace_id, targetUserId, 'member')

    const assignedRole = input.role || 'viewer'
    const member = await FolderModel.upsertMember(
      folderId,
      targetUserId,
      assignedRole
    )
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')

    await NotificationService.notifyFolderUsers(folderId, {
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Folder Creator',
      workspaceId: folder.workspace_id,
      folderId,
      entityType: 'folder',
      entityId: folderId,
      eventType: 'folder.member_added',
      title: `Added to "${folder.name}"`,
      message: `${actingUserName || 'Folder creator'} granted ${member.name} (${assignedRole}) access to "${folder.name}".`,
      extraRecipientIds: [targetUserId],
      metadata: { targetUserId, role: assignedRole },
    }).catch(() => {})

    return member
  },

  async updateMemberRole(
    folderId: string,
    userId: string,
    role: string,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<FolderMemberDto> {
    const folder = await assertFolderPermission(
      folderId,
      actingUserId,
      'canManageMembers',
      'Only the folder creator can manage folder members.'
    )

    if (folder.creator_id === userId && role !== 'creator') {
      throw new HttpError(400, 'Cannot change the folder creator role.')
    }

    const member = await FolderModel.upsertMember(folderId, userId, role)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')

    await NotificationService.notifyUsers({
      recipientUserIds: [userId],
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Folder Creator',
      workspaceId: folder.workspace_id,
      folderId,
      entityType: 'folder',
      entityId: folderId,
      eventType: 'folder.member_role_updated',
      title: `Folder role updated in "${folder.name}"`,
      message: `${actingUserName || 'Folder creator'} updated your role in "${folder.name}" to ${role}.`,
      metadata: { targetUserId: userId, role },
    }).catch(() => {})

    return member
  },

  async removeMember(
    folderId: string,
    userId: string,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<{ success: boolean }> {
    const folder = await assertFolderPermission(
      folderId,
      actingUserId,
      'canManageMembers',
      'Only the folder creator can manage folder members.'
    )

    if (folder.creator_id === userId) {
      throw new HttpError(400, 'Cannot remove the folder creator from the folder.')
    }

    const removed = await FolderModel.removeMember(folderId, userId)
    if (!removed) throw new HttpError(404, 'Folder member not found')
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')

    await NotificationService.notifyUsers({
      recipientUserIds: [userId],
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Folder Creator',
      workspaceId: folder.workspace_id,
      folderId,
      entityType: 'folder',
      entityId: folderId,
      eventType: 'folder.member_removed',
      title: `Removed from "${folder.name}"`,
      message: `${actingUserName || 'Folder creator'} removed your access to "${folder.name}".`,
    }).catch(() => {})

    return { success: true }
  },

  async uploadFolderImage(
    folderId: string,
    kind: EntityImageKind,
    file: UploadedImageFile | undefined,
    originBaseUrl: string,
    actingUserId?: string
  ): Promise<FolderDto> {
    const folder = await assertFolderPermission(
      folderId,
      actingUserId,
      'canManageFolder',
      'Only the folder creator can update folder images.'
    )

    const previousKey =
      kind === 'avatar' ? folder.avatar_storage_key : folder.cover_storage_key
    const sealedFolderId = sealResourceId('fld', folderId)
    const { publicUrl, storageKey } = await storeEntityImage({
      prefix: 'folders',
      entityId: folderId,
      kind,
      file,
      originBaseUrl,
      apiPath: `/api/folders/${sealedFolderId}/${kind}`,
      previousStorageKey: previousKey,
    })

    await FolderModel.updateImage(folderId, kind, publicUrl, storageKey)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return (await FolderModel.findById(folderId, actingUserId))!
  },

  async removeFolderImage(
    folderId: string,
    kind: EntityImageKind,
    actingUserId?: string
  ): Promise<FolderDto> {
    const folder = await assertFolderPermission(
      folderId,
      actingUserId,
      'canManageFolder',
      'Only the folder creator can remove folder images.'
    )

    const previousKey =
      kind === 'avatar' ? folder.avatar_storage_key : folder.cover_storage_key
    if (previousKey) {
      await deleteObject(previousKey).catch(() => {})
    }

    await FolderModel.updateImage(folderId, kind, null, null)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return (await FolderModel.findById(folderId, actingUserId))!
  },

  async getFolderImageBuffer(
    folderId: string,
    kind: EntityImageKind
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const folder = await FolderModel.findRawById(folderId)
    if (!folder) throw new HttpError(404, `Folder not found: ${folderId}`)

    const key =
      kind === 'avatar' ? folder.avatar_storage_key : folder.cover_storage_key
    if (!key) {
      throw new HttpError(404, `No ${kind} image stored for folder ${folderId}`)
    }

    return getObjectBuffer(key)
  },

  async bulkMove(
    folderIds: string[],
    targetWorkspaceId: string,
    actingUserId?: string
  ): Promise<{
    movedCount: number
    skippedCount: number
    movedIds: string[]
    targetWorkspaceId: string
  }> {
    const uid = requireUserId(actingUserId)
    const uniqueIds = Array.from(new Set(folderIds.filter(Boolean)))
    await assertWorkspaceMember(targetWorkspaceId, uid)

    const movableIds: string[] = []
    let skippedCount = 0

    for (const folderId of uniqueIds) {
      const folder = await FolderModel.findRawById(folderId)
      if (!folder || folder.workspace_id === targetWorkspaceId) {
        skippedCount++
        continue
      }
      try {
        await assertFolderPermission(
          folderId,
          actingUserId,
          'canManageFolder',
          'Only the folder creator can move this folder.'
        )
        movableIds.push(folderId)
      } catch {
        skippedCount++
      }
    }

    if (movableIds.length > 0) {
      await FolderModel.moveFoldersToWorkspace(movableIds, targetWorkspaceId)
      await cache.delByPrefix('folders:')
      await cache.delByPrefix('workspaces:')
      await cache.delByPrefix('storage:')
    }

    return {
      movedCount: movableIds.length,
      skippedCount,
      movedIds: movableIds,
      targetWorkspaceId,
    }
  },

  async bulkDelete(
    folderIds: string[],
    actingUserId?: string,
    actingUserName?: string
  ): Promise<{
    deletedCount: number
    skippedCount: number
    deletedIds: string[]
    errors: string[]
  }> {
    const uniqueIds = Array.from(new Set(folderIds.filter(Boolean)))
    const deletedIds: string[] = []
    const errors: string[] = []

    for (const folderId of uniqueIds) {
      try {
        await this.delete(folderId, actingUserId, actingUserName)
        deletedIds.push(folderId)
      } catch (err) {
        errors.push(
          `${folderId}: ${err instanceof Error ? err.message : 'Unable to delete folder'}`
        )
      }
    }

    return {
      deletedCount: deletedIds.length,
      skippedCount: uniqueIds.length - deletedIds.length,
      deletedIds,
      errors,
    }
  },
}
