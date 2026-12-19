import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.middleware.js'
import { uploadSingleFile } from '../../middlewares/upload.middleware.js'
import { FolderController } from './folder.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  addFolderMemberBodySchema,
  bulkDeleteFoldersBodySchema,
  bulkMoveFoldersBodySchema,
  createFolderBodySchema,
  updateFolderBodySchema,
  updateFolderMemberRoleBodySchema,
} from './folder.validation.js'

export const foldersRouter = Router()

// Workspace-scoped folder routes
foldersRouter.get(
  '/workspaces/:workspaceId/folders',
  requireAuth,
  FolderController.listByWorkspace
)
foldersRouter.post(
  '/workspaces/:workspaceId/folders',
  requireAuth,
  validate({ body: createFolderBodySchema }),
  FolderController.create
)

// Bulk folder routes (must precede /folders/:folderId)
foldersRouter.post(
  '/folders/bulk-move',
  requireAuth,
  validate({ body: bulkMoveFoldersBodySchema }),
  FolderController.bulkMove
)
foldersRouter.post(
  '/folders/bulk-delete',
  requireAuth,
  validate({ body: bulkDeleteFoldersBodySchema }),
  FolderController.bulkDelete
)

// Folder resource routes
foldersRouter.get('/folders/:folderId', requireAuth, FolderController.getById)
foldersRouter.put(
  '/folders/:folderId',
  requireAuth,
  validate({ body: updateFolderBodySchema }),
  FolderController.update
)
foldersRouter.patch(
  '/folders/:folderId',
  requireAuth,
  validate({ body: updateFolderBodySchema }),
  FolderController.update
)
foldersRouter.delete('/folders/:folderId', requireAuth, FolderController.remove)

// Files & documents inside folder
foldersRouter.get('/folders/:folderId/documents', requireAuth, FolderController.listDocuments)
foldersRouter.get('/folders/:folderId/files', requireAuth, FolderController.listDocuments)

// Folder users & role assignments (creator | contributor | editor | viewer)
foldersRouter.get('/folders/:folderId/members', requireAuth, FolderController.listMembers)
foldersRouter.post(
  '/folders/:folderId/members',
  requireAuth,
  validate({ body: addFolderMemberBodySchema }),
  FolderController.addMember
)
foldersRouter.put(
  '/folders/:folderId/members/:userId',
  requireAuth,
  validate({ body: updateFolderMemberRoleBodySchema }),
  FolderController.updateMemberRole
)
foldersRouter.patch(
  '/folders/:folderId/members/:userId',
  requireAuth,
  validate({ body: updateFolderMemberRoleBodySchema }),
  FolderController.updateMemberRole
)
foldersRouter.delete(
  '/folders/:folderId/members/:userId',
  requireAuth,
  FolderController.removeMember
)

// Folder avatar & cover image routes (Neon Object Storage)
foldersRouter.post(
  '/folders/:folderId/avatar',
  requireAuth,
  uploadSingleFile,
  FolderController.uploadAvatar
)
foldersRouter.delete(
  '/folders/:folderId/avatar',
  requireAuth,
  FolderController.removeAvatar
)
foldersRouter.get('/folders/:folderId/avatar', FolderController.getAvatar)

foldersRouter.post(
  '/folders/:folderId/cover',
  requireAuth,
  uploadSingleFile,
  FolderController.uploadCover
)
foldersRouter.delete(
  '/folders/:folderId/cover',
  requireAuth,
  FolderController.removeCover
)
foldersRouter.get('/folders/:folderId/cover', FolderController.getCover)
