import { query } from '../../config/database.js'
import { formatBytes } from '../../utils/formatBytes.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import type { FileDto, FileRow, SearchFilesInput, UpdateFileInput } from './file.types.js'

export function toFileDto(row: FileRow, downloadUrl?: string): FileDto {
  const sizeBytes = Number(row.size_bytes || 0)
  return {
    id: row.id,
    ref: sealResourceId('doc', row.id),
    folderId: row.folder_id,
    folderRef: sealResourceId('fld', row.folder_id),
    workspaceId: row.workspace_id,
    workspaceRef: sealResourceId('ws', row.workspace_id),
    name: row.name,
    extension: row.extension,
    fileCategory: row.file_category || 'other',
    sizeBytes,
    sizeFormatted: formatBytes(sizeBytes),
    type: row.mime_type || 'application/octet-stream',
    status: row.status,
    storageBucket: row.storage_bucket,
    storageKey: row.storage_key,
    ...(downloadUrl ? { downloadUrl } : {}),
    summary: row.summary || '',
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    author: {
      id: row.author_id || '',
      name: row.author_name || 'Member',
      email: row.author_email || '',
      avatar: row.author_avatar || '',
    },
  }
}

export const FileModel = {
  async insert(input: {
    id: string
    workspaceId: string
    folderId: string
    name: string
    extension: string
    fileCategory: string
    sizeBytes: number
    mimeType: string
    storageBucket: string
    storageKey: string
    summary: string
    tags: string[]
    authorId: string
    status?: string
  }): Promise<FileRow> {
    const res = await query<FileRow>(
      `INSERT INTO documents (
         id, workspace_id, folder_id, name, extension, file_category, size_bytes, mime_type,
         storage_bucket, storage_key, status, summary, tags, author_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $14, $11, $12::jsonb, $13)
       RETURNING *`,
      [
        input.id,
        input.workspaceId,
        input.folderId,
        input.name,
        input.extension,
        input.fileCategory,
        input.sizeBytes,
        input.mimeType,
        input.storageBucket,
        input.storageKey,
        input.summary,
        JSON.stringify(input.tags),
        input.authorId,
        input.status || 'ready',
      ]
    )
    await query(
      `UPDATE workspaces
       SET storage_used_bytes = storage_used_bytes + $2, updated_at = NOW()
       WHERE id = $1`,
      [input.workspaceId, input.sizeBytes]
    )
    return res.rows[0]
  },

  async findById(fileId: string): Promise<FileRow | null> {
    const res = await query<FileRow>(
      `SELECT d.*, up.name AS author_name, up.email AS author_email, up.avatar AS author_avatar
       FROM documents d
       LEFT JOIN user_profiles up ON up.id = d.author_id
       WHERE d.id = $1 LIMIT 1`,
      [fileId]
    )
    return res.rows[0] || null
  },

  async search(params: SearchFilesInput): Promise<{ items: FileRow[]; total: number }> {
    const conditions: string[] = ['d.deleted_at IS NULL']
    const values: unknown[] = []

    if (params.actingUserId) {
      values.push(params.actingUserId)
      const u = `$${values.length}`
      conditions.push(
        `EXISTS (
           SELECT 1 FROM folders f
           WHERE f.id = d.folder_id
             AND (
               f.creator_id = ${u}
               OR EXISTS (
                 SELECT 1 FROM folder_members fm
                 WHERE fm.folder_id = f.id AND fm.user_id = ${u}
               )
             )
         )`
      )
    } else {
      return { items: [], total: 0 }
    }

    if (params.workspaceId) {
      values.push(params.workspaceId)
      conditions.push(`d.workspace_id = $${values.length}`)
    }
    if (params.folderId) {
      values.push(params.folderId)
      conditions.push(`d.folder_id = $${values.length}`)
    }
    if (params.category) {
      values.push(params.category.toLowerCase())
      conditions.push(`d.file_category = $${values.length}`)
    }
    if (params.extension) {
      values.push(params.extension.toLowerCase().replace(/^\./, ''))
      conditions.push(`d.extension = $${values.length}`)
    }
    const term = (params.search ?? params.q ?? '').trim()
    if (term) {
      values.push(`%${term}%`)
      conditions.push(
        `(d.name ILIKE $${values.length} OR COALESCE(d.summary, '') ILIKE $${values.length})`
      )
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM documents d ${whereClause}`,
      values
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limit = params.limit ?? 20
    const offset = params.offset ?? 0
    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2

    const res = await query<FileRow>(
      `SELECT d.*, up.name AS author_name, up.email AS author_email, up.avatar AS author_avatar
       FROM documents d
       LEFT JOIN user_profiles up ON up.id = d.author_id
       ${whereClause}
       ORDER BY d.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, limit, offset]
    )
    return { items: res.rows, total }
  },

  async update(fileId: string, input: UpdateFileInput): Promise<FileRow | null> {
    const res = await query<FileRow>(
      `UPDATE documents
       SET name = COALESCE($2, name),
           summary = COALESCE($3, summary),
           tags = COALESCE($4::jsonb, tags),
           folder_id = COALESCE($5, folder_id),
           status = COALESCE($6, status),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        fileId,
        input.name ?? null,
        input.summary ?? null,
        input.tags ? JSON.stringify(input.tags) : null,
        input.folderId ?? null,
        input.status ?? null,
      ]
    )
    return res.rows[0] || null
  },

  async softDelete(fileId: string): Promise<boolean> {
    const res = await query<{ id: string }>(
      `UPDATE documents SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 RETURNING id`,
      [fileId]
    )
    return Boolean(res.rows[0])
  },

  async moveFilesToFolder(
    fileIds: string[],
    targetFolderId: string,
    targetWorkspaceId: string
  ): Promise<number> {
    if (fileIds.length === 0) return 0

    const currentRes = await query<{
      id: string
      workspace_id: string
      size_bytes: string
    }>(
      `SELECT id, workspace_id, size_bytes
       FROM documents
       WHERE id = ANY($1::text[]) AND deleted_at IS NULL`,
      [fileIds]
    )
    if (currentRes.rows.length === 0) return 0

    const bytesByOldWorkspace = new Map<string, number>()
    let totalIncomingBytes = 0
    for (const row of currentRes.rows) {
      if (row.workspace_id !== targetWorkspaceId) {
        const bytes = Number(row.size_bytes || 0)
        totalIncomingBytes += bytes
        bytesByOldWorkspace.set(
          row.workspace_id,
          (bytesByOldWorkspace.get(row.workspace_id) || 0) + bytes
        )
      }
    }

    const idsToUpdate = currentRes.rows.map((r) => r.id)

    await query(
      `UPDATE documents
       SET folder_id = $2, workspace_id = $3, updated_at = NOW()
       WHERE id = ANY($1::text[]) AND deleted_at IS NULL`,
      [idsToUpdate, targetFolderId, targetWorkspaceId]
    )
    await query(
      `UPDATE document_ai_analyses
       SET folder_id = $2, workspace_id = $3, updated_at = NOW()
       WHERE document_id = ANY($1::text[])`,
      [idsToUpdate, targetFolderId, targetWorkspaceId]
    )
    await query(
      `UPDATE document_chunks
       SET folder_id = $2, workspace_id = $3
       WHERE document_id = ANY($1::text[])`,
      [idsToUpdate, targetFolderId, targetWorkspaceId]
    )

    for (const [oldWsId, delta] of bytesByOldWorkspace.entries()) {
      if (delta > 0) {
        await query(
          `UPDATE workspaces
           SET storage_used_bytes = GREATEST(0, storage_used_bytes - $2), updated_at = NOW()
           WHERE id = $1`,
          [oldWsId, delta]
        )
      }
    }
    if (totalIncomingBytes > 0) {
      await query(
        `UPDATE workspaces
         SET storage_used_bytes = storage_used_bytes + $2, updated_at = NOW()
         WHERE id = $1`,
        [targetWorkspaceId, totalIncomingBytes]
      )
    }

    return idsToUpdate.length
  },

  async hardDelete(fileId: string, workspaceId: string, sizeBytes: number): Promise<void> {
    await query(`DELETE FROM documents WHERE id = $1`, [fileId])
    await query(
      `UPDATE workspaces
       SET storage_used_bytes = GREATEST(0, storage_used_bytes - $2), updated_at = NOW()
       WHERE id = $1`,
      [workspaceId, sizeBytes]
    )
  },
}
