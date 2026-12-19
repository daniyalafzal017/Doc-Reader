import { Router } from 'express'
import { requireAdmin } from '../../middlewares/auth.middleware.js'
import { AdminController } from './admin.controller.js'

export const adminRouter = Router()

adminRouter.use(requireAdmin)
adminRouter.get('/overview', AdminController.overview)
