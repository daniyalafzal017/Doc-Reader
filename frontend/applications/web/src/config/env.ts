export type FrontendAppEnv = 'development' | 'staging' | 'production'

function normalizeFrontendEnv(raw?: string): FrontendAppEnv {
  const val = (raw || '').trim().toLowerCase()
  if (val === 'prod' || val === 'production') return 'production'
  if (val === 'stage' || val === 'staging') return 'staging'
  return 'development'
}

const appEnv = normalizeFrontendEnv(
  (import.meta.env.VITE_APP_ENV as string | undefined) || import.meta.env.MODE
)

export const env = {
  appEnv,
  isDev: appEnv === 'development',
  isStaging: appEnv === 'staging',
  isProd: appEnv === 'production',
  apiUrl: ((import.meta.env.VITE_API_URL as string) || 'http://localhost:8000').replace(
    /\/+$/,
    ''
  ),
  appName: (import.meta.env.VITE_APP_NAME as string) || 'Intelli Docs',
  demoUserEmail:
    appEnv === 'production'
      ? (import.meta.env.VITE_DEMO_USER_EMAIL as string) || ''
      : (import.meta.env.VITE_DEMO_USER_EMAIL as string) || 'user@intellidocs.local',
  demoUserPassword:
    appEnv === 'production'
      ? (import.meta.env.VITE_DEMO_USER_PASSWORD as string) || ''
      : (import.meta.env.VITE_DEMO_USER_PASSWORD as string) || 'password123',
  demoAdminEmail:
    appEnv === 'production'
      ? (import.meta.env.VITE_DEMO_ADMIN_EMAIL as string) || ''
      : (import.meta.env.VITE_DEMO_ADMIN_EMAIL as string) || 'admin@intellidocs.local',
}
