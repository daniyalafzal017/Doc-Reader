import { Router } from 'express'
import { WorkspaceController } from './workspace.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  addWorkspaceMemberBodySchema,
  createWorkspaceBodySchema,
  updateWorkspaceBodySchema,
  updateWorkspaceMemberBodySchema,
} from './workspace.validation.js'

export const workspacesRouter = Router()

workspacesRouter.get('/', WorkspaceController.list)
workspacesRouter.post(
  '/',
  validate({ body: createWorkspaceBodySchema }),
  WorkspaceController.create
)
workspacesRouter.get('/:workspaceId', WorkspaceController.getById)
workspacesRouter.put(
  '/:workspaceId',
  validate({ body: updateWorkspaceBodySchema }),
  WorkspaceController.update
)
workspacesRouter.patch(
  '/:workspaceId',
  validate({ body: updateWorkspaceBodySchema }),
  WorkspaceController.update
)
workspacesRouter.delete('/:workspaceId', WorkspaceController.remove)

workspacesRouter.get('/:workspaceId/members', WorkspaceController.listMembers)
workspacesRouter.post(
  '/:workspaceId/members',
  validate({ body: addWorkspaceMemberBodySchema }),
  WorkspaceController.addMember
)
workspacesRouter.patch(
  '/:workspaceId/members/:userId',
  validate({ body: updateWorkspaceMemberBodySchema }),
  WorkspaceController.updateMemberRole
)
workspacesRouter.delete('/:workspaceId/members/:userId', WorkspaceController.removeMember)
workspacesRouter.post('/:workspaceId/leave', WorkspaceController.leave)
