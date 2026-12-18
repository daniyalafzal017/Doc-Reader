import { env } from '../../config/environment.js'
import { cache } from '../../config/redis.js'
import {
  deleteObject,
  getPresignedDownloadUrl,
  uploadObject,
} from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { hasFolderPermission } from '../../shared/constants/roles.js'
import type { PaginatedResponse } from '../../shared/types/common.types.js'
import { classifyFileCategory, extractExtension } from '../../utils/fileTypes.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { FolderModel } from '../folders/folder.model.js'
import { FileModel, toFileDto } from './file.model.js'
import type {
  FileDto,
  SearchFilesInput,
  UpdateFileInput,
  UploadFileInput,
} from './file.types.js'

export const FileService = {
  async upload(input: UploadFileInput, actingUserId?: string): Promise<FileDto> {
    const folderId = input.folderId || 'f-only-me'
    const folder = await FolderModel.findRawById(folderId)

    let workspaceId = input.workspaceId
    if (!workspaceId) {
      workspaceId = folder?.workspace_id || 'ws-1'
    }

    if (actingUserId && folder) {
      const role = await FolderModel.getMemberRole(folderId, actingUserId)
      if (role && !hasFolderPermission(role, 'canUploadFiles')) {
        throw new HttpError(
          403,
          `Folder role "${role}" does not have permission to upload files.`
        )
      }
    }

    const fileBuffer = input.fileBuffer
      ? input.fileBuffer
      : Buffer.from(input.content || '', 'utf-8')

    const fileName = input.name || `file-${Date.now()}.txt`
    const extension = extractExtension(fileName, input.extension)
    const mimeType = input.mimeType || 'application/octet-stream'
    const fileCategory = classifyFileCategory(extension, mimeType)

    const fileId = `doc-${Date.now()}`
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
    const storageKey = `workspaces/${workspaceId}/folders/${folderId}/${fileId}-${safeName}`

    const uploaded = await uploadObject({
      key: storageKey,
      body: fileBuffer,
      contentType: mimeType,
      bucket: env.storageBucket,
    })

    const tags = Array.isArray(input.tags)
      ? input.tags
      : typeof input.tags === 'string' && input.tags.trim()
        ? input.tags.split(',').map((t) => t.trim())
        : []

    const row = await FileModel.insert({
      id: fileId,
      workspaceId,
      folderId,
      name: fileName,
      extension,
      fileCategory,
      sizeBytes: fileBuffer.byteLength,
      mimeType,
      storageBucket: uploaded.bucket,
      storageKey: uploaded.key,
      summary:
        input.summary ||
        `Uploaded ${fileName} (${fileCategory.toUpperCase()}) to Neon Object Storage`,
      tags,
      authorId: actingUserId || 'usr-1',
    })

    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('storage:')
    return toFileDto(row)
  },

  async getById(fileId: string): Promise<FileDto> {
    const row = await FileModel.findById(fileId)
    if (!row) throw new HttpError(404, `File not found: ${fileId}`)
    const downloadUrl = await getPresignedDownloadUrl(
      row.storage_key,
      3600,
      row.storage_bucket
    )
    return toFileDto(row, downloadUrl)
  },

  async getDownloadUrl(fileId: string) {
    const row = await FileModel.findById(fileId)
    if (!row) throw new HttpError(404, `File not found: ${fileId}`)
    const expiresIn = 3600
    const url = await getPresignedDownloadUrl(
      row.storage_key,
      expiresIn,
      row.storage_bucket
    )
    return {
      id: row.id,
      name: row.name,
      bucket: row.storage_bucket,
      key: row.storage_key,
      fileCategory: row.file_category,
      expiresIn,
      url,
    }
  },

  async search(params: SearchFilesInput): Promise<PaginatedResponse<FileDto>> {
    const page = params.page ?? 1
    const limit = params.limit ?? 20
    const { items, total } = await FileModel.search({ ...params, page, limit })
    return buildPaginatedResponse(
      items.map((r) => toFileDto(r)),
      total,
      page,
      limit
    )
  },

  async update(
    fileId: string,
    input: UpdateFileInput,
    actingUserId?: string
  ): Promise<FileDto> {
    const existing = await FileModel.findById(fileId)
    if (!existing) throw new HttpError(404, `File not found: ${fileId}`)

    if (actingUserId) {
      const role = await FolderModel.getMemberRole(existing.folder_id, actingUserId)
      if (role && !hasFolderPermission(role, 'canEditFiles')) {
        throw new HttpError(
          403,
          `Folder role "${role}" does not have permission to edit files.`
        )
      }
    }

    const updated = await FileModel.update(fileId, input)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    return toFileDto(updated!)
  },

  async delete(
    fileId: string,
    permanent: boolean,
    actingUserId?: string
  ): Promise<{ success: boolean; permanent: boolean; id: string }> {
    const existing = await FileModel.findById(fileId)
    if (!existing) throw new HttpError(404, `File not found: ${fileId}`)

    if (actingUserId) {
      const role = await FolderModel.getMemberRole(existing.folder_id, actingUserId)
      if (role && !hasFolderPermission(role, 'canDeleteFiles')) {
        throw new HttpError(
          403,
          `Folder role "${role}" does not have permission to delete files.`
        )
      }
    }

    if (permanent) {
      await deleteObject(existing.storage_key, existing.storage_bucket)
      await FileModel.hardDelete(
        existing.id,
        existing.workspace_id,
        Number(existing.size_bytes || 0)
      )
    } else {
      await FileModel.softDelete(existing.id)
    }

    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('storage:')
    return { success: true, permanent, id: existing.id }
  },
}
