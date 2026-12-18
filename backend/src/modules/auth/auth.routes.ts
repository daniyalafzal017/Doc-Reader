import { Router } from 'express'
import { AuthController } from './auth.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { loginBodySchema, registerBodySchema } from './auth.validation.js'

export const authRouter = Router()

authRouter.get('/status', AuthController.status)
authRouter.post('/register', validate({ body: registerBodySchema }), AuthController.register)
authRouter.post('/signup', validate({ body: registerBodySchema }), AuthController.register)
authRouter.post('/login', validate({ body: loginBodySchema }), AuthController.login)
authRouter.post('/admin-login', validate({ body: loginBodySchema }), AuthController.adminLogin)
authRouter.get('/me', AuthController.me)
authRouter.post('/logout', AuthController.logout)

export const adminAuthRouter = Router()
adminAuthRouter.post('/login', validate({ body: loginBodySchema }), AuthController.adminLogin)
