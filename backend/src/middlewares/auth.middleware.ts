import { createHash } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { verifyNeonJwt, neonAuthGetSession } from '../config/auth.js'
import { cache } from '../config/redis.js'
import { query } from '../config/database.js'

export interface RequestUser {
  id: string
  email: string
  name: string
  role: string
  neonAuthUserId?: string
}

declare global {
  namespace Express {
    interface Request {
      user?: RequestUser
    }
  }
}

function hashSessionKey(raw: string): string {
  return createHash('sha256').update(raw).digest('hex')
}

export async function attachUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization
    const allowQueryToken = req.path === '/api/notifications/stream'
    const queryToken =
      allowQueryToken && typeof req.query?.token === 'string'
        ? req.query.token.trim()
        : undefined
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : queryToken || undefined

    if (bearerToken) {
      const cacheKey = `session:jwt:${hashSessionKey(bearerToken)}`
      const cachedUser = await cache.get<RequestUser>(cacheKey)
      if (cachedUser) {
        req.user = cachedUser
        next()
        return
      }

      try {
        const claims = await verifyNeonJwt(bearerToken)
        if (claims.sub || claims.email) {
          const profileRes = await query<{
            id: string
            email: string
            name: string
            role: string
          }>(
            `SELECT id, email, name, role
             FROM user_profiles
             WHERE neon_auth_user_id = $1 OR email = $2
             LIMIT 1`,
            [claims.sub || '', claims.email || '']
          )
          const profile = profileRes.rows[0]
          const resolvedId = profile?.id || claims.sub
          if (!resolvedId) {
            next()
            return
          }
          const resolved: RequestUser = {
            id: resolvedId,
            email: profile?.email || claims.email || '',
            name: profile?.name || claims.name || 'User',
            role: profile?.role || claims.role || 'user',
            neonAuthUserId: claims.sub,
          }
          await cache.set(cacheKey, resolved, 30)
          req.user = resolved
          next()
          return
        }
      } catch {
        // Fallback to Neon Auth session lookup if token is an opaque session token
      }
    }

    const cookie = req.headers.cookie
    const sessionMaterial = bearerToken || cookie
    if (sessionMaterial) {
      const sessionCacheKey = `session:${hashSessionKey(sessionMaterial)}`
      const cachedSessionUser = await cache.get<RequestUser>(sessionCacheKey)
      if (cachedSessionUser) {
        req.user = cachedSessionUser
        next()
        return
      }

      try {
        const sessionRes = await neonAuthGetSession({
          cookie,
          authorization: bearerToken ? `Bearer ${bearerToken}` : undefined,
        })
        const authUser = sessionRes.data?.user
        if (sessionRes.ok && authUser) {
          const profileRes = await query<{
            id: string
            email: string
            name: string
            role: string
          }>(
            `SELECT id, email, name, role
             FROM user_profiles
             WHERE neon_auth_user_id = $1 OR email = $2
             LIMIT 1`,
            [authUser.id, authUser.email]
          )
          const profile = profileRes.rows[0]
          const resolved: RequestUser = {
            id: profile?.id || authUser.id,
            email: profile?.email || authUser.email,
            name: profile?.name || authUser.name || authUser.email,
            role: profile?.role || 'user',
            neonAuthUserId: authUser.id,
          }
          await cache.set(sessionCacheKey, resolved, 30)
          req.user = resolved
        }
      } catch {
        // Ignore invalid/expired session
      }
    }
  } catch {
    // Non-fatal in optional middleware
  }
  next()
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  next()
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' })
    return
  }
  if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
    res.status(403).json({ error: 'Administrator privileges required' })
    return
  }
  next()
}
