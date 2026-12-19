import { query } from '../../config/database.js'
import {
  DEFAULT_WORKSPACE_COLORS,
  type PaginationParams,
} from '../../shared/types/common.types.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import type {
  UpdateWorkspaceInput,
  WorkspaceDto,
  WorkspaceMemberDto,
  WorkspaceRow,
} from './workspace.types.js'

interface FolderStatsRow {
  workspace_id: string
  folders_count: number
  default_folder_id: string | null
}

interface MemberStatsRow {
  workspace_id: string
  members_count: number
  current_user_role: string | null
}

interface FileStatsRow {
  workspace_id: string
  files_count: number
}

async function hydrateWorkspacesBatch(
  rows: WorkspaceRow[],
  currentUserId?: string
): Promise<WorkspaceDto[]> {
  if (rows.length === 0) return []
  const wsIds = rows.map((r) => r.id)
  const userIdParam = currentUserId ?? null

  const [folderStatsRes, memberStatsRes, fileStatsRes] = await Promise.all([
    query<FolderStatsRow>(
      `SELECT f.workspace_id,
              COUNT(*) FILTER (
                WHERE $2::text IS NULL
                   OR f.creator_id = $2
                   OR EXISTS (
                     SELECT 1 FROM folder_members fm
                     WHERE fm.folder_id = f.id AND fm.user_id = $2
                   )
              )::int AS folders_count,
              (
                ARRAY_AGG(f.id ORDER BY f.is_private DESC, f.created_at ASC)
                FILTER (
                  WHERE $2::text IS NULL
                     OR f.creator_id = $2
                     OR EXISTS (
                       SELECT 1 FROM folder_members fm
                       WHERE fm.folder_id = f.id AND fm.user_id = $2
                     )
                )
              )[1] AS default_folder_id
       FROM folders f
       WHERE f.workspace_id = ANY($1::text[])
       GROUP BY f.workspace_id`,
      [wsIds, userIdParam]
    ),
    query<MemberStatsRow>(
      `SELECT wm.workspace_id,
              COUNT(*)::int AS members_count,
              MAX(CASE WHEN wm.user_id = $2 THEN wm.workspace_role END) AS current_user_role
       FROM workspace_members wm
       WHERE wm.workspace_id = ANY($1::text[])
       GROUP BY wm.workspace_id`,
      [wsIds, userIdParam]
    ),
    query<FileStatsRow>(
      `SELECT f.workspace_id,
              COUNT(d.id) FILTER (WHERE d.deleted_at IS NULL)::int AS files_count
       FROM folders f
       LEFT JOIN documents d ON d.folder_id = f.id
       WHERE f.workspace_id = ANY($1::text[])
       GROUP BY f.workspace_id`,
      [wsIds]
    ),
  ])

  const folderStatsByWs = new Map<string, FolderStatsRow>()
  for (const row of folderStatsRes.rows) {
    folderStatsByWs.set(row.workspace_id, row)
  }

  const memberStatsByWs = new Map<string, MemberStatsRow>()
  for (const row of memberStatsRes.rows) {
    memberStatsByWs.set(row.workspace_id, row)
  }

  const fileStatsByWs = new Map<string, number>()
  for (const row of fileStatsRes.rows) {
    fileStatsByWs.set(row.workspace_id, Number(row.files_count || 0))
  }

  return rows.map((ws) => {
    const fStats = folderStatsByWs.get(ws.id)
    const mStats = memberStatsByWs.get(ws.id)
    const currentUserRole =
      mStats?.current_user_role ||
      (ws.owner_id === currentUserId ? 'creator' : 'member')

    return {
      id: ws.id,
      ref: sealResourceId('ws', ws.id),
      ownerId: ws.owner_id || '',
      name: ws.name,
      slug: ws.slug,
      description: ws.description || '',
      avatar: ws.avatar || '',
      coverImage: ws.cover_image || '',
      iconName: ws.icon_name || 'Layers',
      color:
        DEFAULT_WORKSPACE_COLORS[
          Math.abs(ws.color_index || 0) % DEFAULT_WORKSPACE_COLORS.length
        ],
      plan: ws.plan,
      storageQuotaBytes: Number(ws.storage_quota_bytes),
      storageUsedBytes: Number(ws.storage_used_bytes),
      createdAt: ws.created_at,
      updatedAt: ws.updated_at,
      currentUserRole,
      defaultFolderId: fStats?.default_folder_id || null,
      defaultFolderRef: fStats?.default_folder_id
        ? sealResourceId('fld', fStats.default_folder_id)
        : null,
      foldersCount: Number(fStats?.folders_count || 0),
      membersCount: Number(mStats?.members_count || 0),
      filesCount: fileStatsByWs.get(ws.id) || 0,
    }
  })
}

export const WorkspaceModel = {
  async findAll(
    userId?: string,
    params: PaginationParams = { page: 1, limit: 20, offset: 0 }
  ): Promise<{ items: WorkspaceDto[]; total: number }> {
    const conditions: string[] = []
    const values: unknown[] = []

    if (userId) {
      values.push(userId)
      conditions.push(`(w.owner_id = $${values.length} OR wm.user_id = $${values.length})`)
    }

    if (params.search) {
      values.push(`%${params.search}%`)
      const p = `$${values.length}`
      conditions.push(`(w.name ILIKE ${p} OR w.description ILIKE ${p} OR w.slug ILIKE ${p})`)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const joinClause = userId ? 'LEFT JOIN workspace_members wm ON wm.workspace_id = w.id' : ''

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(DISTINCT w.id)::int AS total
       FROM workspaces w
       ${joinClause}
       ${whereClause}`,
      values
    )

    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const rowsRes = await query<WorkspaceRow>(
      `SELECT DISTINCT w.*
       FROM workspaces w
       ${joinClause}
       ${whereClause}
       ORDER BY w.created_at ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )

    const items = await hydrateWorkspacesBatch(rowsRes.rows, userId)
    return { items, total }
  },

  async findById(workspaceId: string, userId?: string): Promise<WorkspaceDto | null> {
    const res = await query<WorkspaceRow>(
      `SELECT * FROM workspaces WHERE id = $1 LIMIT 1`,
      [workspaceId]
    )
    if (!res.rows[0]) return null
    const hydrated = await hydrateWorkspacesBatch([res.rows[0]], userId)
    return hydrated[0] || null
  },

  async findRawById(workspaceId: string): Promise<WorkspaceRow | null> {
    const res = await query<WorkspaceRow>(
      `SELECT * FROM workspaces WHERE id = $1 LIMIT 1`,
      [workspaceId]
    )
    return res.rows[0] || null
  },

  async updateImage(
    workspaceId: string,
    kind: 'avatar' | 'cover',
    publicUrl: string | null,
    storageKey: string | null
  ): Promise<WorkspaceRow | null> {
    const urlCol = kind === 'avatar' ? 'avatar' : 'cover_image'
    const keyCol = kind === 'avatar' ? 'avatar_storage_key' : 'cover_storage_key'
    const res = await query<WorkspaceRow>(
      `UPDATE workspaces
       SET ${urlCol} = $2,
           ${keyCol} = $3,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [workspaceId, publicUrl, storageKey]
    )
    return res.rows[0] || null
  },

  async create(input: {
    id: string
    ownerId: string
    name: string
    slug: string
    description: string
    plan: string
    iconName: string
    colorIndex: number
    defaultFolderId: string
  }): Promise<WorkspaceDto> {
    await query(
      `INSERT INTO workspaces (id, owner_id, name, slug, description, plan, icon_name, color_index)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        input.id,
        input.ownerId,
        input.name,
        input.slug,
        input.description,
        input.plan,
        input.iconName,
        input.colorIndex,
      ]
    )

    await query(
      `INSERT INTO workspace_members (workspace_id, user_id, workspace_role)
       VALUES ($1, $2, 'creator')
       ON CONFLICT DO NOTHING`,
      [input.id, input.ownerId]
    )

    await query(
      `INSERT INTO folders (id, workspace_id, name, description, is_private, creator_id)
       VALUES ($1, $2, 'Only Me', 'Personal private folder inside workspace', TRUE, $3)`,
      [input.defaultFolderId, input.id, input.ownerId]
    )

    await query(
      `INSERT INTO folder_members (folder_id, user_id, role)
       VALUES ($1, $2, 'creator')
       ON CONFLICT DO NOTHING`,
      [input.defaultFolderId, input.ownerId]
    )

    const created = await this.findById(input.id, input.ownerId)
    return created!
  },

  async update(
    workspaceId: string,
    input: UpdateWorkspaceInput,
    userId?: string
  ): Promise<WorkspaceDto | null> {
    const updated = await query<WorkspaceRow>(
      `UPDATE workspaces
       SET name = COALESCE($2, name),
           description = COALESCE($3, description),
           plan = COALESCE($4, plan),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [workspaceId, input.name ?? null, input.description ?? null, input.plan ?? null]
    )
    if (!updated.rows[0]) return null
    const hydrated = await hydrateWorkspacesBatch([updated.rows[0]], userId)
    return hydrated[0] || null
  },

  async delete(workspaceId: string): Promise<boolean> {
    const res = await query<{ id: string }>(
      `DELETE FROM workspaces WHERE id = $1 RETURNING id`,
      [workspaceId]
    )
    return Boolean(res.rows[0])
  },

  async getMembers(
    workspaceId: string,
    params: PaginationParams = { page: 1, limit: 20, offset: 0 }
  ): Promise<{ items: WorkspaceMemberDto[]; total: number }> {
    const values: unknown[] = [workspaceId]
    const conditions: string[] = ['wm.workspace_id = $1']

    if (params.search) {
      values.push(`%${params.search}%`)
      const p = `$${values.length}`
      conditions.push(`(up.name ILIKE ${p} OR up.email ILIKE ${p} OR wm.workspace_role ILIKE ${p})`)
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`

    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total
       FROM workspace_members wm
       LEFT JOIN user_profiles up ON up.id = wm.user_id
       ${whereClause}`,
      values
    )

    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const res = await query<{
      userId: string
      name: string | null
      email: string | null
      avatar: string | null
      workspaceRole: string
      joinedAt: string
      status: string
    }>(
      `SELECT wm.user_id AS "userId", up.name, up.email, up.avatar,
              wm.workspace_role AS "workspaceRole", wm.joined_at AS "joinedAt", wm.status
       FROM workspace_members wm
       LEFT JOIN user_profiles up ON up.id = wm.user_id
       ${whereClause}
       ORDER BY wm.joined_at ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )

    const items = res.rows.map((r) => ({
      userId: r.userId,
      userRef: sealResourceId('usr', r.userId),
      name: r.name || r.userId,
      email: r.email || '',
      avatar: r.avatar || '',
      workspaceRole: r.workspaceRole,
      joinedAt: r.joinedAt,
      status: r.status,
    }))

    return { items, total }
  },

  async upsertMember(
    workspaceId: string,
    userId: string,
    workspaceRole: string
  ): Promise<void> {
    await query(
      `INSERT INTO workspace_members (workspace_id, user_id, workspace_role)
       VALUES ($1, $2, $3)
       ON CONFLICT (workspace_id, user_id)
       DO UPDATE SET workspace_role = EXCLUDED.workspace_role`,
      [workspaceId, userId, workspaceRole]
    )
  },

  async removeMember(workspaceId: string, userId: string): Promise<boolean> {
    const res = await query<{ user_id: string }>(
      `DELETE FROM workspace_members
       WHERE workspace_id = $1 AND user_id = $2
       RETURNING user_id`,
      [workspaceId, userId]
    )
    return Boolean(res.rows[0])
  },
}
