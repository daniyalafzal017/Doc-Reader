import multer from 'multer'
import { env } from '../config/environment.js'

// Accept all file types (images, video, audio, PDFs, Office docs, archives, code, binaries)
export const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxUploadMb * 1024 * 1024,
  },
}).single('file')
