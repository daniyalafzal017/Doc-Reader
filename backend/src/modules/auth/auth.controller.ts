import type { Request, Response } from 'express'
import { AuthService } from './auth.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import type { LoginInput, RegisterInput } from './auth.types.js'

function applySetCookies(res: Response, cookies: string[]) {
  if (cookies.length > 0) {
    res.setHeader('Set-Cookie', cookies)
  }
}

export const AuthController = {
  status: asyncHandler(async (_req: Request, res: Response) => {
    const status = await AuthService.getStatus()
    res.status(status.status === 'ok' ? 200 : 503).json(status)
  }),

  register: asyncHandler(async (req: Request, res: Response) => {
    const { result, setCookieHeaders } = await AuthService.register(
      req.body as RegisterInput
    )
    applySetCookies(res, setCookieHeaders)
    res.status(201).json(result)
  }),

  login: asyncHandler(async (req: Request, res: Response) => {
    const { result, setCookieHeaders } = await AuthService.login(
      req.body as LoginInput,
      false
    )
    applySetCookies(res, setCookieHeaders)
    res.json(result)
  }),

  adminLogin: asyncHandler(async (req: Request, res: Response) => {
    const { result, setCookieHeaders } = await AuthService.login(
      req.body as LoginInput,
      true
    )
    applySetCookies(res, setCookieHeaders)
    res.json(result)
  }),

  me: asyncHandler(async (req: Request, res: Response) => {
    const payload = await AuthService.getSessionUser({
      attachedUser: req.user,
      cookie: req.headers.cookie,
      authorization: req.headers.authorization,
    })
    res.json(payload)
  }),

  logout: asyncHandler(async (req: Request, res: Response) => {
    const { setCookieHeaders, success } = await AuthService.logout(
      req.headers.cookie
    )
    applySetCookies(res, setCookieHeaders)
    res.json({ success })
  }),
}
