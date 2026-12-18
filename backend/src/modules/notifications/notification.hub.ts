import type { Request, Response } from 'express'

const clientsByUser = new Map<string, Set<Response>>()

function removeClient(userId: string, res: Response): void {
  const clients = clientsByUser.get(userId)
  if (!clients) return
  clients.delete(res)
  if (clients.size === 0) {
    clientsByUser.delete(userId)
  }
}

export const NotificationHub = {
  /**
   * Register an authenticated user's HTTP response as a live SSE stream.
   */
  subscribe(userId: string, req: Request, res: Response): void {
    res.status(200)
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders?.()

    let clients = clientsByUser.get(userId)
    if (!clients) {
      clients = new Set<Response>()
      clientsByUser.set(userId, clients)
    }
    clients.add(res)

    const connectedPayload = JSON.stringify({
      userId,
      connectedAt: new Date().toISOString(),
    })
    res.write(`event: connected\ndata: ${connectedPayload}\n\n`)

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n')
      } catch {
        clearInterval(heartbeat)
        removeClient(userId, res)
      }
    }, 25_000)

    req.on('close', () => {
      clearInterval(heartbeat)
      removeClient(userId, res)
    })
  },

  /**
   * Push a named SSE event frame to all active streams for a user.
   */
  emitToUser(
    userId: string,
    eventName: string,
    payload: unknown,
    eventId?: string
  ): void {
    const clients = clientsByUser.get(userId)
    if (!clients || clients.size === 0) return

    const idLine = eventId ? `id: ${eventId}\n` : ''
    const frame = `${idLine}event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`

    for (const res of Array.from(clients)) {
      try {
        if (!res.writableEnded) {
          res.write(frame)
        } else {
          removeClient(userId, res)
        }
      } catch {
        removeClient(userId, res)
      }
    }
  },

  getConnectedUsersCount(): number {
    return clientsByUser.size
  },

  getTotalConnectionsCount(): number {
    let total = 0
    for (const set of clientsByUser.values()) {
      total += set.size
    }
    return total
  },
}
