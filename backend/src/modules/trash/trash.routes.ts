import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { TrashController } from './trash.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import { trashQuerySchema } from './trash.validation.js'

export const trashRouter = Router()

trashRouter.use(requireAuth)
trashRouter.get('/', validate({ query: trashQuerySchema }), TrashController.list)
trashRouter.post('/:itemId/restore', TrashController.restore)
trashRouter.delete('/:itemId', TrashController.permanentDelete)
trashRouter.post('/empty', validate({ query: trashQuerySchema }), TrashController.empty)
