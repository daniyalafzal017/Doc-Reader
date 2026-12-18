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
  })
  .refine((v) => Boolean(v.prompt || (v.messages && v.messages.length > 0)), {
    message: 'Either prompt or messages is required',
  })
