import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { authService } from '../services/authService'
import type { LoginCredentials, AuthResponse } from '../types'

export type { LoginCredentials, AuthResponse }

export const useAuth = () => {
  const queryClient = useQueryClient()
  const { setAuth, logout } = useAuthStore()

  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials): Promise<AuthResponse> => {
      return authService.login(credentials)
    },
    onSuccess: (data) => {
      setAuth(data.token, data.user, data.portal)
      queryClient.setQueryData(['currentUser'], data.user)
    },
  })

  return {
    login: loginMutation.mutateAsync,
    isLoading: loginMutation.isPending,
    isSuccess: loginMutation.isSuccess,
    error: loginMutation.error as Error | null,
    reset: loginMutation.reset,
    logout,
  }
}
