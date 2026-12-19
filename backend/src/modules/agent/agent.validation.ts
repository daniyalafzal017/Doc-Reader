import { z } from 'zod'

export const agentChatBodySchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(8000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(12000),
      })
    )
    .max(30)
    .optional(),
  context: z
    .object({
      workspaceId: z.string().nullable().optional(),
      workspaceName: z.string().nullable().optional(),
      folderId: z.string().nullable().optional(),
      folderName: z.string().nullable().optional(),
      fileId: z.string().nullable().optional(),
      fileName: z.string().nullable().optional(),
    })
    .optional(),
  configId: z.string().nullable().optional(),
})
