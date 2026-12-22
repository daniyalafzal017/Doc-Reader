import dotenv from 'dotenv'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export type AppEnv = 'development' | 'staging' | 'production'

function normalizeAppEnv(raw?: string): AppEnv {
  const val = (raw || '').trim().toLowerCase()
  if (val === 'prod' || val === 'production') return 'production'
  if (val === 'stage' || val === 'staging') return 'staging'
  return 'development'
}

function resolveCliEnvArg(): string | undefined {
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i]
    if (arg.startsWith('--env=')) {
      return arg.slice('--env='.length)
    }
    if (arg === '--env' && process.argv[i + 1]) {
      return process.argv[i + 1]
    }
  }
  return undefined
}

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const backendRoot = path.resolve(__dirname, '../..')
const repoRoot = path.resolve(backendRoot, '..')

const appEnv = normalizeAppEnv(
  resolveCliEnvArg() || process.env.APP_ENV || process.env.NODE_ENV
)

// Precedence order (first file that defines a key wins with override: false):
// environment-specific local overrides -> environment-specific defaults -> shared local -> shared base
const envCandidates = [
  path.join(backendRoot, `.env.${appEnv}.local`),
  path.join(backendRoot, `.env.${appEnv}`),
  path.join(backendRoot, '.env.local'),
  path.join(backendRoot, '.env'),
  path.join(repoRoot, `.env.${appEnv}.local`),
  path.join(repoRoot, `.env.${appEnv}`),
  path.join(repoRoot, '.env.local'),
  path.join(repoRoot, '.env'),
]

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false })
  }
}

const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '')

const parsedCorsOrigins = Array.from(
  new Set(
    [
      frontendUrl,
      ...(process.env.CORS_ORIGINS || '')
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean),
      ...(appEnv === 'development'
        ? ['http://localhost:5173', 'http://127.0.0.1:5173']
        : []),
    ].filter(Boolean)
  )
)

const isProduction = appEnv === 'production'
const isStaging = appEnv === 'staging'
const isDevelopment = appEnv === 'development'

export const env = {
  appEnv,
  isDevelopment,
  isStaging,
  isProduction,
  port: Number(process.env.PORT || 8000),
  nodeEnv: process.env.NODE_ENV || (isProduction ? 'production' : 'development'),
  frontendUrl,
  corsOrigins: parsedCorsOrigins,
  logFormat: process.env.LOG_FORMAT || (isProduction ? 'combined' : 'dev'),
  maxUploadMb: Math.max(1, Number(process.env.MAX_UPLOAD_MB || 50)),
  ragTopKFolder: Math.max(1, Math.min(20, Number(process.env.RAG_TOP_K_FOLDER || 8))),
  ragTopKFile: Math.max(1, Math.min(20, Number(process.env.RAG_TOP_K_FILE || 6))),

  // Neon Lakebase Postgres
  databaseUrl: process.env.DATABASE_URL || '',
  databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '',

  // Redis / Fast Response Cache
  redisUrl: process.env.REDIS_URL || '',
  cacheTtlSeconds: Number(process.env.CACHE_TTL_SECONDS || 30),

  // URL / Resource ID Encryption (AES-256-GCM)
  urlEncryptionSecret: process.env.URL_ENCRYPTION_SECRET || '',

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

  // Proxyon OpenAI-Compatible AI Gateway (optional; routes built-in chat/agent/RAG traffic when set)
  proxyonUrl: (process.env.PROXYON_URL || process.env.PROXYON_BASE_URL || '').trim().replace(/\/+$/, ''),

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

  // LiveKit Real-Time Audio/Video Meetings (Local dev + Production Cloud/Self-Hosted)
  livekitUrl: (
    process.env.LIVEKIT_URL ||
    (isDevelopment ? 'ws://localhost:7880' : '')
  ).replace(/\/+$/, ''),
  livekitPublicUrl: (
    process.env.LIVEKIT_PUBLIC_URL ||
    process.env.LIVEKIT_URL ||
    (isDevelopment ? 'ws://localhost:7880' : '')
  ).replace(/\/+$/, ''),
  livekitApiKey:
    process.env.LIVEKIT_API_KEY || (isDevelopment ? 'devkey' : ''),
  livekitApiSecret:
    process.env.LIVEKIT_API_SECRET || (isDevelopment ? 'secret' : ''),
}
