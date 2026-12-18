import { z } from 'zod'

export const upgradePlanBodySchema = z.object({
  plan: z.string().min(1).max(80).default('Enterprise'),
})
