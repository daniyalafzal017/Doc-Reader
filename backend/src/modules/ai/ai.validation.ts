import { z } from 'zod'

export const chatBodySchema = z
  .object({
    prompt: z.string().optional(),
    messages: z
      .array(
        z.object({
          role: z.enum(['system', 'user', 'assistant']),
          content: z.string(),
        })
      )
      .optional(),
    provider: z.enum(['neon', 'groq', 'gemini', 'openrouter']).optional(),
    model: z.string().optional(),
    workspaceId: z.string().optional(),
    aiConfigId: z.string().trim().min(1).optional(),
  })
  .refine((v) => Boolean(v.prompt || (v.messages && v.messages.length > 0)), {
    message: 'Either prompt or messages is required',
  })

export const analyzeDocumentBodySchema = z.object({
  force: z.boolean().optional(),
  provider: z.enum(['neon', 'groq', 'gemini', 'openrouter']).optional(),
  aiConfigId: z.string().trim().min(1).optional(),
})

export const translateDocumentSummaryBodySchema = z.object({
  language: z.string().trim().min(1, 'Language is required').max(60),
  aiConfigId: z.string().trim().min(1).optional(),
})

export const ragQueryBodySchema = z.object({
  question: z.string().trim().min(1, 'Question is required').max(2000),
  sessionId: z.string().trim().min(1).optional(),
  persist: z.boolean().optional(),
  documentId: z.string().trim().min(1).optional(),
  documentIds: z.array(z.string().trim().min(1)).max(15).optional(),
  userIds: z.array(z.string().trim().min(1)).max(15).optional(),
  folderId: z.string().trim().min(1).optional(),
  workspaceId: z.string().trim().min(1).optional(),
  topK: z.number().int().min(1).max(15).optional(),
  provider: z.enum(['neon', 'groq', 'gemini', 'openrouter']).optional(),
  aiConfigId: z.string().trim().min(1).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(12)
    .optional(),
})

export const createChatSessionBodySchema = z.object({
  folderId: z.string().trim().min(1, 'folderId is required'),
  workspaceId: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).max(160).optional(),
})

export const listChatSessionsQuerySchema = z.object({
  folderId: z.string().trim().min(1).optional(),
  workspaceId: z.string().trim().min(1).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
})
