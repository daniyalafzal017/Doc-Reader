import type { Request, Response } from 'express'
import { FileService } from './file.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import type { SearchFilesInput, UpdateFileInput } from './file.types.js'

export const FileController = {
  upload: asyncHandler(async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      workspaceId?: string
      folderId?: string
      name?: string
      extension?: string
      mimeType?: string
      content?: string
      summary?: string
      tags?: string[] | string
    }

    const result = await FileService.upload(
      {
        workspaceId: body.workspaceId,
        folderId: body.folderId,
        name: req.file?.originalname || body.name,
        extension: body.extension,
        mimeType: req.file?.mimetype || body.mimeType,
        content: body.content,
        summary: body.summary,
        tags: body.tags,
        fileBuffer: req.file?.buffer,
      },
      req.user?.id,
      req.user?.name
    )

    res.status(201).json(result)
  }),

  search: asyncHandler(async (req: Request, res: Response) => {
    const queryInput = req.query as SearchFilesInput
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const files = await FileService.search(
      {
        ...queryInput,
        page: pagination.page,
        limit: pagination.limit,
        offset: pagination.offset,
        search: pagination.search,
      },
      req.user?.id
    )
    res.json(files)
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId)
    const file = await FileService.getById(fileId, req.user?.id)
    res.json(file)
  }),

  getDownloadUrl: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId)
    const payload = await FileService.getDownloadUrl(fileId, req.user?.id)
    res.json(payload)
  }),

  getContent: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId)
    const { buffer, contentType, fileName } = await FileService.getContent(
      fileId,
      req.user?.id
    )
    const safeName = fileName.replace(/"/g, '')
    res.setHeader('Content-Type', contentType)
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`)
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader('Cache-Control', 'private, max-age=300')
    res.send(buffer)
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId)
    const updated = await FileService.update(
      fileId,
      req.body as UpdateFileInput,
      req.user?.id,
      req.user?.name
    )
    res.json(updated)
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const fileId = String(req.params.fileId)
    const permanent = req.query.permanent === 'true'
    const result = await FileService.delete(
      fileId,
      permanent,
      req.user?.id,
      req.user?.name
    )
    res.json(result)
  }),

  bulkMove: asyncHandler(async (req: Request, res: Response) => {
    const { fileIds, targetFolderId } = req.body as {
      fileIds: string[]
      targetFolderId: string
    }
    const result = await FileService.bulkMove(
      fileIds,
      targetFolderId,
      req.user?.id,
      req.user?.name
    )
    res.json(result)
  }),

  bulkDelete: asyncHandler(async (req: Request, res: Response) => {
    const { fileIds, permanent } = req.body as {
      fileIds: string[]
      permanent?: boolean
    }
    const result = await FileService.bulkDelete(
      fileIds,
      Boolean(permanent),
      req.user?.id,
      req.user?.name
    )
    res.json(result)
  }),
}
