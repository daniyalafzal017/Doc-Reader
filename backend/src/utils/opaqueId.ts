import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from 'node:crypto'
import { env } from '../config/environment.js'

export type ResourceIdKind = 'ws' | 'fld' | 'doc' | 'usr' | 'meet' | 'chat'

const VALID_KINDS = new Set<ResourceIdKind>(['ws', 'fld', 'doc', 'usr', 'meet', 'chat'])
const TOKEN_PREFIX = 'v1.'
const IV_LENGTH = 12
const TAG_LENGTH = 16

let cachedKeys: { encKey: Buffer; ivKey: Buffer } | null = null
let warnedMissingSecret = false

function getKeys(): { encKey: Buffer; ivKey: Buffer } {
  if (cachedKeys) return cachedKeys

  const master =
    env.urlEncryptionSecret ||
    env.databaseUrl ||
    'intelli-docs-dev-secret-change-me'

  if (env.isProduction && !env.urlEncryptionSecret && !warnedMissingSecret) {
    warnedMissingSecret = true
    console.warn(
      '[Security] URL_ENCRYPTION_SECRET is not set in production. Falling back to derived secret. Set URL_ENCRYPTION_SECRET in your environment.'
    )
  }

  const encKey = createHash('sha256').update(`${master}:enc`).digest()
  const ivKey = createHash('sha256').update(`${master}:iv`).digest()
  cachedKeys = { encKey, ivKey }
  return cachedKeys
}

export function isOpaqueToken(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith(TOKEN_PREFIX) && value.length > 20
}

export function sealResourceId(kind: ResourceIdKind, rawId: string): string {
  if (!rawId) return rawId
  if (isOpaqueToken(rawId)) return rawId

  const { encKey, ivKey } = getKeys()
  const plaintext = Buffer.from(`${kind}:${rawId}`, 'utf8')
  const iv = createHmac('sha256', ivKey).update(plaintext).digest().subarray(0, IV_LENGTH)

  const cipher = createCipheriv('aes-256-gcm', encKey, iv)
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
  const authTag = cipher.getAuthTag()

  return `${TOKEN_PREFIX}${Buffer.concat([iv, authTag, ciphertext]).toString('base64url')}`
}

export function unsealResourceId(
  token: string,
  expectedKind?: ResourceIdKind
): { kind: ResourceIdKind; id: string } | null {
  if (!isOpaqueToken(token)) return null

  try {
    const encoded = token.slice(TOKEN_PREFIX.length)
    const payload = Buffer.from(encoded, 'base64url')
    if (payload.length <= IV_LENGTH + TAG_LENGTH) return null
    if (payload.toString('base64url') !== encoded) return null

    const iv = payload.subarray(0, IV_LENGTH)
    const authTag = payload.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH)
    const ciphertext = payload.subarray(IV_LENGTH + TAG_LENGTH)

    const { encKey } = getKeys()
    const decipher = createDecipheriv('aes-256-gcm', encKey, iv)
    decipher.setAuthTag(authTag)
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString(
      'utf8'
    )

    const sepIdx = decrypted.indexOf(':')
    if (sepIdx <= 0) return null

    const kind = decrypted.slice(0, sepIdx) as ResourceIdKind
    const id = decrypted.slice(sepIdx + 1)
    if (!VALID_KINDS.has(kind) || !id) return null
    if (expectedKind && kind !== expectedKind) return null

    return { kind, id }
  } catch {
    return null
  }
}

export function generateSecureId(prefix: string): string {
  return `${prefix}-${randomBytes(8).toString('hex')}`
}
