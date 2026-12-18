import { cache } from '../../config/redis.js'
import { AdminModel } from './admin.model.js'

export const AdminService = {
  async getOverview() {
    return cache.getOrSet('admin:overview', 15, () => AdminModel.getOverview())
  },
}
