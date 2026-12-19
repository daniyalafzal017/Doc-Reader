import { cache } from '../../config/redis.js'
import {
  deleteObject,
  getObjectBuffer,
  uploadObject,
} from '../../config/storage.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { extractExtension } from '../../utils/fileTypes.js'
import { sealResourceId } from '../../utils/opaqueId.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { UserModel, toUserDto } from './user.model.js'
import type { UpdateUserProfileInput, UserDto } from './user.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }
const MAX_USER_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB

export const UserService = {
  async listUsers(
    params: PaginationParams = DEFAULT_PAGINATION
  ): Promise<PaginatedResponse<UserDto>> {
    const searchKey = (params.search || '').trim().toLowerCase()
    const key = `users:list:p${params.page}:l${params.limit}:s${searchKey}`
    return cache.getOrSet(key, 30, async () => {
      const { items, total } = await UserModel.findAll(params)
      return buildPaginatedResponse(items.map(toUserDto), total, params.page, params.limit)
    })
  },

  async getUserById(userId: string): Promise<UserDto> {
    const key = `users:id:${userId}`
    return cache.getOrSet(key, 30, async () => {
      const row = await UserModel.findById(userId)
      if (!row) throw new HttpError(404, `User not found: ${userId}`)
      const stats = await UserModel.getProfileStats(userId)
      return {
        ...toUserDto(row),
        stats,
      }
    })
  },

  async getSharedResources(targetUserId: string, viewerUserId?: string) {
    const existing = await UserModel.findById(targetUserId)
    if (!existing) throw new HttpError(404, `User not found: ${targetUserId}`)
    const key = `users:shared:${targetUserId}:${viewerUserId || 'anon'}`
    return cache.getOrSet(key, 20, () =>
      UserModel.getSharedResources(targetUserId, viewerUserId)
    )
  },

  async getMyProfile(userId: string): Promise<UserDto> {
    const key = `users:profile:${userId}`
    return cache.getOrSet(key, 30, async () => {
      const row = await UserModel.findById(userId)
      if (!row) throw new HttpError(404, `User not found: ${userId}`)
      const stats = await UserModel.getProfileStats(userId)
      return {
        ...toUserDto(row),
        stats,
      }
    })
  },

  async updateProfile(userId: string, input: UpdateUserProfileInput): Promise<UserDto> {
    const updated = await UserModel.updateProfile(userId, input)
    if (!updated) throw new HttpError(404, `User not found: ${userId}`)
    await cache.delByPrefix('users:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return this.getMyProfile(userId)
  },

  async uploadUserImage(
    userId: string,
    kind: 'avatar' | 'cover',
    file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    originBaseUrl: string
  ): Promise<UserDto> {
    if (!file || !file.buffer || file.buffer.byteLength === 0) {
      throw new HttpError(400, `Please attach an image file for your ${kind}.`)
    }
    if (!file.mimetype.startsWith('image/')) {
      throw new HttpError(400, 'Only image files (PNG, JPG, WebP, GIF, SVG) are allowed.')
    }
    if (file.buffer.byteLength > MAX_USER_IMAGE_BYTES) {
      throw new HttpError(400, 'Image size must be 10 MB or smaller.')
    }

    const existing = await UserModel.findById(userId)
    if (!existing) throw new HttpError(404, `User not found: ${userId}`)

    const ext = extractExtension(file.originalname || `${kind}.png`) || 'png'
    const ts = Date.now()
    const storageKey = `users/${userId}/${kind}-${ts}.${ext}`

    await uploadObject({
      key: storageKey,
      body: file.buffer,
      contentType: file.mimetype,
    })

    const previousKey =
      kind === 'avatar' ? existing.avatar_storage_key : existing.cover_storage_key
    if (previousKey && previousKey !== storageKey) {
      await deleteObject(previousKey).catch(() => {})
    }

    const cleanOrigin = originBaseUrl.replace(/\/+$/, '')
    const sealedUserId = sealResourceId('usr', userId)
    const publicUrl = `${cleanOrigin}/api/users/${sealedUserId}/${kind}?v=${ts}`

    await UserModel.updateImage(userId, kind, publicUrl, storageKey)
    await cache.delByPrefix('users:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return this.getMyProfile(userId)
  },

  async removeUserImage(userId: string, kind: 'avatar' | 'cover'): Promise<UserDto> {
    const existing = await UserModel.findById(userId)
    if (!existing) throw new HttpError(404, `User not found: ${userId}`)

    const previousKey =
      kind === 'avatar' ? existing.avatar_storage_key : existing.cover_storage_key
    if (previousKey) {
      await deleteObject(previousKey).catch(() => {})
    }

    await UserModel.updateImage(userId, kind, null, null)
    await cache.delByPrefix('users:')
    await cache.delByPrefix('workspaces:')
    await cache.delByPrefix('folders:')
    return this.getMyProfile(userId)
  },

  async getUserImageBuffer(
    userId: string,
    kind: 'avatar' | 'cover'
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const existing = await UserModel.findById(userId)
    if (!existing) throw new HttpError(404, `User not found: ${userId}`)

    const key =
      kind === 'avatar' ? existing.avatar_storage_key : existing.cover_storage_key
    if (!key) {
      throw new HttpError(404, `No ${kind} image stored for user ${userId}`)
    }

    return getObjectBuffer(key)
  },
}
