import { create } from 'zustand'
import { mockDb } from '../data/mockDb'

export interface UserProfile {
  id: string
  name: string
  email: string
  role: 'user' | 'admin' | 'superadmin' | string
  avatar?: string
  designation?: string
  department?: string
  tenantId?: string
}

interface AuthState {
  token: string | null
  user: UserProfile | null
  isAuthenticated: boolean
  setAuth: (token: string, user: UserProfile) => void
  logout: () => void
}

const STORAGE_KEY = 'intelli_user_auth'

const getInitialState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.user?.id) {
        mockDb.setCurrentUser(parsed.user.id)
      }
      return parsed
    }
  } catch {
    // ignore
  }
  return { token: null, user: null }
}

const initial = getInitialState()

export const useAuthStore = create<AuthState>((set) => ({
  token: initial.token,
  user: initial.user,
  isAuthenticated: Boolean(initial.token),

  setAuth: (token, user) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }))
    mockDb.setCurrentUser(user.id)
    set({ token, user, isAuthenticated: true })
  },

  logout: () => {
    localStorage.removeItem(STORAGE_KEY)
    set({ token: null, user: null, isAuthenticated: false })
  },
}))
