import { z } from 'zod'
import { WORKSPACE_ROLES } from '../../shared/constants/roles.js'

export const createWorkspaceBodySchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(1000).optional(),
  plan: z.string().max(60).optional(),
  iconName: z.enum(['Layers', 'Sparkles', 'ShieldCheck']).optional(),
})

export const updateWorkspaceBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  description: z.string().max(1000).optional(),
  plan: z.string().max(60).optional(),
})

export const addWorkspaceMemberBodySchema = z
  .object({
    userId: z.string().min(1).optional(),
    email: z.string().email().optional(),
    workspaceRole: z.enum(WORKSPACE_ROLES).optional(),
  })
  .refine((v) => Boolean(v.userId || v.email), {
    message: 'Either userId or email is required',
  })

export const updateWorkspaceMemberBodySchema = z.object({
  workspaceRole: z.enum(WORKSPACE_ROLES),
})

export const bulkDeleteWorkspacesBodySchema = z.object({
  workspaceIds: z.array(z.string().min(1)).min(1).max(50),
})
