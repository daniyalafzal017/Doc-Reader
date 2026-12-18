export const env = {
  apiUrl: (import.meta.env.VITE_API_URL as string) || 'http://localhost:8000/api',
  appName: (import.meta.env.VITE_APP_NAME as string) || 'Intelli Docs User Workspace',
  adminUrl: (import.meta.env.VITE_ADMIN_URL as string) || 'http://localhost:5174',
  demoUserEmail: (import.meta.env.VITE_DEMO_USER_EMAIL as string) || 'user@intellidocs.local',
  demoUserPassword: (import.meta.env.VITE_DEMO_USER_PASSWORD as string) || 'password123',
  isDev: import.meta.env.DEV,
}
