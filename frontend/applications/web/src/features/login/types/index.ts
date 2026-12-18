import type { AuthPortal, UserProfile } from '../../../store/useAuthStore'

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
  token: string
  user: AuthUserProfile
  portal: AuthPortal
  message?: string
}
