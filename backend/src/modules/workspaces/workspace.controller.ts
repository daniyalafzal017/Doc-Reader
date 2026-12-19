import type { Request, Response } from 'express'
import { WorkspaceService } from './workspace.service.js'
import { requireUserId } from '../../shared/auth/accessControl.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import {
  getRequestOriginBaseUrl,
  sendCachedImageResponse,
} from '../../utils/imageUpload.js'
import { parsePagination } from '../../utils/pagination.js'
import type {
  AddWorkspaceMemberInput,
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
} from './workspace.types.js'

export const WorkspaceController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.id
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const list = await WorkspaceService.listWorkspaces(userId, pagination)
    res.json(list)
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const ws = await WorkspaceService.getWorkspaceById(workspaceId, req.user?.id)
    res.json(ws)
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const ownerId = requireUserId(req.user?.id)
    const created = await WorkspaceService.createWorkspace(
      req.body as CreateWorkspaceInput,
      ownerId
    )
    res.status(201).json(created)
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const updated = await WorkspaceService.updateWorkspace(
      workspaceId,
      req.body as UpdateWorkspaceInput,
      req.user?.id
    )
    res.json(updated)
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const result = await WorkspaceService.deleteWorkspace(workspaceId, req.user?.id)
    res.json(result)
  }),

  bulkDelete: asyncHandler(async (req: Request, res: Response) => {
    const { workspaceIds } = req.body as { workspaceIds: string[] }
    const result = await WorkspaceService.bulkDeleteWorkspaces(
      workspaceIds,
      req.user?.id
    )
    res.json(result)
  }),

  listMembers: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const members = await WorkspaceService.listMembers(
      workspaceId,
      pagination,
      req.user?.id
    )
    res.json(members)
  }),

  addMember: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const members = await WorkspaceService.addMember(
      workspaceId,
      req.body as AddWorkspaceMemberInput,
      req.user?.id,
      req.user?.name
    )
    res.status(201).json(members)
  }),

  updateMemberRole: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const userId = String(req.params.userId)
    const { workspaceRole } = req.body as { workspaceRole: string }
    const members = await WorkspaceService.updateMemberRole(
      workspaceId,
      userId,
      workspaceRole,
      req.user?.id,
      req.user?.name
    )
    res.json(members)
  }),

  removeMember: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const userId = String(req.params.userId)
    const result = await WorkspaceService.removeMember(
      workspaceId,
      userId,
      req.user?.id,
      req.user?.name
    )
    res.json(result)
  }),

  leave: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const userId = requireUserId(req.user?.id)
    const result = await WorkspaceService.leaveWorkspace(workspaceId, userId)
    res.json(result)
  }),

  uploadAvatar: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const updated = await WorkspaceService.uploadWorkspaceImage(
      workspaceId,
      'avatar',
      req.file,
      getRequestOriginBaseUrl(req),
      req.user?.id
    )
    res.json(updated)
  }),

  removeAvatar: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const updated = await WorkspaceService.removeWorkspaceImage(
      workspaceId,
      'avatar',
      req.user?.id
    )
    res.json(updated)
  }),

  getAvatar: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const { buffer, contentType } = await WorkspaceService.getWorkspaceImageBuffer(
      workspaceId,
      'avatar'
    )
    sendCachedImageResponse(res, buffer, contentType)
  }),

  uploadCover: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const updated = await WorkspaceService.uploadWorkspaceImage(
      workspaceId,
      'cover',
      req.file,
      getRequestOriginBaseUrl(req),
      req.user?.id
    )
    res.json(updated)
  }),

  removeCover: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const updated = await WorkspaceService.removeWorkspaceImage(
      workspaceId,
      'cover',
      req.user?.id
    )
    res.json(updated)
  }),

  getCover: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const { buffer, contentType } = await WorkspaceService.getWorkspaceImageBuffer(
      workspaceId,
      'cover'
    )
    sendCachedImageResponse(res, buffer, contentType)
  }),
}
