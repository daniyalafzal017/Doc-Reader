import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { uploadSingleFile } from '../../middlewares/upload.middleware.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { UserController } from './user.controller.js'
import {
  listUsersQuerySchema,
  updateProfileBodySchema,
} from './user.validation.js'

export const usersRouter = Router()

usersRouter.get('/', requireAuth, validate({ query: listUsersQuerySchema }), UserController.list)

usersRouter.get('/me', requireAuth, UserController.getMe)
usersRouter.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileBodySchema }),
  UserController.updateMe
)
usersRouter.post('/me/avatar', requireAuth, uploadSingleFile, UserController.uploadAvatar)
usersRouter.delete('/me/avatar', requireAuth, UserController.removeAvatar)
usersRouter.post('/me/cover', requireAuth, uploadSingleFile, UserController.uploadCover)
usersRouter.delete('/me/cover', requireAuth, UserController.removeCover)

usersRouter.get('/:userId/avatar', UserController.getAvatar)
usersRouter.get('/:userId/cover', UserController.getCover)
usersRouter.get('/:userId/shared', requireAuth, UserController.getShared)
usersRouter.get('/:userId', requireAuth, UserController.getById)
