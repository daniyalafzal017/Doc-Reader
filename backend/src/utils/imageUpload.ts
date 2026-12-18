import type { Request, Response } from 'express'
import { deleteObject, uploadObject } from '../config/storage.js'
import { HttpError } from '../middlewares/error.middleware.js'
import { extractExtension } from './fileTypes.js'

export type EntityImageKind = 'avatar' | 'cover'

export interface UploadedImageFile {
  buffer: Buffer
  originalname: string
  mimetype: string
}

const MAX_ENTITY_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB

export function getRequestOriginBaseUrl(req: Request): string {
  const host = req.get('host') || 'localhost:8000'
  return `${req.protocol}://${host}`
}

export function assertValidImageFile(
  file: UploadedImageFile | undefined,
  kind: EntityImageKind
): UploadedImageFile {
  if (!file || !file.buffer || file.buffer.byteLength === 0) {
    throw new HttpError(400, `Please attach an image file for the ${kind}.`)
  }
  if (!file.mimetype.startsWith('image/')) {
    throw new HttpError(400, 'Only image files (PNG, JPG, WebP, GIF, SVG) are allowed.')
  }
  if (file.buffer.byteLength > MAX_ENTITY_IMAGE_BYTES) {
    throw new HttpError(400, 'Image size must be 10 MB or smaller.')
  }
  return file
}

export async function storeEntityImage(params: {
  prefix: string
  entityId: string
  kind: EntityImageKind
  file: UploadedImageFile | undefined
  originBaseUrl: string
  apiPath: string
  previousStorageKey?: string | null
}): Promise<{ publicUrl: string; storageKey: string }> {
  const validFile = assertValidImageFile(params.file, params.kind)
  const ext = extractExtension(validFile.originalname || `${params.kind}.webp`) || 'webp'
  const ts = Date.now()
  const storageKey = `${params.prefix}/${params.entityId}/${params.kind}-${ts}.${ext}`

  await uploadObject({
    key: storageKey,
    body: validFile.buffer,
    contentType: validFile.mimetype,
  })

  if (params.previousStorageKey && params.previousStorageKey !== storageKey) {
    await deleteObject(params.previousStorageKey).catch(() => {})
  }

  const cleanOrigin = params.originBaseUrl.replace(/\/+$/, '')
  const publicUrl = `${cleanOrigin}${params.apiPath}?v=${ts}`
  return { publicUrl, storageKey }
}

export function sendCachedImageResponse(
  res: Response,
  buffer: Buffer,
  contentType: string
): void {
  res.setHeader('Content-Type', contentType)
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
  res.send(buffer)
}
