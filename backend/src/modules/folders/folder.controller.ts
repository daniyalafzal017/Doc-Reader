import type { Request, Response } from 'express'
import { FolderService } from './folder.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import type {
  AddFolderMemberInput,
  CreateFolderInput,
  UpdateFolderInput,
} from './folder.types.js'

export const FolderController = {
  listByWorkspace: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const folders = await FolderService.listByWorkspace(workspaceId, req.user?.id)
    res.json(folders)
  }),

  create: asyncHandler(async (req: Request, res: Response) => {
    const workspaceId = String(req.params.workspaceId)
    const creatorId = req.user?.id || 'usr-1'
    const folder = await FolderService.create(
      workspaceId,
      req.body as CreateFolderInput,
      creatorId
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
      req.user?.id
    )
    res.json(updated)
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const result = await FolderService.delete(folderId)
    res.json(result)
  }),

  listDocuments: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const docs = await FolderService.listDocuments(folderId)
    res.json(docs)
  }),

  listMembers: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const members = await FolderService.listMembers(folderId)
    res.json(members)
  }),

  addMember: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const member = await FolderService.addMember(
      folderId,
      req.body as AddFolderMemberInput
    )
    res.status(201).json(member)
  }),

  updateMemberRole: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const userId = String(req.params.userId)
    const { role } = req.body as { role: string }
    const member = await FolderService.updateMemberRole(folderId, userId, role)
    res.json(member)
  }),

  removeMember: asyncHandler(async (req: Request, res: Response) => {
    const folderId = String(req.params.folderId)
    const userId = String(req.params.userId)
    const result = await FolderService.removeMember(folderId, userId)
    res.json(result)
  }),
}
