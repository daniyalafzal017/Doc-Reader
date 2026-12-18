import type { Request, Response } from 'express'
import { FolderService } from './folder.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import type {
  AddFolderMemberInput,
  CreateFolderInput,
  UpdateFolderInput,
} from './folder.types.js'

export const FolderController = {
  listByWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const folders = await FolderService.listByWorkspace(
      workspaceId,
      req.user?.id,
      pagination
    )
    res.json(folders)
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const creatorId = req.user?.id || 'usr-1'
    const folder = await FolderService.create(
      workspaceId,
      req.body as CreateFolderInput,
      creatorId,
      req.user?.name
    )
    res.status(201).json(folder)
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const folder = await FolderService.getById(folderId, req.user?.id)
    res.json(folder)
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const updated = await FolderService.update(
      folderId,
      req.body as UpdateFolderInput,
      req.user?.id,
      req.user?.name
    )
    res.json(updated)
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const result = await FolderService.delete(folderId, req.user?.id, req.user?.name)
    res.json(result)
  }),

  listDocuments: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const docs = await FolderService.listDocuments(folderId, pagination, req.user?.id)
    res.json(docs)
  }),

  listMembers: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const members = await FolderService.listMembers(folderId, pagination, req.user?.id)
    res.json(members)
  }),

  addMember: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const member = await FolderService.addMember(
      folderId,
      req.body as AddFolderMemberInput,
      req.user?.id,
      req.user?.name
    )
    res.status(201).json(member)
  }),

  updateMemberRole: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const userId = String(req.params.userId)
    const { role } = req.body as { role: string }
    const member = await FolderService.updateMemberRole(
      folderId,
      userId,
      role,
      req.user?.id,
      req.user?.name
    )
    res.json(member)
  }),

  removeMember: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const userId = String(req.params.userId)
    const result = await FolderService.removeMember(
      folderId,
      userId,
      req.user?.id,
      req.user?.name
    )
    res.json(result)
  }),
}
