import { env } from '../../config/environment.js'
import { cache } from '../../config/redis.js'
import {
  deleteObject,
  getObjectBuffer,
  getPresignedDownloadUrl,
  uploadObject,
} from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import {
  hasFolderPermission,
  type FolderPermissionSet,
} from '../../shared/constants/roles.js'
import {
  assertFolderAccess,
  requireUserId,
} from '../../shared/auth/accessControl.js'
import type { PaginatedResponse } from '../../shared/types/common.types.js'
import { classifyFileCategory, extractExtension } from '../../utils/fileTypes.js'
import { generateSecureId } from '../../utils/opaqueId.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { FolderModel } from '../folders/folder.model.js'
import { NotificationService } from '../notifications/notification.service.js'
import { AiAnalysisService } from '../ai/ai.analysis.service.js'
import { FileModel, toFileDto } from './file.model.js'
import type {
  FileDto,
  SearchFilesInput,
  UpdateFileInput,
  UploadFileInput,
} from './file.types.js'

async function verifyFolderFilePermission(
  folderId: string,
  actingUserId: string | undefined,
  permission: keyof FolderPermissionSet,
  errorMessage: string
) {
  const uid = requireUserId(actingUserId)
  const folder = await FolderModel.findRawById(folderId)
  if (!folder) throw new HttpError(404, 'Folder not found')
  // Creator of the folder has full permissions over all files inside it
  if (folder.creator_id === uid) return folder

  const role = await FolderModel.resolveUserRole(folderId, uid)
  if (!hasFolderPermission(role, permission)) {
    throw new HttpError(403, errorMessage)
  }
  return folder
}

export const FileService = {
  async upload(
    input: UploadFileInput,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<FileDto> {
    const uid = requireUserId(actingUserId)
    const folderId = input.folderId?.trim()
    if (!folderId) {
      throw new HttpError(400, 'Target folderId is required')
    }
    const folder = await verifyFolderFilePermission(
      folderId,
      uid,
      'canUploadFiles',
      'You do not have permission to upload files to this folder.'
    )

    const workspaceId = folder.workspace_id

    const fileBuffer = input.fileBuffer
      ? input.fileBuffer
      : Buffer.from(input.content || '', 'utf-8')

    const fileName = input.name || `file-${Date.now()}.txt`
    const extension = extractExtension(fileName, input.extension)
    const mimeType = input.mimeType || 'application/octet-stream'
    const fileCategory = classifyFileCategory(extension, mimeType)

    const fileId = generateSecureId('doc')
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
      status: 'processing',
      summary: input.summary?.trim() || '',
      tags,
      authorId: uid,
    })

    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('storage:')

    const folderName = folder?.name || 'folder'
    await NotificationService.notifyFolderUsers(folderId, {
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Teammate',
      workspaceId,
      folderId,
      entityType: 'file',
      entityId: fileId,
      eventType: 'file.uploaded',
      title: `New file "${fileName}"`,
      message: `${actingUserName || 'A collaborator'} uploaded "${fileName}" to ${folderName}.`,
      metadata: { fileName, fileCategory, extension },
    }).catch(() => {})

    AiAnalysisService.queueDocumentAnalysis(fileId, actingUserId, actingUserName, {
      workspaceId,
      folderId,
      fileName,
      fileCategory,
      extension,
    })

    return toFileDto(row)
  },

  async getById(fileId: string, actingUserId?: string): Promise<FileDto> {
    const row = await FileModel.findById(fileId)
    if (!row) throw new HttpError(404, `File not found: ${fileId}`)
    await verifyFolderFilePermission(
      row.folder_id,
      actingUserId,
      'canViewFiles',
      'You do not have access to this file.'
    )
    const downloadUrl = await getPresignedDownloadUrl(
      row.storage_key,
      3600,
      row.storage_bucket
    )
    return toFileDto(row, downloadUrl)
  },

  async getDownloadUrl(fileId: string, actingUserId?: string) {
    const row = await FileModel.findById(fileId)
    if (!row) throw new HttpError(404, `File not found: ${fileId}`)
    await verifyFolderFilePermission(
      row.folder_id,
      actingUserId,
      'canViewFiles',
      'You do not have access to this file.'
    )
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

  async getContent(
    fileId: string,
    actingUserId?: string
  ): Promise<{
    buffer: Buffer
    contentType: string
    fileName: string
  }> {
    const row = await FileModel.findById(fileId)
    if (!row) throw new HttpError(404, `File not found: ${fileId}`)
    await verifyFolderFilePermission(
      row.folder_id,
      actingUserId,
      'canViewFiles',
      'You do not have access to this file.'
    )
    const { buffer, contentType } = await getObjectBuffer(
      row.storage_key,
      row.storage_bucket
    )
    return {
      buffer,
      contentType: row.mime_type || contentType,
      fileName: row.name,
    }
  },

  async search(
    params: SearchFilesInput,
    actingUserId?: string
  ): Promise<PaginatedResponse<FileDto>> {
    const uid = requireUserId(actingUserId ?? params.actingUserId)
    const page = params.page ?? 1
    const limit = params.limit ?? 20
    const { items, total } = await FileModel.search({
      ...params,
      page,
      limit,
      actingUserId: uid,
    })
    const dtos = await Promise.all(
      items.map(async (r) => {
        const downloadUrl =
          r.storage_key && r.storage_bucket
            ? await getPresignedDownloadUrl(
                r.storage_key,
                3600,
                r.storage_bucket
              ).catch(() => undefined)
            : undefined
        return toFileDto(r, downloadUrl)
      })
    )
    return buildPaginatedResponse(dtos, total, page, limit)
  },

  async update(
    fileId: string,
    input: UpdateFileInput,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<FileDto> {
    const existing = await FileModel.findById(fileId)
    if (!existing) throw new HttpError(404, `File not found: ${fileId}`)

    await verifyFolderFilePermission(
      existing.folder_id,
      actingUserId,
      'canEditFiles',
      'You do not have permission to edit files in this folder.'
    )

    if (input.folderId && input.folderId !== existing.folder_id) {
      await assertFolderAccess(input.folderId, actingUserId, 'canUploadFiles')
    }

    const updated = await FileModel.update(fileId, input)
    await cache.delByPrefix('folders:')
    await cache.delByPrefix('workspaces:')

    await NotificationService.notifyFolderUsers(existing.folder_id, {
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Teammate',
      workspaceId: existing.workspace_id,
      folderId: existing.folder_id,
      entityType: 'file',
      entityId: fileId,
      eventType: 'file.updated',
      title: `File "${updated?.name || existing.name}" updated`,
      message: `${actingUserName || 'A collaborator'} updated "${updated?.name || existing.name}".`,
    }).catch(() => {})

    return toFileDto(updated!)
  },

  async delete(
    fileId: string,
    permanent: boolean,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<{ success: boolean; permanent: boolean; id: string }> {
    const existing = await FileModel.findById(fileId)
    if (!existing) throw new HttpError(404, `File not found: ${fileId}`)

    await verifyFolderFilePermission(
      existing.folder_id,
      actingUserId,
      'canDeleteFiles',
      'You do not have permission to delete files in this folder.'
    )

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

    await NotificationService.notifyFolderUsers(existing.folder_id, {
      actorUserId: actingUserId || null,
      actorName: actingUserName || 'Teammate',
      workspaceId: existing.workspace_id,
      folderId: existing.folder_id,
      entityType: 'file',
      entityId: existing.id,
      eventType: 'file.deleted',
      title: `File "${existing.name}" removed`,
      message: `${actingUserName || 'A collaborator'} ${permanent ? 'permanently deleted' : 'moved to trash'} "${existing.name}".`,
    }).catch(() => {})

    return { success: true, permanent, id: existing.id }
  },

  async bulkMove(
    fileIds: string[],
    targetFolderId: string,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<{
    movedCount: number
    skippedCount: number
    movedIds: string[]
    targetFolderId: string
    targetWorkspaceId: string
  }> {
    const uniqueIds = Array.from(new Set(fileIds.filter(Boolean)))
    const targetFolder = await verifyFolderFilePermission(
      targetFolderId,
      actingUserId,
      'canUploadFiles',
      'You do not have permission to move files into the target folder.'
    )
    if (!targetFolder) {
      throw new HttpError(404, `Target folder not found: ${targetFolderId}`)
    }

    const movableIds: string[] = []
    const sourceFolders = new Set<string>()
    let skippedCount = 0

    for (const fileId of uniqueIds) {
      const existing = await FileModel.findById(fileId)
      if (!existing || existing.deleted_at || existing.folder_id === targetFolderId) {
        skippedCount++
        continue
      }
      try {
        await verifyFolderFilePermission(
          existing.folder_id,
          actingUserId,
          'canEditFiles',
          'No permission to move this file.'
        )
        movableIds.push(existing.id)
        sourceFolders.add(existing.folder_id)
      } catch {
        skippedCount++
      }
    }

    if (movableIds.length > 0) {
      await FileModel.moveFilesToFolder(
        movableIds,
        targetFolderId,
        targetFolder.workspace_id
      )
      await cache.delByPrefix('folders:')
      await cache.delByPrefix('workspaces:')
      await cache.delByPrefix('storage:')

      await NotificationService.notifyFolderUsers(targetFolderId, {
        actorUserId: actingUserId || null,
        actorName: actingUserName || 'Teammate',
        workspaceId: targetFolder.workspace_id,
        folderId: targetFolderId,
        entityType: 'file',
        entityId: targetFolderId,
        eventType: 'file.updated',
        title: `Moved ${movableIds.length} file${movableIds.length === 1 ? '' : 's'}`,
        message: `${actingUserName || 'A collaborator'} moved ${movableIds.length} file${movableIds.length === 1 ? '' : 's'} into "${targetFolder.name}".`,
      }).catch(() => {})
    }

    return {
      movedCount: movableIds.length,
      skippedCount,
      movedIds: movableIds,
      targetFolderId,
      targetWorkspaceId: targetFolder.workspace_id,
    }
  },

  async bulkDelete(
    fileIds: string[],
    permanent: boolean,
    actingUserId?: string,
    actingUserName?: string
  ): Promise<{
    deletedCount: number
    skippedCount: number
    deletedIds: string[]
    errors: string[]
  }> {
    const uniqueIds = Array.from(new Set(fileIds.filter(Boolean)))
    const deletedIds: string[] = []
    const errors: string[] = []

    for (const fileId of uniqueIds) {
      try {
        await this.delete(fileId, permanent, actingUserId, actingUserName)
        deletedIds.push(fileId)
      } catch (err) {
        errors.push(
          `${fileId}: ${err instanceof Error ? err.message : 'Unable to delete file'}`
        )
      }
    }

    return {
      deletedCount: deletedIds.length,
      skippedCount: uniqueIds.length - deletedIds.length,
      deletedIds,
      errors,
    }
  },
}
