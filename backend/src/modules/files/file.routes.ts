import { Router } from 'express'
import { FileController } from './file.controller.js'
import { uploadSingleFile } from '../../middlewares/upload.middleware.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  searchFilesQuerySchema,
  updateFileBodySchema,
} from './file.validation.js'

export const filesRouter = Router()

filesRouter.post('/upload', uploadSingleFile, FileController.upload)
filesRouter.get('/search', validate({ query: searchFilesQuerySchema }), FileController.search)
filesRouter.get('/:fileId', FileController.getById)
filesRouter.patch('/:fileId', validate({ body: updateFileBodySchema }), FileController.update)
filesRouter.get('/:fileId/download-url', FileController.getDownloadUrl)
filesRouter.get('/:fileId/content', FileController.getContent)
filesRouter.delete('/:fileId', FileController.remove)
