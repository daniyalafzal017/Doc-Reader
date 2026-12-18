export interface HealthLivenessResponse {
  status: 'ok'
  service: string
  architecture: string
  timestamp: string
}

export interface ServicesHealthResponse {
  status: 'ok' | 'degraded'
  timestamp: string
  services: {
    postgres: Awaited<ReturnType<typeof import('../../config/database.js').checkDatabaseHealth>>
    auth: Awaited<ReturnType<typeof import('../../config/auth.js').checkAuthHealth>>
    objectStorage: Awaited<ReturnType<typeof import('../../config/storage.js').checkStorageHealth>>
    aiGateway: Awaited<ReturnType<typeof import('../../config/ai.js').checkAiGatewayHealth>>
    cache: Awaited<ReturnType<typeof import('../../config/redis.js').checkRedisHealth>>
  }
}
