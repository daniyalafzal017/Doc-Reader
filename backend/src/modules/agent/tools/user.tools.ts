import { NotificationService } from '../../notifications/notification.service.js'
import { StorageService } from '../../storage/storage.service.js'
import { UserService } from '../../users/user.service.js'
import {
  asBoolean,
  asString,
  resolveWorkspaceId,
  type AgentToolHandler,
} from './tool.types.js'

/**
 * Separate tool-calling handler service for Users Directory, Storage Metrics, and Notifications.
 */
export const userAndSystemTools: AgentToolHandler[] = [
  {
    name: 'search_users',
    domain: 'users',
    description:
      'Search platform users by name or email to find their userId and email before adding them to workspaces or folders.',
    parameters: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'Name or email query to search users.' },
        limit: { type: 'number', description: 'Max users to return (default 15, max 50).' },
      },
    },
    async execute(args) {
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 15))
      const res = await UserService.listUsers({
        page: 1,
        limit,
        offset: 0,
        search: asString(args.search),
      })
      const users = res.data.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        designation: u.designation,
        department: u.department,
      }))
      return {
        success: true,
        summary: `Found ${users.length} user${users.length === 1 ? '' : 's'}.`,
        data: { total: res.pagination.total, users },
      }
    },
  },

  {
    name: 'get_storage_metrics',
    domain: 'storage',
    description:
      'Get storage usage, quota, percentage used, and category breakdown for a workspace or overall account.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Optional workspace ID (omit for overall account storage).' },
        workspaceName: { type: 'string', description: 'Optional workspace name.' },
      },
    },
    async execute(args, ctx) {
      let workspaceId: string | undefined
      if (args.workspaceId || args.workspaceName) {
        const wsRef = await resolveWorkspaceId(args, ctx)
        workspaceId = wsRef.id
      }
      const metrics = await StorageService.getMetrics(workspaceId, ctx.userId)
      return {
        success: true,
        summary: `Storage used: ${metrics.usedFormatted} / ${metrics.quotaFormatted} (${metrics.percentageUsed}%).`,
        data: {
          usedFormatted: metrics.usedFormatted,
          quotaFormatted: metrics.quotaFormatted,
          availableFormatted: metrics.availableFormatted,
          percentageUsed: metrics.percentageUsed,
          docsCount: metrics.docsCount,
          breakdown: metrics.breakdown.map((b) => ({
            label: b.label,
            sizeFormatted: b.sizeFormatted,
            percentage: b.percentage,
          })),
        },
      }
    },
  },

  {
    name: 'list_notifications',
    domain: 'notifications',
    description: 'List recent notifications for the current user.',
    parameters: {
      type: 'object',
      properties: {
        unreadOnly: { type: 'boolean', description: 'Only return unread notifications (default false).' },
        limit: { type: 'number', description: 'Max notifications to return (default 15).' },
      },
    },
    async execute(args, ctx) {
      const limit = Math.min(30, Math.max(1, Number(args.limit) || 15))
      const unreadOnly = asBoolean(args.unreadOnly) ?? false
      const res = await NotificationService.listForUser(
        ctx.userId,
        { page: 1, limit, offset: 0 },
        unreadOnly
      )
      const items = res.data.map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        eventType: n.eventType,
        isRead: n.isRead,
        createdAt: n.createdAt,
      }))
      return {
        success: true,
        summary: `Loaded ${items.length} notification${items.length === 1 ? '' : 's'}.`,
        data: { total: res.pagination.total, notifications: items },
      }
    },
  },

  {
    name: 'mark_all_notifications_read',
    domain: 'notifications',
    description: 'Mark all unread notifications for the current user as read.',
    parameters: {
      type: 'object',
      properties: {},
    },
    async execute(_args, ctx) {
      const result = await NotificationService.markAllRead(ctx.userId)
      return {
        success: true,
        summary: `Marked ${result.updatedCount} notification${result.updatedCount === 1 ? '' : 's'} as read.`,
        data: result,
        affectedDomains: ['notifications'],
      }
    },
  },
]
