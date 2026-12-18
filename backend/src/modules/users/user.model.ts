import { query } from '../../config/database.js'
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
  async findAll(search?: string): Promise<UserProfileRecord[]> {
    if (search && search.trim()) {
      const term = `%${search.trim()}%`
      const res = await query<UserProfileRecord>(
        `SELECT * FROM user_profiles
         WHERE name ILIKE $1 OR email ILIKE $1 OR COALESCE(department, '') ILIKE $1
         ORDER BY created_at ASC`,
        [term]
      )
      return res.rows
    }

    const res = await query<UserProfileRecord>(
      `SELECT * FROM user_profiles ORDER BY created_at ASC`
    )
    return res.rows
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
