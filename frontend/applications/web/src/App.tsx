import { useEffect, type ReactNode } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
  useParams,
} from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { Spinner } from '@packages/library'
import { queryClient } from './config/queryClient'
import { useUIStore } from './store/useUIStore'
import { useAuthStore } from './store/useAuthStore'
import { apiClient } from './api/apiClient'
import { API_ENDPOINTS } from './api/endpoints'
import { appRoutes } from './utils/routes'
import type { UserAccount } from './types/models'
import { AppLayout } from './components/layout/AppLayout'
import { AppErrorBoundary } from './components/common/AppErrorBoundary'
import { LoginPage } from './features/login/pages/LoginPage'
import { AdminDashboardPage } from './features/admin/pages/AdminDashboardPage'
import { WorkspacePage } from './features/workspace/pages/WorkspacePage'
import { FolderDetailPage } from './features/folders/pages/FolderDetailPage'
import { ContentDetailPage } from './features/content/pages/ContentDetailPage'
import { StoragePage } from './features/storage/pages/StoragePage'
import { TrashPage } from './features/trash/pages/TrashPage'
import { SettingsPage } from './features/settings/pages/SettingsPage'
import { ProfilePage } from './features/profile/pages/ProfilePage'
import { UsersDirectoryPage } from './features/users/pages/UsersDirectoryPage'
import { UserDetailPage } from './features/users/pages/UserDetailPage'
import { MeetingsPage } from './features/meetings/pages/MeetingsPage'
import { MeetingDetailPage } from './features/meetings/pages/MeetingDetailPage'
import { ManageWorkspacesPage } from './features/manage-workspaces/pages/ManageWorkspacesPage'
import { ManageWorkspaceDetailPage } from './features/manage-workspaces/pages/ManageWorkspaceDetailPage'
import { NotFoundPage } from './features/not-found/pages/NotFoundPage'
import { useWorkspace, useWorkspaces } from './features/workspace/hooks/useWorkspace'

function LoadingScreen() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <Spinner size="lg" />
    </div>
  )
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
  const { isAuthenticated, user } = useAuthStore()
  const location = useLocation()

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        state={{ from: location, defaultAdmin: true }}
        replace
      />
    )
  }

  const isAdminUser = user?.role === 'admin' || user?.role === 'superadmin'

  if (!isAdminUser) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

function HomeIndexRedirect() {
  const { activePortal, user } = useAuthStore()
  const { workspaces, isLoading } = useWorkspaces()

  const isAdminRole = user?.role === 'admin' || user?.role === 'superadmin'
  if (activePortal === 'admin' && isAdminRole) {
    return <Navigate to="/admin" replace />
  }

  if (isLoading) {
    return <LoadingScreen />
  }

  const targetWs = workspaces[0]
  if (!targetWs) {
    return <Navigate to="/manage-workspaces" replace />
  }

  if (targetWs.defaultFolderRef || targetWs.defaultFolderId) {
    return (
      <Navigate
        to={appRoutes.folder(targetWs, targetWs.defaultFolderRef || targetWs.defaultFolderId || '')}
        replace
      />
    )
  }

  return <Navigate to={appRoutes.workspaceOverview(targetWs)} replace />
}

function PublicRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuthStore()

  if (isAuthenticated) {
    return <HomeIndexRedirect />
  }

  return <>{children}</>
}

function WorkspaceDefaultRedirect() {
  const { workspaceId } = useParams<{ workspaceId: string }>()
  const { workspace, isLoading } = useWorkspace(workspaceId)

  if (isLoading && !workspace) {
    return <LoadingScreen />
  }

  if (!workspace) {
    return (
      <NotFoundPage
        resource="workspace"
        backTo="/manage-workspaces"
        backLabel="Manage Workspaces"
      />
    )
  }

  if (workspace.defaultFolderRef || workspace.defaultFolderId) {
    return (
      <Navigate
        to={appRoutes.folder(
          workspace,
          workspace.defaultFolderRef || workspace.defaultFolderId || ''
        )}
        replace
      />
    )
  }

  return <Navigate to={appRoutes.workspaceOverview(workspace)} replace />
}

export function App() {
  const { theme } = useUIStore()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const logout = useAuthStore((s) => s.logout)
  const updateUser = useAuthStore((s) => s.updateUser)

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [theme])

  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    apiClient
      .get<{ user?: UserAccount }>(API_ENDPOINTS.AUTH.ME)
      .then((res) => {
        if (!cancelled && res?.user) {
          updateUser(res.user)
        }
      })
      .catch(() => {
        if (!cancelled) {
          logout()
        }
      })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, logout, updateUser])

  return (
    <QueryClientProvider client={queryClient}>
      <div className="h-screen w-full overflow-hidden bg-background text-foreground transition-colors duration-300">
        <BrowserRouter>
          <AppErrorBoundary>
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
              {/* Opaque clean URL routes */}
              <Route path="s/:workspaceId" element={<WorkspaceDefaultRedirect />} />
              <Route path="s/:workspaceId/overview" element={<WorkspacePage />} />
              <Route path="s/:workspaceId/f/:folderId" element={<FolderDetailPage />} />
              <Route
                path="s/:workspaceId/f/:folderId/c/:fileId"
                element={<ContentDetailPage />}
              />
              {/* Legacy routes kept for backwards compatibility */}
              <Route
                path="workspaces/:workspaceId"
                element={<WorkspaceDefaultRedirect />}
              />
              <Route
                path="workspaces/:workspaceId/overview"
                element={<WorkspacePage />}
              />
              <Route
                path="workspaces/:workspaceId/folders/:folderId"
                element={<FolderDetailPage />}
              />
              <Route
                path="workspaces/:workspaceId/folders/:folderId/files/:fileId"
                element={<ContentDetailPage />}
              />
              <Route path="storage" element={<StoragePage />} />
              <Route path="trash" element={<TrashPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="users" element={<UsersDirectoryPage />} />
              <Route path="users/:userId" element={<UserDetailPage />} />
              <Route path="meetings" element={<MeetingsPage />} />
              <Route path="meetings/:meetingId" element={<MeetingDetailPage />} />
              <Route path="manage-workspaces" element={<ManageWorkspacesPage />} />
              <Route
                path="manage-workspaces/:workspaceId"
                element={<ManageWorkspaceDetailPage />}
              />
              <Route path="*" element={<NotFoundPage resource="page" />} />
            </Route>
            <Route
              path="*"
              element={
                <NotFoundPage
                  resource="page"
                  fullScreen
                  primaryTo="/login"
                  primaryLabel="Go to Login"
                  showGoBack={false}
                />
              }
            />
          </Routes>
          </AppErrorBoundary>
        </BrowserRouter>
      </div>
    </QueryClientProvider>
  )
}

export default App
