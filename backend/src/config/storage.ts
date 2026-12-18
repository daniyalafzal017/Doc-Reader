import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { env } from './environment.js'

const hasStorageConfig = Boolean(
  env.awsEndpointUrlS3 && env.awsAccessKeyId && env.awsSecretAccessKey
)

// Neon Object Storage requires path-style addressing (`forcePathStyle: true`)
export const s3Client = hasStorageConfig
  ? new S3Client({
      region: env.awsRegion,
      endpoint: env.awsEndpointUrlS3,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.awsAccessKeyId,
        secretAccessKey: env.awsSecretAccessKey,
      },
    })
  : null

function requireS3(): S3Client {
  if (!s3Client) {
    throw new Error(
      'Neon Object Storage is not configured. Ensure AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY are set.'
    )
  }
  return s3Client
}

export async function uploadObject(params: {
  key: string
  body: Buffer | Uint8Array | string
  contentType?: string
  bucket?: string
}): Promise<{ bucket: string; key: string; etag?: string }> {
  const client = requireS3()
  const bucket = params.bucket || env.storageBucket
  const res = await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType || 'application/octet-stream',
    })
  )
  return { bucket, key: params.key, etag: res.ETag }
}

export async function getPresignedDownloadUrl(
  key: string,
  expiresIn = 3600,
  bucket = env.storageBucket
): Promise<string> {
  const client = requireS3()
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
    { expiresIn }
  )
}

export async function getObjectBuffer(
  key: string,
  bucket = env.storageBucket
): Promise<{ buffer: Buffer; contentType: string }> {
  const client = requireS3()
  const res = await client.send(
    new GetObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  )
  const bytes = res.Body ? await res.Body.transformToByteArray() : new Uint8Array()
  return {
    buffer: Buffer.from(bytes),
    contentType: res.ContentType || 'application/octet-stream',
  }
}

export async function deleteObject(
  key: string,
  bucket = env.storageBucket
): Promise<void> {
  const client = requireS3()
  await client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  )
}

export async function listObjects(
  prefix?: string,
  bucket = env.storageBucket
): Promise<Array<{ key: string; size: number; lastModified?: Date }>> {
  const client = requireS3()
  const res = await client.send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix,
    })
  )
  return (res.Contents || []).map((obj) => ({
    key: obj.Key || '',
    size: obj.Size || 0,
    lastModified: obj.LastModified,
  }))
}

export async function checkStorageHealth(): Promise<{
  status: 'ok' | 'error'
  bucket: string
  region: string
  objectCount?: number
  latencyMs: number
  error?: string
}> {
  const start = Date.now()
  try {
    const objects = await listObjects(undefined, env.storageBucket)
    return {
      status: 'ok',
      bucket: env.storageBucket,
      region: env.awsRegion,
      objectCount: objects.length,
      latencyMs: Date.now() - start,
    }
  } catch (err) {
    return {
      status: 'error',
      bucket: env.storageBucket,
      region: env.awsRegion,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : 'Object storage check failed',
    }
  }
}
