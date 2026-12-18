export const env = {
  apiUrl: (import.meta.env.VITE_API_URL as string) || 'http://localhost:8000/api',
  appName: (import.meta.env.VITE_APP_NAME as string) || 'Intelli Docs Admin Console',
  userUrl: (import.meta.env.VITE_USER_URL as string) || 'http://localhost:5173',
  demoAdminEmail: (import.meta.env.VITE_DEMO_ADMIN_EMAIL as string) || 'admin@intellidocs.local',
  demoAdminPassword: (import.meta.env.VITE_DEMO_ADMIN_PASSWORD as string) || 'adminsecret123',
  isDev: import.meta.env.DEV,
}
