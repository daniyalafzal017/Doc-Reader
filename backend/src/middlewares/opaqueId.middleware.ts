import type { Request, Response, NextFunction } from 'express'
import { isOpaqueToken, unsealResourceId } from '../utils/opaqueId.js'

const QUERY_ID_FIELDS = new Set([
  'workspaceId',
  'folderId',
  'documentId',
  'userId',
  'sessionId',
  'itemId',
])

const BODY_ID_FIELDS = new Set([
  'workspaceId',
  'folderId',
  'targetFolderId',
  'targetWorkspaceId',
  'documentId',
  'documentIds',
  'fileIds',
  'folderIds',
  'workspaceIds',
  'userIds',
  'invitedUserIds',
  'userId',
  'sessionId',
  'itemId',
])

function unsealValue(value: unknown): { ok: boolean; value: unknown } {
  if (typeof value === 'string') {
    if (!value.startsWith('v1.')) return { ok: true, value }
    const unsealed = unsealResourceId(value)
    if (!unsealed) return { ok: false, value }
    return { ok: true, value: unsealed.id }
  }
  if (Array.isArray(value)) {
    const out: unknown[] = []
    for (const item of value) {
      if (typeof item === 'string' && item.startsWith('v1.')) {
        const unsealed = unsealResourceId(item)
        if (!unsealed) return { ok: false, value }
        out.push(unsealed.id)
      } else {
        out.push(item)
      }
    }
    return { ok: true, value: out }
  }
  return { ok: true, value }
}

function unsealObjectFields(
  obj: Record<string, unknown>,
  fields: Set<string>,
  depth = 0
): boolean {
  if (depth > 3) return true
  for (const key of Object.keys(obj)) {
    const val = obj[key]
    if (fields.has(key)) {
      const result = unsealValue(val)
      if (!result.ok) return false
      obj[key] = result.value
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      if (!unsealObjectFields(val as Record<string, unknown>, fields, depth + 1)) {
        return false
      }
    } else if (Array.isArray(val) && key === 'items') {
      for (const entry of val) {
        if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
          if (!unsealObjectFields(entry as Record<string, unknown>, fields, depth + 1)) {
            return false
          }
        }
      }
    }
  }
  return true
}

export function unsealRequestBodyIds(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    const ok = unsealObjectFields(req.body as Record<string, unknown>, BODY_ID_FIELDS)
    if (!ok) {
      res.status(400).json({ error: 'Invalid resource reference' })
      return
    }
  }
  next()
}

export function opaqueIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // 1. Unseal any `v1.*` path segments in req.url before Express route matching
  const qIdx = req.url.indexOf('?')
  const rawPathname = qIdx >= 0 ? req.url.slice(0, qIdx) : req.url
  const rawSearch = qIdx >= 0 ? req.url.slice(qIdx) : ''

  if (rawPathname.includes('/v1.')) {
    const segments = rawPathname.split('/')
    let modified = false

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i]
      if (!seg || !seg.startsWith('v1.')) continue
      let decoded = seg
      try {
        decoded = decodeURIComponent(seg)
      } catch {
        res.status(404).json({ error: 'Resource not found' })
        return
      }
      if (!isOpaqueToken(decoded)) {
        res.status(404).json({ error: 'Resource not found' })
        return
      }
      const unsealed = unsealResourceId(decoded)
      if (!unsealed) {
        res.status(404).json({ error: 'Resource not found' })
        return
      }
      segments[i] = encodeURIComponent(unsealed.id)
      modified = true
    }

    if (modified) {
      req.url = `${segments.join('/')}${rawSearch}`
    }
  }

  // 2. Unseal known query ID fields
  if (req.query && typeof req.query === 'object') {
    const qObj = req.query as Record<string, unknown>
    for (const key of Object.keys(qObj)) {
      if (!QUERY_ID_FIELDS.has(key)) continue
      const result = unsealValue(qObj[key])
      if (!result.ok) {
        res.status(400).json({ error: 'Invalid resource reference' })
        return
      }
      qObj[key] = result.value
    }
  }

  // 3. Unseal known body ID fields (recursively up to 3 levels)
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    const ok = unsealObjectFields(req.body as Record<string, unknown>, BODY_ID_FIELDS)
    if (!ok) {
      res.status(400).json({ error: 'Invalid resource reference' })
      return
    }
  }

  next()
}
