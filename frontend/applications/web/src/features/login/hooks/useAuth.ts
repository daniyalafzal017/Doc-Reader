import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '../../../store/useAuthStore'
import { authService } from '../services/authService'
import type { LoginCredentials, RegisterCredentials, AuthResponse } from '../types'

export type { LoginCredentials, RegisterCredentials, AuthResponse }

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

  const registerMutation = useMutation({
    mutationFn: (credentials: RegisterCredentials): Promise<AuthResponse> => {
      return authService.register(credentials)
    },
    onSuccess: (data) => {
      setAuth(data.token, data.user, data.portal)
      queryClient.setQueryData(['currentUser'], data.user)
    },
  })

  return {
    login: loginMutation.mutateAsync,
    register: registerMutation.mutateAsync,
    isLoading: loginMutation.isPending || registerMutation.isPending,
    isSuccess: loginMutation.isSuccess || registerMutation.isSuccess,
    error: (loginMutation.error || registerMutation.error) as Error | null,
    reset: () => {
      loginMutation.reset()
      registerMutation.reset()
    },
    logout,
  }
}
