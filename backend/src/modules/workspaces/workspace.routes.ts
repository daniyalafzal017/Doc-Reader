import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { uploadSingleFile } from '../../middlewares/upload.middleware.js'
import { WorkspaceController } from './workspace.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  addWorkspaceMemberBodySchema,
  bulkDeleteWorkspacesBodySchema,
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
workspacesRouter.post(
  '/bulk-delete',
  validate({ body: bulkDeleteWorkspacesBodySchema }),
  WorkspaceController.bulkDelete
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

// Workspace avatar & cover image routes (Neon Object Storage)
workspacesRouter.post(
  '/:workspaceId/avatar',
  requireAuth,
  uploadSingleFile,
  WorkspaceController.uploadAvatar
)
workspacesRouter.delete(
  '/:workspaceId/avatar',
  requireAuth,
  WorkspaceController.removeAvatar
)
workspacesRouter.get('/:workspaceId/avatar', WorkspaceController.getAvatar)

workspacesRouter.post(
  '/:workspaceId/cover',
  requireAuth,
  uploadSingleFile,
  WorkspaceController.uploadCover
)
workspacesRouter.delete(
  '/:workspaceId/cover',
  requireAuth,
  WorkspaceController.removeCover
)
workspacesRouter.get('/:workspaceId/cover', WorkspaceController.getCover)
