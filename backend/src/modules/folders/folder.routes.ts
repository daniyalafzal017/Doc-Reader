import { Router } from 'express'
import { FolderController } from './folder.controller.js'
import { validate } from '../../middlewares/validate.middleware.js'
import {
  addFolderMemberBodySchema,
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
