import type { Request, Response, NextFunction } from 'express'

export function responseTimeMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = performance.now()
  const originalWriteHead = res.writeHead.bind(res)

  res.writeHead = ((...args: Parameters<Response['writeHead']>) => {
    const elapsedMs = (performance.now() - start).toFixed(2)
    if (!res.headersSent) {
      res.setHeader('X-Response-Time', `${elapsedMs}ms`)
    }
    return originalWriteHead(...args)
  }) as Response['writeHead']

  next()
}
