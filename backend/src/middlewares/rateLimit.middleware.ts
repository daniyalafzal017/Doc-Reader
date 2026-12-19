import type { Request, Response, NextFunction } from 'express'

interface RateLimitOptions {
  windowMs: number
  max: number
  keyPrefix: string
  message?: string
}

interface Bucket {
  timestamps: number[]
}

export function createRateLimiter(options: RateLimitOptions) {
  const { windowMs, max, keyPrefix, message = 'Too many requests, please try again later' } = options
  const buckets = new Map<string, Bucket>()

  // Periodic cleanup to keep memory bounded
  const cleanupInterval = setInterval(() => {
    const cutoff = Date.now() - windowMs
    for (const [key, bucket] of buckets.entries()) {
      bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff)
      if (bucket.timestamps.length === 0) {
        buckets.delete(key)
      }
    }
  }, Math.max(windowMs, 60_000))
  cleanupInterval.unref?.()

  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now()
    const cutoff = now - windowMs
    const clientIp =
      req.ip ||
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0].trim()
        : '') ||
      req.socket.remoteAddress ||
      'unknown'
    const key = `${keyPrefix}:${req.user?.id || clientIp}`

    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { timestamps: [] }
      buckets.set(key, bucket)
    }

    bucket.timestamps = bucket.timestamps.filter((ts) => ts > cutoff)

    const remaining = Math.max(0, max - bucket.timestamps.length - 1)
    res.setHeader('X-RateLimit-Limit', String(max))
    res.setHeader('X-RateLimit-Remaining', String(remaining))

    if (bucket.timestamps.length >= max) {
      const oldest = bucket.timestamps[0] ?? now
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000))
      res.setHeader('Retry-After', String(retryAfterSeconds))
      res.setHeader('X-RateLimit-Remaining', '0')
      res.status(429).json({ error: message })
      return
    }

    bucket.timestamps.push(now)
    next()
  }
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: 'auth',
  message: 'Too many authentication attempts, please try again later',
})

export const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  keyPrefix: 'ai',
  message: 'AI rate limit exceeded, please slow down',
})

export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 300,
  keyPrefix: 'api',
  message: 'Too many requests, please try again later',
})
