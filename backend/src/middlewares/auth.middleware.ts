import type { Request, Response, NextFunction } from 'express'
import { verifyNeonJwt, neonAuthGetSession } from '../config/auth.js'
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

export async function attachUser(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined

    if (bearerToken) {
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
          req.user = {
            id: profile?.id || claims.sub || 'usr-1',
            email: profile?.email || claims.email || '',
            name: profile?.name || claims.name || 'User',
            role: profile?.role || claims.role || 'user',
            neonAuthUserId: claims.sub,
          }
          next()
          return
        }
      } catch {
        // Fallback to Neon Auth session lookup if token is an opaque session token
      }
    }

    const cookie = req.headers.cookie
    if (cookie || bearerToken) {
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
          req.user = {
            id: profile?.id || authUser.id,
            email: profile?.email || authUser.email,
            name: profile?.name || authUser.name || authUser.email,
            role: profile?.role || 'user',
            neonAuthUserId: authUser.id,
          }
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
