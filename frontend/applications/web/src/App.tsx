import { useEffect, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './config/queryClient'
import { useUIStore } from './store/useUIStore'
import { useAuthStore } from './store/useAuthStore'
import { AppLayout } from './components/layout/AppLayout'
import { LoginPage } from './features/login/pages/LoginPage'
import { AdminDashboardPage } from './features/admin/pages/AdminDashboardPage'
import { WorkspacePage } from './features/workspace/pages/WorkspacePage'
import { FolderDetailPage } from './features/folders/pages/FolderDetailPage'
import { StoragePage } from './features/storage/pages/StoragePage'
import { TrashPage } from './features/trash/pages/TrashPage'
import { SettingsPage } from './features/settings/pages/SettingsPage'
import { MeetingsPage } from './features/meetings/pages/MeetingsPage'
import { ManageWorkspacesPage } from './features/manage-workspaces/pages/ManageWorkspacesPage'
import { ManageWorkspaceDetailPage } from './features/manage-workspaces/pages/ManageWorkspaceDetailPage'
import { WORKSPACES, getWorkspaceById, getOnlyMeFolder, mockDb } from './data/workspaces'

const DEFAULT_WORKSPACE = WORKSPACES[0]
const DEFAULT_ONLY_ME = getOnlyMeFolder(DEFAULT_WORKSPACE)
const DEFAULT_ROUTE = `/workspaces/${DEFAULT_WORKSPACE.id}/folders/${DEFAULT_ONLY_ME.id}`

function getUserDefaultRoute(userId?: string): string {
  const userWorkspaces = userId ? mockDb.getWorkspacesByUserId(userId) : []
  const targetWs = userWorkspaces[0] || DEFAULT_WORKSPACE
  const onlyMe = getOnlyMeFolder(targetWs)
  return `/workspaces/${targetWs.id}/folders/${onlyMe.id}`
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  return <>{children}</>
}

function AdminProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, activePortal } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location, defaultAdmin: true }} replace />
  }

  const isAdminUser =
    activePortal === 'admin' || user?.role === 'admin' || user?.role === 'superadmin'

  if (!isAdminUser) {
    return <Navigate to={getUserDefaultRoute(user?.id)} replace />
  }

  return <>{children}</>
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, user, activePortal } = useAuthStore()

  if (isAuthenticated) {
    if (activePortal === 'admin') {
      return <Navigate to="/admin" replace />
    }
    return <Navigate to={getUserDefaultRoute(user?.id)} replace />
  }

  return <>{children}</>
}

function HomeIndexRedirect() {
  const { user, activePortal } = useAuthStore()
  if (activePortal === 'admin') {
    return <Navigate to="/admin" replace />
  }
  return <Navigate to={getUserDefaultRoute(user?.id)} replace />
}

function WorkspaceDefaultRedirect() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const ws = getWorkspaceById(workspaceId)
  const onlyMe = getOnlyMeFolder(ws)
  return <Navigate to={`/workspaces/${ws.id}/folders/${onlyMe.id}`} replace />
}

export function App() {
  const { theme } = useUIStore()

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
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <div className="h-full w-full overflow-y-auto custom-scrollbar">
                    <LoginPage />
                  </div>
                </PublicRoute>
              }
            />
            <Route
              path="/admin/*"
              element={
                <AdminProtectedRoute>
                  <AdminDashboardPage />
                </AdminProtectedRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<HomeIndexRedirect />} />
              <Route path="workspaces/:workspaceId" element={<WorkspaceDefaultRedirect />} />
              <Route path="workspaces/:workspaceId/overview" element={<WorkspacePage />} />
              <Route path="workspaces/:workspaceId/folders/:folderId" element={<FolderDetailPage />} />
              <Route path="storage" element={<StoragePage />} />
              <Route path="trash" element={<TrashPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="meetings" element={<MeetingsPage />} />
              <Route path="manage-workspaces" element={<ManageWorkspacesPage />} />
              <Route path="manage-workspaces/:workspaceId" element={<ManageWorkspaceDetailPage />} />
              <Route path="*" element={<Navigate to={DEFAULT_ROUTE} replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </div>
    </QueryClientProvider>
  )
}

export default App
