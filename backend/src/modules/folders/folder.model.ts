import { query } from '../../config/database.js'
import { formatBytes } from '../../utils/formatBytes.js'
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
    folderId: d.folder_id,
    workspaceId: d.workspace_id,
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
      id: d.author_id || 'usr-1',
      name: d.author_name || 'Alex River',
      email: d.author_email || '',
      avatar: d.author_avatar || '',
    },
  }
}

export const FolderModel = {
  async findByWorkspaceId(
    workspaceId: string,
    currentUserId?: string
  ): Promise<FolderDto[]> {
    const foldersRes = await query<FolderRow>(
      `SELECT * FROM folders
       WHERE workspace_id = $1
       ORDER BY is_private DESC, created_at ASC`,
      [workspaceId]
    )

    if (foldersRes.rows.length === 0) return []
    const folderIds = foldersRes.rows.map((f) => f.id)

    const [membersRes, countsRes] = await Promise.all([
      query<{
        folder_id: string
        user_id: string
        role: string
        added_at: string
        name: string | null
        email: string | null
        avatar: string | null
      }>(
        `SELECT fm.folder_id, fm.user_id, fm.role, fm.added_at,
                up.name, up.email, up.avatar
         FROM folder_members fm
         LEFT JOIN user_profiles up ON up.id = fm.user_id
         WHERE fm.folder_id = ANY($1::text[])
         ORDER BY fm.added_at ASC`,
        [folderIds]
      ),
      query<{ folder_id: string; count: string }>(
        `SELECT folder_id, COUNT(*)::text AS count
         FROM documents
         WHERE folder_id = ANY($1::text[]) AND deleted_at IS NULL
         GROUP BY folder_id`,
        [folderIds]
      ),
    ])

    const countByFolder = new Map<string, number>(
      countsRes.rows.map((c) => [c.folder_id, Number(c.count || 0)])
    )
    const membersByFolder = new Map<string, FolderMemberDto[]>()
    for (const m of membersRes.rows) {
      const list = membersByFolder.get(m.folder_id) || []
      list.push({
        userId: m.user_id,
        name: m.name || m.user_id,
        email: m.email || '',
        avatar: m.avatar || '',
        role: m.role,
        addedAt: m.added_at,
      })
      membersByFolder.set(m.folder_id, list)
    }

    return foldersRes.rows.map((f) => {
      const members = membersByFolder.get(f.id) || []
      const userMember = currentUserId
        ? members.find((m) => m.userId === currentUserId)
        : undefined
      return {
        id: f.id,
        workspaceId: f.workspace_id,
        name: f.name,
        description: f.description || '',
        isPrivate: f.is_private,
        createdAt: f.created_at,
        updatedAt: f.updated_at,
        filesCount: countByFolder.get(f.id) || 0,
        currentUserRole: userMember?.role || (f.creator_id === currentUserId ? 'creator' : null),
        members,
        content: [],
      }
    })
  },

  async findById(folderId: string, currentUserId?: string): Promise<FolderDto | null> {
    const folderRes = await query<FolderRow>(
      `SELECT * FROM folders WHERE id = $1 LIMIT 1`,
      [folderId]
    )
    const folder = folderRes.rows[0]
    if (!folder) return null

    const [docs, members] = await Promise.all([
      this.findDocuments(folderId),
      this.findMembers(folderId),
    ])

    const userMember = currentUserId
      ? members.find((m) => m.userId === currentUserId)
      : undefined

    return {
      id: folder.id,
      workspaceId: folder.workspace_id,
      name: folder.name,
      description: folder.description || '',
      isPrivate: folder.is_private,
      createdAt: folder.created_at,
      updatedAt: folder.updated_at,
      filesCount: docs.length,
      currentUserRole:
        userMember?.role || (folder.creator_id === currentUserId ? 'creator' : null),
      members,
      content: docs,
    }
  },

  async findRawById(folderId: string): Promise<FolderRow | null> {
    const res = await query<FolderRow>(
      `SELECT * FROM folders WHERE id = $1 LIMIT 1`,
      [folderId]
    )
    return res.rows[0] || null
  },

  async findDocuments(folderId: string): Promise<FolderDocumentSummaryDto[]> {
    const docsRes = await query<DocWithAuthorRow>(
      `SELECT d.*, up.name AS author_name, up.email AS author_email, up.avatar AS author_avatar
       FROM documents d
       LEFT JOIN user_profiles up ON up.id = d.author_id
       WHERE d.folder_id = $1 AND d.deleted_at IS NULL
       ORDER BY d.created_at DESC`,
      [folderId]
    )
    return docsRes.rows.map(mapDocRow)
  },

  async findMembers(folderId: string): Promise<FolderMemberDto[]> {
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
       WHERE fm.folder_id = $1
       ORDER BY fm.added_at ASC`,
      [folderId]
    )
    return membersRes.rows.map((m) => ({
      userId: m.user_id,
      name: m.name || m.user_id,
      email: m.email || '',
      avatar: m.avatar || '',
      role: m.role,
      addedAt: m.added_at,
    }))
  },

  async getMemberRole(folderId: string, userId: string): Promise<string | null> {
    const res = await query<{ role: string }>(
      `SELECT role FROM folder_members WHERE folder_id = $1 AND user_id = $2 LIMIT 1`,
      [folderId, userId]
    )
    return res.rows[0]?.role || null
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
    const members = await this.findMembers(folderId)
    return (
      members.find((m) => m.userId === userId) || {
        userId,
        name: userId,
        email: '',
        avatar: '',
        role,
        addedAt: new Date().toISOString(),
      }
    )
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
}
