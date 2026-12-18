import { cache } from '../../config/redis.js'
import { HttpError } from '../../middlewares/error.middleware.js'
import { SettingsModel } from './settings.model.js'
import type { UpdateWorkspaceSettingsInput } from './settings.types.js'

export const SettingsService = {
  async getWorkspaceSettings(workspaceId: string) {
    const key = `settings:ws:${workspaceId}`
    return cache.getOrSet(key, 30, async () => {
      const settings = await SettingsModel.findByWorkspaceId(workspaceId)
      if (!settings) throw new HttpError(404, `Workspace not found: ${workspaceId}`)
      return settings
    })
  },

  async updateWorkspaceSettings(
    workspaceId: string,
    input: UpdateWorkspaceSettingsInput
  ) {
    const updated = await SettingsModel.updateWorkspaceSettings(workspaceId, input)
    if (!updated) throw new HttpError(404, `Workspace not found: ${workspaceId}`)
    await cache.del(`settings:ws:${workspaceId}`)
    await cache.delByPrefix('workspaces:')
    return updated
  },

  getAiModels() {
    return {
      models: [
        'gemini-3-flash',
        'claude-sonnet-4-6',
        'gpt-5-mini',
        'llama-3.3-70b-versatile',
      ],
    }
  },
}
