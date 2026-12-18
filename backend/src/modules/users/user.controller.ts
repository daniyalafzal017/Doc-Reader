import type { Request, Response } from 'express'
import { UserService } from './user.service.js'
import { asyncHandler } from '../../utils/asyncHandler.js'
import { parsePagination } from '../../utils/pagination.js'
import type { UpdateUserProfileInput } from './user.types.js'

function getOriginBaseUrl(req: Request): string {
  const host = req.get('host') || 'localhost:8000'
  return `${req.protocol}://${host}`
}

export const UserController = {
  list: asyncHandler(async (req: Request, res: Response) => {
    const pagination = parsePagination(req.query as Record<string, unknown>, 20, 100)
    const users = await UserService.listUsers(pagination)
    res.json(users)
  }),

  getMe: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const profile = await UserService.getMyProfile(userId)
    res.json(profile)
  }),

  getById: asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.params.userId)
    const user = await UserService.getUserById(userId)
    res.json(user)
  }),

  getShared: asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.params.userId)
    const shared = await UserService.getSharedResources(userId, req.user?.id)
    res.json(shared)
  }),

  updateMe: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const updated = await UserService.updateProfile(
      userId,
      req.body as UpdateUserProfileInput
    )
    res.json(updated)
  }),

  uploadAvatar: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const updated = await UserService.uploadUserImage(
      userId,
      'avatar',
      req.file,
      getOriginBaseUrl(req)
    )
    res.json(updated)
  }),

  removeAvatar: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const updated = await UserService.removeUserImage(userId, 'avatar')
    res.json(updated)
  }),

  uploadCover: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const updated = await UserService.uploadUserImage(
      userId,
      'cover',
      req.file,
      getOriginBaseUrl(req)
    )
    res.json(updated)
  }),

  removeCover: asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id
    const updated = await UserService.removeUserImage(userId, 'cover')
    res.json(updated)
  }),

  getAvatar: asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.params.userId)
    const { buffer, contentType } = await UserService.getUserImageBuffer(
      userId,
      'avatar'
    )
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.send(buffer)
  }),

  getCover: asyncHandler(async (req: Request, res: Response) => {
    const userId = String(req.params.userId)
    const { buffer, contentType } = await UserService.getUserImageBuffer(
      userId,
      'cover'
    )
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.send(buffer)
  }),
}
