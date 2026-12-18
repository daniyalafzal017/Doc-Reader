import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { UserModel } from '../users/user.model.js'
import { WorkspaceModel } from './workspace.model.js'
import type {
  AddWorkspaceMemberInput,
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  WorkspaceDto,
  WorkspaceMemberDto,
} from './workspace.types.js'

export const WorkspaceService = {
  async listWorkspaces(userId?: string): Promise<WorkspaceDto[]> {
    const cacheKey = `workspaces:list:${userId || 'all'}`
    return cache.getOrSet(cacheKey, 30, () => WorkspaceModel.findAll(userId))
  },

  async getWorkspaceById(workspaceId: string, userId?: string): Promise<WorkspaceDto> {
    const cacheKey = `workspaces:detail:${workspaceId}:${userId || 'anon'}`
    return cache.getOrSet(cacheKey, 30, async () => {
      const ws = await WorkspaceModel.findById(workspaceId, userId)
      if (!ws) throw new HttpError(404, `Workspace not found: ${workspaceId}`)
      return ws
    })
  },

  async createWorkspace(
    input: CreateWorkspaceInput,
    ownerId: string
  ): Promise<WorkspaceDto> {
    const ts = Date.now()
    const id = `ws-${ts}`
    const slugBase = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const slug = `${slugBase || 'workspace'}-${ts.toString().slice(-5)}`

    const created = await WorkspaceModel.create({
      id,
      ownerId,
      name: input.name,
      slug,
      description: input.description || 'Collaborative knowledge workspace',
      plan: input.plan || 'Pro Tenant',
      iconName: input.iconName || 'Layers',
      colorIndex: ts % 3,
      defaultFolderId: `f-${ts}`,
    })

    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return created
  },

  async updateWorkspace(
    workspaceId: string,
    input: UpdateWorkspaceInput
  ): Promise<WorkspaceDto> {
    const updated = await WorkspaceModel.update(workspaceId, input)
    if (!updated) throw new HttpError(404, `Workspace not found: ${workspaceId}`)
    await cache.delByPrefix('workspaces:')
    return updated
  },

  async deleteWorkspace(
    workspaceId: string,
    actingUserId?: string
  ): Promise<{ success: boolean; message: string; id: string }> {
    const existing = await WorkspaceModel.findById(workspaceId, actingUserId)
    if (!existing) throw new HttpError(404, `Workspace not found: ${workspaceId}`)

    if (
      actingUserId &&
      existing.ownerId !== actingUserId &&
      existing.currentUserRole !== 'creator'
    ) {
      throw new HttpError(
        403,
        'Only the workspace creator can delete this workspace.'
      )
    }

    await WorkspaceModel.delete(workspaceId)
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return {
      success: true,
      id: workspaceId,
      message: `Workspace "${existing.name}" deleted.`,
    }
  },

  async listMembers(workspaceId: string): Promise<WorkspaceMemberDto[]> {
    const cacheKey = `workspaces:members:${workspaceId}`
    return cache.getOrSet(cacheKey, 30, () => WorkspaceModel.getMembers(workspaceId))
  },

  async addMember(
    workspaceId: string,
    input: AddWorkspaceMemberInput
  ): Promise<WorkspaceMemberDto[]> {
    const ws = await WorkspaceModel.findById(workspaceId)
    if (!ws) throw new HttpError(404, `Workspace not found: ${workspaceId}`)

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

    await WorkspaceModel.upsertMember(
      workspaceId,
      targetUserId,
      input.workspaceRole || 'member'
    )
    await cache.delByPrefix('workspaces:')
    return WorkspaceModel.getMembers(workspaceId)
  },

  async updateMemberRole(
    workspaceId: string,
    userId: string,
    workspaceRole: string
  ): Promise<WorkspaceMemberDto[]> {
    await WorkspaceModel.upsertMember(workspaceId, userId, workspaceRole)
    await cache.delByPrefix('workspaces:')
    return WorkspaceModel.getMembers(workspaceId)
  },

  async removeMember(workspaceId: string, userId: string): Promise<{ success: boolean }> {
    const removed = await WorkspaceModel.removeMember(workspaceId, userId)
    if (!removed) throw new HttpError(404, 'Workspace member not found')
    await cache.delByPrefix('workspaces:')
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
}
