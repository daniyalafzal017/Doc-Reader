import { query } from '../../config/database.js'
import type { PaginationParams } from '../../shared/types/common.types.js'
import type {
  UpdateUserProfileInput,
  UserDto,
  UserProfileRecord,
} from './user.types.js'

export function toUserDto(row: UserProfileRecord): UserDto {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    avatar: row.avatar || undefined,
    designation: row.designation || undefined,
    department: row.department || undefined,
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
           designation = COALESCE($4, designation),
           department = COALESCE($5, department),
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [
        userId,
        input.name ?? null,
        input.avatar ?? null,
        input.designation ?? null,
        input.department ?? null,
      ]
    )
    return res.rows[0] || null
  },
}
