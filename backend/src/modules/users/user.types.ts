import type { SystemRole } from '../../shared/constants/roles.js'

export interface UserProfileRecord {
  id: string
  neon_auth_user_id: string | null
  name: string
  email: string
  role: SystemRole | string
  avatar: string | null
  cover_image: string | null
  avatar_storage_key: string | null
  cover_storage_key: string | null
  designation: string | null
  department: string | null
  bio: string | null
  phone: string | null
  location: string | null
  created_at: string
  updated_at: string
}

export interface UserProfileStats {
  workspacesCount: number
  foldersCount: number
  documentsCount: number
  storageUsedBytes: number
}

export interface UserDto {
  id: string
  ref?: string
  name: string
  email: string
  role: string
  avatar?: string
  coverImage?: string
  designation?: string
  department?: string
  bio?: string
  phone?: string
  location?: string
  createdAt?: string
  updatedAt?: string
  stats?: UserProfileStats
}

export interface UpdateUserProfileInput {
  name?: string
  avatar?: string
  coverImage?: string
  designation?: string
  department?: string
  bio?: string
  phone?: string
  location?: string
}
