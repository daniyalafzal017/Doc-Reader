import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto'
import { env } from '../config/environment.js'

const PREFIX = 'enc.v1.'
const IV_LENGTH = 12
const TAG_LENGTH = 16

function getKey(): Buffer {
  const master =
    env.urlEncryptionSecret ||
    env.databaseUrl ||
    'intelli-docs-dev-secret-change-me'
  return createHash('sha256').update(`${master}:ai-secrets`).digest()
}

export function encryptSecret(plaintext: string): string {
  const trimmed = plaintext.trim()
  if (!trimmed) {
    throw new Error('Cannot encrypt an empty secret')
  }
  const key = getKey()
  const iv = randomBytes(IV_LENGTH)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const ciphertext = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()])
  const authTag = cipher.getAuthTag()
  return `${PREFIX}${Buffer.concat([iv, authTag, ciphertext]).toString('base64url')}`
}

export function decryptSecret(encrypted: string): string {
  if (!encrypted || !encrypted.startsWith(PREFIX)) {
    throw new Error('Invalid encrypted secret format')
  }
  const encoded = encrypted.slice(PREFIX.length)
  const payload = Buffer.from(encoded, 'base64url')
  if (payload.length <= IV_LENGTH + TAG_LENGTH) {
    throw new Error('Corrupted encrypted secret payload')
  }
  if (payload.toString('base64url') !== encoded) {
    throw new Error('Malformed base64url encrypted secret')
  }

  const iv = payload.subarray(0, IV_LENGTH)
  const authTag = payload.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH)
  const ciphertext = payload.subarray(IV_LENGTH + TAG_LENGTH)

  const key = getKey()
  const decipher = createDecipheriv('aes-256-gcm', key, iv)
  decipher.setAuthTag(authTag)
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8')
}

export function maskApiKey(rawKey: string): string {
  const clean = rawKey.trim()
  if (!clean) return ''
  if (clean.length >= 12) {
    return `${clean.slice(0, 4)}••••${clean.slice(-4)}`
  }
  if (clean.length > 4) {
    return `••••${clean.slice(-4)}`
  }
  return '••••'
}
