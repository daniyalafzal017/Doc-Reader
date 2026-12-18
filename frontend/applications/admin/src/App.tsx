import { useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './config/queryClient'
import { useUIStore } from './store/useUIStore'
import { useAuthStore } from './store/useAuthStore'
import { AdminLoginPage } from './features/login/pages/AdminLoginPage'
import { AdminDashboardPage } from './features/dashboard/pages/AdminDashboardPage'

export function App() {
  const { theme } = useUIStore()
  const { isAuthenticated } = useAuthStore()

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [theme])

  return (
    <QueryClientProvider client={queryClient}>
      <div className="h-screen w-full overflow-hidden bg-background text-foreground transition-colors duration-300">
        {isAuthenticated ? (
          <AdminDashboardPage />
        ) : (
          <div className="h-full w-full overflow-y-auto custom-scrollbar">
            <AdminLoginPage />
          </div>
        )}
      </div>
    </QueryClientProvider>
  )
}

export default App
