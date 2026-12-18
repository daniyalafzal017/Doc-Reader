import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { UserModel, toUserDto } from './user.model.js'
import type { UpdateUserProfileInput, UserDto } from './user.types.js'

export const UserService = {
  async listUsers(search?: string): Promise<UserDto[]> {
    const key = `users:list:${(search || '').trim().toLowerCase()}`
    return cache.getOrSet(key, 30, async () => {
      const rows = await UserModel.findAll(search)
      return rows.map(toUserDto)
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
