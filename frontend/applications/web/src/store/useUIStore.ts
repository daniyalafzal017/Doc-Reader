import { create } from 'zustand'

export type ThemeMode = 'dark' | 'light'

export interface UINotice {
  message: string
  type: 'info' | 'warning' | 'error'
}

interface UIState {
  theme: ThemeMode
  toggleTheme: () => void
  setTheme: (theme: ThemeMode) => void
  isSidebarCollapsed: boolean
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  isAgentDrawerOpen: boolean
  toggleAgentDrawer: () => void
  setAgentDrawerOpen: (open: boolean) => void
  notice: UINotice | null
  showNotice: (message: string, type?: UINotice['type']) => void
  clearNotice: () => void
}

const THEME_STORAGE_KEY = 'intelli_theme'
const SIDEBAR_STORAGE_KEY = 'intelli_sidebar_collapsed'

const getInitialTheme = (): ThemeMode => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // ignore
  }
  return 'light'
}

const getInitialSidebarState = (): boolean => {
  try {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY)
    if (saved !== null) return JSON.parse(saved)
  } catch {
    // ignore
  }
  // Default expanded on large screens, collapsed on mobile
  if (typeof window !== 'undefined') {
    return window.innerWidth < 768
  }
  return false
}

export const useUIStore = create<UIState>((set) => ({
  theme: getInitialTheme(),
  isSidebarCollapsed: getInitialSidebarState(),
  isAgentDrawerOpen: false,
  notice: null,

  toggleAgentDrawer: () =>
    set((state) => ({ isAgentDrawerOpen: !state.isAgentDrawerOpen })),
  setAgentDrawerOpen: (open: boolean) => set({ isAgentDrawerOpen: open }),

  showNotice: (message, type = 'info') => set({ notice: { message, type } }),
  clearNotice: () => set({ notice: null }),

  toggleTheme: () =>
    set((state) => {
      const nextTheme = state.theme === 'dark' ? 'light' : 'dark'
      localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
      if (nextTheme === 'dark') {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      return { theme: nextTheme }
    }),

  setTheme: (theme) => {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    set({ theme })
  },

  toggleSidebar: () =>
    set((state) => {
      const next = !state.isSidebarCollapsed
      localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify(next))
      return { isSidebarCollapsed: next }
    }),

  setSidebarCollapsed: (collapsed: boolean) => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify(collapsed))
    set({ isSidebarCollapsed: collapsed })
  },
}))

