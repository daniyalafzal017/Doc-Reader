import { z } from 'zod'

export const updateFileBodySchema = z.object({
  name: z.string().min(1).max(255).optional(),
  summary: z.string().max(2000).optional(),
  tags: z.array(z.string()).optional(),
  folderId: z.string().min(1).optional(),
})

export const searchFilesQuerySchema = z.object({
  q: z.string().optional(),
  workspaceId: z.string().optional(),
  folderId: z.string().optional(),
  category: z.string().optional(),
  extension: z.string().optional(),
})
