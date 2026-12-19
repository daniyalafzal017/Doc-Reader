import type { Request, Response, NextFunction } from 'express'
import { ZodError } from 'zod'
import { env } from '../config/environment.js'

export class HttpError extends Error {
  statusCode: number
  details?: unknown

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message)
    this.statusCode = statusCode
    this.details = details
  }
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: 'Resource not found',
  })
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    })
    return
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.flatten(),
    })
    return
  }

  const message =
    env.isProduction
      ? 'Internal server error'
      : err instanceof Error
        ? err.message
        : 'Internal server error'
  console.error('[ErrorHandler]', err)
  res.status(500).json({ error: message })
}
