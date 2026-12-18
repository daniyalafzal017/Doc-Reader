import type { AuthPortal, UserProfile } from '../../../store/useAuthStore'

export interface LoginCredentials {
  email: string
  password?: string
  rememberMe?: boolean
  loginAsAdmin: boolean
}

export type AuthUserProfile = UserProfile

export interface AuthResponse {
  token: string
  user: AuthUserProfile
  portal: AuthPortal
  message?: string
}
