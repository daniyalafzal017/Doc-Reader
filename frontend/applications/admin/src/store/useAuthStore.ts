import { create } from 'zustand'

export interface AdminProfile {
  id: string
  name: string
  email: string
  role: 'admin'
  permissions: string[]
}

interface AdminAuthState {
  token: string | null
  admin: AdminProfile | null
  isAuthenticated: boolean
  setAuth: (token: string, admin: AdminProfile) => void
  logout: () => void
}

const STORAGE_KEY = 'intelli_admin_auth'

const getInitialState = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // ignore
  }
  return { token: null, admin: null }
}

const initial = getInitialState()

export const useAuthStore = create<AdminAuthState>((set) => ({
  token: initial.token,
  admin: initial.admin,
  isAuthenticated: Boolean(initial.token),

  setAuth: (token, admin) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, admin }))
    set({ token, admin, isAuthenticated: true })
  },

  logout: () => {
    localStorage.removeItem(STORAGE_KEY)
    set({ token: null, admin: null, isAuthenticated: false })
  },
}))
