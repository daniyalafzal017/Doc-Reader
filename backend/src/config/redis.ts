import { Redis } from 'ioredis'
import { env } from './environment.js'

interface MemoryEntry {
  value: string
  expiresAt: number
}

const memoryStore = new Map<string, MemoryEntry>()

let redisClient: Redis | null = null
let redisReady = false

if (env.redisUrl) {
  redisClient = new Redis(env.redisUrl, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 2000,
    enableOfflineQueue: false,
  })

  redisClient.on('ready', () => {
    redisReady = true
    console.log('[Cache] Connected to Redis.')
  })

  redisClient.on('error', () => {
    redisReady = false
  })

  redisClient.on('close', () => {
    redisReady = false
  })

  redisClient.connect().catch(() => {
    redisReady = false
  })
}

function getMemory<T>(key: string): T | null {
  const entry = memoryStore.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key)
    return null
  }
  return JSON.parse(entry.value) as T
}

function setMemory(key: string, value: unknown, ttlSeconds: number): void {
  if (memoryStore.size > 2000) {
    const firstKey = memoryStore.keys().next().value
    if (firstKey) memoryStore.delete(firstKey)
  }
  memoryStore.set(key, {
    value: JSON.stringify(value),
    expiresAt: Date.now() + ttlSeconds * 1000,
  })
}

export const cache = {
  mode(): 'redis' | 'memory-fallback' {
    return redisClient && redisReady ? 'redis' : 'memory-fallback'
  },

  async get<T>(key: string): Promise<T | null> {
    if (redisClient && redisReady) {
      try {
        const raw = await redisClient.get(key)
        return raw ? (JSON.parse(raw) as T) : null
      } catch {
        // Fallback to in-memory cache
      }
    }
    return getMemory<T>(key)
  },

  async set(
    key: string,
    value: unknown,
    ttlSeconds = env.cacheTtlSeconds
  ): Promise<void> {
    setMemory(key, value, ttlSeconds)
    if (redisClient && redisReady) {
      try {
        await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds)
      } catch {
        // Ignore Redis write error; memory fallback already updated
      }
    }
  },

  async del(key: string): Promise<void> {
    memoryStore.delete(key)
    if (redisClient && redisReady) {
      try {
        await redisClient.del(key)
      } catch {
        // ignore
      }
    }
  },

  async delByPrefix(prefix: string): Promise<void> {
    for (const key of memoryStore.keys()) {
      if (key.startsWith(prefix)) {
        memoryStore.delete(key)
      }
    }
    if (redisClient && redisReady) {
      try {
        const keys = await redisClient.keys(`${prefix}*`)
        if (keys.length > 0) {
          await redisClient.del(...keys)
        }
      } catch {
        // ignore
      }
    }
  },

  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    fetcher: () => Promise<T>
  ): Promise<T> {
    const cached = await this.get<T>(key)
    if (cached !== null) {
      return cached
    }
    const fresh = await fetcher()
    await this.set(key, fresh, ttlSeconds)
    return fresh
  },

  async close(): Promise<void> {
    memoryStore.clear()
    if (redisClient) {
      await redisClient.quit().catch(() => {})
    }
  },
}

export async function checkRedisHealth(): Promise<{
  status: 'ok'
  mode: 'redis' | 'memory-fallback'
  entriesCount: number
  latencyMs: number
}> {
  const start = Date.now()
  if (redisClient && redisReady) {
    try {
      await redisClient.ping()
      return {
        status: 'ok',
        mode: 'redis',
        entriesCount: memoryStore.size,
        latencyMs: Date.now() - start,
      }
    } catch {
      // fall through
    }
  }
  return {
    status: 'ok',
    mode: 'memory-fallback',
    entriesCount: memoryStore.size,
    latencyMs: Date.now() - start,
  }
}
