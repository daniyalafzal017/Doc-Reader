import { z } from 'zod'

export const listUsersQuerySchema = z.object({
  q: z.string().optional(),
})

export const updateProfileBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  avatar: z.string().max(500).optional(),
  designation: z.string().max(120).optional(),
  department: z.string().max(120).optional(),
})
