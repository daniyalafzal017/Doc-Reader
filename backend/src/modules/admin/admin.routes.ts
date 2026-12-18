import { Router } from 'express'
import { AdminController } from './admin.controller.js'

export const adminRouter = Router()

adminRouter.get('/overview', AdminController.overview)
