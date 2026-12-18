import { query } from '../../config/database.js'
import { formatBytes } from '../../utils/formatBytes.js'
import type { FileDto, FileRow, SearchFilesInput, UpdateFileInput } from './file.types.js'

export function toFileDto(row: FileRow, downloadUrl?: string): FileDto {
  const sizeBytes = Number(row.size_bytes || 0)
  return {
    id: row.id,
    folderId: row.folder_id,
    workspaceId: row.workspace_id,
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
      id: row.author_id || 'usr-1',
      name: row.author_name || 'Alex River',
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
  }): Promise<FileRow> {
    const res = await query<FileRow>(
      `INSERT INTO documents (
         id, workspace_id, folder_id, name, extension, file_category, size_bytes, mime_type,
         storage_bucket, storage_key, status, summary, tags, author_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'ready', $11, $12::jsonb, $13)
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

  async search(params: SearchFilesInput): Promise<FileRow[]> {
    const conditions: string[] = ['d.deleted_at IS NULL']
    const values: unknown[] = []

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
    if (params.q && params.q.trim()) {
      values.push(`%${params.q.trim()}%`)
      conditions.push(
        `(d.name ILIKE $${values.length} OR COALESCE(d.summary, '') ILIKE $${values.length})`
      )
    }

    const res = await query<FileRow>(
      `SELECT d.*, up.name AS author_name, up.email AS author_email, up.avatar AS author_avatar
       FROM documents d
       LEFT JOIN user_profiles up ON up.id = d.author_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY d.created_at DESC
       LIMIT 100`,
      values
    )
    return res.rows
  },

  async update(fileId: string, input: UpdateFileInput): Promise<FileRow | null> {
    const res = await query<FileRow>(
      `UPDATE documents
       SET name = COALESCE($2, name),
           summary = COALESCE($3, summary),
           tags = COALESCE($4::jsonb, tags),
           folder_id = COALESCE($5, folder_id),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        fileId,
        input.name ?? null,
        input.summary ?? null,
        input.tags ? JSON.stringify(input.tags) : null,
        input.folderId ?? null,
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
