import { cache } from '../../config/redis.js'
import { deleteObject, getObjectBuffer } from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import {
  assertWorkspaceAdmin,
  assertWorkspaceCreator,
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
import { WorkspaceModel } from './workspace.model.js'
import type {
  AddWorkspaceMemberInput,
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  WorkspaceDto,
  WorkspaceMemberDto,
} from './workspace.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

export const WorkspaceService = {
  async listWorkspaces(
    userId?: string,
    params: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<WorkspaceDto>> {
    const uid = requireUserId(userId)
    const cacheKey = `workspaces:list:${uid}:p${params.page}:l${params.limit}:s${params.search || ''}`
    return cache.getOrSet(cacheKey, 30, async () => {
      const { items, total } = await WorkspaceModel.findAll(uid, params)
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })
  },

  async getWorkspaceById(workspaceId: string, userId?: string): Promise<WorkspaceDto> {
    const uid = requireUserId(userId)
    await assertWorkspaceMember(workspaceId, uid)
    const cacheKey = `workspaces:detail:${workspaceId}:${uid}`
    return cache.getOrSet(cacheKey, 30, async () => {
      const ws = await WorkspaceModel.findById(workspaceId, uid)
      if (!ws) throw new HttpError(404, 'Workspace not found')
      return ws
    })
  },

  async createWorkspace(
    input: CreateWorkspaceInput,
    ownerId: string
  ): Promise<WorkspaceDto> {
    const uid = requireUserId(ownerId)
    const id = generateSecureId('ws')
    const defaultFolderId = generateSecureId('f')
    const slugBase = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const slug = `${slugBase || 'workspace'}-${id.slice(-5)}`

    const created = await WorkspaceModel.create({
      id,
      ownerId: uid,
      name: input.name,
      slug,
      description: input.description || 'Collaborative knowledge workspace',
      plan: input.plan || 'Pro Tenant',
      iconName: input.iconName || 'Layers',
      colorIndex: Math.floor(Math.random() * 3),
      defaultFolderId,
    })

    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return created
  },

  async updateWorkspace(
    workspaceId: string,
    input: UpdateWorkspaceInput,
    userId?: string
  ): Promise<WorkspaceDto> {
    const uid = requireUserId(userId)
    await assertWorkspaceAdmin(workspaceId, uid)
    const updated = await WorkspaceModel.update(workspaceId, input, uid)
    if (!updated) throw new HttpError(404, 'Workspace not found')
    await cache.delByPrefix('workspaces:')
    return updated
  },

  async deleteWorkspace(
    workspaceId: string,
    actingUserId?: string
  ): Promise<{ success: boolean; message: string; id: string }> {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceCreator(workspaceId, uid)
    const existing = await WorkspaceModel.findById(workspaceId, uid)
    if (!existing) throw new HttpError(404, 'Workspace not found')

    await WorkspaceModel.delete(workspaceId)
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return {
      success: true,
      id: workspaceId,
      message: `Workspace "${existing.name}" deleted.`,
    }
  },

  async listMembers(
    workspaceId: string,
    params: PaginationParams = DEFAULT_PAGINATION,
    actingUserId?: string
  ): Promise<PaginatedResponse<WorkspaceMemberDto>> {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceMember(workspaceId, uid)
    const cacheKey = `workspaces:members:${workspaceId}:p${params.page}:l${params.limit}:s${params.search || ''}`
    return cache.getOrSet(cacheKey, 30, async () => {
      const { items, total } = await WorkspaceModel.getMembers(workspaceId, params)
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })
  },

  async addMember(
    workspaceId: string,
    input: AddWorkspaceMemberInput,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<PaginatedResponse<WorkspaceMemberDto>> {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceAdmin(workspaceId, uid)
    const ws = await WorkspaceModel.findById(workspaceId, uid)
    if (!ws) throw new HttpError(404, 'Workspace not found')

    let targetUserId = input.userId
    if (!targetUserId && input.email) {
      const user = await UserModel.findByEmail(input.email)
      if (!user) {
        throw new HttpError(404, `No user found with email: ${input.email}`)
      }
      targetUserId = user.id
    }

    if (!targetUserId) {
      throw new HttpError(400, 'Could not resolve user to add')
    }

    const assignedRole = input.workspaceRole || 'member'
    await WorkspaceModel.upsertMember(workspaceId, targetUserId, assignedRole)
    await cache.delByPrefix('workspaces:')

    await NotificationService.notifyUsers({
      recipientUserIds: [targetUserId],
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Workspace Admin',
      workspaceId,
      entityType: 'workspace',
      entityId: workspaceId,
      eventType: 'workspace.member_added',
      title: `Added to "${ws.name}"`,
      message: `${actingUserName || 'A workspace admin'} added you to "${ws.name}" as ${assignedRole}.`,
      metadata: { workspaceRole: assignedRole },
    }).catch(() => {})

    return this.listMembers(workspaceId, DEFAULT_PAGINATION, uid)
  },

  async updateMemberRole(
    workspaceId: string,
    userId: string,
    workspaceRole: string,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<PaginatedResponse<WorkspaceMemberDto>> {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceAdmin(workspaceId, uid)
    await WorkspaceModel.upsertMember(workspaceId, userId, workspaceRole)
    await cache.delByPrefix('workspaces:')

    await NotificationService.notifyUsers({
      recipientUserIds: [userId],
      actorUserId: uid,
      actorName: actingUserName || 'Workspace Admin',
      workspaceId,
      entityType: 'workspace',
      entityId: workspaceId,
      eventType: 'workspace.member_role_updated',
      title: 'Workspace role updated',
      message: `${actingUserName || 'A workspace admin'} updated your workspace role to ${workspaceRole}.`,
      metadata: { workspaceRole },
    }).catch(() => {})

    return this.listMembers(workspaceId, DEFAULT_PAGINATION, uid)
  },

  async removeMember(
    workspaceId: string,
    userId: string,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<{ success: boolean }> {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceAdmin(workspaceId, uid)
    const ws = await WorkspaceModel.findById(workspaceId, uid)
    const removed = await WorkspaceModel.removeMember(workspaceId, userId)
    if (!removed) throw new HttpError(404, 'Workspace member not found')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')

    await NotificationService.notifyUsers({
      recipientUserIds: [userId],
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Workspace Admin',
      workspaceId,
      entityType: 'workspace',
      entityId: workspaceId,
      eventType: 'workspace.member_removed',
      title: `Removed from "${ws?.name || 'workspace'}"`,
      message: `${actingUserName || 'A workspace admin'} removed your access to "${ws?.name || 'this workspace'}".`,
    }).catch(() => {})

    return { success: true }
  },

  async leaveWorkspace(
    workspaceId: string,
    userId: string
  ): Promise<{ success: boolean; message: string }> {
    const ws = await WorkspaceModel.findById(workspaceId, userId)
    if (!ws) throw new HttpError(404, `Workspace not found: ${workspaceId}`)
    if (ws.ownerId === userId) {
      throw new HttpError(
        400,
        'Workspace creator cannot leave; delete the workspace or transfer ownership.'
      )
    }
    await WorkspaceModel.removeMember(workspaceId, userId)
    await cache.delByPrefix('workspaces:')
    return { success: true, message: `Left workspace "${ws.name}".` }
  },

  async uploadWorkspaceImage(
    workspaceId: string,
    kind: EntityImageKind,
    file: UploadedImageFile | undefined,
    originBaseUrl: string,
    actingUserId?: string
  ): Promise<WorkspaceDto> {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceAdmin(workspaceId, uid)
    const raw = await WorkspaceModel.findRawById(workspaceId)
    if (!raw) throw new HttpError(404, 'Workspace not found')

    const previousKey =
      kind === 'avatar' ? raw.avatar_storage_key : raw.cover_storage_key
    const sealedWsId = sealResourceId('ws', workspaceId)
    const { publicUrl, storageKey } = await storeEntityImage({
      prefix: 'workspaces',
      entityId: workspaceId,
      kind,
      file,
      originBaseUrl,
      apiPath: `/api/workspaces/${sealedWsId}/${kind}`,
      previousStorageKey: previousKey,
    })

    await WorkspaceModel.updateImage(workspaceId, kind, publicUrl, storageKey)
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return (await WorkspaceModel.findById(workspaceId, uid))!
  },

  async removeWorkspaceImage(
    workspaceId: string,
    kind: EntityImageKind,
    actingUserId?: string
  ): Promise<WorkspaceDto> {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceAdmin(workspaceId, uid)
    const raw = await WorkspaceModel.findRawById(workspaceId)
    if (!raw) throw new HttpError(404, 'Workspace not found')

    const previousKey =
      kind === 'avatar' ? raw.avatar_storage_key : raw.cover_storage_key
    if (previousKey) {
      await deleteObject(previousKey).catch(() => {})
    }

    await WorkspaceModel.updateImage(workspaceId, kind, null, null)
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return (await WorkspaceModel.findById(workspaceId, actingUserId))!
  },

  async getWorkspaceImageBuffer(
    workspaceId: string,
    kind: EntityImageKind
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const raw = await WorkspaceModel.findRawById(workspaceId)
    if (!raw) throw new HttpError(404, `Workspace not found: ${workspaceId}`)

    const key =
      kind === 'avatar' ? raw.avatar_storage_key : raw.cover_storage_key
    if (!key) {
      throw new HttpError(404, `No ${kind} image stored for workspace ${workspaceId}`)
    }

    return getObjectBuffer(key)
  },

  async bulkDeleteWorkspaces(
    workspaceIds: string[],
    actingUserId?: string
  ): Promise<{
    deletedCount: number
    skippedCount: number
    deletedIds: string[]
    errors: string[]
  }> {
    const uniqueIds = Array.from(new Set(workspaceIds.filter(Boolean)))
    const deletedIds: string[] = []
    const errors: string[] = []

    for (const workspaceId of uniqueIds) {
      try {
        await this.deleteWorkspace(workspaceId, actingUserId)
        deletedIds.push(workspaceId)
      } catch (err) {
        errors.push(
          `${workspaceId}: ${err instanceof Error ? err.message : 'Unable to delete workspace'}`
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
