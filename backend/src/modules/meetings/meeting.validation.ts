import { z } from 'zod'

export const createMeetingBodySchema = z.object({
  workspaceId: z.string().min(1).optional(),
  title: z.string().min(1).max(200).optional(),
})
