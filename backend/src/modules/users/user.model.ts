import { query } from '../../config/database.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import type {
  UpdateUserProfileInput,
  UserDto,
  UserProfileRecord,
  UserProfileStats,
} from './user.types.js'

export function toUserDto(row: UserProfileRecord): UserDto {
  return {
    id: row.id,
    ref: sealResourceId('usr', row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    avatar: row.avatar || undefined,
    coverImage: row.cover_image || undefined,
    designation: row.designation || undefined,
    department: row.department || undefined,
    bio: row.bio || undefined,
    phone: row.phone || undefined,
    location: row.location || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const UserModel = {
  async findAll(
    params: PaginationParams = { page: 1, limit: 20, offset: 0 }
  ): Promise<{ items: UserProfileRecord[]; total: number }> {
    const values: unknown[] = []
    const conditions: string[] = []

    if (params.search) {
      values.push(`%${params.search}%`)
      const p = `$${values.length}`
      conditions.push(`(name ILIKE ${p} OR email ILIKE ${p} OR COALESCE(department, '') ILIKE ${p})`)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
    const countRes = await query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM user_profiles ${whereClause}`,
      values
    )
    const total = Number(countRes.rows[0]?.total || 0)
    if (total === 0) {
      return { items: [], total: 0 }
    }

    const limitIdx = values.length + 1
    const offsetIdx = values.length + 2
    const res = await query<UserProfileRecord>(
      `SELECT * FROM user_profiles
       ${whereClause}
       ORDER BY created_at ASC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...values, params.limit, params.offset]
    )
    return { items: res.rows, total }
  },

  async findById(userId: string): Promise<UserProfileRecord | null> {
    const res = await query<UserProfileRecord>(
      `SELECT * FROM user_profiles WHERE id = $1 LIMIT 1`,
      [userId]
    )
    return res.rows[0] || null
  },

  async findByEmail(email: string): Promise<UserProfileRecord | null> {
    const res = await query<UserProfileRecord>(
      `SELECT * FROM user_profiles WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email]
    )
    return res.rows[0] || null
  },

  async findByNeonAuthOrEmail(
    neonAuthUserId: string,
    email: string
  ): Promise<UserProfileRecord | null> {
    const res = await query<UserProfileRecord>(
      `SELECT * FROM user_profiles
       WHERE neon_auth_user_id = $1 OR LOWER(email) = LOWER($2)
       LIMIT 1`,
      [neonAuthUserId, email]
    )
    return res.rows[0] || null
  },

  async upsertFromNeonAuth(input: {
    neonAuthUserId: string
    name: string
    email: string
    role?: string
    avatar?: string | null
  }): Promise<UserProfileRecord> {
    const profileId = `usr-${input.neonAuthUserId}`
    const res = await query<UserProfileRecord>(
      `INSERT INTO user_profiles (id, neon_auth_user_id, name, email, role, avatar)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (email) DO UPDATE SET
         neon_auth_user_id = EXCLUDED.neon_auth_user_id,
         name = EXCLUDED.name,
         updated_at = NOW()
       RETURNING *`,
      [
        profileId,
        input.neonAuthUserId,
        input.name,
        input.email,
        input.role || 'user',
        input.avatar ?? null,
      ]
    )
    return res.rows[0]
  },

  async updateProfile(
    userId: string,
    input: UpdateUserProfileInput
  ): Promise<UserProfileRecord | null> {
    const res = await query<UserProfileRecord>(
      `UPDATE user_profiles
       SET name = COALESCE($2, name),
           avatar = COALESCE($3, avatar),
           cover_image = COALESCE($4, cover_image),
           designation = COALESCE($5, designation),
           department = COALESCE($6, department),
           bio = COALESCE($7, bio),
           phone = COALESCE($8, phone),
           location = COALESCE($9, location),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        userId,
        input.name ?? null,
        input.avatar ?? null,
        input.coverImage ?? null,
        input.designation ?? null,
        input.department ?? null,
        input.bio ?? null,
        input.phone ?? null,
        input.location ?? null,
      ]
    )
    return res.rows[0] || null
  },

  async updateImage(
    userId: string,
    kind: 'avatar' | 'cover',
    publicUrl: string | null,
    storageKey: string | null
  ): Promise<UserProfileRecord | null> {
    const urlCol = kind === 'avatar' ? 'avatar' : 'cover_image'
    const keyCol = kind === 'avatar' ? 'avatar_storage_key' : 'cover_storage_key'
    const res = await query<UserProfileRecord>(
      `UPDATE user_profiles
       SET ${urlCol} = $2,
           ${keyCol} = $3,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [userId, publicUrl, storageKey]
    )
    return res.rows[0] || null
  },

  async getProfileStats(userId: string): Promise<UserProfileStats> {
    const [wsRes, folderRes, docRes] = await Promise.all([
      query<{ count: number }>(
        `SELECT COUNT(DISTINCT w.id)::int AS count
         FROM workspaces w
         LEFT JOIN workspace_members wm ON wm.workspace_id = w.id
         WHERE w.owner_id = $1 OR wm.user_id = $1`,
        [userId]
      ),
      query<{ count: number }>(
        `SELECT COUNT(DISTINCT f.id)::int AS count
         FROM folders f
         LEFT JOIN folder_members fm ON fm.folder_id = f.id
         WHERE f.creator_id = $1 OR fm.user_id = $1`,
        [userId]
      ),
      query<{ count: number; bytes: string }>(
        `SELECT COUNT(*)::int AS count,
                COALESCE(SUM(size_bytes), 0)::text AS bytes
         FROM documents
         WHERE author_id = $1 AND deleted_at IS NULL`,
        [userId]
      ),
    ])

    return {
      workspacesCount: Number(wsRes.rows[0]?.count || 0),
      foldersCount: Number(folderRes.rows[0]?.count || 0),
      documentsCount: Number(docRes.rows[0]?.count || 0),
      storageUsedBytes: Number(docRes.rows[0]?.bytes || 0),
    }
  },

  async getSharedResources(
    targetUserId: string,
    viewerUserId?: string
  ): Promise<{
    workspaces: Array<{
      id: string
      ref: string
      name: string
      slug: string
      plan: string
      iconName: string
      foldersCount: number
    }>
    folders: Array<{
      id: string
      ref: string
      workspaceId: string
      workspaceRef: string
      workspaceName: string
      name: string
      isPrivate: boolean
      filesCount: number
    }>
  }> {
    const viewerParam = viewerUserId || null
    const [wsRes, foldersRes] = await Promise.all([
      query<{
        id: string
        name: string
        slug: string
        plan: string
        iconName: string
        foldersCount: number
      }>(
        `SELECT w.id, w.name, w.slug, w.plan, w.icon_name AS "iconName",
                COUNT(DISTINCT f.id)::int AS "foldersCount"
         FROM workspaces w
         LEFT JOIN folders f ON f.workspace_id = w.id
         WHERE (
           w.owner_id = $1
           OR EXISTS (SELECT 1 FROM workspace_members wm1 WHERE wm1.workspace_id = w.id AND wm1.user_id = $1)
         )
         AND (
           $2::text IS NULL
           OR w.owner_id = $2
           OR EXISTS (SELECT 1 FROM workspace_members wm2 WHERE wm2.workspace_id = w.id AND wm2.user_id = $2)
         )
         GROUP BY w.id
         ORDER BY w.created_at ASC
         LIMIT 25`,
        [targetUserId, viewerParam]
      ),
      query<{
        id: string
        workspaceId: string
        workspaceName: string
        name: string
        isPrivate: boolean
        filesCount: number
      }>(
        `SELECT f.id,
                f.workspace_id AS "workspaceId",
                COALESCE(w.name, f.workspace_id) AS "workspaceName",
                f.name,
                f.is_private AS "isPrivate",
                COUNT(DISTINCT d.id) FILTER (WHERE d.deleted_at IS NULL)::int AS "filesCount"
         FROM folders f
         LEFT JOIN workspaces w ON w.id = f.workspace_id
         LEFT JOIN documents d ON d.folder_id = f.id
         WHERE (
           f.creator_id = $1
           OR EXISTS (SELECT 1 FROM folder_members fm1 WHERE fm1.folder_id = f.id AND fm1.user_id = $1)
         )
         AND (
           $2::text IS NULL
           OR f.creator_id = $2
           OR EXISTS (SELECT 1 FROM folder_members fm2 WHERE fm2.folder_id = f.id AND fm2.user_id = $2)
         )
         GROUP BY f.id, w.name
         ORDER BY f.created_at DESC
         LIMIT 25`,
        [targetUserId, viewerParam]
      ),
    ])

    return {
      workspaces: wsRes.rows.map((w) => ({
        ...w,
        ref: sealResourceId('ws', w.id),
        foldersCount: Number(w.foldersCount || 0),
      })),
      folders: foldersRes.rows.map((f) => ({
        ...f,
        ref: sealResourceId('fld', f.id),
        workspaceRef: sealResourceId('ws', f.workspaceId),
        filesCount: Number(f.filesCount || 0),
      })),
    }
  },
}
