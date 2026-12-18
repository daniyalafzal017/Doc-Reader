import multer from 'multer'

// Accept all file types (images, video, audio, PDFs, Office docs, archives, code, binaries)
export const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max per upload
  },
}).single('file')
