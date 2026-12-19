import { randomUUID } from 'node:crypto'
import { HttpError } from '../../middlewares/error.middleware.js'
import { hasFolderPermission } from '../../shared/constants/roles.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { FolderModel } from '../folders/folder.model.js'
import { AiChatModel } from './ai.chat.model.js'
import type { AiChatMessageDto, AiChatSessionDto } from './ai.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 30, offset: 0 }

function buildSessionTitleFromQuestion(question: string): string {
  const clean = question.replace(/\s+/g, ' ').trim()
  if (!clean) return 'New chat'
  return clean.length > 64 ? `${clean.slice(0, 61)}...` : clean
}

async function assertFolderViewAccess(folderId: string, userId: string) {
  const folder = await FolderModel.findRawById(folderId)
  if (!folder) throw new HttpError(404, `Folder not found: ${folderId}`)
  if (folder.creator_id !== userId) {
    const role = await FolderModel.resolveUserRole(folderId, userId)
    if (!hasFolderPermission(role, 'canViewFiles')) {
      throw new HttpError(403, 'You do not have access to this folder.')
    }
  }
  return folder
}

export const AiChatService = {
  async listSessions(
    userId: string,
    filters: { folderId?: string; workspaceId?: string },
    pagination: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<AiChatSessionDto>> {
    if (filters.folderId) {
      await assertFolderViewAccess(filters.folderId, userId)
    }
    const { items, total } = await AiChatModel.listSessions({
      userId,
      folderId: filters.folderId,
      workspaceId: filters.workspaceId,
      limit: pagination.limit,
      offset: pagination.offset,
    })
    return buildPaginatedResponse(items, total, pagination.page, pagination.limit)
  },

  async createSession(
    userId: string,
    input: { folderId: string; workspaceId?: string; title?: string }
  ): Promise<AiChatSessionDto> {
    const folder = await assertFolderViewAccess(input.folderId, userId)
    const id = `chat-${Date.now()}-${randomUUID().slice(0, 6)}`
    return AiChatModel.createSession({
      id,
      userId,
      workspaceId: input.workspaceId || folder.workspace_id,
      folderId: input.folderId,
      title: input.title?.trim() || 'New chat',
    })
  },

  async getMessages(
    sessionId: string,
    userId: string,
    pagination: PaginationParams = { page: 1, limit: 100, offset: 0 }
  ): Promise<{ session: AiChatSessionDto } & PaginatedResponse<AiChatMessageDto>> {
    const session = await AiChatModel.findSessionById(sessionId)
    if (!session) throw new HttpError(404, `Chat session not found: ${sessionId}`)
    if (session.userId !== userId) {
      throw new HttpError(403, 'You do not have access to this chat session.')
    }
    await assertFolderViewAccess(session.folderId, userId)

    const { items, total } = await AiChatModel.listMessages(
      sessionId,
      pagination.limit,
      pagination.offset
    )
    return {
      session,
      ...buildPaginatedResponse(items, total, pagination.page, pagination.limit),
    }
  },

  async deleteSession(sessionId: string, userId: string): Promise<{ success: boolean; id: string }> {
    const deleted = await AiChatModel.deleteSession(sessionId, userId)
    if (!deleted) {
      throw new HttpError(404, `Chat session not found: ${sessionId}`)
    }
    return { success: true, id: sessionId }
  },

  async ensureSessionForRag(params: {
    sessionId?: string
    folderId?: string
    workspaceId: string
    userId: string
    firstQuestion: string
  }): Promise<AiChatSessionDto | null> {
    if (params.sessionId) {
      const existing = await AiChatModel.findSessionById(params.sessionId)
      if (!existing) {
        throw new HttpError(404, `Chat session not found: ${params.sessionId}`)
      }
      if (existing.userId !== params.userId) {
        throw new HttpError(403, 'You do not have access to this chat session.')
      }
      if (params.folderId && existing.folderId !== params.folderId) {
        throw new HttpError(400, 'Chat session does not belong to this folder.')
      }
      return existing
    }

    if (!params.folderId) return null

    const title = buildSessionTitleFromQuestion(params.firstQuestion)
    const id = `chat-${Date.now()}-${randomUUID().slice(0, 6)}`
    return AiChatModel.createSession({
      id,
      userId: params.userId,
      workspaceId: params.workspaceId,
      folderId: params.folderId,
      title,
    })
  },
}
