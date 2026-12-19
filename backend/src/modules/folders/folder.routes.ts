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
foldersRouter.get('/workspaces/:workspaceId/folders', FolderController.listByWorkspace)
foldersRouter.post(
  '/workspaces/:workspaceId/folders',
  validate({ body: createFolderBodySchema }),
  FolderController.create
)

// Bulk folder routes (must precede /folders/:folderId)
foldersRouter.post(
  '/folders/bulk-move',
  validate({ body: bulkMoveFoldersBodySchema }),
  FolderController.bulkMove
)
foldersRouter.post(
  '/folders/bulk-delete',
  validate({ body: bulkDeleteFoldersBodySchema }),
  FolderController.bulkDelete
)

// Folder resource routes
foldersRouter.get('/folders/:folderId', FolderController.getById)
foldersRouter.put(
  '/folders/:folderId',
  validate({ body: updateFolderBodySchema }),
  FolderController.update
)
foldersRouter.patch(
  '/folders/:folderId',
  validate({ body: updateFolderBodySchema }),
  FolderController.update
)
foldersRouter.delete('/folders/:folderId', FolderController.remove)

// Files & documents inside folder
foldersRouter.get('/folders/:folderId/documents', FolderController.listDocuments)
foldersRouter.get('/folders/:folderId/files', FolderController.listDocuments)

// Folder users & role assignments (creator | contributor | editor | viewer)
foldersRouter.get('/folders/:folderId/members', FolderController.listMembers)
foldersRouter.post(
  '/folders/:folderId/members',
  validate({ body: addFolderMemberBodySchema }),
  FolderController.addMember
)
foldersRouter.put(
  '/folders/:folderId/members/:userId',
  validate({ body: updateFolderMemberRoleBodySchema }),
  FolderController.updateMemberRole
)
foldersRouter.patch(
  '/folders/:folderId/members/:userId',
  validate({ body: updateFolderMemberRoleBodySchema }),
  FolderController.updateMemberRole
)
foldersRouter.delete('/folders/:folderId/members/:userId', FolderController.removeMember)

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
