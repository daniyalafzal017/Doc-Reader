import { create } from 'zustand'
import { mockDb } from '../data/mockDb'

export type AuthPortal = 'user' | 'admin'

export interface UserProfile {
  id: string
  name: string
  email: string
  role: 'user' | 'admin' | 'superadmin' | string
  avatar?: string
  designation?: string
  department?: string
  tenantId?: string
  permissions?: string[]
}

interface AuthState {
  token: string | null
  user: UserProfile | null
  activePortal: AuthPortal
  isAuthenticated: boolean
  setAuth: (token: string, user: UserProfile, portal?: AuthPortal) => void
  setActivePortal: (portal: AuthPortal) => void
  logout: () => void
}

const STORAGE_KEY = 'intelli_auth'

const getInitialState = (): {
  token: string | null
  user: UserProfile | null
  activePortal: AuthPortal
} => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed.user?.id && mockDb.getUserById(parsed.user.id)) {
        mockDb.setCurrentUser(parsed.user.id)
      }
      return {
        token: parsed.token ?? null,
        user: parsed.user ?? null,
        activePortal: parsed.activePortal === 'admin' ? 'admin' : 'user',
      }
    }
  } catch {
    // ignore
  }
  return { token: null, user: null, activePortal: 'user' }
}

const initial = getInitialState()

export const useAuthStore = create<AuthState>((set, get) => ({
  token: initial.token,
  user: initial.user,
  activePortal: initial.activePortal,
  isAuthenticated: Boolean(initial.token),

  setAuth: (token, user, portal = 'user') => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token, user, activePortal: portal })
    )
    if (user.id && mockDb.getUserById(user.id)) {
      mockDb.setCurrentUser(user.id)
    }
    set({ token, user, activePortal: portal, isAuthenticated: true })
  },

  setActivePortal: (portal) => {
    const { token, user } = get()
    if (token && user) {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ token, user, activePortal: portal })
      )
    }
    set({ activePortal: portal })
  },

  logout: () => {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem('intelli_user_auth')
    localStorage.removeItem('intelli_admin_auth')
    set({
      token: null,
      user: null,
      activePortal: 'user',
      isAuthenticated: false,
    })
  },
}))
