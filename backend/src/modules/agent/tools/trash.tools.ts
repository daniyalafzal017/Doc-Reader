import { TrashService } from '../../trash/trash.service.js'
import {
  normalizeResourceId,
  resolveWorkspaceId,
  type AgentToolHandler,
} from './tool.types.js'

/**
 * Separate tool-calling handler service for all Trash operations.
 */
export const trashTools: AgentToolHandler[] = [
  {
    name: 'list_trash',
    domain: 'trash',
    description: 'List deleted items currently in the Trash for a workspace.',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to resolve.' },
        limit: { type: 'number', description: 'Max items to return (default 20).' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 20))
      const res = await TrashService.list(
        wsRef.id,
        { page: 1, limit, offset: 0 },
        ctx.userId
      )
      return {
        success: true,
        summary: `Found ${res.data.length} item${res.data.length === 1 ? '' : 's'} in Trash.`,
        data: { workspaceId: wsRef.id, total: res.pagination.total, items: res.data },
      }
    },
  },

  {
    name: 'restore_trash_item',
    domain: 'trash',
    description: 'Restore a deleted file from Trash back to its folder.',
    parameters: {
      type: 'object',
      properties: {
        itemId: { type: 'string', description: 'ID of the trashed item to restore.' },
      },
      required: ['itemId'],
    },
    async execute(args, ctx) {
      const itemId = normalizeResourceId(args.itemId)
      if (!itemId) throw new Error('itemId is required.')
      const result = await TrashService.restore(itemId, ctx.userId)
      return {
        success: true,
        summary: `Restored item ${itemId} from Trash.`,
        data: { itemId, ...result },
        affectedDomains: ['trash', 'files', 'folders', 'workspaces', 'storage'],
      }
    },
  },

  {
    name: 'permanent_delete_trash_item',
    domain: 'trash',
    description: 'Permanently delete a single item from Trash (cannot be undone).',
    parameters: {
      type: 'object',
      properties: {
        itemId: { type: 'string', description: 'ID of the trashed item to permanently delete.' },
      },
      required: ['itemId'],
    },
    async execute(args, ctx) {
      const itemId = normalizeResourceId(args.itemId)
      if (!itemId) throw new Error('itemId is required.')
      const result = await TrashService.permanentDelete(itemId, ctx.userId)
      return {
        success: true,
        summary: `Permanently deleted item ${itemId}.`,
        data: { itemId, ...result },
        affectedDomains: ['trash', 'storage'],
      }
    },
  },

  {
    name: 'empty_trash',
    domain: 'trash',
    description: 'Empty all trashed items in a workspace (workspace admin only; cannot be undone).',
    parameters: {
      type: 'object',
      properties: {
        workspaceId: { type: 'string', description: 'Workspace ID (defaults to current workspace).' },
        workspaceName: { type: 'string', description: 'Workspace name to resolve.' },
      },
    },
    async execute(args, ctx) {
      const wsRef = await resolveWorkspaceId(args, ctx)
      const result = await TrashService.empty(wsRef.id, ctx.userId)
      return {
        success: true,
        summary: `Emptied Trash (${result.removedCount} item${result.removedCount === 1 ? '' : 's'} permanently removed).`,
        data: result,
        affectedDomains: ['trash', 'storage'],
      }
    },
  },
]
