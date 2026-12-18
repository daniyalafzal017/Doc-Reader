import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose'
import { env } from './environment.js'

let jwksClient: ReturnType<typeof createRemoteJWKSet> | null = null

function getJwks() {
  if (!env.neonAuthJwksUrl) {
    throw new Error('NEON_AUTH_JWKS_URL is not configured.')
  }
  if (!jwksClient) {
    jwksClient = createRemoteJWKSet(new URL(env.neonAuthJwksUrl))
  }
  return jwksClient
}

export interface NeonJwtClaims extends JWTPayload {
  sub?: string
  email?: string
  name?: string
  role?: string
}

export async function verifyNeonJwt(token: string): Promise<NeonJwtClaims> {
  const jwks = getJwks()
  const { payload } = await jwtVerify(token, jwks)
  return payload as NeonJwtClaims
}

export interface NeonAuthResponse<T = Record<string, unknown>> {
  ok: boolean
  status: number
  data: T
  setCookieHeaders: string[]
}

async function callNeonAuth<T = Record<string, unknown>>(
  endpointPath: string,
  options: {
    method?: string
    body?: unknown
    headers?: Record<string, string>
  } = {}
): Promise<NeonAuthResponse<T>> {
  if (!env.neonAuthBaseUrl) {
    throw new Error('NEON_AUTH_BASE_URL is not configured.')
  }

  const url = `${env.neonAuthBaseUrl}${endpointPath.startsWith('/') ? endpointPath : `/${endpointPath}`}`
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Origin: env.frontendUrl,
    ...(options.headers || {}),
  }

  const response = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  const text = await response.text()
  let parsed: unknown = {}
  try {
    parsed = text ? JSON.parse(text) : {}
  } catch {
    parsed = { raw: text }
  }

  const setCookieHeaders =
    typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : []

  return {
    ok: response.ok,
    status: response.status,
    data: parsed as T,
    setCookieHeaders,
  }
}

export async function neonAuthSignUp(input: {
  name: string
  email: string
  password: string
}) {
  return callNeonAuth<{
    token?: string
    user?: { id: string; email: string; name?: string; image?: string | null }
    message?: string
    code?: string
  }>('/sign-up/email', {
    method: 'POST',
    body: input,
  })
}

export async function neonAuthSignIn(input: {
  email: string
  password: string
}) {
  return callNeonAuth<{
    token?: string
    user?: { id: string; email: string; name?: string; image?: string | null }
    message?: string
    code?: string
  }>('/sign-in/email', {
    method: 'POST',
    body: input,
  })
}

export async function neonAuthGetSession(cookieOrAuthHeader: {
  cookie?: string
  authorization?: string
}) {
  const headers: Record<string, string> = {}
  if (cookieOrAuthHeader.cookie) headers.Cookie = cookieOrAuthHeader.cookie
  if (cookieOrAuthHeader.authorization) headers.Authorization = cookieOrAuthHeader.authorization

  return callNeonAuth<{
    session?: Record<string, unknown>
    user?: { id: string; email: string; name?: string; image?: string | null }
  } | null>('/get-session', {
    method: 'GET',
    headers,
  })
}

export async function neonAuthSignOut(cookie?: string) {
  return callNeonAuth('/sign-out', {
    method: 'POST',
    headers: cookie ? { Cookie: cookie } : {},
    body: {},
  })
}

export async function checkAuthHealth(): Promise<{
  status: 'ok' | 'error'
  baseUrl: string
  jwksKeysCount?: number
  latencyMs: number
  error?: string
}> {
  const start = Date.now()
  try {
    if (!env.neonAuthJwksUrl || !env.neonAuthBaseUrl) {
      throw new Error('NEON_AUTH_BASE_URL or NEON_AUTH_JWKS_URL is missing')
    }
    const res = await fetch(env.neonAuthJwksUrl)
    if (!res.ok) {
      throw new Error(`JWKS responded with HTTP ${res.status}`)
    }
    const jwks = (await res.json()) as { keys?: unknown[] }
    return {
      status: 'ok',
      baseUrl: env.neonAuthBaseUrl,
      jwksKeysCount: Array.isArray(jwks.keys) ? jwks.keys.length : 0,
      latencyMs: Date.now() - start,
    }
  } catch (err) {
    return {
      status: 'error',
      baseUrl: env.neonAuthBaseUrl,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Neon Auth health check failed',
    }
  }
}
