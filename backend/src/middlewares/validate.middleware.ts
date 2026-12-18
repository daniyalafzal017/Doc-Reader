import type { Request, Response, NextFunction, RequestHandler } from 'express'
import type { ZodTypeAny } from 'zod'
import { HttpError } from './error.middleware.js'

interface ValidationSchemas {
  body?: ZodTypeAny
  query?: ZodTypeAny
  params?: ZodTypeAny
}

export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params)
      if (!parsed.success) {
        next(new HttpError(400, 'Invalid URL parameters', parsed.error.flatten()))
        return
      }
      req.params = parsed.data as Request['params']
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query)
      if (!parsed.success) {
        next(new HttpError(400, 'Invalid query parameters', parsed.error.flatten()))
        return
      }
      // Express 5 req.query is a getter; keep parsed values safe for downstream
      Object.assign(req.query, parsed.data)
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body)
      if (!parsed.success) {
        next(new HttpError(400, 'Invalid request body', parsed.error.flatten()))
        return
      }
      req.body = parsed.data
    }

    next()
  }
}
