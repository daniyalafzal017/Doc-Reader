import { getProviderPresetsList } from '../../config/ai.js'
import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import {
  assertWorkspaceAdmin,
  assertWorkspaceMember,
  requireUserId,
} from '../../shared/auth/accessControl.js'
import { AiConfigModel } from './aiConfig.model.js'
import { SettingsModel } from './settings.model.js'
import type { UpdateWorkspaceSettingsInput } from './settings.types.js'

export const SettingsService = {
  async getWorkspaceSettings(workspaceId: string, actingUserId?: string) {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceMember(workspaceId, uid)
    const key = `settings:ws:${workspaceId}`
    return cache.getOrSet(key, 30, async () => {
      const settings = await SettingsModel.findByWorkspaceId(workspaceId)
      if (!settings) throw new HttpError(404, 'Workspace not found')
      return settings
    })
  },

  async updateWorkspaceSettings(
    workspaceId: string,
    input: UpdateWorkspaceSettingsInput,
    actingUserId?: string
  ) {
    const uid = requireUserId(actingUserId)
    await assertWorkspaceAdmin(workspaceId, uid)
    const updated = await SettingsModel.updateWorkspaceSettings(workspaceId, input)
    if (!updated) throw new HttpError(404, 'Workspace not found')
    await cache.del(`settings:ws:${workspaceId}`)
    await cache.delByPrefix('workspaces:')
    return updated
  },

  async getAiModels(userId?: string) {
    const configs = userId ? await AiConfigModel.listByUser(userId) : []
    return {
      models: configs.map((c) => c.modelName),
      configs,
      presets: getProviderPresetsList(),
    }
  },
}
