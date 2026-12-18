import { apiClient, mockDb } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { UserLoginCredentials, AuthResponse } from '../types'

export const authService = {
  login: async (credentials: UserLoginCredentials): Promise<AuthResponse> => {
    return apiClient.post<AuthResponse, UserLoginCredentials>(
      API_ENDPOINTS.AUTH.LOGIN,
      credentials,
      (payload) => {
        const targetEmail = payload.email?.trim() || ''
        const targetPassword = payload.password || ''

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
          message: `Authenticated as ${validUser.name}.`,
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
