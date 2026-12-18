import type { AuthPortal, UserProfile } from '../../../store/useAuthStore'
import type { Workspace } from '../../../types/models'

export interface LoginCredentials {
  email: string
  password?: string
  rememberMe?: boolean
  loginAsAdmin: boolean
}

export interface RegisterCredentials {
  name: string
  email: string
  password: string
}

export type AuthUserProfile = UserProfile

export interface AuthResponse {
  token: string | null
  user: AuthUserProfile
  portal: AuthPortal
  message?: string
  defaultWorkspace?: Workspace
}
