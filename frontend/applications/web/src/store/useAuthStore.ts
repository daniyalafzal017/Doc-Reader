import { create } from 'zustand'
import { queryClient } from '../config/queryClient'

export type AuthPortal = 'user' | 'admin'

export interface UserProfile {
  id: string
  name: string
  email: string
  role: 'user' | 'admin' | 'superadmin' | string
  avatar?: string
  coverImage?: string
  designation?: string
  department?: string
  bio?: string
  phone?: string
  location?: string
  tenantId?: string
  permissions?: string[]
}

interface AuthState {
  token: string | null
  user: UserProfile | null
  activePortal: AuthPortal
  isAuthenticated: boolean
  setAuth: (token: string | null, user: UserProfile, portal?: AuthPortal) => void
  updateUser: (updates: Partial<UserProfile>) => void
  setActivePortal: (portal: AuthPortal) => void
  logout: () => void
}

const STORAGE_KEY = 'intelli_auth'

const getInitialState = (): {
  token: string | null
  user: UserProfile | null
  activePortal: AuthPortal
  isAuthenticated: boolean
} => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        token: parsed.token ?? null,
        user: parsed.user ?? null,
        activePortal: parsed.activePortal === 'admin' ? 'admin' : 'user',
        isAuthenticated: Boolean(parsed.token || parsed.user),
      }
    }
  } catch {
    // ignore
  }
  return { token: null, user: null, activePortal: 'user', isAuthenticated: false }
}

const initial = getInitialState()

export const useAuthStore = create<AuthState>((set, get) => ({
  token: initial.token,
  user: initial.user,
  activePortal: initial.activePortal,
  isAuthenticated: initial.isAuthenticated,

  setAuth: (token, user, portal = 'user') => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token, user, activePortal: portal })
    )
    set({ token, user, activePortal: portal, isAuthenticated: true })
  },

  updateUser: (updates) => {
    const { token, user, activePortal } = get()
    if (!user) return
    const nextUser = { ...user, ...updates }
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token, user: nextUser, activePortal })
    )
    set({ user: nextUser })
  },

  setActivePortal: (portal) => {
    const { token, user } = get()
    if (user) {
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
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i)
        if (key && key.startsWith('intellidocs_ai_session_')) {
          keysToRemove.push(key)
        }
      }
      for (const key of keysToRemove) {
        sessionStorage.removeItem(key)
      }
    } catch {
      // ignore storage restriction
    }
    queryClient.clear()
    set({
      token: null,
      user: null,
      activePortal: 'user',
      isAuthenticated: false,
    })
  },
}))
