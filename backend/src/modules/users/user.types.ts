import type { SystemRole } from '../../shared/constants/roles.js'

export interface UserProfileRecord {
  id: string
  neon_auth_user_id: string | null
  name: string
  email: string
  role: SystemRole | string
  avatar: string | null
  designation: string | null
  department: string | null
  created_at: string
  updated_at: string
}

export interface UserDto {
  id: string
  name: string
  email: string
  role: string
  avatar?: string
  designation?: string
  department?: string
}

export interface UpdateUserProfileInput {
  name?: string
  avatar?: string
  designation?: string
  department?: string
}
