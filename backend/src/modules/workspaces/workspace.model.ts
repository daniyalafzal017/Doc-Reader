import { query } from '../../config/database.js'
import { DEFAULT_WORKSPACE_COLORS } from '../../shared/types/common.types.js'
import type {
  UpdateWorkspaceInput,
  WorkspaceDto,
  WorkspaceFolderSummaryDto,
  WorkspaceMemberDto,
  WorkspaceRow,
} from './workspace.types.js'

interface FolderAggRow {
  id: string
  workspace_id: string
  name: string
  description: string | null
  is_private: boolean
  creator_id: string | null
  created_at: string
  updated_at: string
  files_count: string
}

interface MemberAggRow {
  workspace_id: string
  user_id: string
  workspace_role: string
  status: string
  joined_at: string
  name: string | null
  email: string | null
  avatar: string | null
}

async function hydrateWorkspacesBatch(
  rows: WorkspaceRow[],
  currentUserId?: string
): Promise<WorkspaceDto[]> {
  if (rows.length === 0) return []
  const wsIds = rows.map((r) => r.id)

  const [foldersRes, membersRes, folderMembersRes] = await Promise.all([
    query<FolderAggRow>(
      `SELECT f.id, f.workspace_id, f.name, f.description, f.is_private, f.creator_id,
              f.created_at, f.updated_at,
              COUNT(d.id) FILTER (WHERE d.deleted_at IS NULL)::text AS files_count
       FROM folders f
       LEFT JOIN documents d ON d.folder_id = f.id
       WHERE f.workspace_id = ANY($1::text[])
       GROUP BY f.id
       ORDER BY f.is_private DESC, f.created_at ASC`,
      [wsIds]
    ),
    query<MemberAggRow>(
      `SELECT wm.workspace_id, wm.user_id, wm.workspace_role, wm.status, wm.joined_at,
              up.name, up.email, up.avatar
       FROM workspace_members wm
       LEFT JOIN user_profiles up ON up.id = wm.user_id
       WHERE wm.workspace_id = ANY($1::text[])
       ORDER BY wm.joined_at ASC`,
      [wsIds]
    ),
    currentUserId
      ? query<{ folder_id: string }>(
          `SELECT fm.folder_id
           FROM folder_members fm
           JOIN folders f ON f.id = fm.folder_id
           WHERE f.workspace_id = ANY($1::text[]) AND fm.user_id = $2`,
          [wsIds, currentUserId]
        )
      : Promise.resolve({ rows: [] as Array<{ folder_id: string }> }),
  ])

  const userFolderSet = new Set(folderMembersRes.rows.map((r) => r.folder_id))

  const foldersByWs = new Map<string, WorkspaceFolderSummaryDto[]>()
  for (const f of foldersRes.rows) {
    const list = foldersByWs.get(f.workspace_id) || []
    list.push({
      id: f.id,
      workspaceId: f.workspace_id,
      name: f.name,
      description: f.description || '',
      isPrivate: f.is_private,
      createdAt: f.created_at,
      updatedAt: f.updated_at,
      filesCount: Number(f.files_count || 0),
      content: [],
      members: [],
    })
    foldersByWs.set(f.workspace_id, list)
  }

  const membersByWs = new Map<string, WorkspaceMemberDto[]>()
  for (const m of membersRes.rows) {
    const list = membersByWs.get(m.workspace_id) || []
    list.push({
      userId: m.user_id,
      name: m.name || m.user_id,
      email: m.email || '',
      avatar: m.avatar || '',
      workspaceRole: m.workspace_role,
      joinedAt: m.joined_at,
      status: m.status,
    })
    membersByWs.set(m.workspace_id, list)
  }

  return rows.map((ws) => {
    const folders = foldersByWs.get(ws.id) || []
    const members = membersByWs.get(ws.id) || []
    const memberEntry = currentUserId
      ? members.find((m) => m.userId === currentUserId)
      : undefined
    const currentUserRole =
      memberEntry?.workspaceRole ||
      (ws.owner_id === currentUserId ? 'creator' : 'member')

    const accessibleFolders = currentUserId
      ? folders.filter((f) => !f.isPrivate || userFolderSet.has(f.id) || ws.owner_id === currentUserId)
      : folders

    return {
      id: ws.id,
      ownerId: ws.owner_id || 'usr-1',
      name: ws.name,
      slug: ws.slug,
      description: ws.description || '',
      avatar: '',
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
      accessibleFoldersCount: accessibleFolders.length,
      accessibleFolders,
      members,
      folders,
    }
  })
}

export const WorkspaceModel = {
  async findAll(userId?: string): Promise<WorkspaceDto[]> {
    const res = userId
      ? await query<WorkspaceRow>(
          `SELECT DISTINCT w.*
           FROM workspaces w
           LEFT JOIN workspace_members wm ON wm.workspace_id = w.id
           WHERE w.owner_id = $1 OR wm.user_id = $1
           ORDER BY w.created_at ASC`,
          [userId]
        )
      : await query<WorkspaceRow>(`SELECT * FROM workspaces ORDER BY created_at ASC`)

    return hydrateWorkspacesBatch(res.rows, userId)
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
    input: UpdateWorkspaceInput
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
    const hydrated = await hydrateWorkspacesBatch([updated.rows[0]])
    return hydrated[0] || null
  },

  async delete(workspaceId: string): Promise<boolean> {
    const res = await query<{ id: string }>(
      `DELETE FROM workspaces WHERE id = $1 RETURNING id`,
      [workspaceId]
    )
    return Boolean(res.rows[0])
  },

  async getMembers(workspaceId: string): Promise<WorkspaceMemberDto[]> {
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
       WHERE wm.workspace_id = $1
       ORDER BY wm.joined_at ASC`,
      [workspaceId]
    )
    return res.rows.map((r) => ({
      userId: r.userId,
      name: r.name || r.userId,
      email: r.email || '',
      avatar: r.avatar || '',
      workspaceRole: r.workspaceRole,
      joinedAt: r.joinedAt,
      status: r.status,
    }))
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
