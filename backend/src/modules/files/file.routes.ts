import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { FileController } from './file.controller.js'
import { uploadSingleFile } from '../../middlewares/upload.middleware.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  bulkDeleteFilesBodySchema,
  bulkMoveFilesBodySchema,
  searchFilesQuerySchema,
  updateFileBodySchema,
} from './file.validation.js'

export const filesRouter = Router()

filesRouter.use(requireAuth)
filesRouter.post('/upload', uploadSingleFile, FileController.upload)
filesRouter.get('/search', validate({ query: searchFilesQuerySchema }), FileController.search)
filesRouter.post(
  '/bulk-move',
  validate({ body: bulkMoveFilesBodySchema }),
  FileController.bulkMove
)
filesRouter.post(
  '/bulk-delete',
  validate({ body: bulkDeleteFilesBodySchema }),
  FileController.bulkDelete
)
filesRouter.get('/:fileId', FileController.getById)
filesRouter.patch('/:fileId', validate({ body: updateFileBodySchema }), FileController.update)
filesRouter.get('/:fileId/download-url', FileController.getDownloadUrl)
filesRouter.get('/:fileId/content', FileController.getContent)
filesRouter.delete('/:fileId', FileController.remove)
