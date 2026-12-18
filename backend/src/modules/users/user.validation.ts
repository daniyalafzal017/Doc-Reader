import { z } from 'zod'

export const listUsersQuerySchema = z.object({
  q: z.string().optional(),
  search: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
})

export const updateProfileBodySchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  avatar: z.string().max(500).optional(),
  coverImage: z.string().max(500).optional(),
  designation: z.string().max(120).optional(),
  department: z.string().max(120).optional(),
  bio: z.string().max(500).optional(),
  phone: z.string().max(40).optional(),
  location: z.string().max(120).optional(),
})
