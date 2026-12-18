import { checkDatabaseHealth } from '../../config/database.js'
import { checkAuthHealth } from '../../config/auth.js'
import { checkStorageHealth } from '../../config/storage.js'
import { checkAiGatewayHealth } from '../../config/ai.js'
import { checkRedisHealth } from '../../config/redis.js'
import type { HealthLivenessResponse, ServicesHealthResponse } from './health.types.js'

export const HealthService = {
  getLiveness(): HealthLivenessResponse {
    return {
      status: 'ok',
      service: 'intelli-docs-backend',
      architecture: 'modular-monolith',
      timestamp: new Date().toISOString(),
    }
  },

  async getServicesHealth(): Promise<{ statusCode: number; payload: ServicesHealthResponse }> {
    const [postgres, auth, objectStorage, aiGateway, cache] = await Promise.all([
      checkDatabaseHealth(),
      checkAuthHealth(),
      checkStorageHealth(),
      checkAiGatewayHealth(),
      checkRedisHealth(),
    ])

    const allCoreHealthy =
      postgres.status === 'ok' &&
      auth.status === 'ok' &&
      objectStorage.status === 'ok' &&
      aiGateway.status === 'ok'

    return {
      statusCode: allCoreHealthy ? 200 : 207,
      payload: {
        status: allCoreHealthy ? 'ok' : 'degraded',
        timestamp: new Date().toISOString(),
        services: { postgres, auth, objectStorage, aiGateway, cache },
      },
    }
  },
}
