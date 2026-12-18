import { apiClient, mockDb } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import { env } from '../../../config/env'
import type { LoginCredentials, RegisterCredentials, AuthResponse } from '../types'

const DEFAULT_ADMIN_PERMISSIONS = [
  'MANAGE_LLM_KEYS',
  'VIEW_TOKEN_ANALYTICS',
  'MANAGE_TIERS',
  'SYSTEM_CONFIG',
]

export const authService = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const endpoint = credentials.loginAsAdmin
      ? API_ENDPOINTS.AUTH.ADMIN_LOGIN
      : API_ENDPOINTS.AUTH.LOGIN

    return apiClient.post<AuthResponse, LoginCredentials>(
      endpoint,
      credentials,
      (payload) => {
        const targetEmail = payload.email?.trim() || ''
        const targetPassword = payload.password || ''

        if (!targetEmail) {
          throw new Error('Please enter your email address.')
        }

        if (payload.loginAsAdmin) {
          const existingUser = mockDb.getUserByEmail(targetEmail)

          if (existingUser) {
            if (existingUser.role !== 'admin' && existingUser.role !== 'superadmin') {
              throw new Error(
                'This account does not have administrator privileges. Turn off "Login as Admin" to enter the User Workspace, or select an Admin account.'
              )
            }
            if (!targetPassword || existingUser.password !== targetPassword) {
              throw new Error('Invalid email or password. Please check your credentials.')
            }

            mockDb.setCurrentUser(existingUser)

            return {
              token: 'admin_jwt_' + Math.random().toString(36).substring(2),
              user: {
                id: existingUser.id,
                name: existingUser.name,
                email: existingUser.email,
                role: existingUser.role,
                avatar: existingUser.avatar,
                designation: existingUser.designation,
                department: existingUser.department,
                tenantId: 'workspace_default',
                permissions: DEFAULT_ADMIN_PERMISSIONS,
              },
              portal: 'admin',
              message: `Authenticated as ${existingUser.name}.`,
            }
          }

          const demoAdminEmail = (env.demoAdminEmail || 'admin@intellidocs.local').toLowerCase()
          if (targetEmail.toLowerCase() === demoAdminEmail) {
            if (targetPassword && targetPassword !== 'admin123') {
              throw new Error('Invalid email or password. Please check your credentials.')
            }

            return {
              token: 'admin_jwt_' + Math.random().toString(36).substring(2),
              user: {
                id: 'adm_01',
                name: 'Chief Admin Operator',
                email: targetEmail,
                role: 'admin',
                designation: 'Platform Administrator',
                department: 'Cloud & LLM Operations',
                permissions: DEFAULT_ADMIN_PERMISSIONS,
              },
              portal: 'admin',
              message: 'Authenticated as Chief Admin Operator.',
            }
          }

          throw new Error(
            'Invalid administrator credentials. Use an Admin account or demo admin@intellidocs.local.'
          )
        }

        if (!targetPassword) {
          throw new Error('Please enter your password.')
        }

        const validUser = mockDb.validateCredentials(targetEmail, targetPassword)
        if (!validUser) {
          throw new Error('Invalid email or password. Please check your credentials.')
        }

        mockDb.setCurrentUser(validUser)

        return {
          token: 'user_jwt_' + Math.random().toString(36).substring(2),
          user: {
            id: validUser.id,
            name: validUser.name,
            email: validUser.email,
            role: validUser.role,
            avatar: validUser.avatar,
            designation: validUser.designation,
            department: validUser.department,
            tenantId: 'workspace_default',
          },
          portal: 'user',
          message: `Authenticated as ${validUser.name}.`,
        }
      }
    )
  },

  register: async (credentials: RegisterCredentials): Promise<AuthResponse> => {
    return apiClient.post<AuthResponse, RegisterCredentials>(
      API_ENDPOINTS.AUTH.REGISTER,
      credentials,
      (payload) => {
        const name = payload.name?.trim() || 'New User'
        const email = payload.email?.trim()
        const password = payload.password || ''

        if (!email) throw new Error('Please enter your email address.')
        if (password.length < 8) {
          throw new Error('Password must be at least 8 characters long.')
        }

        const existing = mockDb.getUserByEmail(email)
        if (existing) {
          throw new Error('An account with this email already exists. Please sign in.')
        }

        return {
          token: 'user_jwt_' + Math.random().toString(36).substring(2),
          user: {
            id: `usr-${Date.now()}`,
            name,
            email,
            role: 'user',
            tenantId: 'workspace_default',
          },
          portal: 'user',
          message: `Registered and authenticated as ${name}.`,
        }
      }
    )
  },

  logout: async (): Promise<{ success: boolean }> => {
    return apiClient.post(API_ENDPOINTS.AUTH.LOGOUT, {}, () => ({ success: true }))
  },

  getCurrentUser: async () => {
    return apiClient.get(API_ENDPOINTS.AUTH.ME, () => mockDb.getCurrentUser())
  },
}
