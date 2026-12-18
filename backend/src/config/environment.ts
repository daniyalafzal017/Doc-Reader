import dotenv from 'dotenv'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const backendRoot = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(backendRoot, '..')

const envCandidates = [
  path.join(backendRoot, '.env.local'),
  path.join(backendRoot, '.env'),
  path.join(repoRoot, '.env.local'),
  path.join(repoRoot, '.env'),
]

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false })
  }
}

export const env = {
  port: Number(process.env.PORT || 8000),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  // Neon Lakebase Postgres
  databaseUrl: process.env.DATABASE_URL || '',
  databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '',

  // Redis / Fast Response Cache
  redisUrl: process.env.REDIS_URL || '',
  cacheTtlSeconds: Number(process.env.CACHE_TTL_SECONDS || 30),

  // Neon Managed Auth
  neonAuthBaseUrl: (process.env.NEON_AUTH_BASE_URL || '').replace(/\/+$/, ''),
  neonAuthJwksUrl: process.env.NEON_AUTH_JWKS_URL || '',

  // Neon Object Storage (S3-compatible)
  storageBucket: process.env.NEON_STORAGE_BUCKET || 'uploads',
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  awsEndpointUrlS3: process.env.AWS_ENDPOINT_URL_S3 || '',
  awsRegion: process.env.AWS_REGION || 'us-east-2',

  // Neon AI Gateway
  neonAiGatewayBaseUrl: (process.env.NEON_AI_GATEWAY_BASE_URL || '').replace(/\/+$/, ''),
  neonAiGatewayToken: process.env.NEON_AI_GATEWAY_TOKEN || '',

  // Optional Free-Tier LLM Providers
  defaultAiProvider: (process.env.DEFAULT_AI_PROVIDER ||
    (process.env.GEMINI_API_KEY
      ? 'gemini'
      : process.env.GROQ_API_KEY
        ? 'groq'
        : process.env.OPENROUTER_API_KEY
          ? 'openrouter'
          : 'neon')) as 'neon' | 'groq' | 'gemini' | 'openrouter',
  groqApiKey: process.env.GROQ_API_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openRouterApiKey: process.env.OPENROUTER_API_KEY || '',
}
