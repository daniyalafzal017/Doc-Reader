import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { UserModel } from '../users/user.model.js'
import { WorkspaceModel } from '../workspaces/workspace.model.js'
import { FolderModel } from './folder.model.js'
import type {
  AddFolderMemberInput,
  CreateFolderInput,
  FolderDocumentSummaryDto,
  FolderDto,
  FolderMemberDto,
  UpdateFolderInput,
} from './folder.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

export const FolderService = {
  async listByWorkspace(
    workspaceId: string,
    currentUserId?: string,
    params: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<FolderDto>> {
    const key = `folders:ws:${workspaceId}:${currentUserId || 'anon'}:p${params.page}:l${params.limit}:s${params.search || ''}`
    return cache.getOrSet(key, 30, async () => {
      const { items, total } = await FolderModel.findByWorkspaceId(
        workspaceId,
        currentUserId,
        params
      )
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })
  },

  async getById(folderId: string, currentUserId?: string): Promise<FolderDto> {
    const key = `folders:detail:${folderId}:${currentUserId || 'anon'}`
    return cache.getOrSet(key, 30, async () => {
      const folder = await FolderModel.findById(folderId, currentUserId)
      if (!folder) throw new HttpError(404, `Folder not found: ${folderId}`)
      return folder
    })
  },

  async create(
    workspaceId: string,
    input: CreateFolderInput,
    creatorId: string
  ): Promise<FolderDto> {
    const ws = await WorkspaceModel.findById(workspaceId)
    if (!ws) throw new HttpError(404, `Workspace not found: ${workspaceId}`)

    const id = `f-${Date.now()}`
    await FolderModel.create({
      id,
      workspaceId,
      name: input.name,
      description: input.description || '',
      isPrivate: Boolean(input.isPrivate),
      creatorId,
    })

    if (input.members && input.members.length > 0) {
      for (const m of input.members) {
        if (m.userId || m.email) {
          await this.addMember(id, {
            userId: m.userId,
            email: m.email,
            role: m.role || 'viewer',
          }).catch(() => {})
        }
      }
    }

    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return (await FolderModel.findById(id, creatorId))!
  },

  async update(
    folderId: string,
    input: UpdateFolderInput,
    currentUserId?: string
  ): Promise<FolderDto> {
    const updated = await FolderModel.update(folderId, input)
    if (!updated) throw new HttpError(404, `Folder not found: ${folderId}`)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return (await FolderModel.findById(folderId, currentUserId))!
  },

  async delete(folderId: string): Promise<{ success: boolean; id: string }> {
    const deleted = await FolderModel.delete(folderId)
    if (!deleted) throw new HttpError(404, `Folder not found: ${folderId}`)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return { success: true, id: folderId }
  },

  async listDocuments(
    folderId: string,
    params: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<FolderDocumentSummaryDto>> {
    const key = `folders:docs:${folderId}:p${params.page}:l${params.limit}:s${params.search || ''}`
    return cache.getOrSet(key, 20, async () => {
      const { items, total } = await FolderModel.findDocuments(folderId, params)
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })
  },

  async listMembers(
    folderId: string,
    params: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<FolderMemberDto>> {
    const key = `folders:members:${folderId}:p${params.page}:l${params.limit}:s${params.search || ''}`
    return cache.getOrSet(key, 30, async () => {
      const { items, total } = await FolderModel.findMembers(folderId, params)
      return buildPaginatedResponse(items, total, params.page, params.limit)
    })
  },

  async addMember(
    folderId: string,
    input: AddFolderMemberInput
  ): Promise<FolderMemberDto> {
    const folder = await FolderModel.findRawById(folderId)
    if (!folder) throw new HttpError(404, `Folder not found: ${folderId}`)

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

    const member = await FolderModel.upsertMember(
      folderId,
      targetUserId,
      input.role || 'viewer'
    )
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return member
  },

  async updateMemberRole(
    folderId: string,
    userId: string,
    role: string
  ): Promise<FolderMemberDto> {
    const folder = await FolderModel.findRawById(folderId)
    if (!folder) throw new HttpError(404, `Folder not found: ${folderId}`)
    const member = await FolderModel.upsertMember(folderId, userId, role)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return member
  },

  async removeMember(
    folderId: string,
    userId: string
  ): Promise<{ success: boolean }> {
    const removed = await FolderModel.removeMember(folderId, userId)
    if (!removed) throw new HttpError(404, 'Folder member not found')
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return { success: true }
  },
}
