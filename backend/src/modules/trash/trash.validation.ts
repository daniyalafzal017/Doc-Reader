import { z } from 'zod'

export const trashQuerySchema = z.object({
  workspaceId: z.string().optional(),
})
