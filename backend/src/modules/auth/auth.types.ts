export interface RegisterInput {
  name: string
  email: string
  password: string
}

export interface LoginInput {
  email: string
  password: string
}

export interface AuthSessionResult {
  token: string | null
  user: {
    id: string
    name: string
    email: string
    role: string
    avatar?: string
    designation?: string
    department?: string
  }
  portal: 'user' | 'admin'
  message?: string
  defaultWorkspace?: unknown
}
