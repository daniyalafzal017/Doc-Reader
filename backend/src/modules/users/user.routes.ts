import { Router } from 'express'
import { UserController } from './user.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  listUsersQuerySchema,
  updateProfileBodySchema,
} from './user.validation.js'

export const usersRouter = Router()

usersRouter.get('/', validate({ query: listUsersQuerySchema }), UserController.list)
usersRouter.get('/me', UserController.getMe)
usersRouter.patch('/me', validate({ body: updateProfileBodySchema }), UserController.updateMe)
usersRouter.get('/:userId', UserController.getById)
