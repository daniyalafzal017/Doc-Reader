import { query } from '../../config/database.js'
import { getFolderPermissions } from '../../shared/constants/roles.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { formatBytes } from '../../utils/formatBytes.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import type {
  FolderDocumentSummaryDto,
  FolderDto,
  FolderMemberDto,
  FolderRow,
  UpdateFolderInput,
} from './folder.types.js'

interface DocWithAuthorRow {
  id: string
  folder_id: string
  workspace_id: string
  name: string
  extension: string
  file_category: string
  size_bytes: string
  mime_type: string | null
  storage_bucket: string
  storage_key: string
  status: string
  summary: string | null
  tags: unknown
  author_id: string | null
  created_at: string
  updated_at: string
  author_name: string | null
  author_email: string | null
  author_avatar: string | null
}

function mapDocRow(d: DocWithAuthorRow): FolderDocumentSummaryDto {
  const bytes = Number(d.size_bytes || 0)
  return {
    id: d.id,
    ref: sealResourceId('doc', d.id),
    folderId: d.folder_id,
    folderRef: sealResourceId('fld', d.folder_id),
    workspaceId: d.workspace_id,
    workspaceRef: sealResourceId('ws', d.workspace_id),
    name: d.name,
    extension: d.extension,
    fileCategory: d.file_category || 'other',
    sizeBytes: bytes,
    sizeFormatted: formatBytes(bytes),
    type: d.mime_type || 'application/octet-stream',
    status: d.status,
    storageBucket: d.storage_bucket,
    storageKey: d.storage_key,
    summary: d.summary || '',
    tags: d.tags || [],
    createdAt: d.created_at,
    updatedAt: d.updated_at,
    author: {
      id: d.author_id || '',
      name: d.author_name || 'Member',
      email: d.author_email || '',
      avatar: d.author_avatar || '',
    },
  }
}

async function hydrateFoldersBatch(
  rows: FolderRow[],
  currentUserId?: string
): Promise<FolderDto[]> {
  if (rows.length === 0) return []
  const folderIds = rows.map((f) => f.id)
  const userIdParam = currentUserId ?? null

  const [docCountsRes, memberStatsRes] = await Promise.all([
    query<{ folder_id: string; count: number }>(
      `SELECT folder_id, COUNT(*)::int AS count
       FROM documents
       WHERE folder_id = ANY($1::text[]) AND deleted_at IS NULL
       GROUP BY folder_id`,
      [folderIds]
    ),
    query<{ folder_id: string; members_count: number; current_user_role: string | null }>(
      `SELECT fm.folder_id,
              COUNT(*)::int AS members_count,
              MAX(CASE WHEN fm.user_id = $2 THEN fm.role END) AS current_user_role
       FROM folder_members fm
       WHERE fm.folder_id = ANY($1::text[])
       GROUP BY fm.folder_id`,
      [folderIds, userIdParam]
    ),
  ])

  const docCountByFolder = new Map<string, number>(
    docCountsRes.rows.map((r) => [r.folder_id, Number(r.count || 0)])
  )
  const memberStatsByFolder = new Map<
    string,
    { membersCount: number; currentUserRole: string | null }
  >(
    memberStatsRes.rows.map((r) => [
      r.folder_id,
      {
        membersCount: Number(r.members_count || 0),
        currentUserRole: r.current_user_role || null,
      },
    ])
  )

  return rows.map((f) => {
    const mStats = memberStatsByFolder.get(f.id)
    const isCreator = Boolean(currentUserId && f.creator_id === currentUserId)
    const effectiveRole = isCreator
      ? 'creator'
      : mStats?.currentUserRole || null

    return {
      id: f.id,
      ref: sealResourceId('fld', f.id),
      workspaceId: f.workspace_id,
      workspaceRef: sealResourceId('ws', f.workspace_id),
      name: f.name,
      avatar: f.avatar || '',
      coverImage: f.cover_image || '',
      description: f.description || '',
      isPrivate: f.is_private,
      createdAt: f.created_at,
      updatedAt: f.updated_at,
      filesCount: docCountByFolder.get(f.id) || 0,
      membersCount: mStats?.membersCount || 0,
      creator: {
        id: f.creator_id || '',
        ref: f.creator_id ? sealResourceId('usr', f.creator_id) : undefined,
        name: f.creator_name || 'Workspace Owner',
        email: f.creator_email || '',
        avatar: f.creator_avatar || '',
      },
      currentUserRole: effectiveRole,
      permissions: getFolderPermissions(effectiveRole),
    }
  })
}

export const FolderModel = {
  async findByWorkspaceId(
    workspaceId: string,
    currentUserId?: string,
    params: PaginationParams = { page: 1, limit: 20, offset: 0 }
  ): Promise<{ items: FolderDto[]; total: number }> {
    const conditions: string[] = ['f.workspace_id = $1']
    const values: unknown[] = [workspaceId]

    if (currentUserId) {
      values.push(currentUserId)
      const u = `$${values.length}`
      conditions.push(
        `(f.creator_id = ${u} OR EXISTS (SELECT 1 FROM folder_members fm WHERE fm.folder_id = f.id AND fm.user_id = ${u}))`
      )
    }

    if (params.search) {
      values.push(`%${params.search}%`)
      const s = `$${values.length}`
      conditions.push(`(f.name ILIKE ${s} OR f.description ILIKE ${s})`)
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM folders f
       JOIN workspaces w ON w.id = f.workspace_id
       ${whereClause}`,
      values
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const foldersRes = await query<FolderRow>(
      `SELECT f.*, up.name AS creator_name, up.email AS creator_email, up.avatar AS creator_avatar
       FROM folders f
       JOIN workspaces w ON w.id = f.workspace_id
       LEFT JOIN user_profiles up ON up.id = f.creator_id
       ${whereClause}
       ORDER BY f.is_private DESC, f.created_at ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )

    const items = await hydrateFoldersBatch(foldersRes.rows, currentUserId)
    return { items, total }
  },

  async findById(folderId: string, currentUserId?: string): Promise<FolderDto | null> {
    const folderRes = await query<FolderRow>(
      `SELECT f.*, up.name AS creator_name, up.email AS creator_email, up.avatar AS creator_avatar
       FROM folders f
       LEFT JOIN user_profiles up ON up.id = f.creator_id
       WHERE f.id = $1 LIMIT 1`,
      [folderId]
    )
    const folder = folderRes.rows[0]
    if (!folder) return null

    const hydrated = await hydrateFoldersBatch([folder], currentUserId)
    return hydrated[0] || null
  },

  async findRawById(folderId: string): Promise<FolderRow | null> {
    const res = await query<FolderRow>(
      `SELECT * FROM folders WHERE id = $1 LIMIT 1`,
      [folderId]
    )
    return res.rows[0] || null
  },

  async findDocuments(
    folderId: string,
    params: PaginationParams = { page: 1, limit: 20, offset: 0 }
  ): Promise<{ items: FolderDocumentSummaryDto[]; total: number }> {
    const values: unknown[] = [folderId]
    const conditions: string[] = ['d.folder_id = $1', 'd.deleted_at IS NULL']

    if (params.search) {
      values.push(`%${params.search}%`)
      const s = `$${values.length}`
      conditions.push(`(d.name ILIKE ${s} OR d.summary ILIKE ${s} OR d.extension ILIKE ${s})`)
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

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const docsRes = await query<DocWithAuthorRow>(
      `SELECT d.*, up.name AS author_name, up.email AS author_email, up.avatar AS author_avatar
       FROM documents d
       LEFT JOIN user_profiles up ON up.id = d.author_id
       ${whereClause}
       ORDER BY d.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )
    return { items: docsRes.rows.map(mapDocRow), total }
  },

  async findMembers(
    folderId: string,
    params: PaginationParams = { page: 1, limit: 20, offset: 0 }
  ): Promise<{ items: FolderMemberDto[]; total: number }> {
    const values: unknown[] = [folderId]
    const conditions: string[] = ['fm.folder_id = $1']

    if (params.search) {
      values.push(`%${params.search}%`)
      const s = `$${values.length}`
      conditions.push(`(up.name ILIKE ${s} OR up.email ILIKE ${s} OR fm.role ILIKE ${s})`)
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM folder_members fm
       LEFT JOIN user_profiles up ON up.id = fm.user_id
       ${whereClause}`,
      values
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const membersRes = await query<{
      user_id: string
      role: string
      added_at: string
      name: string | null
      email: string | null
      avatar: string | null
    }>(
      `SELECT fm.user_id, fm.role, fm.added_at,
              up.name, up.email, up.avatar
       FROM folder_members fm
       LEFT JOIN user_profiles up ON up.id = fm.user_id
       ${whereClause}
       ORDER BY fm.added_at ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )

    const items = membersRes.rows.map((m) => ({
      userId: m.user_id,
      userRef: sealResourceId('usr', m.user_id),
      name: m.name || m.user_id,
      email: m.email || '',
      avatar: m.avatar || '',
      role: m.role,
      addedAt: m.added_at,
    }))

    return { items, total }
  },

  async getMemberRole(folderId: string, userId: string): Promise<string | null> {
    const res = await query<{ role: string }>(
      `SELECT role FROM folder_members WHERE folder_id = $1 AND user_id = $2 LIMIT 1`,
      [folderId, userId]
    )
    return res.rows[0]?.role || null
  },

  async resolveUserRole(folderId: string, userId: string): Promise<string | null> {
    const folder = await this.findRawById(folderId)
    if (!folder) return null
    if (folder.creator_id === userId) return 'creator'
    return this.getMemberRole(folderId, userId)
  },

  async findMemberUserIds(folderId: string): Promise<string[]> {
    const res = await query<{ user_id: string }>(
      `SELECT fm.user_id
       FROM folder_members fm
       WHERE fm.folder_id = $1
       UNION
       SELECT f.creator_id AS user_id
       FROM folders f
       WHERE f.id = $1 AND f.creator_id IS NOT NULL`,
      [folderId]
    )
    return res.rows.map((r) => r.user_id).filter(Boolean)
  },

  async create(input: {
    id: string
    workspaceId: string
    name: string
    description: string
    isPrivate: boolean
    creatorId: string
  }): Promise<FolderRow> {
    const res = await query<FolderRow>(
      `INSERT INTO folders (id, workspace_id, name, description, is_private, creator_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        input.id,
        input.workspaceId,
        input.name,
        input.description,
        input.isPrivate,
        input.creatorId,
      ]
    )
    await query(
      `INSERT INTO folder_members (folder_id, user_id, role)
       VALUES ($1, $2, 'creator')
       ON CONFLICT DO NOTHING`,
      [input.id, input.creatorId]
    )
    return res.rows[0]
  },

  async update(folderId: string, input: UpdateFolderInput): Promise<FolderRow | null> {
    const res = await query<FolderRow>(
      `UPDATE folders
       SET name = COALESCE($2, name),
           description = COALESCE($3, description),
           is_private = COALESCE($4, is_private),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        folderId,
        input.name ?? null,
        input.description ?? null,
        input.isPrivate ?? null,
      ]
    )
    return res.rows[0] || null
  },

  async updateImage(
    folderId: string,
    kind: 'avatar' | 'cover',
    publicUrl: string | null,
    storageKey: string | null
  ): Promise<FolderRow | null> {
    const urlCol = kind === 'avatar' ? 'avatar' : 'cover_image'
    const keyCol = kind === 'avatar' ? 'avatar_storage_key' : 'cover_storage_key'
    const res = await query<FolderRow>(
      `UPDATE folders
       SET ${urlCol} = $2,
           ${keyCol} = $3,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [folderId, publicUrl, storageKey]
    )
    return res.rows[0] || null
  },

  async delete(folderId: string): Promise<boolean> {
    const res = await query<{ id: string }>(
      `DELETE FROM folders WHERE id = $1 RETURNING id`,
      [folderId]
    )
    return Boolean(res.rows[0])
  },

  async upsertMember(
    folderId: string,
    userId: string,
    role: string
  ): Promise<FolderMemberDto> {
    await query(
      `INSERT INTO folder_members (folder_id, user_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (folder_id, user_id)
       DO UPDATE SET role = EXCLUDED.role`,
      [folderId, userId, role]
    )
    const memberRes = await query<{
      user_id: string
      role: string
      added_at: string
      name: string | null
      email: string | null
      avatar: string | null
    }>(
      `SELECT fm.user_id, fm.role, fm.added_at,
              up.name, up.email, up.avatar
       FROM folder_members fm
       LEFT JOIN user_profiles up ON up.id = fm.user_id
       WHERE fm.folder_id = $1 AND fm.user_id = $2
       LIMIT 1`,
      [folderId, userId]
    )
    const m = memberRes.rows[0]
    if (!m) {
      return {
        userId,
        name: userId,
        email: '',
        avatar: '',
        role,
        addedAt: new Date().toISOString(),
      }
    }
    return {
      userId: m.user_id,
      name: m.name || m.user_id,
      email: m.email || '',
      avatar: m.avatar || '',
      role: m.role,
      addedAt: m.added_at,
    }
  },

  async removeMember(folderId: string, userId: string): Promise<boolean> {
    const res = await query<{ user_id: string }>(
      `DELETE FROM folder_members
       WHERE folder_id = $1 AND user_id = $2
       RETURNING user_id`,
      [folderId, userId]
    )
    return Boolean(res.rows[0])
  },

  async moveFoldersToWorkspace(
    folderIds: string[],
    targetWorkspaceId: string
  ): Promise<number> {
    if (folderIds.length === 0) return 0

    const bytesRes = await query<{ workspace_id: string; total_bytes: string }>(
      `SELECT workspace_id, COALESCE(SUM(size_bytes), 0)::text AS total_bytes
       FROM documents
       WHERE folder_id = ANY($1::text[]) AND deleted_at IS NULL
       GROUP BY workspace_id`,
      [folderIds]
    )

    await query(
      `UPDATE folders
       SET workspace_id = $2, updated_at = NOW()
       WHERE id = ANY($1::text[])`,
      [folderIds, targetWorkspaceId]
    )
    await query(
      `UPDATE documents
       SET workspace_id = $2, updated_at = NOW()
       WHERE folder_id = ANY($1::text[])`,
      [folderIds, targetWorkspaceId]
    )
    await query(
      `UPDATE document_ai_analyses
       SET workspace_id = $2, updated_at = NOW()
       WHERE folder_id = ANY($1::text[])`,
      [folderIds, targetWorkspaceId]
    )
    await query(
      `UPDATE document_chunks
       SET workspace_id = $2
       WHERE folder_id = ANY($1::text[])`,
      [folderIds, targetWorkspaceId]
    )
    await query(
      `UPDATE ai_chat_sessions
       SET workspace_id = $2, updated_at = NOW()
       WHERE folder_id = ANY($1::text[])`,
      [folderIds, targetWorkspaceId]
    )

    let totalIncomingBytes = 0
    for (const row of bytesRes.rows) {
      if (row.workspace_id !== targetWorkspaceId) {
        const delta = Number(row.total_bytes || 0)
        if (delta > 0) {
          totalIncomingBytes += delta
          await query(
            `UPDATE workspaces
             SET storage_used_bytes = GREATEST(0, storage_used_bytes - $2), updated_at = NOW()
             WHERE id = $1`,
            [row.workspace_id, delta]
          )
        }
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

    return folderIds.length
  },
}
