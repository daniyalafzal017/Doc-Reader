export const env = {
  apiUrl: (import.meta.env.VITE_API_URL as string) || 'http://localhost:8000/api',
  appName: (import.meta.env.VITE_APP_NAME as string) || 'Intelli Docs',
  demoUserEmail: (import.meta.env.VITE_DEMO_USER_EMAIL as string) || 'user@intellidocs.local',
  demoUserPassword: (import.meta.env.VITE_DEMO_USER_PASSWORD as string) || 'password123',
  demoAdminEmail: (import.meta.env.VITE_DEMO_ADMIN_EMAIL as string) || 'admin@intellidocs.local',
  isDev: import.meta.env.DEV,
}
