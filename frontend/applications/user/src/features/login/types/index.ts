export interface UserLoginCredentials {
  email?: string
  password?: string
  rememberMe?: boolean
}

export interface AuthUserProfile {
  id: string
  name: string
  email: string
  role: 'user' | 'admin' | 'superadmin' | string
  avatar?: string
  designation?: string
  department?: string
  tenantId?: string
}

export interface AuthResponse {
  token: string
  user: AuthUserProfile
  message?: string
}
