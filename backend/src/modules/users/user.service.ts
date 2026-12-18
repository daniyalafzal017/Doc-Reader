import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import type { PaginatedResponse, PaginationParams } from '../../shared/types/common.types.js'
import { buildPaginatedResponse } from '../../utils/pagination.js'
import { UserModel, toUserDto } from './user.model.js'
import type { UpdateUserProfileInput, UserDto } from './user.types.js'

const DEFAULT_PAGINATION: PaginationParams = { page: 1, limit: 20, offset: 0 }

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
      return toUserDto(row)
    })
  },

  async updateProfile(userId: string, input: UpdateUserProfileInput): Promise<UserDto> {
    const updated = await UserModel.updateProfile(userId, input)
    if (!updated) throw new HttpError(404, `User not found: ${userId}`)
    await cache.delByPrefix('users:')
    await cache.delByPrefix('workspaces:')
    return toUserDto(updated)
  },
}
