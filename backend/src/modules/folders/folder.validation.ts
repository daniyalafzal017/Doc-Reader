import { z } from 'zod'
import { FOLDER_ROLES } from '../../shared/constants/roles.js'

export const createFolderBodySchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(1000).optional(),
  isPrivate: z.boolean().optional(),
  members: z
    .array(
      z.object({
        userId: z.string().optional(),
        email: z.string().email().optional(),
        role: z.enum(FOLDER_ROLES).optional(),
      })
    )
    .optional(),
})

export const updateFolderBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  isPrivate: z.boolean().optional(),
})

export const addFolderMemberBodySchema = z
  .object({
    userId: z.string().min(1).optional(),
    email: z.string().email().optional(),
    role: z.enum(FOLDER_ROLES).default('viewer'),
  })
  .refine((v) => Boolean(v.userId || v.email), {
    message: 'Either userId or email is required',
  })

export const updateFolderMemberRoleBodySchema = z.object({
  role: z.enum(FOLDER_ROLES),
})

export const bulkMoveFoldersBodySchema = z.object({
  folderIds: z.array(z.string().min(1)).min(1).max(100),
  targetWorkspaceId: z.string().min(1),
})

export const bulkDeleteFoldersBodySchema = z.object({
  folderIds: z.array(z.string().min(1)).min(1).max(100),
})
