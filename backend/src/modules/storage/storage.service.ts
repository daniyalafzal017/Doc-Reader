import { env } from '../../config/environment.js'
import { cache } from '../../config/redis.js'
import { listObjects } from '../../config/storage.js'
import { assertWorkspaceMember, requireUserId } from '../../shared/auth/accessControl.js'
import { formatBytes } from '../../utils/formatBytes.js'
import { StorageModel } from './storage.model.js'
import type { StorageMetricsDto } from './storage.types.js'

export const StorageService = {
  async getMetrics(
    workspaceId?: string,
    actingUserId?: string
  ): Promise<StorageMetricsDto> {
    const uid = requireUserId(actingUserId)
    if (workspaceId) {
      await assertWorkspaceMember(workspaceId, uid)
    }
    const key = `storage:metrics:${workspaceId || 'user'}:${uid}`
    return cache.getOrSet(key, 15, async () => {
      const stats = await StorageModel.getUsageStats(workspaceId, uid)
      let bucketObjectsCount = 0
      try {
        if (workspaceId) {
          const objs = await listObjects(
            `workspaces/${workspaceId}/`,
            env.storageBucket
          )
          bucketObjectsCount = objs.length
        } else {
          bucketObjectsCount = stats.docsCount
        }
      } catch {
        bucketObjectsCount = 0
      }

      const available = Math.max(0, stats.quotaBytes - stats.usedBytes)
      const pct = (val: number) =>
        stats.quotaBytes > 0
          ? Math.round((val / stats.quotaBytes) * 1000) / 10
          : 0

      return {
        usedBytes: stats.usedBytes,
        usedFormatted: formatBytes(stats.usedBytes),
        quotaBytes: stats.quotaBytes,
        quotaFormatted: formatBytes(stats.quotaBytes),
        availableBytes: available,
        availableFormatted: formatBytes(available),
        percentageUsed: pct(stats.usedBytes),
        docsCount: stats.docsCount,
        vectorsCount: stats.docsCount * 12,
        rawFilesCount: bucketObjectsCount,
        trashBytes: stats.trashBytes,
        bucket: env.storageBucket,
        breakdown: [
          {
            label: 'Documents & PDFs',
            sizeBytes: stats.docBytes,
            sizeFormatted: formatBytes(stats.docBytes),
            color: 'bg-primary',
            percentage: pct(stats.docBytes),
          },
          {
            label: 'Media & Attachments',
            sizeBytes: stats.mediaBytes,
            sizeFormatted: formatBytes(stats.mediaBytes),
            color: 'bg-accent',
            percentage: pct(stats.mediaBytes),
          },
          {
            label: 'Code & Archives',
            sizeBytes: stats.otherBytes,
            sizeFormatted: formatBytes(stats.otherBytes),
            color: 'bg-amber-500',
            percentage: pct(stats.otherBytes),
          },
          {
            label: 'Trash Cache',
            sizeBytes: stats.trashBytes,
            sizeFormatted: formatBytes(stats.trashBytes),
            color: 'bg-muted-foreground/30',
            percentage: pct(stats.trashBytes),
          },
        ],
      }
    })
  },
}
