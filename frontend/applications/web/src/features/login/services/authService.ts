import { apiClient } from '../../../api/apiClient'
import { API_ENDPOINTS } from '../../../api/endpoints'
import type { UserProfile } from '../../../store/useAuthStore'
import type { LoginCredentials, RegisterCredentials, AuthResponse } from '../types'

export const authService = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const endpoint = credentials.loginAsAdmin
      ? API_ENDPOINTS.AUTH.ADMIN_LOGIN
      : API_ENDPOINTS.AUTH.LOGIN

    return apiClient.post<AuthResponse, { email: string; password?: string }>(
      endpoint,
      {
        email: credentials.email.trim(),
        password: credentials.password,
      }
    )
  },

  register: async (credentials: RegisterCredentials): Promise<AuthResponse> => {
    return apiClient.post<AuthResponse, RegisterCredentials>(
      API_ENDPOINTS.AUTH.REGISTER,
      {
        name: credentials.name.trim(),
        email: credentials.email.trim(),
        password: credentials.password,
      }
    )
  },

  logout: async (): Promise<{ success: boolean }> => {
    return apiClient.post<{ success: boolean }, Record<string, never>>(
      API_ENDPOINTS.AUTH.LOGOUT,
      {}
    )
  },

  getCurrentUser: async (): Promise<{ user: UserProfile }> => {
    return apiClient.get<{ user: UserProfile }>(API_ENDPOINTS.AUTH.ME)
  },
}
