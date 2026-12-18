import { z } from 'zod'

export const updateSettingsBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  retrievalModel: z.string().min(1).max(80).optional(),
  chunkSize: z.number().int().min(128).max(4096).optional(),
  twoFactorEnforced: z.boolean().optional(),
})
