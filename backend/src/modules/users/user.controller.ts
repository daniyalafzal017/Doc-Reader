import type { Request, Response } from 'express'
import { UserService } from './user.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import type { UpdateUserProfileInput } from './user.types.js'

export const UserController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const users = await UserService.listUsers(pagination)
    res.json(users)
  }),

  getMe: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.id || 'usr-1'
    const user = await UserService.getUserById(userId)
    res.json(user)
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.params.userId)
    const user = await UserService.getUserById(userId)
    res.json(user)
  }),

  updateMe: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user?.id || 'usr-1'
    const updated = await UserService.updateProfile(
      userId,
      req.body as UpdateUserProfileInput
    )
    res.json(updated)
  }),
}
