import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { env } from '../config/environment.js'
import { unsealRequestBodyIds } from './opaqueId.middleware.js'

// Accept all file types (images, video, audio, PDFs, Office docs, archives, code, binaries)
const multerSingle = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
  },
}).single('file')

export function uploadSingleFile(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  multerSingle(req, res, (err: unknown) => {
    if (err) {
      next(err)
      return
    }
    unsealRequestBodyIds(req, res, next)
  })
}
