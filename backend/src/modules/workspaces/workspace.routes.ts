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

workspacesRouter.get('/', requireAuth, WorkspaceController.list)
workspacesRouter.post(
  '/',
  requireAuth,
  validate({ body: createWorkspaceBodySchema }),
  WorkspaceController.create
)
workspacesRouter.post(
  '/bulk-delete',
  requireAuth,
  validate({ body: bulkDeleteWorkspacesBodySchema }),
  WorkspaceController.bulkDelete
)
workspacesRouter.get('/:workspaceId', requireAuth, WorkspaceController.getById)
workspacesRouter.put(
  '/:workspaceId',
  requireAuth,
  validate({ body: updateWorkspaceBodySchema }),
  WorkspaceController.update
)
workspacesRouter.patch(
  '/:workspaceId',
  requireAuth,
  validate({ body: updateWorkspaceBodySchema }),
  WorkspaceController.update
)
workspacesRouter.delete('/:workspaceId', requireAuth, WorkspaceController.remove)

workspacesRouter.get('/:workspaceId/members', requireAuth, WorkspaceController.listMembers)
workspacesRouter.post(
  '/:workspaceId/members',
  requireAuth,
  validate({ body: addWorkspaceMemberBodySchema }),
  WorkspaceController.addMember
)
workspacesRouter.patch(
  '/:workspaceId/members/:userId',
  requireAuth,
  validate({ body: updateWorkspaceMemberBodySchema }),
  WorkspaceController.updateMemberRole
)
workspacesRouter.delete(
  '/:workspaceId/members/:userId',
  requireAuth,
  WorkspaceController.removeMember
)
workspacesRouter.post('/:workspaceId/leave', requireAuth, WorkspaceController.leave)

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
