import { z } from 'zod'

const providerEnum = z.enum([
  'openai',
  'anthropic',
  'gemini',
  'groq',
  'openrouter',
  'custom',
])

const tierEnum = z.enum(['free', 'paid'])

export const updateSettingsBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  retrievalModel: z.string().min(1).max(120).optional(),
  chunkSize: z.number().int().min(128).max(4096).optional(),
  twoFactorEnforced: z.boolean().optional(),
})

export const createAiConfigBodySchema = z.object({
  name: z.string().max(120).optional(),
  provider: providerEnum,
  modelName: z.string().min(1, 'Model name is required').max(160),
  apiKey: z.string().min(1, 'API key is required').max(512),
  baseUrl: z.string().max(500).optional(),
  tier: tierEnum.optional().default('free'),
  supportsVision: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export const updateAiConfigBodySchema = z.object({
  name: z.string().min(1).max(120).optional(),
  provider: providerEnum.optional(),
  modelName: z.string().min(1).max(160).optional(),
  apiKey: z.string().max(512).optional(),
  baseUrl: z.string().max(500).optional(),
  tier: tierEnum.optional(),
  supportsVision: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

export const testAiConfigBodySchema = z.object({
  configId: z.string().min(1).optional(),
  provider: providerEnum.optional(),
  modelName: z.string().max(160).optional(),
  apiKey: z.string().max(512).optional(),
  baseUrl: z.string().max(500).optional(),
  tier: tierEnum.optional(),
  supportsVision: z.boolean().optional(),
})
